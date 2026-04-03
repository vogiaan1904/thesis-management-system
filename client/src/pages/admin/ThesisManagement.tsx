import { useState, useEffect } from 'react';
import { ThesisStatus } from '../../types';
import ThesisStatusBadge from '../../components/thesis/ThesisStatusBadge';
import ConfirmModal from '../../components/common/ConfirmModal';
import SortableTableHeader from '../../components/common/SortableTableHeader';
import SelectionCheckbox from '../../components/common/SelectionCheckbox';
import TablePagination from '../../components/common/TablePagination';
import Dropdown from '../../components/common/Dropdown';
import PageHeader from '../../components/common/PageHeader';
import { usePeriod } from '../../contexts/PeriodContext';
import { Search, X, Send, Download } from 'lucide-react';
import { toast } from 'react-hot-toast';
import {
  useAllTheses,
  useThesisStats,
  useBulkMarkSubmitted,
} from '../../hooks';
import { useTableState } from '../../hooks/useTableState';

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
  { key: 'phase1Grading', label: 'Phase 1', badgeClass: 'bg-purple-100 text-purple-700', statusFilter: 'PHASE1_GRADING' },
  { key: 'eligibleForDefense', label: 'Eligible', badgeClass: 'bg-emerald-100 text-emerald-700', statusFilter: 'ELIGIBLE_FOR_DEFENSE' },
  { key: 'notEligible', label: 'Not Eligible', badgeClass: 'bg-rose-100 text-rose-700', statusFilter: 'NOT_ELIGIBLE' },
  { key: 'defenseScheduled', label: 'Defense', badgeClass: 'bg-indigo-100 text-indigo-700', statusFilter: 'DEFENSE_SCHEDULED' },
  { key: 'completed', label: 'Completed', badgeClass: 'bg-emerald-100 text-emerald-700', statusFilter: 'COMPLETED' },
  { key: 'failed', label: 'Failed', badgeClass: 'bg-rose-100 text-rose-700', statusFilter: 'FAILED' },
  { key: 'dropped', label: 'Dropped', badgeClass: 'bg-gray-100 text-gray-600', statusFilter: 'DROPPED' },
];

export default function ThesisManagement() {
  const { currentPeriod } = usePeriod();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ThesisStatus | ''>('');
  const [showBulkSubmitModal, setShowBulkSubmitModal] = useState(false);

  const table = useTableState({ defaultSortBy: 'createdAt', defaultSortOrder: 'desc' });

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 500);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    table.onPageChange(1);
  }, [search, statusFilter]);

  const { data: statsData } = useThesisStats(currentPeriod?.id || '');

  const { data: thesesData, isLoading } = useAllTheses({
    periodId: currentPeriod?.id,
    status: statusFilter || undefined,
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

  // Only allow bulk submit for IN_PROGRESS theses
  const selectedInProgress = theses.filter(
    (t) => table.selectedIds.has(t.id) && t.status === 'IN_PROGRESS'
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
      // Error toast handled by interceptor
      setShowBulkSubmitModal(false);
    }
  };

  const hasFilters = searchInput || statusFilter;

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setStatusFilter('');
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
              Manage thesis status transitions throughout the grading pipeline. Use this page to mark theses as submitted to the department and track their progress through grading phases.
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
      <div className="bg-white rounded-lg shadow-sm px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search by student name or thesis title..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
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
          <div className="flex items-center gap-2 ml-auto">
            {table.selectedIds.size > 0 && (
              <>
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
                  <button
                    onClick={() => setShowBulkSubmitModal(true)}
                    disabled={bulkSubmitMutation.isPending}
                    className="flex items-center gap-1 text-xs font-medium text-gray-700 hover:text-[#7C2946] px-2 py-1.5 rounded-md hover:bg-gray-50 transition-colors"
                  >
                    <Send className="h-3 w-3" strokeWidth={1.5} />
                    Mark Submitted ({selectedInProgress.length})
                  </button>
                )}
                <span className="text-gray-200">|</span>
              </>
            )}
            <button
              disabled={table.selectedIds.size === 0}
              className={`flex items-center gap-1.5 text-xs px-2 py-1.5 rounded-md transition-colors ${
                table.selectedIds.size > 0
                  ? 'text-gray-700 hover:text-[#7C2946] hover:bg-gray-50'
                  : 'text-gray-300 cursor-not-allowed'
              }`}
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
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
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 w-10">
                    <SelectionCheckbox
                      checked={allPageSelected}
                      indeterminate={somePageSelected && !allPageSelected}
                      onChange={() => table.togglePage(pageIds)}
                    />
                  </th>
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
                  <SortableTableHeader
                    label="Status"
                    field="status"
                    currentSortBy={table.sortBy}
                    currentSortOrder={table.sortOrder}
                    onSort={table.onSort}
                    className="px-4 py-3"
                  />
                  <SortableTableHeader
                    label="Created"
                    field="createdAt"
                    currentSortBy={table.sortBy}
                    currentSortOrder={table.sortOrder}
                    onSort={table.onSort}
                    className="px-4 py-3"
                  />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {theses.map((thesis) => {
                  const isSelected = table.selectedIds.has(thesis.id);
                  return (
                    <tr
                      key={thesis.id}
                      className={isSelected ? 'bg-[#7C2946]/5' : 'hover:bg-gray-50'}
                    >
                      <td className="px-4 py-3">
                        <SelectionCheckbox
                          checked={isSelected}
                          onChange={() => table.toggleRow(thesis.id)}
                        />
                      </td>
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
                        <ThesisStatusBadge status={thesis.status} size="sm" />
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500">
                        {new Date(thesis.createdAt).toLocaleDateString()}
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
    </div>
  );
}
