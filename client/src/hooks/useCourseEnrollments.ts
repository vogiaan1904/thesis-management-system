import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { courseEnrollmentService } from '../services/api';
import type { CourseType } from '../types/enrollment';

/**
 * Fetch course enrollment batches with optional filters and pagination
 */
export const useCourseEnrollmentBatches = (
  periodId?: string,
  courseType?: CourseType,
  page = 1,
  limit = 10,
) => {
  return useQuery({
    queryKey: ['enrollment-batches', periodId, courseType, page, limit],
    queryFn: () => courseEnrollmentService.getBatches(periodId, courseType, page, limit),
    enabled: !!periodId,
  });
};

/**
 * Fetch course enrollments with optional filters and pagination
 */
export const useCourseEnrollments = (
  periodId?: string,
  courseType?: CourseType,
  batchId?: string,
  page = 1,
  limit = 20,
) => {
  return useQuery({
    queryKey: ['course-enrollments', periodId, courseType, batchId, page, limit],
    queryFn: () => courseEnrollmentService.getEnrollments(periodId, courseType, batchId, page, limit),
    enabled: !!periodId,
  });
};

/**
 * Upload Excel file for course enrollment
 */
export const useUploadCourseEnrollmentExcel = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      periodId,
      courseType,
      file,
    }: {
      periodId: string;
      courseType: CourseType;
      file: File;
    }) => courseEnrollmentService.uploadExcel(periodId, courseType, file),
    onSuccess: () => {
      // Invalidate all enrollment-related queries
      queryClient.invalidateQueries({ queryKey: ['enrollment-batches'] });
      queryClient.invalidateQueries({ queryKey: ['course-enrollments'] });
      queryClient.invalidateQueries({ queryKey: ['verification-discrepancies'] });
    },
  });
};

/**
 * Manually update credits for a CourseEnrollment and re-trigger verification
 */
export const useUpdateEnrollmentCredits = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ enrollmentId, credits }: { enrollmentId: string; credits: number }) =>
      courseEnrollmentService.updateCredits(enrollmentId, credits),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['course-enrollments'] });
      queryClient.invalidateQueries({ queryKey: ['thesis-enrollments'] });
      queryClient.invalidateQueries({ queryKey: ['all-applications'] });
      queryClient.invalidateQueries({ queryKey: ['verification-discrepancies'] });
    },
  });
};
