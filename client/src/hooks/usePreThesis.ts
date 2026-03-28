import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { preThesisService } from "../services/api";

export const preThesisKeys = {
  all: ["pre-thesis"] as const,
  my: (periodId?: string) => [...preThesisKeys.all, "my", periodId] as const,
  byId: (id: string) => [...preThesisKeys.all, "detail", id] as const,
  submissions: (preThesisId: string) =>
    [...preThesisKeys.all, "submissions", preThesisId] as const,
  instructorStudents: (periodId?: string) =>
    [...preThesisKeys.all, "instructor-students", periodId] as const,
};

export function useMyPreThesis(periodId?: string) {
  return useQuery({
    queryKey: preThesisKeys.my(periodId),
    queryFn: () => preThesisService.getMyPreThesis(periodId),
    staleTime: 2 * 60 * 1000,
  });
}

export function usePreThesisById(id: string) {
  return useQuery({
    queryKey: preThesisKeys.byId(id),
    queryFn: () => preThesisService.getById(id),
    enabled: !!id,
  });
}

export function usePreThesisSubmissions(preThesisId: string) {
  return useQuery({
    queryKey: preThesisKeys.submissions(preThesisId),
    queryFn: () => preThesisService.getSubmissions(preThesisId),
    enabled: !!preThesisId,
  });
}

export function useSubmitPreThesisDeliverable() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      preThesisId,
      data,
    }: {
      preThesisId: string;
      data: import("../types").PreThesisSubmissionFormData;
    }) => preThesisService.submitDeliverable(preThesisId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: preThesisKeys.byId(variables.preThesisId),
      });
      queryClient.invalidateQueries({
        queryKey: preThesisKeys.submissions(variables.preThesisId),
      });
      queryClient.invalidateQueries({ queryKey: preThesisKeys.my() });
    },
  });
}

export function useDeletePreThesisSubmission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      preThesisId,
      submissionId,
    }: {
      preThesisId: string;
      submissionId: string;
    }) => preThesisService.deleteSubmission(preThesisId, submissionId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: preThesisKeys.byId(variables.preThesisId),
      });
      queryClient.invalidateQueries({
        queryKey: preThesisKeys.submissions(variables.preThesisId),
      });
      queryClient.invalidateQueries({ queryKey: preThesisKeys.my() });
    },
  });
}

export function useInstructorPreTheses(periodId?: string) {
  return useQuery({
    queryKey: preThesisKeys.instructorStudents(periodId),
    queryFn: () => preThesisService.getInstructorPreTheses(periodId),
    staleTime: 2 * 60 * 1000,
  });
}
