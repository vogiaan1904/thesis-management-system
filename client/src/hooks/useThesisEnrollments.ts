import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { thesisEnrollmentService } from '../services/api';
import type { ThesisEnrollmentFilters, ThesisEnrollmentStatus } from '../types';

/**
 * Fetch all thesis enrollments with optional filters
 */
export function useThesisEnrollments(filters?: ThesisEnrollmentFilters) {
  return useQuery({
    queryKey: ['thesis-enrollments', filters],
    queryFn: async () => {
      const response = await thesisEnrollmentService.getAll(filters);
      return response.data;
    },
    enabled: !!filters?.periodId,
    placeholderData: keepPreviousData,
  });
}

/**
 * Fetch thesis enrollment stats for a period
 */
export function useThesisEnrollmentStats(periodId?: string) {
  return useQuery({
    queryKey: ['thesis-enrollments', 'stats', periodId],
    queryFn: () => thesisEnrollmentService.getStats(periodId!),
    enabled: !!periodId,
    staleTime: 30_000,
  });
}

/**
 * Fetch thesis enrollments for a specific thesis
 */
export function useThesisEnrollmentsByThesis(thesisId?: string) {
  return useQuery({
    queryKey: ['thesis-enrollments', 'thesis', thesisId],
    queryFn: async () => {
      return await thesisEnrollmentService.getByThesis(thesisId!);
    },
    enabled: !!thesisId,
  });
}

/**
 * Mutation hook to verify a thesis enrollment
 */
export function useVerifyThesisEnrollment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      status,
      creditsVerified,
      comment,
    }: {
      id: string;
      status: ThesisEnrollmentStatus;
      creditsVerified?: number;
      comment?: string;
    }) => {
      return await thesisEnrollmentService.verify(id, {
        status,
        creditsVerified,
        adminComment: comment,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['thesis-enrollments'] });
    },
  });
}

/**
 * Mutation hook to revoke a thesis enrollment
 */
export function useRevokeThesisEnrollment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, comment }: { id: string; comment?: string }) => {
      return await thesisEnrollmentService.revoke(id, comment);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['thesis-enrollments'] });
    },
  });
}

/**
 * Mutation hook to bulk revoke thesis enrollments
 */
export function useBulkRevokeThesisEnrollments() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ ids, comment }: { ids: string[]; comment?: string }) => {
      return await thesisEnrollmentService.bulkRevoke(ids, comment);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['thesis-enrollments'] });
    },
  });
}
