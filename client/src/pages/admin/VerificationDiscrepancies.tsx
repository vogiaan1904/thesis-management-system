import React, { useState } from 'react';
import { usePeriod } from '../../contexts/PeriodContext';
import {
  useVerificationDiscrepancies,
  useDiscrepancyStatistics,
  useResolveDiscrepancy,
  useIgnoreDiscrepancy,
} from '../../hooks/useVerificationDiscrepancies';
import type { CourseType, DiscrepancyStatus, DiscrepancyType } from '../../types/enrollment';

import CourseTypeSelector from '../../components/common/CourseTypeSelector';
import DiscrepancyStatistics from '../../components/admin/DiscrepancyStatistics';
import DiscrepancyFilters from '../../components/admin/DiscrepancyFilters';
import DiscrepancyCard from '../../components/admin/DiscrepancyCard';
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';

const PAGE_LIMIT = 10;

type StatFilterKey = 'total' | 'typeA' | 'typeB' | 'pending';

export default function VerificationDiscrepancies() {
  const { currentPeriod } = usePeriod();
  const [courseType, setCourseType] = useState<CourseType>('PRE_THESIS');
  const [statusFilter, setStatusFilter] = useState<DiscrepancyStatus | undefined>(undefined);
  const [typeFilter, setTypeFilter] = useState<DiscrepancyType | undefined>(undefined);
  const [activeStatFilter, setActiveStatFilter] = useState<StatFilterKey>('total');
  const [page, setPage] = useState(1);

  // Queries
  const { data: statistics } = useDiscrepancyStatistics(currentPeriod?.id);
  const { data: result, isLoading } = useVerificationDiscrepancies({
    periodId: currentPeriod?.id,
    courseType,
    status: statusFilter,
    discrepancyType: typeFilter,
    page,
    limit: PAGE_LIMIT,
  });

  const discrepancies = result?.data ?? [];
  const meta = result?.meta;

  // Mutations
  const resolveMutation = useResolveDiscrepancy();
  const ignoreMutation = useIgnoreDiscrepancy();

  const handleResolve = async (id: string, resolution: string) => {
    await resolveMutation.mutateAsync({ id, resolution });
  };

  const handleIgnore = async (id: string) => {
    await ignoreMutation.mutateAsync(id);
  };

  const handleStatFilterChange = (discrepancyType?: DiscrepancyType, status?: DiscrepancyStatus) => {
    setPage(1);
    if (discrepancyType === undefined && status === undefined) {
      setActiveStatFilter('total');
      setTypeFilter(undefined);
      setStatusFilter(undefined);
    } else if (discrepancyType === 'STUDENT_IN_EDUSOFT_NOT_TMS') {
      setActiveStatFilter('typeA');
      setTypeFilter('STUDENT_IN_EDUSOFT_NOT_TMS');
      setStatusFilter(undefined);
    } else if (discrepancyType === 'STUDENT_IN_TMS_NOT_EDUSOFT') {
      setActiveStatFilter('typeB');
      setTypeFilter('STUDENT_IN_TMS_NOT_EDUSOFT');
      setStatusFilter(undefined);
    } else if (status === 'PENDING') {
      setActiveStatFilter('pending');
      setStatusFilter('PENDING');
      setTypeFilter(undefined);
    }
  };

  const handleCourseTypeChange = (ct: CourseType) => {
    setCourseType(ct);
    setPage(1);
  };

  const handleStatusChange = (s: DiscrepancyStatus | undefined) => {
    setStatusFilter(s);
    setPage(1);
  };

  const handleTypeChange = (t: DiscrepancyType | undefined) => {
    setTypeFilter(t);
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Statistics Cards - CLICKABLE */}
      {statistics && (
        <DiscrepancyStatistics
          statistics={statistics}
          activeFilter={activeStatFilter}
          onFilterChange={handleStatFilterChange}
        />
      )}

      {/* Course Type Selector */}
      <CourseTypeSelector value={courseType} onChange={handleCourseTypeChange} />

      {/* Filters */}
      <DiscrepancyFilters
        status={statusFilter}
        discrepancyType={typeFilter}
        onStatusChange={handleStatusChange}
        onDiscrepancyTypeChange={handleTypeChange}
      />

      {/* Discrepancies List */}
      <div>
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-lg shadow-sm p-6">
                <div className="animate-pulse space-y-3">
                  <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                  <div className="h-4 bg-gray-200 rounded w-5/6"></div>
                </div>
              </div>
            ))}
          </div>
        ) : discrepancies.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <AlertTriangle className="h-12 w-12 text-gray-400 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-gray-600 text-sm">No discrepancies found.</p>
            <p className="text-gray-500 text-xs mt-1">
              {statusFilter || typeFilter
                ? 'Try adjusting your filters.'
                : 'All enrollments are properly verified.'}
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {discrepancies.map((discrepancy) => (
                <DiscrepancyCard
                  key={discrepancy.id}
                  discrepancy={discrepancy}
                  onResolve={handleResolve}
                  onIgnore={handleIgnore}
                  isResolving={resolveMutation.isPending}
                  isIgnoring={ignoreMutation.isPending}
                />
              ))}
            </div>

            {meta && meta.totalPages > 1 && (
              <div className="bg-white rounded-lg shadow-sm px-6 py-4 mt-4 flex items-center justify-between">
                <p className="text-xs text-gray-500">
                  Showing {(meta.page - 1) * meta.limit + 1}–{Math.min(meta.page * meta.limit, meta.total)} of {meta.total}
                </p>
                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => setPage((p) => p - 1)}
                    disabled={page <= 1}
                    className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                  <span className="text-xs text-gray-700 px-2">
                    {meta.page} / {meta.totalPages}
                  </span>
                  <button
                    onClick={() => setPage((p) => p + 1)}
                    disabled={page >= meta.totalPages}
                    className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
