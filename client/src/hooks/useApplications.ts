import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { applicationService } from '../services/api';
import { ApplicationFormData, RegistrationStatus } from '../types';

/**
 * Hook to fetch applications for the current student
 * Caches results for 5 minutes
 */
export function useMyApplications(semesterId?: string) {
  return useQuery({
    queryKey: ['my-applications', semesterId],
    queryFn: async () => {
      return await applicationService.getByStudent(semesterId);
    },
    enabled: true,
  });
}

/**
 * Hook to fetch all applications (admin/department view)
 */
export function useAllApplications(filters?: {
  status?: string;
  topicId?: string;
  semesterId?: string;
}) {
  return useQuery({
    queryKey: ['all-applications', filters],
    queryFn: async () => {
      const response = await applicationService.getAll(filters);
      return response.data; // Extract data array from paginated response
    },
    enabled: true,
  });
}

/**
 * Hook to fetch pending review applications for instructor
 */
export function usePendingReviews() {
  return useQuery({
    queryKey: ['pending-reviews'],
    queryFn: async () => {
      return await applicationService.getPendingReviews();
    },
    enabled: true,
  });
}

/**
 * Hook to fetch instructor's students
 */
export function useMyStudents() {
  return useQuery({
    queryKey: ['my-students'],
    queryFn: async () => {
      return await applicationService.getMyStudents();
    },
    enabled: true,
  });
}

/**
 * Hook to create a new application
 * Invalidates application queries on success
 */
export function useCreateApplication() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ApplicationFormData) => {
      return await applicationService.create(data);
    },
    onSuccess: () => {
      // Invalidate application queries and topics (to update available slots)
      queryClient.invalidateQueries({ queryKey: ['my-applications'] });
      queryClient.invalidateQueries({ queryKey: ['topics'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-topics'] });
    },
  });
}

/**
 * Hook to update application status (instructor review)
 * Invalidates application queries on success
 */
export function useUpdateApplicationStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      registrationId,
      status,
      comment,
    }: {
      registrationId: string;
      status: RegistrationStatus;
      comment?: string;
    }) => {
      return await applicationService.updateStatus(registrationId, status, comment);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-applications'] });
      queryClient.invalidateQueries({ queryKey: ['all-applications'] });
      queryClient.invalidateQueries({ queryKey: ['pending-reviews'] });
      queryClient.invalidateQueries({ queryKey: ['my-students'] });
      queryClient.invalidateQueries({ queryKey: ['topics'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-topics'] });
    },
  });
}

/**
 * Hook to delete an application
 * Invalidates application queries on success
 */
export function useDeleteApplication() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return await applicationService.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-applications'] });
      queryClient.invalidateQueries({ queryKey: ['all-applications'] });
      queryClient.invalidateQueries({ queryKey: ['topics'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-topics'] });
    },
  });
}

