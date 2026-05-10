import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { thesisService } from "../services/api";
import {
  ThesisStatus,
  ThesisEnrollmentStatus,
  CreateManualThesisData,
  StudentContactData,
  UpdateThesisInfoData,
} from "../types";

// Query keys
export const thesisKeys = {
  all: ["thesis"] as const,
  myThesis: (periodId?: string) =>
    [...thesisKeys.all, "my-thesis", periodId] as const,
  byId: (id: string) => [...thesisKeys.all, "detail", id] as const,
  submissions: (thesisId: string) =>
    [...thesisKeys.all, "submissions", thesisId] as const,
  instructorStudents: (periodId?: string, status?: ThesisStatus) =>
    [...thesisKeys.all, "instructor-students", periodId, status] as const,
  adminAll: (filters?: object) =>
    [...thesisKeys.all, "admin", filters] as const,
  stats: (periodId: string) => [...thesisKeys.all, "stats", periodId] as const,
  enrollmentStats: (periodId: string) =>
    ["thesis-enrollment-stats", periodId] as const,
};

/**
 * Hook to get the current student's thesis
 */
export function useMyThesis(periodId?: string) {
  return useQuery({
    queryKey: thesisKeys.myThesis(periodId),
    queryFn: () => thesisService.getMyThesis(periodId),
    staleTime: 2 * 60 * 1000, // 2 minutes
    enabled: !!periodId,
  });
}

/**
 * Hook to get thesis by ID
 */
export function useThesisById(id: string) {
  return useQuery({
    queryKey: thesisKeys.byId(id),
    queryFn: () => thesisService.getById(id),
    enabled: !!id,
  });
}

/**
 * Hook to get submissions for a thesis
 */
export function useThesisSubmissions(thesisId: string) {
  return useQuery({
    queryKey: thesisKeys.submissions(thesisId),
    queryFn: () => thesisService.getSubmissions(thesisId),
    enabled: !!thesisId,
  });
}

/**
 * Hook to upload a report
 */
export function useUploadReport() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      thesisId,
      file,
      description,
    }: {
      thesisId: string;
      file: File;
      description?: string;
    }) => thesisService.uploadReport(thesisId, { file, description }),
    onSuccess: (_, variables) => {
      // Invalidate thesis and submissions queries
      queryClient.invalidateQueries({
        queryKey: thesisKeys.byId(variables.thesisId),
      });
      queryClient.invalidateQueries({
        queryKey: thesisKeys.submissions(variables.thesisId),
      });
      queryClient.invalidateQueries({ queryKey: thesisKeys.myThesis() });
    },
  });
}

/**
 * Hook to add a repository link
 */
export function useAddRepository() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      thesisId,
      repositoryUrl,
      repositoryName,
      description,
    }: {
      thesisId: string;
      repositoryUrl: string;
      repositoryName?: string;
      description?: string;
    }) =>
      thesisService.addRepository(thesisId, {
        repositoryUrl,
        repositoryName,
        description,
      }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: thesisKeys.byId(variables.thesisId),
      });
      queryClient.invalidateQueries({
        queryKey: thesisKeys.submissions(variables.thesisId),
      });
      queryClient.invalidateQueries({ queryKey: thesisKeys.myThesis() });
    },
  });
}

/**
 * Hook to delete a submission
 */
export function useDeleteSubmission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      thesisId,
      submissionId,
    }: {
      thesisId: string;
      submissionId: string;
    }) => thesisService.deleteSubmission(thesisId, submissionId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: thesisKeys.byId(variables.thesisId),
      });
      queryClient.invalidateQueries({
        queryKey: thesisKeys.submissions(variables.thesisId),
      });
      queryClient.invalidateQueries({ queryKey: thesisKeys.myThesis() });
    },
  });
}

/**
 * Hook to update thesis notes/title
 */
export function useUpdateThesis() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      thesisId,
      data,
    }: {
      thesisId: string;
      data: { notes?: string; customTitle?: string };
    }) => thesisService.updateThesis(thesisId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: thesisKeys.byId(variables.thesisId),
      });
      queryClient.invalidateQueries({ queryKey: thesisKeys.myThesis() });
    },
  });
}

/**
 * Hook to get instructor's students' theses
 */
export function useInstructorStudents(
  periodId?: string,
  status?: ThesisStatus,
) {
  return useQuery({
    queryKey: thesisKeys.instructorStudents(periodId, status),
    queryFn: () => thesisService.getInstructorStudents(periodId, status),
    staleTime: 2 * 60 * 1000,
  });
}

/**
 * Hook to get all theses (admin)
 */
export function useAllTheses(filters?: {
  periodId?: string;
  status?: ThesisStatus;
  enrollmentStatus?: ThesisEnrollmentStatus;
  instructorId?: string;
  reviewerId?: string;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}) {
  return useQuery({
    queryKey: thesisKeys.adminAll(filters),
    queryFn: () => thesisService.getAllTheses(filters),
    staleTime: 2 * 60 * 1000,
  });
}

/**
 * Hook to bulk mark theses as submitted
 */
export function useBulkMarkSubmitted() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (thesisIds: string[]) =>
      thesisService.bulkMarkSubmitted(thesisIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: thesisKeys.all });
    },
  });
}

/**
 * Hook to mark thesis as completed
 */
export function useMarkCompleted() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (thesisId: string) => thesisService.markCompleted(thesisId),
    onSuccess: (_, thesisId) => {
      queryClient.invalidateQueries({ queryKey: thesisKeys.byId(thesisId) });
      queryClient.invalidateQueries({ queryKey: thesisKeys.all });
    },
  });
}

/**
 * Hook to mark thesis as dropped (supervisor only)
 */
export function useMarkDropped() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (thesisId: string) => thesisService.markDropped(thesisId),
    onSuccess: (_, thesisId) => {
      queryClient.invalidateQueries({ queryKey: thesisKeys.byId(thesisId) });
      queryClient.invalidateQueries({ queryKey: thesisKeys.all });
    },
  });
}

/**
 * Hook to get thesis statistics
 */
export function useThesisStats(periodId: string) {
  return useQuery({
    queryKey: thesisKeys.stats(periodId),
    queryFn: () => thesisService.getStats(periodId),
    enabled: !!periodId,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to create thesis manually (instructor-created)
 */
export function useCreateManualThesis() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateManualThesisData) =>
      thesisService.createManual(data),
    onSuccess: () => {
      // Invalidate instructor students and registrations
      queryClient.invalidateQueries({
        queryKey: thesisKeys.instructorStudents(),
      });
      queryClient.invalidateQueries({ queryKey: ["registrations"] });
      queryClient.invalidateQueries({ queryKey: thesisKeys.all });
    },
  });
}

/**
 * Hook to update student contact information
 */
export function useUpdateStudentContact() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      thesisId,
      data,
    }: {
      thesisId: string;
      data: StudentContactData;
    }) => thesisService.updateStudentContact(thesisId, data),
    onSuccess: (_, { thesisId }) => {
      // Invalidate specific thesis and my thesis
      queryClient.invalidateQueries({ queryKey: thesisKeys.byId(thesisId) });
      queryClient.invalidateQueries({ queryKey: thesisKeys.myThesis() });
    },
  });
}

/**
 * Hook to get thesis enrollment verification stats for a period (admin)
 */
export function useThesisEnrollmentStats(periodId: string) {
  return useQuery({
    queryKey: thesisKeys.enrollmentStats(periodId),
    queryFn: () => thesisService.getEnrollmentStats(periodId),
    enabled: !!periodId,
    staleTime: 30 * 1000,
  });
}

/**
 * Hook to verify a thesis enrollment (admin)
 */
export function useVerifyThesisEnrollment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      thesisId,
      data,
    }: {
      thesisId: string;
      data: {
        status: ThesisEnrollmentStatus;
        adminComment?: string;
        creditsVerified?: number;
      };
    }) => thesisService.verifyEnrollment(thesisId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: thesisKeys.all });
      queryClient.invalidateQueries({ queryKey: ["thesis-enrollment-stats"] });
    },
  });
}

/**
 * Hook to revoke a thesis enrollment (admin)
 */
export function useRevokeThesisEnrollment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ thesisId, comment }: { thesisId: string; comment?: string }) =>
      thesisService.revokeEnrollment(thesisId, comment),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: thesisKeys.all });
      queryClient.invalidateQueries({ queryKey: ["thesis-enrollment-stats"] });
    },
  });
}

/**
 * Hook to bulk revoke thesis enrollments (admin)
 */
export function useBulkRevokeThesisEnrollments() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      thesisIds,
      comment,
    }: {
      thesisIds: string[];
      comment?: string;
    }) => thesisService.bulkRevokeEnrollments(thesisIds, comment),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: thesisKeys.all });
      queryClient.invalidateQueries({ queryKey: ["thesis-enrollment-stats"] });
    },
  });
}

/**
 * Hook to update thesis info (title, goals, requirements, contact info)
 */
export function useUpdateThesisInfo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      thesisId,
      data,
    }: {
      thesisId: string;
      data: UpdateThesisInfoData;
    }) => thesisService.updateThesisInfo(thesisId, data),
    onSuccess: (_, { thesisId }) => {
      // Invalidate specific thesis, my thesis, and instructor students
      queryClient.invalidateQueries({ queryKey: thesisKeys.byId(thesisId) });
      queryClient.invalidateQueries({ queryKey: thesisKeys.myThesis() });
      queryClient.invalidateQueries({
        queryKey: thesisKeys.instructorStudents(),
      });
    },
  });
}

export function useAdminUpdateThesisInfo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      thesisId,
      data,
    }: {
      thesisId: string;
      data: UpdateThesisInfoData;
    }) => thesisService.adminUpdateThesisInfo(thesisId, data),
    onSuccess: (_, { thesisId }) => {
      queryClient.invalidateQueries({ queryKey: thesisKeys.byId(thesisId) });
      queryClient.invalidateQueries({ queryKey: thesisKeys.adminAll() });
    },
  });
}
