import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { defenseCommitteeService } from "../services/api";

export function useDefenseCommittees(periodId: string) {
  return useQuery({
    queryKey: ["defense-committees", periodId],
    queryFn: () => defenseCommitteeService.getByPeriod(periodId),
    enabled: !!periodId,
  });
}

export function useDefenseCommittee(id: string) {
  return useQuery({
    queryKey: ["defense-committee", id],
    queryFn: () => defenseCommitteeService.getOne(id),
    enabled: !!id,
  });
}

export function useCreateDefenseCommittee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      periodId: string;
      name: string;
      members: { userId: string; role: string }[];
    }) => defenseCommitteeService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["defense-committees"] });
    },
  });
}

export function useAssignThesesToCommittee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      committeeId,
      thesisIds,
    }: {
      committeeId: string;
      thesisIds: string[];
    }) => defenseCommitteeService.assignTheses(committeeId, thesisIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["defense-committees"] });
      queryClient.invalidateQueries({ queryKey: ["defense-committee"] });
      queryClient.invalidateQueries({ queryKey: ["thesis"] });
    },
  });
}

export function useRemoveThesisFromCommittee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      committeeId,
      thesisId,
    }: {
      committeeId: string;
      thesisId: string;
    }) => defenseCommitteeService.removeThesis(committeeId, thesisId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["defense-committees"] });
      queryClient.invalidateQueries({ queryKey: ["defense-committee"] });
      queryClient.invalidateQueries({ queryKey: ["thesis"] });
    },
  });
}

export function useCommitteeSuggestions(periodId: string, enabled = false) {
  return useQuery({
    queryKey: ["committee-suggestions", periodId],
    queryFn: () => defenseCommitteeService.getSuggestions(periodId),
    enabled: !!periodId && enabled,
  });
}

export function useDeleteDefenseCommittee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (committeeId: string) =>
      defenseCommitteeService.remove(committeeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["defense-committees"] });
      queryClient.invalidateQueries({ queryKey: ["thesis"] });
    },
  });
}

export function useGenerationOverview(periodId: string) {
  return useQuery({
    queryKey: ["committee-generation-overview", periodId],
    queryFn: () => defenseCommitteeService.getGenerationOverview(periodId),
    enabled: !!periodId,
    staleTime: 30_000,
  });
}

export function useGenerateDraftCommittees() {
  return useMutation({
    mutationFn: (data: {
      periodId: string;
      maxThesesPerCouncil?: number;
      councilSize?: number;
      chairCandidates?: { userId: string; maxCouncils?: number }[];
    }) => defenseCommitteeService.generateDraft(data),
  });
}

export function useCheckCommitteeFeasibility() {
  return useMutation({
    mutationFn: (data: {
      periodId: string;
      maxThesesPerCouncil?: number;
      councilSize?: number;
      chairCandidates?: { userId: string; maxCouncils?: number }[];
    }) => defenseCommitteeService.checkFeasibility(data),
  });
}

export function useBulkCreateCommittees() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      periodId: string;
      councils: {
        name: string;
        members: { userId: string; role: string }[];
        thesisIds: string[];
      }[];
    }) => defenseCommitteeService.bulkCreate(data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["defense-committees"] });
      queryClient.invalidateQueries({ queryKey: ["thesis"] });
      queryClient.invalidateQueries({ queryKey: ["committee-generation-overview"] });
      queryClient.invalidateQueries({ queryKey: ["committee-draft", variables.periodId] });
    },
  });
}

export function useSaveCommitteeDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      periodId: string;
      committees: { name: string; members: { userId: string; role: string }[]; thesisIds: string[] }[];
      config?: { maxThesesPerCouncil?: number; councilSize?: number };
    }) => defenseCommitteeService.saveDraft(data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["committee-draft", variables.periodId] });
    },
  });
}

export function useCommitteeDraft(periodId: string) {
  return useQuery({
    queryKey: ["committee-draft", periodId],
    queryFn: () => defenseCommitteeService.getDraft(periodId),
    enabled: !!periodId,
    staleTime: 30_000,
  });
}

export function useDeleteCommitteeDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (periodId: string) => defenseCommitteeService.deleteDraft(periodId),
    onSuccess: (_data, periodId) => {
      queryClient.invalidateQueries({ queryKey: ["committee-draft", periodId] });
    },
  });
}
