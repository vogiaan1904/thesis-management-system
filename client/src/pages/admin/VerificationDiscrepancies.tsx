import React, { useState } from 'react';
import { usePeriod } from '../../contexts/PeriodContext';
import {
  useVerificationDiscrepancies,
  useDiscrepancyStatistics,
  useResolveDiscrepancy,
  useIgnoreDiscrepancy,
} from '../../hooks/useVerificationDiscrepancies';
import type { CourseType, DiscrepancyStatus, DiscrepancyType } from '../../types/enrollment';
import SemesterSelector from '../../components/common/SemesterSelector';
import CourseTypeSelector from '../../components/common/CourseTypeSelector';
import DiscrepancyStatistics from '../../components/admin/DiscrepancyStatistics';
import DiscrepancyFilters from '../../components/admin/DiscrepancyFilters';
import DiscrepancyCard from '../../components/admin/DiscrepancyCard';
import { AlertTriangle } from 'lucide-react';

type StatFilterKey = 'total' | 'typeA' | 'typeB' | 'pending';

export default function VerificationDiscrepancies() {
  const { currentPeriod } = usePeriod();
  const [courseType, setCourseType] = useState<CourseType>('PRE_THESIS');
  const [statusFilter, setStatusFilter] = useState<DiscrepancyStatus | undefined>(undefined);
  const [typeFilter, setTypeFilter] = useState<DiscrepancyType | undefined>(undefined);
  const [activeStatFilter, setActiveStatFilter] = useState<StatFilterKey>('total');

  // Queries
  const { data: statistics } = useDiscrepancyStatistics(currentPeriod?.id);
  const { data: discrepancies = [], isLoading } = useVerificationDiscrepancies({
    periodId: currentPeriod?.id,
    courseType,
    status: statusFilter,
    discrepancyType: typeFilter,
  });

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
    // Determine which filter key was clicked based on the combination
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Semester Selector */}
      <div className="mb-6">
        <SemesterSelector />
      </div>

      {/* Statistics Cards - CLICKABLE */}
      {statistics && (
        <div className="mb-6">
          <DiscrepancyStatistics
            statistics={statistics}
            activeFilter={activeStatFilter}
            onFilterChange={handleStatFilterChange}
          />
        </div>
      )}

      {/* Course Type Selector */}
      <div className="mb-6">
        <CourseTypeSelector value={courseType} onChange={setCourseType} />
      </div>

      {/* Filters */}
      <div className="mb-6">
        <DiscrepancyFilters
          status={statusFilter}
          discrepancyType={typeFilter}
          onStatusChange={setStatusFilter}
          onDiscrepancyTypeChange={setTypeFilter}
        />
      </div>

      {/* Discrepancies List */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Discrepancies</h2>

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
        )}
      </div>
    </div>
  );
}
