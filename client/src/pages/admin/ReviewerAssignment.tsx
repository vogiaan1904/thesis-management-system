import { useState, useEffect, useMemo } from 'react';
import { Thesis, ThesisStatus } from '../../types';
import ThesisStatusBadge from '../../components/thesis/ThesisStatusBadge';
import ConfirmModal from '../../components/common/ConfirmModal';
import SortableTableHeader from '../../components/common/SortableTableHeader';
import TablePagination from '../../components/common/TablePagination';
import Dropdown from '../../components/common/Dropdown';
import PageHeader from '../../components/common/PageHeader';
import AssignReviewerModal from '../../components/admin/AssignReviewerModal';
import { usePeriod } from '../../contexts/PeriodContext';
import { Search, X, UserPlus, Users } from 'lucide-react';
import { useAllTheses, useThesisStats } from '../../hooks';
import { useReviewerWorkload, useRemoveReviewer } from '../../hooks/useThesisReviewers';
import { useTableState } from '../../hooks/useTableState';

const PAGE_LIMIT = 20;

const FILTER_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'SUBMITTED', label: 'Unassigned' },
  { value: 'PHASE1_GRADING', label: 'Assigned' },
];

interface StatCard {
  key: string;
  label: string;
  badgeClass: string;
  filterValue: string;
}

const STAT_CARDS: StatCard[] = [
  { key: 'total', label: 'Total', badgeClass: 'bg-gray-100 text-gray-700', filterValue: '' },
  { key: 'submitted', label: 'Unassigned', badgeClass: 'bg-amber-100 text-amber-700', filterValue: 'SUBMITTED' },
  { key: 'phase1Grading', label: 'Assigned', badgeClass: 'bg-emerald-100 text-emerald-700', filterValue: 'PHASE1_GRADING' },
];

export default function ReviewerAssignment() {
  const { currentPeriod } = usePeriod();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [assignModalThesis, setAssignModalThesis] = useState<Thesis | null>(null);
  const [removeThesisId, setRemoveThesisId] = useState<string | null>(null);

  const table = useTableState({ defaultSortBy: 'createdAt', defaultSortOrder: 'desc' });

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 500);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    table.onPageChange(1);
  }, [search, statusFilter]);

  // Determine API status filter: show SUBMITTED + PHASE1_GRADING when "All"
  const apiStatus = statusFilter as ThesisStatus | undefined || undefined;

  const { data: statsData } = useThesisStats(currentPeriod?.id || '');
  const { data: workloadData } = useReviewerWorkload(currentPeriod?.id);
  const removeMutation = useRemoveReviewer();

  // When "All" is selected, we need to fetch without status filter and filter client-side
  // to only show SUBMITTED + PHASE1_GRADING. When a specific filter is set, use it directly.
  const { data: thesesData, isLoading } = useAllTheses({
    periodId: currentPeriod?.id,
    status: apiStatus,
    search: search || undefined,
    page: table.page,
    limit: PAGE_LIMIT,
    sortBy: table.sortBy,
    sortOrder: table.sortOrder,
  });

  const theses = useMemo(() => {
    const data = thesesData?.data || [];
    if (!statusFilter) {
      // When "All", filter to only relevant statuses client-side
      return data.filter((t) => t.status === 'SUBMITTED' || t.status === 'PHASE1_GRADING');
    }
    return data;
  }, [thesesData, statusFilter]);

  const totalPages = thesesData?.meta?.totalPages || 0;

  // Compute stat counts from thesis stats
  const submittedCount = statsData?.submitted ?? 0;
  const phase1Count = statsData?.phase1Grading ?? 0;
  const statCounts: Record<string, number> = {
    total: submittedCount + phase1Count,
    submitted: submittedCount,
    phase1Grading: phase1Count,
  };

  const handleRemoveReviewer = async () => {
    if (!removeThesisId) return;
    try {
      await removeMutation.mutateAsync(removeThesisId);
      setRemoveThesisId(null);
    } catch {
      // Error toast handled by interceptor
    }
  };

  const hasFilters = searchInput || statusFilter;

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setStatusFilter('');
    table.resetAll();
  };

  // Total workload across all reviewers
  const totalWorkload = workloadData?.reduce((sum, w) => sum + w.thesisCount, 0) || 0;
  const maxWorkload = workloadData?.reduce((max, w) => Math.max(max, w.thesisCount), 0) || 0;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reviewer Assignment"
        infoTitle="Reviewer Assignment"
        infoContent={
          <div className="space-y-4">
            <p className="text-xs text-gray-500">
              Assign reviewers to submitted theses for Phase 1 grading. Each thesis needs one reviewer who will independently evaluate it alongside the supervisor.
            </p>
            <div>
              <p className="text-xs font-semibold text-gray-900 mb-1.5">How it works</p>
              <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
                <li>Only SUBMITTED theses can have a reviewer assigned</li>
                <li>Assigning a reviewer auto-transitions thesis to Phase 1 Grading</li>
                <li>Reviewer cannot be the same person as the thesis supervisor</li>
                <li>Suggestions are ranked by domain match and current workload</li>
                <li>Removing a reviewer reverts thesis back to Submitted</li>
                <li>Cannot remove reviewer if PB grade already exists</li>
              </ul>
            </div>
            {workloadData && workloadData.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-gray-900 mb-1.5">Reviewer Workload</p>
                <div className="space-y-1.5">
                  {workloadData.map((w) => (
                    <div key={w.reviewer.id} className="flex items-center justify-between text-xs">
                      <span className="text-gray-600 truncate">{w.reviewer.fullName}</span>
                      <span className="text-gray-900 font-medium tabular-nums">{w.thesisCount}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        }
      />

      {/* Stat Cards */}
      <div className="flex flex-wrap gap-3">
        {STAT_CARDS.map((card) => {
          const count = statCounts[card.key] ?? 0;
          const isActive = statusFilter === card.filterValue;
          return (
            <button
              key={card.key}
              onClick={() => {
                setStatusFilter(isActive ? '' : card.filterValue);
              }}
              className={`min-w-[10rem] rounded-lg shadow-sm p-4 text-left transition-all hover:shadow-md bg-white border-2 ${
                isActive ? 'border-[#7C2946]/30 shadow-md' : 'border-transparent hover:bg-gray-50'
              }`}
            >
              <span className={`inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap ${card.badgeClass}`}>
                {card.label}
              </span>
              <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">
                {count}
              </div>
            </button>
          );
        })}
        {/* Workload summary card */}
        <div className="min-w-[10rem] rounded-lg shadow-sm p-4 text-left bg-white border-2 border-transparent">
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-blue-100 text-blue-700">
            Reviewers
          </span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">
            {workloadData?.length || 0}
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            {totalWorkload} assigned · max {maxWorkload}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-lg shadow-sm px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search by student name or thesis title..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
            />
          </div>
          <Dropdown
            options={FILTER_OPTIONS}
            value={statusFilter}
            onChange={(val) => setStatusFilter(val)}
            placeholder="All"
            minWidth="160px"
          />
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center space-x-1 text-xs text-gray-500 hover:text-[#7C2946] px-2 py-2 rounded-md hover:bg-gray-50 transition-colors"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
        </div>
      ) : theses.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <Users className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm text-gray-600">No theses awaiting reviewer assignment.</p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <SortableTableHeader
                    label="Students"
                    field="student1.fullName"
                    currentSortBy={table.sortBy}
                    currentSortOrder={table.sortOrder}
                    onSort={table.onSort}
                    className="px-4 py-3"
                  />
                  <SortableTableHeader
                    label="Thesis Title"
                    field="thesisTitle"
                    currentSortBy={table.sortBy}
                    currentSortOrder={table.sortOrder}
                    onSort={table.onSort}
                    className="px-4 py-3"
                  />
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Supervisor
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Reviewer
                  </th>
                  <SortableTableHeader
                    label="Status"
                    field="status"
                    currentSortBy={table.sortBy}
                    currentSortOrder={table.sortOrder}
                    onSort={table.onSort}
                    className="px-4 py-3"
                  />
                  <th className="px-4 py-3 w-40" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {theses.map((thesis) => (
                  <tr key={thesis.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="text-sm font-medium text-gray-900">
                        {thesis.student1Name}
                      </div>
                      <div className="text-xs text-gray-500">
                        {thesis.student1UserId}
                      </div>
                      {thesis.student2Name && (
                        <>
                          <div className="text-sm font-medium text-gray-900 mt-1">
                            {thesis.student2Name}
                          </div>
                          <div className="text-xs text-gray-500">
                            {thesis.student2UserId}
                          </div>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-gray-900 max-w-xs truncate">
                        {thesis.thesisTitle || 'Untitled'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-gray-700">
                        {thesis.instructor?.fullName || thesis.instructorName || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <ReviewerCell thesis={thesis} />
                    </td>
                    <td className="px-4 py-3">
                      <ThesisStatusBadge status={thesis.status} size="sm" />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center justify-between gap-2">
                        {thesis.status === 'SUBMITTED' ? (
                          <button
                            onClick={() => setAssignModalThesis(thesis)}
                            className="text-xs font-medium text-[#7C2946] hover:text-[#631d38] transition-colors"
                          >
                            Assign
                          </button>
                        ) : (
                          <span />
                        )}
                        {thesis.status === 'PHASE1_GRADING' && (
                          <button
                            onClick={() => setRemoveThesisId(thesis.id)}
                            className="text-xs font-medium text-gray-500 hover:text-[#7C2946] transition-colors"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {statusFilter && (
            <TablePagination
              page={table.page}
              totalPages={totalPages}
              total={thesesData?.meta?.total || 0}
              limit={PAGE_LIMIT}
              onPageChange={table.onPageChange}
            />
          )}
        </div>
      )}

      {/* Assign Reviewer Modal */}
      {assignModalThesis && (
        <AssignReviewerModal
          isOpen={!!assignModalThesis}
          onClose={() => setAssignModalThesis(null)}
          thesis={assignModalThesis}
        />
      )}

      {/* Remove Reviewer Confirmation */}
      <ConfirmModal
        isOpen={!!removeThesisId}
        onClose={() => setRemoveThesisId(null)}
        onConfirm={handleRemoveReviewer}
        title="Remove Reviewer"
        message="Are you sure you want to remove the reviewer from this thesis? This will revert the thesis status back to Submitted."
        variant="warning"
        isLoading={removeMutation.isPending}
      />
    </div>
  );
}

function ReviewerCell({ thesis }: { thesis: Thesis }) {
  if (thesis.reviewer) {
    const r = thesis.reviewer.reviewer;
    return (
      <div>
        <div className="text-sm font-medium text-gray-900">
          {r.academicTitle ? `${r.academicTitle} ` : ''}{r.fullName}
        </div>
        <div className="text-xs text-gray-500">{r.email}</div>
      </div>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md bg-amber-50 text-amber-700">
      <UserPlus className="h-3 w-3" strokeWidth={1.5} />
      Unassigned
    </span>
  );
}
