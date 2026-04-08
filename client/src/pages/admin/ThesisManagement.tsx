import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ThesisStatus } from '../../types';
import ThesisStatusBadge from '../../components/thesis/ThesisStatusBadge';
import ConfirmModal from '../../components/common/ConfirmModal';
import SortableTableHeader from '../../components/common/SortableTableHeader';
import TableHeader from '../../components/common/TableHeader';
import SelectionCheckbox from '../../components/common/SelectionCheckbox';
import TablePagination from '../../components/common/TablePagination';
import Dropdown from '../../components/common/Dropdown';
import PageHeader from '../../components/common/PageHeader';
import BulkAssignReviewerModal from '../../components/admin/BulkAssignReviewerModal';
import { usePeriod } from '../../contexts/PeriodContext';
import { Search, X, Send, Download, UserPlus } from 'lucide-react';
import { toast } from 'react-hot-toast';
import {
  useAllTheses,
  useThesisStats,
  useBulkMarkSubmitted,
} from '../../hooks';
import { useTableState } from '../../hooks/useTableState';
import { useInstructors } from '../../hooks/useInstructors';

const PAGE_LIMIT = 20;

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'PHASE1_GRADING', label: 'Phase 1 Grading' },
  { value: 'ELIGIBLE_FOR_DEFENSE', label: 'Eligible for Defense' },
  { value: 'NOT_ELIGIBLE', label: 'Not Eligible' },
  { value: 'DEFENSE_SCHEDULED', label: 'Defense Scheduled' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'DROPPED', label: 'Dropped' },
];

interface StatCard {
  key: string;
  label: string;
  badgeClass: string;
  statusFilter: ThesisStatus | '';
}

const STAT_CARDS: StatCard[] = [
  { key: 'total', label: 'Total', badgeClass: 'bg-gray-100 text-gray-700', statusFilter: '' },
  { key: 'inProgress', label: 'In Progress', badgeClass: 'bg-yellow-100 text-yellow-700', statusFilter: 'IN_PROGRESS' },
  { key: 'submitted', label: 'Submitted', badgeClass: 'bg-blue-100 text-blue-700', statusFilter: 'SUBMITTED' },
  { key: 'completed', label: 'Completed', badgeClass: 'bg-emerald-100 text-emerald-700', statusFilter: 'COMPLETED' },
  { key: 'failed', label: 'Failed', badgeClass: 'bg-rose-100 text-rose-700', statusFilter: 'FAILED' },
];

export default function ThesisManagement() {
  const navigate = useNavigate();
  const { currentPeriod } = usePeriod();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ThesisStatus | ''>('');
  const [instructorFilter, setInstructorFilter] = useState('');
  const [reviewerFilter, setReviewerFilter] = useState('');
  const [showBulkSubmitModal, setShowBulkSubmitModal] = useState(false);
  const [showBulkAssignModal, setShowBulkAssignModal] = useState(false);

  const table = useTableState({ defaultSortBy: 'createdAt', defaultSortOrder: 'desc' });

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 500);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    table.onPageChange(1);
  }, [search, statusFilter, instructorFilter, reviewerFilter]);

  const { data: instructorsData } = useInstructors();

  const { data: statsData } = useThesisStats(currentPeriod?.id || '');

  const instructorOptions = useMemo(() => {
    const opts = [{ value: '', label: 'All Supervisors' }];
    if (instructorsData) {
      for (const inst of instructorsData) {
        const label = inst.academicTitle
          ? `${inst.academicTitle} ${inst.fullName}`
          : inst.fullName;
        opts.push({ value: inst.id, label });
      }
    }
    return opts;
  }, [instructorsData]);

  const reviewerOptions = useMemo(() => {
    const opts = [{ value: '', label: 'All Reviewers' }];
    if (instructorsData) {
      for (const inst of instructorsData) {
        const label = inst.academicTitle
          ? `${inst.academicTitle} ${inst.fullName}`
          : inst.fullName;
        opts.push({ value: inst.id, label });
      }
    }
    return opts;
  }, [instructorsData]);

  const { data: thesesData, isLoading } = useAllTheses({
    periodId: currentPeriod?.id,
    status: statusFilter || undefined,
    instructorId: instructorFilter || undefined,
    reviewerId: reviewerFilter || undefined,
    search: search || undefined,
    page: table.page,
    limit: PAGE_LIMIT,
    sortBy: table.sortBy,
    sortOrder: table.sortOrder,
  });

  const bulkSubmitMutation = useBulkMarkSubmitted();

  const theses = thesesData?.data || [];
  const totalPages = thesesData?.meta?.totalPages || 0;
  const total = thesesData?.meta?.total || 0;

  const selectedTheses = useMemo(
    () => theses.filter((t) => table.selectedIds.has(t.id)),
    [theses, table.selectedIds]
  );

  const selectedInProgress = selectedTheses.filter((t) => t.status === 'IN_PROGRESS');

  const allSelectedAreSubmitted = selectedTheses.length > 0 &&
    selectedTheses.every((t) => t.status === 'SUBMITTED');

  const selectedSubmittedIds = useMemo(
    () => selectedTheses.filter((t) => t.status === 'SUBMITTED').map((t) => t.id),
    [selectedTheses]
  );

  const handleBulkSubmit = async () => {
    const ids = selectedInProgress.map((t) => t.id);
    try {
      const result = await bulkSubmitMutation.mutateAsync(ids);
      if (result.failed.length > 0) {
        toast.error(`${result.failed.length} thesis(es) failed to update.`);
      }
      table.clearSelection();
      setShowBulkSubmitModal(false);
    } catch {
      setShowBulkSubmitModal(false);
    }
  };

  const hasFilters = searchInput || statusFilter || instructorFilter || reviewerFilter;

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setStatusFilter('');
    setInstructorFilter('');
    setReviewerFilter('');
    table.resetAll();
  };

  const pageIds = theses.map((t) => t.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => table.selectedIds.has(id));
  const somePageSelected = pageIds.some((id) => table.selectedIds.has(id));

  return (
    <div className="space-y-4">
      <PageHeader
        title="Thesis Management"
        infoTitle="Thesis Management"
        infoContent={
          <div className="space-y-4">
            <p className="text-xs text-gray-500">
              Manage thesis status transitions throughout the grading pipeline. Use this page to mark theses as submitted, assign reviewers, and track progress through grading phases.
            </p>
            <div>
              <p className="text-xs font-semibold text-gray-900 mb-1.5">Status Flow</p>
              <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
                <li>In Progress → Submitted (admin bulk action)</li>
                <li>Submitted → Phase 1 Grading (auto on reviewer assign)</li>
                <li>Phase 1 → Eligible / Not Eligible (auto on grades)</li>
                <li>Eligible → Defense Scheduled (auto on council assign)</li>
                <li>Defense → Completed / Failed (auto on final grades)</li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-900 mb-1.5">Bulk Actions</p>
              <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
                <li>Mark Submitted — select IN_PROGRESS theses</li>
                <li>Assign Reviewer — select SUBMITTED theses only</li>
                <li>Click any row to view thesis details and grade summary</li>
              </ul>
            </div>
          </div>
        }
      />

      {/* Stat Cards */}
      <div className="flex flex-wrap gap-3">
        {STAT_CARDS.map((card) => {
          const count = statsData?.[card.key as keyof typeof statsData] ?? 0;
          const isActive = statusFilter === card.statusFilter;
          return (
            <button
              key={card.key}
              onClick={() => {
                setStatusFilter(isActive ? '' : card.statusFilter);
                table.clearSelection();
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
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-lg shadow-sm px-4 py-3 space-y-2">
        {/* Row 1: Search + filter dropdowns */}
        <div className="flex items-center gap-3">
          <div className="relative w-72">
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
            options={STATUS_OPTIONS}
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val as ThesisStatus | '');
              table.clearSelection();
            }}
            placeholder="All Statuses"
            minWidth="160px"
          />
          <Dropdown
            options={instructorOptions}
            value={instructorFilter}
            onChange={(val) => {
              setInstructorFilter(val);
              table.clearSelection();
            }}
            placeholder="All Supervisors"
            minWidth="180px"
          />
          <Dropdown
            options={reviewerOptions}
            value={reviewerFilter}
            onChange={(val) => {
              setReviewerFilter(val);
              table.clearSelection();
            }}
            placeholder="All Reviewers"
            minWidth="180px"
          />
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center space-x-1 text-xs text-gray-500 hover:text-[#7C2946] px-2 py-1.5 rounded-md hover:bg-gray-50 transition-colors"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Clear</span>
            </button>
          )}
        </div>

        {/* Row 2: Selection info + bulk actions + export (only when selection active) */}
        {table.selectedIds.size > 0 && (
          <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
            <span className="text-xs text-gray-500 tabular-nums">
              {table.selectedIds.size} selected
            </span>
            <button
              onClick={table.clearSelection}
              className="p-1 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            >
              <X className="h-3 w-3" strokeWidth={1.5} />
            </button>
            <span className="text-gray-200">|</span>
            {selectedInProgress.length > 0 && (
              <>
                <button
                  onClick={() => setShowBulkSubmitModal(true)}
                  disabled={bulkSubmitMutation.isPending}
                  className="flex items-center gap-1 text-xs font-medium text-gray-700 hover:text-[#7C2946] px-2 py-1.5 rounded-md hover:bg-gray-50 transition-colors"
                >
                  <Send className="h-3 w-3" strokeWidth={1.5} />
                  Mark Submitted ({selectedInProgress.length})
                </button>
                <span className="text-gray-200">|</span>
              </>
            )}
            <button
              onClick={() => setShowBulkAssignModal(true)}
              disabled={!allSelectedAreSubmitted}
              className={`flex items-center gap-1 text-xs font-medium px-2 py-1.5 rounded-md transition-colors ${
                allSelectedAreSubmitted
                  ? 'text-gray-700 hover:text-[#7C2946] hover:bg-gray-50'
                  : 'text-gray-300 cursor-not-allowed'
              }`}
              title={allSelectedAreSubmitted ? 'Assign reviewer to selected theses' : 'All selected theses must be in Submitted status'}
            >
              <UserPlus className="h-3 w-3" strokeWidth={1.5} />
              Assign Reviewer ({selectedSubmittedIds.length})
            </button>
            <span className="text-gray-200">|</span>
            <button
              className="flex items-center gap-1.5 text-xs text-gray-700 hover:text-[#7C2946] hover:bg-gray-50 px-2 py-1.5 rounded-md transition-colors"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Export CSV</span>
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
        </div>
      ) : theses.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <p className="text-sm text-gray-600">No theses found.</p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <TableHeader className="w-10">
                    <SelectionCheckbox
                      checked={allPageSelected}
                      indeterminate={somePageSelected && !allPageSelected}
                      onChange={() => table.togglePage(pageIds)}
                    />
                  </TableHeader>
                  <SortableTableHeader
                    label="Students"
                    field="student1.fullName"
                    currentSortBy={table.sortBy}
                    currentSortOrder={table.sortOrder}
                    onSort={table.onSort}
                  />
                  <SortableTableHeader
                    label="Thesis Title"
                    field="thesisTitle"
                    currentSortBy={table.sortBy}
                    currentSortOrder={table.sortOrder}
                    onSort={table.onSort}
                  />
                  <TableHeader>Supervisor</TableHeader>
                  <TableHeader>Reviewer</TableHeader>
                  <SortableTableHeader
                    label="Status"
                    field="status"
                    currentSortBy={table.sortBy}
                    currentSortOrder={table.sortOrder}
                    onSort={table.onSort}
                  />
                  <TableHeader className="w-20" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {theses.map((thesis) => {
                  const isSelected = table.selectedIds.has(thesis.id);
                  return (
                    <tr
                      key={thesis.id}
                      className={`${isSelected ? 'bg-[#7C2946]/5' : 'hover:bg-gray-50'} cursor-pointer`}
                      onClick={() => navigate(`/admin/thesis-management/${thesis.id}`)}
                    >
                      <td className="px-4 py-2" onClick={(e) => e.stopPropagation()}>
                        <SelectionCheckbox
                          checked={isSelected}
                          onChange={() => table.toggleRow(thesis.id)}
                        />
                      </td>
                      <td className="px-4 py-2">
                        <div className="text-sm font-medium text-gray-900 leading-tight">
                          {thesis.student1Name}
                        </div>
                        <div className="text-xs text-gray-500 leading-tight">
                          {thesis.student1UserId}
                        </div>
                        {thesis.student2Name && (
                          <>
                            <div className="text-sm font-medium text-gray-900 leading-tight mt-0.5">
                              {thesis.student2Name}
                            </div>
                            <div className="text-xs text-gray-500 leading-tight">
                              {thesis.student2UserId}
                            </div>
                          </>
                        )}
                      </td>
                      <td className="px-4 py-2 max-w-[200px]">
                        <div className="text-sm text-gray-900 truncate" title={thesis.thesisTitle || 'Untitled'}>
                          {thesis.thesisTitle || 'Untitled'}
                        </div>
                      </td>
                      <td className="px-4 py-2">
                        <div className="text-sm text-gray-700">
                          {thesis.instructor?.fullName || thesis.instructorName || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-2">
                        <ReviewerCell thesis={thesis} />
                      </td>
                      <td className="px-4 py-2">
                        <ThesisStatusBadge status={thesis.status} size="sm" />
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => navigate(`/admin/thesis-management/${thesis.id}`)}
                          className="text-xs font-medium text-[#7C2946] hover:text-[#631d38] transition-colors"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={table.page}
            totalPages={totalPages}
            total={total}
            limit={PAGE_LIMIT}
            onPageChange={table.onPageChange}
          />
        </div>
      )}

      {/* Bulk Submit Confirmation Modal */}
      <ConfirmModal
        isOpen={showBulkSubmitModal}
        onClose={() => setShowBulkSubmitModal(false)}
        onConfirm={handleBulkSubmit}
        title="Mark Theses as Submitted"
        message={`Are you sure you want to mark ${selectedInProgress.length} thesis(es) as submitted to the department? This will transition them from "In Progress" to "Submitted" status.`}
        variant="confirm"
        isLoading={bulkSubmitMutation.isPending}
      />

      {/* Bulk Assign Reviewer Modal */}
      <BulkAssignReviewerModal
        isOpen={showBulkAssignModal}
        onClose={() => setShowBulkAssignModal(false)}
        thesisIds={selectedSubmittedIds}
        onSuccess={() => table.clearSelection()}
      />
    </div>
  );
}

function ReviewerCell({ thesis }: { thesis: { reviewer?: { reviewer: { fullName: string; academicTitle?: string | null; email: string } } | null } | { status: string } }) {
  const t = thesis as { reviewer?: { reviewer: { fullName: string; academicTitle?: string | null; email: string } } | null; status: string };
  if (t.reviewer) {
    const r = t.reviewer.reviewer;
    return (
      <div>
        <div className="text-sm font-medium text-gray-900">
          {r.academicTitle ? `${r.academicTitle} ` : ''}{r.fullName}
        </div>
        <div className="text-xs text-gray-500">{r.email}</div>
      </div>
    );
  }

  if (t.status === 'SUBMITTED') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md bg-amber-50 text-amber-700">
        <UserPlus className="h-3 w-3" strokeWidth={1.5} />
        Unassigned
      </span>
    );
  }

  return <span className="text-sm text-gray-400">—</span>;
}
