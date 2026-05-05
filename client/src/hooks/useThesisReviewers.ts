import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { thesisReviewerService } from "../services/api";

export function useThesisReviewer(thesisId: string) {
  return useQuery({
    queryKey: ["thesis-reviewer", thesisId],
    queryFn: () => thesisReviewerService.getReviewer(thesisId),
    enabled: !!thesisId,
  });
}

export function useReviewerSuggestions(thesisId: string) {
  return useQuery({
    queryKey: ["reviewer-suggestions", thesisId],
    queryFn: () => thesisReviewerService.getSuggestions(thesisId),
    enabled: !!thesisId,
  });
}

export function useReviewerWorkload(periodId?: string) {
  return useQuery({
    queryKey: ["reviewer-workload", periodId],
    queryFn: () => thesisReviewerService.getWorkload(periodId),
  });
}

export function useAssignReviewer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { thesisId: string; reviewerId: string }) =>
      thesisReviewerService.assign(data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["thesis-reviewer", variables.thesisId],
      });
      queryClient.invalidateQueries({ queryKey: ["reviewer-workload"] });
      queryClient.invalidateQueries({ queryKey: ["reviewer-suggestions"] });
      queryClient.invalidateQueries({ queryKey: ["thesis"] });
    },
  });
}

export function useRemoveReviewer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (thesisId: string) =>
      thesisReviewerService.remove(thesisId),
    onSuccess: (_, thesisId) => {
      queryClient.invalidateQueries({
        queryKey: ["thesis-reviewer", thesisId],
      });
      queryClient.invalidateQueries({ queryKey: ["reviewer-workload"] });
      queryClient.invalidateQueries({ queryKey: ["thesis"] });
    },
  });
}

export function useBulkReviewerSuggestions(thesisIds: string[]) {
  return useQuery({
    queryKey: ["reviewer-suggestions", "bulk", ...thesisIds],
    queryFn: () => thesisReviewerService.getBulkSuggestions(thesisIds),
    enabled: thesisIds.length > 0,
  });
}

export function useBulkAssignReviewer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { thesisIds: string[]; reviewerId: string }) =>
      thesisReviewerService.bulkAssign(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["thesis-reviewer"] });
      queryClient.invalidateQueries({ queryKey: ["reviewer-workload"] });
      queryClient.invalidateQueries({ queryKey: ["reviewer-suggestions"] });
      queryClient.invalidateQueries({ queryKey: ["thesis"] });
    },
  });
}

export function useGenerateReviewerPlan() {
  return useMutation({
    mutationFn: (data: {
      periodId: string;
      maxReviewLoad?: number;
      balanceWeight?: number;
      availableReviewerIds?: string[];
    }) => thesisReviewerService.generatePlan(data),
  });
}

export function useApplyReviewerPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      periodId: string;
      assignments: { thesisId: string; reviewerId: string }[];
    }) => thesisReviewerService.applyPlan(data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["thesis-reviewer"] });
      queryClient.invalidateQueries({ queryKey: ["reviewer-workload"] });
      queryClient.invalidateQueries({ queryKey: ["thesis"] });
      queryClient.invalidateQueries({ queryKey: ["reviewer-plan-draft", variables.periodId] });
    },
  });
}

export function useSaveReviewerPlanDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      periodId: string;
      assignments: { thesisId: string; reviewerId: string }[];
      config?: { maxReviewLoad?: number; availableReviewerIds?: string[] };
    }) => thesisReviewerService.saveDraft(data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["reviewer-plan-draft", variables.periodId] });
    },
  });
}

export function useReviewerPlanDraft(periodId: string) {
  return useQuery({
    queryKey: ["reviewer-plan-draft", periodId],
    queryFn: () => thesisReviewerService.getDraft(periodId),
    enabled: !!periodId,
    staleTime: 30_000,
  });
}

export function useDeleteReviewerPlanDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (periodId: string) => thesisReviewerService.deleteDraft(periodId),
    onSuccess: (_data, periodId) => {
      queryClient.invalidateQueries({ queryKey: ["reviewer-plan-draft", periodId] });
    },
  });
}
