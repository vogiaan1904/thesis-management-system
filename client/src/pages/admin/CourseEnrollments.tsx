import React, { useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { usePeriod } from '../../contexts/PeriodContext';
import {
  useCourseEnrollmentBatches,
  useCourseEnrollments,
  useUploadCourseEnrollmentExcel,
} from '../../hooks/useCourseEnrollments';
import { useEnrollmentSocket, BatchCompleteEvent } from '../../hooks/useEnrollmentSocket';
import type { CourseType } from '../../types/enrollment';
import toast from 'react-hot-toast';

import CourseTypeSelector from '../../components/common/CourseTypeSelector';
import FileUploadZone from '../../components/admin/FileUploadZone';
import EnrollmentBatchTable from '../../components/admin/EnrollmentBatchTable';
import EnrollmentsTable from '../../components/admin/EnrollmentsTable';
import { Info } from 'lucide-react';

const BATCH_PAGE_LIMIT = 10;
const ENROLLMENT_PAGE_LIMIT = 20;

export default function CourseEnrollments() {
  const { currentPeriod } = usePeriod();
  const queryClient = useQueryClient();
  const [courseType, setCourseType] = useState<CourseType>('PRE_THESIS');
  const [batchPage, setBatchPage] = useState(1);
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
  const { data: batchesData, isLoading: batchesLoading } = useCourseEnrollmentBatches(
    currentPeriod?.id,
    courseType,
    batchPage,
    BATCH_PAGE_LIMIT,
  );
  const { data: enrollmentsData, isLoading: enrollmentsLoading } = useCourseEnrollments(
    currentPeriod?.id,
    courseType,
    undefined,
    enrollmentPage,
    ENROLLMENT_PAGE_LIMIT,
  );

  // Mutations
  const uploadMutation = useUploadCourseEnrollmentExcel();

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

  const handleCourseTypeChange = (ct: CourseType) => {
    setCourseType(ct);
    setBatchPage(1);
    setEnrollmentPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Info Banner */}
      <div className="rounded-lg border border-gray-200 overflow-hidden">
        <div className="px-4 py-2 bg-gray-50 border-b border-gray-100 flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Course Enrollment Tracking</p>
        </div>
        <div className="px-4 py-3 text-sm text-gray-600 space-y-1">
          <p>Upload Excel files exported from EDUSoft to track course enrollments.</p>
          <div className="flex items-center gap-4 text-xs text-gray-500">
            <span><span className="font-medium text-gray-700">Pre-Thesis</span> — verifies applications against course enrollment</span>
            <span className="text-gray-300">|</span>
            <span><span className="font-medium text-gray-700">Thesis</span> — verifies thesis enrollments against course enrollment</span>
          </div>
        </div>
      </div>

      {/* Course Type Tabs + Upload + Batch History */}
      <div className="bg-white rounded-lg shadow-sm">
        {/* Tab bar */}
        <div className="px-4 pt-3">
          <CourseTypeSelector value={courseType} onChange={handleCourseTypeChange} />
        </div>

        {/* Content below tabs */}
        <div className="grid grid-cols-5 gap-4 p-4 items-stretch">
          {/* Upload Zone */}
          <div className="col-span-2 flex min-w-0">
            <FileUploadZone
              onUpload={handleFileUpload}
              isUploading={uploadMutation.isPending}
              accept=".xlsx,.xls"
              maxSizeMB={10}
            />
          </div>

          {/* Batch History */}
          <div className="col-span-3 flex flex-col">
            <div className="flex flex-col flex-1">
              <h2 className="text-sm font-medium text-gray-900 mb-3">Upload History</h2>
              {batchesLoading ? (
                <div className="animate-pulse space-y-3 py-2">
                  <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                  <div className="h-4 bg-gray-200 rounded w-5/6"></div>
                </div>
              ) : batchesData ? (
                <EnrollmentBatchTable
                  data={batchesData}
                  page={batchPage}
                  onPageChange={setBatchPage}
                />
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Current Enrollments */}
      <div>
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
