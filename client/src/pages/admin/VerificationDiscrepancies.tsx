import { useState } from 'react';
import { usePeriod } from '../../contexts/PeriodContext';
import {
  useDiscrepancyStatistics,
  useIgnoreDiscrepancy,
  useResolveDiscrepancy,
  useVerificationDiscrepancies,
} from '../../hooks/useVerificationDiscrepancies';
import type { CourseType, DiscrepancyStatus, DiscrepancyType } from '../../types/enrollment';

import { AlertTriangle, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import DiscrepancyCard from '../../components/admin/DiscrepancyCard';
import DiscrepancyStatistics from '../../components/admin/DiscrepancyStatistics';
import CourseTypeSelector from '../../components/common/CourseTypeSelector';
import Dropdown from '../../components/common/Dropdown';

const PAGE_LIMIT = 10;

type StatFilterKey = 'total' | 'typeA' | 'typeB' | 'pending';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'IGNORED', label: 'Ignored' },
];

const TYPE_OPTIONS = [
  { value: '', label: 'All Types' },
  { value: 'STUDENT_IN_EDUSOFT_NOT_TMS', label: 'In EDUSoft, Not TMS' },
  { value: 'STUDENT_IN_TMS_NOT_EDUSOFT', label: 'In TMS, Not EDUSoft' },
];

export default function VerificationDiscrepancies() {
  const { currentPeriod } = usePeriod();
  const [courseType, setCourseType] = useState<CourseType>('PRE_THESIS');
  const [statusFilter, setStatusFilter] = useState<DiscrepancyStatus | undefined>(undefined);
  const [typeFilter, setTypeFilter] = useState<DiscrepancyType | undefined>(undefined);
  const [search, setSearch] = useState('');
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

  const allDiscrepancies = result?.data ?? [];
  const meta = result?.meta;

  // Client-side search filter
  const discrepancies = search.trim()
    ? allDiscrepancies.filter((d) => {
        const q = search.toLowerCase();
        return d.studentId.toLowerCase().includes(q) || d.studentName.toLowerCase().includes(q);
      })
    : allDiscrepancies;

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

  const hasActiveFilters = !!(statusFilter || typeFilter || search);

  const handleClearAll = () => {
    setStatusFilter(undefined);
    setTypeFilter(undefined);
    setSearch('');
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Statistics Cards */}
      {statistics && (
        <DiscrepancyStatistics
          statistics={statistics}
          activeFilter={activeStatFilter}
          onFilterChange={handleStatFilterChange}
        />
      )}

      {/* Tabs + Filter bar in one card */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-4 pt-3">
          <CourseTypeSelector value={courseType} onChange={handleCourseTypeChange} />
        </div>
        <div className="px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
              <input
                type="text"
                placeholder="Search by student ID or name..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              />
            </div>
            <Dropdown
              options={STATUS_OPTIONS}
              value={statusFilter ?? ''}
              onChange={(v) => { setStatusFilter((v as DiscrepancyStatus) || undefined); setPage(1); }}
              placeholder="All Statuses"
              minWidth="140px"
            />
            <Dropdown
              options={TYPE_OPTIONS}
              value={typeFilter ?? ''}
              onChange={(v) => { setTypeFilter((v as DiscrepancyType) || undefined); setPage(1); }}
              placeholder="All Types"
              minWidth="180px"
            />
            {hasActiveFilters && (
              <button
                onClick={handleClearAll}
                className="flex items-center space-x-1 text-xs text-gray-500 hover:text-[#7C2946] px-2 py-2 rounded-md hover:bg-gray-50 transition-colors"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Discrepancies List */}
      <div>
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-lg shadow-sm px-4 py-3">
                <div className="animate-pulse space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-1/3"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                </div>
              </div>
            ))}
          </div>
        ) : discrepancies.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <AlertTriangle className="h-12 w-12 text-gray-400 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-gray-600 text-sm">No discrepancies found.</p>
            <p className="text-gray-500 text-xs mt-1">
              {statusFilter || typeFilter || search
                ? 'Try adjusting your filters.'
                : 'All enrollments are properly verified.'}
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-2">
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

            {meta && meta.totalPages > 1 && !search && (
              <div className="bg-white rounded-lg shadow-sm px-4 py-3 mt-4 flex items-center justify-between">
                <p className="text-sm text-gray-600">
                  Showing{' '}
                  <span className="font-medium text-gray-900">{(meta.page - 1) * meta.limit + 1}</span>
                  {' '}to{' '}
                  <span className="font-medium text-gray-900">{Math.min(meta.page * meta.limit, meta.total)}</span>
                  {' '}of{' '}
                  <span className="font-medium text-gray-900">{meta.total}</span>
                  {' '}discrepancies
                </p>
                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => setPage((p) => p - 1)}
                    disabled={page <= 1}
                    className="p-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4 text-gray-600" strokeWidth={1.5} />
                  </button>
                  <div className="flex items-center space-x-1">
                    {Array.from({ length: meta.totalPages }, (_, i) => i + 1)
                      .filter((p) => p === 1 || p === meta.totalPages || Math.abs(p - page) <= 1)
                      .map((p, idx, arr) => {
                        const prev = arr[idx - 1];
                        return (
                          <span key={p} className="flex items-center">
                            {prev && p - prev > 1 && <span className="px-1.5 text-gray-400 text-sm">...</span>}
                            <button
                              onClick={() => setPage(p)}
                              className={`min-w-[32px] px-2.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                                page === p
                                  ? 'bg-[#7C2946] text-white'
                                  : 'bg-white border border-gray-300 hover:bg-gray-50 text-gray-700'
                              }`}
                            >
                              {p}
                            </button>
                          </span>
                        );
                      })}
                  </div>
                  <button
                    onClick={() => setPage((p) => p + 1)}
                    disabled={page >= meta.totalPages}
                    className="p-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight className="h-4 w-4 text-gray-600" strokeWidth={1.5} />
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
