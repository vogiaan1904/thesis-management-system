import { useQuery } from '@tanstack/react-query';
import { adminPreThesisService } from '../services/api';

export function useAdminPreTheses(filters: {
  periodId?: string;
  instructorId?: string;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: string;
}) {
  return useQuery({
    queryKey: ['admin-pre-theses', filters],
    queryFn: () => adminPreThesisService.getAll(filters),
    enabled: !!filters.periodId,
  });
}

export function useAdminPreThesisStats(periodId?: string) {
  return useQuery({
    queryKey: ['admin-pre-thesis-stats', periodId],
    queryFn: () => adminPreThesisService.getStats(periodId!),
    enabled: !!periodId,
  });
}
