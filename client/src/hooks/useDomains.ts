import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { domainService } from "../services/api";

interface DomainFilters {
  includeInactive?: boolean;
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export function useDomains(filters: DomainFilters = {}) {
  return useQuery({
    queryKey: ["domains", filters],
    queryFn: () => domainService.getAll(filters),
  });
}

export function useSearchDomains(query: string) {
  return useQuery({
    queryKey: ["domains", "search", query],
    queryFn: () => domainService.search(query),
    enabled: query.length >= 1,
    staleTime: 30_000,
  });
}

export function useCreateDomain() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string }) =>
      domainService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["domains"] });
    },
  });
}

export function useUpdateDomain() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: { name?: string; isActive?: boolean };
    }) => domainService.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["domains"] });
    },
  });
}

export function useRemoveDomain() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => domainService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["domains"] });
    },
  });
}

export function useRequestDomain() {
  return useMutation({
    mutationFn: (data: { name: string; reason?: string }) =>
      domainService.requestDomain(data),
  });
}
