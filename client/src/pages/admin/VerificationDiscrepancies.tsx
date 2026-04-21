import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { usePeriod } from '../../contexts/PeriodContext';
import {
  useDiscrepancyStatistics,
  useIgnoreDiscrepancy,
  useResolveDiscrepancyWithAction,
  useVerificationDiscrepancies,
  useBulkDiscrepancyAction,
  useBulkIgnoreDiscrepancies,
} from '../../hooks/useVerificationDiscrepancies';
import { useTableState } from '../../hooks/useTableState';
import type {
  CourseType,
  DiscrepancyAction,
  DiscrepancyStatus,
  DiscrepancyType,
} from '../../types/enrollment';

import { Download, Search, X } from 'lucide-react';
import DiscrepanciesTable from '../../components/admin/DiscrepanciesTable';
import DiscrepancyStatistics from '../../components/admin/DiscrepancyStatistics';
import CourseTypeSelector from '../../components/common/CourseTypeSelector';
import PageHeader from '../../components/common/PageHeader';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import { toast } from 'react-hot-toast';
import { exportFromServer } from '../../utils/export';

const PAGE_LIMIT = 20;
const SEARCH_DEBOUNCE_MS = 400;

type StatFilterKey = 'total' | 'typeA' | 'typeB' | 'resolved' | 'ignored';

export default function VerificationDiscrepancies() {
  const { currentPeriod } = usePeriod();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  const [courseType, setCourseType] = useState<CourseType>('PRE_THESIS');
  const [statusFilter, setStatusFilter] = useState<DiscrepancyStatus | undefined>(undefined);
  const [typeFilter, setTypeFilter] = useState<DiscrepancyType | undefined>(undefined);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [activeStatFilter, setActiveStatFilter] = useState<StatFilterKey>('total');

  const table = useTableState({ defaultSortBy: 'createdAt', defaultSortOrder: 'desc' });

  // Clear URL search param after consuming it
  useEffect(() => {
    if (searchParams.has('search')) {
      searchParams.delete('search');
      setSearchParams(searchParams, { replace: true });
    }
  }, []);

  // Bulk action modal state
  const [bulkActionModalOpen, setBulkActionModalOpen] = useState(false);
  const [bulkAction, setBulkAction] = useState<DiscrepancyAction | null>(null);
  const [bulkResolution, setBulkResolution] = useState('');

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      table.onPageChange(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Queries
  const { data: statistics } = useDiscrepancyStatistics(currentPeriod?.id);
  const { data: result, isLoading } = useVerificationDiscrepancies({
    periodId: currentPeriod?.id,
    courseType,
    status: statusFilter,
    discrepancyType: typeFilter,
    search: search || undefined,
    page: table.page,
    limit: PAGE_LIMIT,
    sortBy: table.sortBy,
    sortOrder: table.sortOrder,
  });

  // Mutations
  const actionMutation = useResolveDiscrepancyWithAction();
  const ignoreMutation = useIgnoreDiscrepancy();
  const bulkActionMutation = useBulkDiscrepancyAction();
  const bulkIgnoreMutation = useBulkIgnoreDiscrepancies();

  const handleAction = async (id: string, action: DiscrepancyAction, resolution: string) => {
    await actionMutation.mutateAsync({ id, action, resolution });
  };

  const handleIgnore = async (id: string) => {
    await ignoreMutation.mutateAsync(id);
  };

  const handleStatFilterChange = (discrepancyType?: DiscrepancyType, status?: DiscrepancyStatus) => {
    table.onPageChange(1);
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
    } else if (status === 'RESOLVED') {
      setActiveStatFilter('resolved');
      setStatusFilter('RESOLVED');
      setTypeFilter(undefined);
    } else if (status === 'IGNORED') {
      setActiveStatFilter('ignored');
      setStatusFilter('IGNORED');
      setTypeFilter(undefined);
    }
  };

  const handleCourseTypeChange = (ct: CourseType) => {
    setCourseType(ct);
    setSearchInput('');
    setSearch('');
    table.resetAll();
  };

  const openBulkActionModal = (action: DiscrepancyAction) => {
    setBulkAction(action);
    setBulkResolution('');
    setBulkActionModalOpen(true);
  };

  const handleBulkAction = async () => {
    if (!bulkAction) return;
    const ids = Array.from(table.selectedIds);
    try {
      await bulkActionMutation.mutateAsync({
        ids,
        action: bulkAction,
        resolution: bulkResolution || undefined,
      });
      table.clearSelection();
      setBulkActionModalOpen(false);
      setBulkAction(null);
      setBulkResolution('');
    } catch {
      toast.error('Failed to perform bulk action.');
    }
  };

  const handleBulkIgnore = async () => {
    const ids = Array.from(table.selectedIds);
    try {
      await bulkIgnoreMutation.mutateAsync(ids);
      table.clearSelection();
    } catch {
      toast.error('Failed to bulk ignore.');
    }
  };

  const handleExport = async () => {
    if (!currentPeriod?.id) return;
    try {
      await exportFromServer(
        '/verification-discrepancies/export',
        {
          periodId: currentPeriod.id,
          courseType,
          status: statusFilter,
        },
        `discrepancies-${courseType.toLowerCase()}.csv`,
      );
      toast.success('Export downloaded.');
    } catch {
      toast.error('Failed to export.');
    }
  };



  // Determine which bulk actions to show based on selected discrepancies
  const selectedDiscrepancies = result?.data.filter((d) => table.selectedIds.has(d.id)) ?? [];
  const hasTypeBSelected = selectedDiscrepancies.some(
    (d) => d.discrepancyType === 'STUDENT_IN_TMS_NOT_EDUSOFT',
  );
  const hasTypeASelected = selectedDiscrepancies.some(
    (d) => d.discrepancyType === 'STUDENT_IN_EDUSOFT_NOT_TMS',
  );
  const allTypeB = hasTypeBSelected && !hasTypeASelected;
  const allTypeA = hasTypeASelected && !hasTypeBSelected;

  const bulkActionLabel: Record<DiscrepancyAction, string> = {
    RESOLVE: 'Bulk Resolve',
    IGNORE: 'Bulk Ignore',
    REMOVE_APPLICATION: 'Bulk Remove',
    GRANT_EXEMPTION: 'Bulk Exempt',
    AWAITING_STUDENT: 'Bulk Awaiting',
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Discrepancies" />

      {/* Statistics Cards */}
      {statistics && (
        <DiscrepancyStatistics
          statistics={statistics}
          activeFilter={activeStatFilter}
          onFilterChange={handleStatFilterChange}
        />
      )}

      {/* Tabs + Search & Action Bar */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-4 pt-3">
          <CourseTypeSelector value={courseType} onChange={handleCourseTypeChange} />
        </div>
        <div className="px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="relative w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
              <input
                type="text"
                placeholder="Search by ID or name..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              />
            </div>
            <div className="flex items-center gap-2 ml-auto">
              {table.selectedIds.size > 0 && (
                <>
                  <span className="text-xs text-gray-500 tabular-nums">{table.selectedIds.size} selected</span>
                  <button
                    onClick={table.clearSelection}
                    className="p-1 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                  >
                    <X className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                  <span className="text-gray-200">|</span>
                  {allTypeA && (
                    <>
                      <button
                        onClick={() => openBulkActionModal('RESOLVE')}
                        className="text-xs font-medium text-gray-700 hover:text-[#7C2946] px-2 py-1.5 rounded-md hover:bg-gray-50 transition-colors"
                      >
                        Resolve
                      </button>
                      <button
                        onClick={handleBulkIgnore}
                        disabled={bulkIgnoreMutation.isPending}
                        className="text-xs font-medium text-gray-700 hover:text-[#7C2946] px-2 py-1.5 rounded-md hover:bg-gray-50 transition-colors disabled:opacity-50"
                      >
                        Ignore
                      </button>
                    </>
                  )}
                  {allTypeB && (
                    <>
                      <button
                        onClick={() => openBulkActionModal('REMOVE_APPLICATION')}
                        className="text-xs font-medium text-gray-700 hover:text-[#7C2946] px-2 py-1.5 rounded-md hover:bg-gray-50 transition-colors"
                      >
                        Remove
                      </button>
                      <button
                        onClick={() => openBulkActionModal('GRANT_EXEMPTION')}
                        className="text-xs font-medium text-gray-700 hover:text-[#7C2946] px-2 py-1.5 rounded-md hover:bg-gray-50 transition-colors"
                      >
                        Exempt
                      </button>
                      <button
                        onClick={() => openBulkActionModal('AWAITING_STUDENT')}
                        className="text-xs font-medium text-gray-700 hover:text-[#7C2946] px-2 py-1.5 rounded-md hover:bg-gray-50 transition-colors"
                      >
                        Awaiting
                      </button>
                    </>
                  )}
                  {!allTypeA && !allTypeB && (
                    <span className="text-xs text-gray-400 italic">Select same type</span>
                  )}
                  <span className="text-gray-200">|</span>
                </>
              )}
              <button
                onClick={handleExport}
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
      </div>

      {/* Discrepancies Table */}
      <div>
        {isLoading ? (
          <div className="bg-white rounded-lg shadow-sm p-8">
            <div className="animate-pulse space-y-4">
              <div className="h-4 bg-gray-200 rounded w-3/4"></div>
              <div className="h-4 bg-gray-200 rounded w-1/2"></div>
              <div className="h-4 bg-gray-200 rounded w-5/6"></div>
            </div>
          </div>
        ) : result ? (
          <DiscrepanciesTable
            data={result}
            page={table.page}
            onPageChange={table.onPageChange}
            sortBy={table.sortBy}
            sortOrder={table.sortOrder}
            onSort={table.onSort}
            selectedIds={table.selectedIds}
            onToggleRow={table.toggleRow}
            onTogglePage={table.togglePage}
            onAction={handleAction}
            onIgnore={handleIgnore}
            isActionPending={actionMutation.isPending}
            isIgnoring={ignoreMutation.isPending}
          />
        ) : null}
      </div>

      {/* Bulk Action Modal */}
      <Modal
        isOpen={bulkActionModalOpen}
        onClose={() => {
          setBulkActionModalOpen(false);
          setBulkAction(null);
          setBulkResolution('');
        }}
        title={bulkAction ? bulkActionLabel[bulkAction] : 'Bulk Action'}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Apply <span className="font-medium">{bulkAction ? bulkActionLabel[bulkAction].toLowerCase() : ''}</span> to{' '}
            {table.selectedIds.size} selected discrepancy(ies).
          </p>

          {bulkAction === 'REMOVE_APPLICATION' && (
            <div className="p-3 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs">
              This will revoke all linked applications/enrollments. Topic slots will be freed and students will be notified.
            </div>
          )}
          {bulkAction === 'GRANT_EXEMPTION' && (
            <div className="p-3 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 text-xs">
              This will revert all linked applications to their pre-verification status. They will be re-verified on next Excel upload.
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {bulkAction === 'AWAITING_STUDENT' ? 'Note' : 'Resolution'}
              <span className="text-red-500 ml-0.5">*</span>
            </label>
            <textarea
              value={bulkResolution}
              onChange={(e) => setBulkResolution(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              placeholder="Enter a shared note for all selected discrepancies..."
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setBulkActionModalOpen(false);
                setBulkAction(null);
                setBulkResolution('');
              }}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleBulkAction}
              isLoading={bulkActionMutation.isPending}
              disabled={!bulkResolution.trim()}
            >
              {bulkAction ? bulkActionLabel[bulkAction] : 'Apply'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
