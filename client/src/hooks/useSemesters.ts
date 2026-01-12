import { useQuery } from '@tanstack/react-query';
import { semesterService } from '../services/api';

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

interface PaginatedSemestersResponse {
  data: any[];
  pagination: PaginationMeta;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

/**
 * Hook to fetch semesters with pagination and optional stats
 * Uses React Query for caching and deduplication
 */
export const useSemestersWithStats = (params: PaginationParams = {}) => {
  const { page = 1, limit = 10, includeStats = true } = params;

  return useQuery<PaginatedSemestersResponse>({
    queryKey: ['semesters', 'withStats', page, limit],
    queryFn: async () => {
      const queryParams = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        includeStats: includeStats.toString(),
      });

      const response = await fetch(`${API_BASE}/semesters?${queryParams}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('auth_token')}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) throw new Error('Failed to fetch semesters');
      return response.json();
    },
    staleTime: 1000 * 60 * 2, // 2 minutes - stats can change frequently
    refetchOnWindowFocus: false,
  });
};

/**
 * Hook to fetch ALL semesters (no pagination) - useful for dropdowns/selectors
 * Uses React Query for caching
 */
export const useAllSemesters = () => {
  return useQuery({
    queryKey: ['semesters', 'all'],
    queryFn: async () => {
      // limit=0 means no pagination, get all
      const response = await fetch(`${API_BASE}/semesters?limit=0`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('auth_token')}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) throw new Error('Failed to fetch semesters');
      const result = await response.json();
      return result.data || result; // Handle both paginated and non-paginated responses
    },
    staleTime: 1000 * 60 * 5, // 5 minutes for dropdown data
    refetchOnWindowFocus: false,
  });
};

/**
 * Hook to fetch stats for a single semester
 * Uses React Query for caching - good for on-demand stats loading
 */
export const useSemesterStats = (semesterId: string | undefined) => {
  return useQuery({
    queryKey: ['semester', semesterId, 'stats'],
    queryFn: async () => {
      if (!semesterId) return null;
      return semesterService.getStats(semesterId);
    },
    enabled: !!semesterId,
    staleTime: 1000 * 60 * 2, // 2 minutes
    refetchOnWindowFocus: false,
  });
};

