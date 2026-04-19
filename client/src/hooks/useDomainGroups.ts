import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { domainGroupService } from "../services/api";

interface DomainGroupFilters {
  search?: string;
  page?: number;
  limit?: number;
}

export function useDomainGroups(filters: DomainGroupFilters = {}) {
  return useQuery({
    queryKey: ["domain-groups", filters],
    queryFn: () => domainGroupService.getAll(filters),
  });
}

export function useDomainGroup(id: string) {
  return useQuery({
    queryKey: ["domain-group", id],
    queryFn: () => domainGroupService.getOne(id),
    enabled: !!id,
  });
}

export function useCreateDomainGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; description?: string; domainIds?: string[] }) =>
      domainGroupService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["domain-groups"] });
    },
  });
}

export function useUpdateDomainGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name?: string; description?: string; domainIds?: string[] } }) =>
      domainGroupService.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["domain-groups"] });
      queryClient.invalidateQueries({ queryKey: ["domain-group"] });
    },
  });
}

export function useDeleteDomainGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => domainGroupService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["domain-groups"] });
    },
  });
}

export function useAddDomainsToGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ groupId, domainIds }: { groupId: string; domainIds: string[] }) =>
      domainGroupService.addDomains(groupId, domainIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["domain-groups"] });
      queryClient.invalidateQueries({ queryKey: ["domain-group"] });
    },
  });
}

export function useRemoveDomainsFromGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ groupId, domainIds }: { groupId: string; domainIds: string[] }) =>
      domainGroupService.removeDomains(groupId, domainIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["domain-groups"] });
      queryClient.invalidateQueries({ queryKey: ["domain-group"] });
    },
  });
}
