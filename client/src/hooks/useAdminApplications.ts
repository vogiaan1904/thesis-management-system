import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { applicationService } from "../services/api";
import type { PreThesisApplicationStats } from "../types";

export function useAdminApplications(filters?: {
  periodId?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}) {
  return useQuery({
    queryKey: ["all-applications", filters],
    queryFn: () => applicationService.getAll(filters),
    enabled: !!filters?.periodId,
    placeholderData: keepPreviousData,
  });
}

export function useAdminUpdateApplication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: {
        motivationLetter?: string;
        adminComment?: string;
        creditsClaimed?: number;
      };
    }) => applicationService.adminUpdate(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-applications"] });
    },
  });
}

export function usePreThesisApplicationStats(periodId?: string) {
  return useQuery<PreThesisApplicationStats>({
    queryKey: ["pre-thesis-application-stats", periodId],
    queryFn: () => applicationService.getStats(periodId!),
    enabled: !!periodId,
    staleTime: 30_000,
  });
}
