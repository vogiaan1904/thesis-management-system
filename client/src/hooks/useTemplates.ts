import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { templateService } from '../services/api';
import { TopicTemplateFormData } from '../types';

/**
 * Hook to fetch all topic templates
 * Caches results for 10 minutes (templates change less frequently)
 */
export function useTemplates(includeInactive = false) {
  return useQuery({
    queryKey: ['templates', includeInactive],
    queryFn: async () => {
      return await templateService.getAll(includeInactive);
    },
    staleTime: 10 * 60 * 1000, // 10 minutes - templates are more stable
    enabled: true,
  });
}

/**
 * Hook to fetch a single template by ID
 */
export function useTemplateById(id: string) {
  return useQuery({
    queryKey: ['template', id],
    queryFn: async () => {
      return await templateService.getById(id);
    },
    enabled: !!id,
  });
}

/**
 * Hook to create a new template
 * Invalidates template queries on success
 */
export function useCreateTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: TopicTemplateFormData) => {
      return await templateService.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templates'] });
    },
  });
}

/**
 * Hook to update an existing template
 * Invalidates template queries on success
 */
export function useUpdateTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<TopicTemplateFormData> }) => {
      return await templateService.update(id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templates'] });
    },
  });
}

/**
 * Hook to delete a template
 * Invalidates template queries on success
 */
export function useDeleteTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return await templateService.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templates'] });
    },
  });
}

/**
 * Hook to clone a template to a semester
 * Invalidates both template and topic queries on success
 */
export function useCloneTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      templateId,
      semesterId,
      maxStudents,
    }: {
      templateId: string;
      semesterId: string;
      maxStudents?: number;
    }) => {
      return await templateService.cloneToSemester(templateId, semesterId, maxStudents);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templates'] });
      queryClient.invalidateQueries({ queryKey: ['topics'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-topics'] });
    },
  });
}

