import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { applicationService } from '../services/api';

export function useAdminApplications(filters?: {
  periodId?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}) {
  return useQuery({
    queryKey: ['all-applications', filters],
    queryFn: () => applicationService.getAll(filters),
    enabled: !!filters?.periodId,
    placeholderData: keepPreviousData,
  });
}
