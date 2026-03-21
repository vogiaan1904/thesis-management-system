import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { verificationDiscrepancyService } from '../services/api';
import type { CourseType, DiscrepancyStatus, DiscrepancyType } from '../types/enrollment';

/**
 * Fetch verification discrepancies with optional filters and pagination
 */
export const useVerificationDiscrepancies = (filters?: {
  periodId?: string;
  courseType?: CourseType;
  status?: DiscrepancyStatus;
  discrepancyType?: DiscrepancyType;
  search?: string;
  page?: number;
  limit?: number;
}) => {
  return useQuery({
    queryKey: ['verification-discrepancies', filters],
    queryFn: () => verificationDiscrepancyService.getAll(filters),
    enabled: !!filters?.periodId,
  });
};

/**
 * Fetch discrepancy statistics for a period
 */
export const useDiscrepancyStatistics = (periodId?: string) => {
  return useQuery({
    queryKey: ['discrepancy-statistics', periodId],
    queryFn: () => verificationDiscrepancyService.getStatistics(periodId!),
    enabled: !!periodId,
  });
};

/**
 * Resolve a discrepancy
 */
export const useResolveDiscrepancy = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, resolution }: { id: string; resolution: string }) =>
      verificationDiscrepancyService.resolve(id, resolution),
    onSuccess: () => {
      // Invalidate discrepancies and statistics
      queryClient.invalidateQueries({ queryKey: ['verification-discrepancies'] });
      queryClient.invalidateQueries({ queryKey: ['discrepancy-statistics'] });
    },
  });
};

/**
 * Ignore a discrepancy
 */
export const useIgnoreDiscrepancy = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => verificationDiscrepancyService.ignore(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verification-discrepancies'] });
      queryClient.invalidateQueries({ queryKey: ['discrepancy-statistics'] });
    },
  });
};

/**
 * Bulk resolve discrepancies
 */
export const useBulkResolveDiscrepancies = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ ids, resolution }: { ids: string[]; resolution: string }) =>
      verificationDiscrepancyService.bulkResolve(ids, resolution),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verification-discrepancies'] });
      queryClient.invalidateQueries({ queryKey: ['discrepancy-statistics'] });
    },
  });
};

/**
 * Bulk ignore discrepancies
 */
export const useBulkIgnoreDiscrepancies = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ids: string[]) =>
      verificationDiscrepancyService.bulkIgnore(ids),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verification-discrepancies'] });
      queryClient.invalidateQueries({ queryKey: ['discrepancy-statistics'] });
    },
  });
};
