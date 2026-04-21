import { useQuery } from '@tanstack/react-query';
import { periodService } from '../services/api';
import type { Period, PeriodStats } from '../types';

interface PaginationParams {
  page?: number;
  limit?: number;
  includeStats?: boolean;
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

interface PaginatedPeriodsResponse {
  data: any[];
  pagination: PaginationMeta;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

/**
 * Hook to fetch periods with pagination and optional stats
 * Uses React Query for caching and deduplication
 */
export const usePeriodsWithStats = (params: PaginationParams = {}) => {
  const { page = 1, limit = 10, includeStats = true } = params;

  return useQuery<PaginatedPeriodsResponse>({
    queryKey: ['periods', 'withStats', page, limit],
    queryFn: async () => {
      const queryParams = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        includeStats: includeStats.toString(),
      });

      const response = await fetch(`${API_BASE}/periods?${queryParams}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('auth_token')}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) throw new Error('Failed to fetch periods');
      return response.json();
    },
    staleTime: 1000 * 60 * 2, // 2 minutes - stats can change frequently
    refetchOnWindowFocus: false,
  });
};

/**
 * Hook to fetch ALL periods (no pagination) - useful for dropdowns/selectors
 * Uses React Query for caching
 */
export const useAllPeriods = () => {
  return useQuery({
    queryKey: ['periods', 'all'],
    queryFn: async () => {
      // limit=0 means no pagination, get all
      const response = await fetch(`${API_BASE}/periods?limit=0`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('auth_token')}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) throw new Error('Failed to fetch periods');
      const result = await response.json();
      return result.data || result; // Handle both paginated and non-paginated responses
    },
    staleTime: 1000 * 60 * 5, // 5 minutes for dropdown data
    refetchOnWindowFocus: false,
  });
};

/**
 * Hook to fetch stats for a single period
 * Uses React Query for caching - good for on-demand stats loading
 */
export const usePeriodStats = (periodId: string | undefined) => {
  return useQuery<{ period: Period; stats: PeriodStats } | null>({
    queryKey: ['period', periodId, 'stats'],
    queryFn: async () => {
      if (!periodId) return null;
      return periodService.getStats(periodId);
    },
    enabled: !!periodId,
    staleTime: 1000 * 60 * 2, // 2 minutes
    refetchOnWindowFocus: false,
  });
};

