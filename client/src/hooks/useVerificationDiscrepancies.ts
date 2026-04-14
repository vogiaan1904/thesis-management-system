import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { verificationDiscrepancyService } from '../services/api';
import type { CourseType, DiscrepancyStatus, DiscrepancyType, DiscrepancyAction } from '../types/enrollment';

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
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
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
 * Resolve a discrepancy (simple resolve for Type A)
 */
export const useResolveDiscrepancy = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, resolution }: { id: string; resolution: string }) =>
      verificationDiscrepancyService.resolve(id, resolution),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verification-discrepancies'] });
      queryClient.invalidateQueries({ queryKey: ['discrepancy-statistics'] });
    },
  });
};

/**
 * Resolve a discrepancy with a specific action (Type B actions)
 */
export const useResolveDiscrepancyWithAction = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      action,
      resolution,
    }: {
      id: string;
      action: DiscrepancyAction;
      resolution: string;
    }) => verificationDiscrepancyService.resolveWithAction(id, action, resolution),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verification-discrepancies'] });
      queryClient.invalidateQueries({ queryKey: ['discrepancy-statistics'] });
      queryClient.invalidateQueries({ queryKey: ['all-applications'] });
      queryClient.invalidateQueries({ queryKey: ['thesis'] });
      queryClient.invalidateQueries({ queryKey: ['thesis-enrollment-stats'] });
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

/**
 * Bulk action on discrepancies (action-specific)
 */
export const useBulkDiscrepancyAction = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      ids,
      action,
      resolution,
    }: {
      ids: string[];
      action: DiscrepancyAction;
      resolution?: string;
    }) => verificationDiscrepancyService.bulkAction(ids, action, resolution),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verification-discrepancies'] });
      queryClient.invalidateQueries({ queryKey: ['discrepancy-statistics'] });
      queryClient.invalidateQueries({ queryKey: ['all-applications'] });
      queryClient.invalidateQueries({ queryKey: ['thesis'] });
      queryClient.invalidateQueries({ queryKey: ['thesis-enrollment-stats'] });
    },
  });
};
