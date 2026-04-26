import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { defenseCouncilService } from "../services/api";

export function useDefenseCouncils(periodId: string) {
  return useQuery({
    queryKey: ["defense-councils", periodId],
    queryFn: () => defenseCouncilService.getByPeriod(periodId),
    enabled: !!periodId,
  });
}

export function useDefenseCouncil(id: string) {
  return useQuery({
    queryKey: ["defense-council", id],
    queryFn: () => defenseCouncilService.getOne(id),
    enabled: !!id,
  });
}

export function useCreateDefenseCouncil() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      periodId: string;
      name: string;
      members: { userId: string; role: string; position: number }[];
    }) => defenseCouncilService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["defense-councils"] });
    },
  });
}

export function useAssignThesesToCouncil() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      councilId,
      thesisIds,
    }: {
      councilId: string;
      thesisIds: string[];
    }) => defenseCouncilService.assignTheses(councilId, thesisIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["defense-councils"] });
      queryClient.invalidateQueries({ queryKey: ["defense-council"] });
      queryClient.invalidateQueries({ queryKey: ["thesis"] });
    },
  });
}

export function useRemoveThesisFromCouncil() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      councilId,
      thesisId,
    }: {
      councilId: string;
      thesisId: string;
    }) => defenseCouncilService.removeThesis(councilId, thesisId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["defense-councils"] });
      queryClient.invalidateQueries({ queryKey: ["defense-council"] });
      queryClient.invalidateQueries({ queryKey: ["thesis"] });
    },
  });
}

export function useCouncilSuggestions(periodId: string, enabled = false) {
  return useQuery({
    queryKey: ["council-suggestions", periodId],
    queryFn: () => defenseCouncilService.getSuggestions(periodId),
    enabled: !!periodId && enabled,
  });
}

export function useDeleteDefenseCouncil() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (councilId: string) =>
      defenseCouncilService.remove(councilId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["defense-councils"] });
      queryClient.invalidateQueries({ queryKey: ["thesis"] });
    },
  });
}

export function useGenerationOverview(periodId: string) {
  return useQuery({
    queryKey: ["council-generation-overview", periodId],
    queryFn: () => defenseCouncilService.getGenerationOverview(periodId),
    enabled: !!periodId,
    staleTime: 30_000,
  });
}

export function useGenerateDraftCouncils() {
  return useMutation({
    mutationFn: (data: {
      periodId: string;
      maxThesesPerCouncil?: number;
      councilSize?: number;
      chairCandidates?: { userId: string; maxCouncils?: number }[];
    }) => defenseCouncilService.generateDraft(data),
  });
}

export function useBulkCreateCouncils() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      periodId: string;
      councils: {
        name: string;
        members: { userId: string; role: string; position: number }[];
        thesisIds: string[];
      }[];
    }) => defenseCouncilService.bulkCreate(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["defense-councils"] });
      queryClient.invalidateQueries({ queryKey: ["thesis"] });
      queryClient.invalidateQueries({
        queryKey: ["council-generation-overview"],
      });
    },
  });
}
