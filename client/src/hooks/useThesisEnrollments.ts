import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
    enabled: !!filters?.periodId, // Only fetch when periodId is provided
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
 * Fetch thesis enrollment statistics for a period
 */
export function useThesisEnrollmentStats(periodId?: string) {
  return useQuery({
    queryKey: ['thesis-enrollment-stats', periodId],
    queryFn: async () => {
      return await thesisEnrollmentService.getStats(periodId!);
    },
    enabled: !!periodId,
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
        comment,
      });
    },
    onSuccess: () => {
      // Invalidate thesis enrollment queries
      queryClient.invalidateQueries({ queryKey: ['thesis-enrollments'] });
      queryClient.invalidateQueries({ queryKey: ['thesis-enrollment-stats'] });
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
      // Invalidate thesis enrollment queries
      queryClient.invalidateQueries({ queryKey: ['thesis-enrollments'] });
      queryClient.invalidateQueries({ queryKey: ['thesis-enrollment-stats'] });
    },
  });
}
