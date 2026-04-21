import { useQuery, keepPreviousData } from "@tanstack/react-query";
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

export function usePreThesisApplicationStats(periodId?: string) {
  return useQuery<PreThesisApplicationStats>({
    queryKey: ["pre-thesis-application-stats", periodId],
    queryFn: () => applicationService.getStats(periodId!),
    enabled: !!periodId,
    staleTime: 30_000,
  });
}
