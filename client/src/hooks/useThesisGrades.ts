import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { thesisGradeService } from "../services/api";

export function useMyPendingGrades(periodId?: string) {
  return useQuery({
    queryKey: ["my-pending-grades", periodId],
    queryFn: () => thesisGradeService.getMyPendingGrades(periodId),
  });
}

export function useThesisGrades(thesisId: string) {
  return useQuery({
    queryKey: ["thesis-grades", thesisId],
    queryFn: () => thesisGradeService.getGrades(thesisId),
    enabled: !!thesisId,
  });
}

export function usePeriodGradeSummary(periodId: string) {
  return useQuery({
    queryKey: ["period-grade-summary", periodId],
    queryFn: () => thesisGradeService.getPeriodSummary(periodId),
    enabled: !!periodId,
  });
}

export function useSubmitSupervisorGrade() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      thesisId: string;
      criteria: { criterionIndex: number; score: number }[];
      comment?: string;
    }) => thesisGradeService.submitSupervisorGrade(data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["thesis-grades", variables.thesisId],
      });
      queryClient.invalidateQueries({ queryKey: ["thesis"] });
      queryClient.invalidateQueries({ queryKey: ["period-grade-summary"] });
      queryClient.invalidateQueries({ queryKey: ["my-pending-grades"] });
    },
  });
}

export function useSubmitReviewerGrade() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      thesisId: string;
      criteria: { criterionIndex: number; score: number }[];
      comment?: string;
    }) => thesisGradeService.submitReviewerGrade(data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["thesis-grades", variables.thesisId],
      });
      queryClient.invalidateQueries({ queryKey: ["thesis"] });
      queryClient.invalidateQueries({ queryKey: ["period-grade-summary"] });
      queryClient.invalidateQueries({ queryKey: ["my-pending-grades"] });
    },
  });
}

export function useGradingCriteria() {
  return useQuery({
    queryKey: ["grading-criteria"],
    queryFn: () => thesisGradeService.getGradingCriteria(),
    staleTime: Infinity,
  });
}

export function useSubmitCommitteeGrade() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      thesisId: string;
      criteria: { criterionIndex: number; score: number }[];
      comment?: string;
    }) => thesisGradeService.submitCouncilGrade(data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["thesis-grades", variables.thesisId],
      });
      queryClient.invalidateQueries({ queryKey: ["thesis"] });
      queryClient.invalidateQueries({ queryKey: ["period-grade-summary"] });
      queryClient.invalidateQueries({ queryKey: ["my-pending-grades"] });
      queryClient.invalidateQueries({ queryKey: ["defense-committees"] });
    },
  });
}
