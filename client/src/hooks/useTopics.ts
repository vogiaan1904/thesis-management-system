import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { topicService } from '../services/api';
import { TopicFormData } from '../types';

/**
 * Hook to fetch all topics with optional filtering
 * Caches results for 5 minutes to reduce API calls
 */
export function useTopics(filters?: {
  semester?: string;
  semesterId?: string;
  topicType?: string;
  programType?: string;
  department?: string;
  search?: string;
  status?: string;
}) {
  return useQuery({
    queryKey: ['topics', filters],
    queryFn: async () => {
      const response = await topicService.getAll(filters);
      return response.data; // Extract data array from paginated response
    },
    enabled: true, // Always enabled, but will use cache if available
  });
}

/**
 * Hook to fetch topics for the current instructor
 */
export function useInstructorTopics(semesterId?: string) {
  return useQuery({
    queryKey: ['instructor-topics', semesterId],
    queryFn: async () => {
      return await topicService.getByInstructor(semesterId);
    },
    enabled: true,
  });
}

/**
 * Hook to fetch a single topic by ID
 */
export function useTopicById(id: string) {
  return useQuery({
    queryKey: ['topic', id],
    queryFn: async () => {
      return await topicService.getById(id);
    },
    enabled: !!id,
  });
}

/**
 * Hook to create a new topic
 * Invalidates topic queries on success
 */
export function useCreateTopic() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: TopicFormData) => {
      return await topicService.create(data);
    },
    onSuccess: () => {
      // Invalidate all topic queries to refetch fresh data
      queryClient.invalidateQueries({ queryKey: ['topics'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-topics'] });
    },
  });
}

/**
 * Hook to update an existing topic
 * Invalidates topic queries on success
 */
export function useUpdateTopic() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<TopicFormData> }) => {
      return await topicService.update(id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['topics'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-topics'] });
    },
  });
}

/**
 * Hook to delete a topic
 * Invalidates topic queries on success
 */
export function useDeleteTopic() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return await topicService.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['topics'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-topics'] });
    },
  });
}

