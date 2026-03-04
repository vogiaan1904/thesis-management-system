import React, { useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { usePeriod } from '../../contexts/PeriodContext';
import {
  useCourseEnrollmentBatches,
  useCourseEnrollments,
  useUploadCourseEnrollmentExcel,
  useReprocessBatch,
} from '../../hooks/useCourseEnrollments';
import { useEnrollmentSocket, BatchCompleteEvent } from '../../hooks/useEnrollmentSocket';
import type { CourseType } from '../../types/enrollment';
import toast from 'react-hot-toast';

import CourseTypeSelector from '../../components/common/CourseTypeSelector';
import FileUploadZone from '../../components/admin/FileUploadZone';
import EnrollmentBatchTable from '../../components/admin/EnrollmentBatchTable';
import EnrollmentsTable from '../../components/admin/EnrollmentsTable';
import { Info } from 'lucide-react';

const PAGE_LIMIT = 20;

export default function CourseEnrollments() {
  const { currentPeriod } = usePeriod();
  const queryClient = useQueryClient();
  const [courseType, setCourseType] = useState<CourseType>('PRE_THESIS');
  const [enrollmentPage, setEnrollmentPage] = useState(1);

  const handleBatchComplete = useCallback((data: BatchCompleteEvent) => {
    if (data.status === 'COMPLETED') {
      toast.success(
        `Verification completed! ${data.totalStudents} student${data.totalStudents !== 1 ? 's' : ''} processed.`,
        { duration: 5000 },
      );
    } else {
      toast.error('Verification failed. Please check the file and try again.', { duration: 5000 });
    }
    queryClient.invalidateQueries({ queryKey: ['enrollment-batches'] });
    queryClient.invalidateQueries({ queryKey: ['course-enrollments'] });
    queryClient.invalidateQueries({ queryKey: ['verification-discrepancies'] });
  }, [queryClient]);

  useEnrollmentSocket(handleBatchComplete);

  // Queries
  const { data: batches = [], isLoading: batchesLoading } = useCourseEnrollmentBatches(
    currentPeriod?.id,
    courseType
  );
  const { data: enrollmentsData, isLoading: enrollmentsLoading } = useCourseEnrollments(
    currentPeriod?.id,
    courseType,
    undefined,
    enrollmentPage,
    PAGE_LIMIT,
  );

  // Mutations
  const uploadMutation = useUploadCourseEnrollmentExcel();
  const reprocessMutation = useReprocessBatch();

  const handleFileUpload = async (file: File) => {
    if (!currentPeriod?.id) {
      return;
    }

    await uploadMutation.mutateAsync({
      periodId: currentPeriod.id,
      courseType,
      file,
    });
  };

  const handleReprocess = async (batchId: string) => {
    await reprocessMutation.mutateAsync(batchId);
  };

  const handleCourseTypeChange = (ct: CourseType) => {
    setCourseType(ct);
    setEnrollmentPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Info Banner */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
        <div className="flex items-start space-x-3">
          <Info className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" strokeWidth={1.5} />
          <div className="text-sm text-amber-800">
            <p className="font-medium mb-1">Course Enrollment Tracking</p>
            <ul className="list-disc list-inside space-y-1 text-xs">
              <li>Upload Excel files exported from EDUSoft to track course enrollments</li>
              <li><strong>PRE_THESIS</strong>: Verifies Pre-Thesis Applications against pre-thesis course enrollment</li>
              <li><strong>THESIS</strong>: Verifies Thesis Enrollments against thesis course enrollment</li>
              <li>
                Any discrepancies will be flagged for review in the Verification Discrepancies
                page
              </li>
              <li>You can reprocess batches if needed to re-run verification</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Course Type Selector */}
      <CourseTypeSelector value={courseType} onChange={handleCourseTypeChange} />

      {/* File Upload */}
      <FileUploadZone
        onUpload={handleFileUpload}
        isUploading={uploadMutation.isPending}
        accept=".xlsx,.xls"
        maxSizeMB={10}
      />

      {/* Batch History */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Upload History</h2>
        {batchesLoading ? (
          <div className="bg-white rounded-lg shadow-sm p-8">
            <div className="animate-pulse space-y-4">
              <div className="h-4 bg-gray-200 rounded w-3/4"></div>
              <div className="h-4 bg-gray-200 rounded w-1/2"></div>
              <div className="h-4 bg-gray-200 rounded w-5/6"></div>
            </div>
          </div>
        ) : (
          <EnrollmentBatchTable
            batches={batches}
            onReprocess={handleReprocess}
            isReprocessing={reprocessMutation.isPending}
          />
        )}
      </div>

      {/* Current Enrollments */}
      <div className="mt-2">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Current Enrollments</h2>
        {enrollmentsLoading ? (
          <div className="bg-white rounded-lg shadow-sm p-8">
            <div className="animate-pulse space-y-4">
              <div className="h-4 bg-gray-200 rounded w-3/4"></div>
              <div className="h-4 bg-gray-200 rounded w-1/2"></div>
              <div className="h-4 bg-gray-200 rounded w-5/6"></div>
            </div>
          </div>
        ) : enrollmentsData ? (
          <EnrollmentsTable
            data={enrollmentsData}
            page={enrollmentPage}
            onPageChange={setEnrollmentPage}
          />
        ) : null}
      </div>
    </div>
  );
}
