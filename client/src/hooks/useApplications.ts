import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { applicationService } from '../services/api';
import { ApplicationFormData, RegistrationStatus } from '../types';

/**
 * Hook to fetch applications for the current student
 * GET /pre-thesis-applications/my
 */
export function useMyApplications(periodId?: string) {
  return useQuery({
    queryKey: ['my-applications', periodId],
    queryFn: async () => {
      return await applicationService.getByStudent(periodId);
    },
    enabled: true,
  });
}

/**
 * Hook to fetch all applications (admin view)
 * GET /pre-thesis-applications
 */
export function useAllApplications(filters?: {
  status?: string;
  topicId?: string;
  periodId?: string;
}) {
  return useQuery({
    queryKey: ['all-applications', filters],
    queryFn: async () => {
      const response = await applicationService.getAll(filters);
      return response.data;
    },
    enabled: true,
  });
}

/**
 * Hook to fetch instructor's applications with filters
 * GET /pre-thesis-applications/instructor/applications
 */
export function useInstructorApplications(filters?: {
  status?: string;
  periodId?: string;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}) {
  return useQuery({
    queryKey: ['instructor-applications', filters],
    queryFn: async () => {
      return await applicationService.getInstructorApplications(filters);
    },
    enabled: !!filters?.periodId,
    placeholderData: (prev) => prev,
  });
}

/**
 * Hook to fetch pending review applications for instructor
 * GET /pre-thesis-applications/instructor/applications?status=PENDING_INSTRUCTOR_REVIEW
 */
export function usePendingReviews(periodId?: string) {
  return useQuery({
    queryKey: ['pending-reviews', periodId],
    queryFn: async () => {
      return await applicationService.getPendingReviews(periodId);
    },
    enabled: true,
  });
}

/**
 * Hook to fetch instructor's students (all applications)
 * GET /pre-thesis-applications/instructor/applications
 */
export function useMyStudents(periodId?: string) {
  return useQuery({
    queryKey: ['my-students', periodId],
    queryFn: async () => {
      return await applicationService.getMyStudents(periodId);
    },
    enabled: true,
  });
}

/**
 * Hook to create a new application
 * POST /pre-thesis-applications/apply
 */
export function useCreateApplication() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ApplicationFormData) => {
      return await applicationService.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-applications'] });
      queryClient.invalidateQueries({ queryKey: ['topics'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-topics'] });
    },
  });
}

/**
 * Hook to update application status (instructor review)
 * POST /pre-thesis-applications/:id/review
 */
export function useUpdateApplicationStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      applicationId,
      status,
      comment,
    }: {
      applicationId: string;
      status: RegistrationStatus;
      comment?: string;
    }) => {
      return await applicationService.updateStatus(applicationId, status, comment);
    },
    // Also after a refusal: it can mean the application was already reviewed elsewhere
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['my-applications'] });
      queryClient.invalidateQueries({ queryKey: ['all-applications'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-applications'] });
      queryClient.invalidateQueries({ queryKey: ['pending-reviews'] });
      queryClient.invalidateQueries({ queryKey: ['my-students'] });
      queryClient.invalidateQueries({ queryKey: ['topics'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-topics'] });
    },
  });
}

/**
 * Hook to bulk review applications (instructor)
 * POST /pre-thesis-applications/bulk-review
 */
export function useBulkReviewApplications() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      applicationIds,
      decision,
      comment,
    }: {
      applicationIds: string[];
      decision: 'ACCEPT' | 'REJECT';
      comment?: string;
    }) => {
      return await applicationService.bulkReview(applicationIds, decision, comment);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-applications'] });
      queryClient.invalidateQueries({ queryKey: ['all-applications'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-applications'] });
      queryClient.invalidateQueries({ queryKey: ['pending-reviews'] });
      queryClient.invalidateQueries({ queryKey: ['my-students'] });
      queryClient.invalidateQueries({ queryKey: ['topics'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-topics'] });
    },
  });
}

/**
 * Hook to revoke an application (admin)
 * POST /pre-thesis-applications/:id/revoke
 */
export function useRevokeApplication() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, comment }: { id: string; comment?: string }) => {
      return await applicationService.revoke(id, comment);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-applications'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-applications'] });
      queryClient.invalidateQueries({ queryKey: ['my-students'] });
      queryClient.invalidateQueries({ queryKey: ['topics'] });
    },
  });
}

/**
 * Hook to withdraw an application (student)
 * DELETE /pre-thesis-applications/:id
 */
export function useWithdrawApplication() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return await applicationService.withdraw(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-applications'] });
      queryClient.invalidateQueries({ queryKey: ['topics'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-topics'] });
    },
  });
}

/**
 * Hook to delete an application (admin)
 * DELETE /pre-thesis-applications/:id
 */
export function useDeleteApplication() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return await applicationService.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-applications'] });
      queryClient.invalidateQueries({ queryKey: ['all-applications'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-applications'] });
      queryClient.invalidateQueries({ queryKey: ['topics'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-topics'] });
    },
  });
}

