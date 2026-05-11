import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { topicService } from '../services/api';

export function useAdminTopics(filters: {
  periodId?: string;
  topicType?: string;
  status?: string;
  instructorId?: string;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: string;
}) {
  return useQuery({
    queryKey: ['admin-topics', filters],
    queryFn: () => topicService.adminGetAll(filters),
    enabled: !!filters.periodId,
  });
}

export function useAdminTopicStats(periodId?: string) {
  return useQuery({
    queryKey: ['admin-topic-stats', periodId],
    queryFn: () => topicService.adminGetStats(periodId!),
    enabled: !!periodId,
  });
}

export function useAdminUpdateTopic() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Parameters<typeof topicService.adminUpdate>[1] }) =>
      topicService.adminUpdate(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-topics'] });
      queryClient.invalidateQueries({ queryKey: ['admin-topic-stats'] });
    },
  });
}

export function useAdminDeactivateTopic() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => topicService.adminDeactivate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-topics'] });
      queryClient.invalidateQueries({ queryKey: ['admin-topic-stats'] });
    },
  });
}

export function useAdminDeleteTopic() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => topicService.adminDelete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-topics'] });
      queryClient.invalidateQueries({ queryKey: ['admin-topic-stats'] });
    },
  });
}
