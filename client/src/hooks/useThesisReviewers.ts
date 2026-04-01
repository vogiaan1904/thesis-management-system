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
