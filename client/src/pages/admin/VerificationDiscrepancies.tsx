import { useEffect, useState } from 'react';
import { usePeriod } from '../../contexts/PeriodContext';
import {
  useDiscrepancyStatistics,
  useIgnoreDiscrepancy,
  useResolveDiscrepancy,
  useVerificationDiscrepancies,
  useBulkResolveDiscrepancies,
  useBulkIgnoreDiscrepancies,
} from '../../hooks/useVerificationDiscrepancies';
import type { CourseType, DiscrepancyStatus, DiscrepancyType } from '../../types/enrollment';

import { AlertTriangle, Search, X, Download, CheckCircle, XCircle } from 'lucide-react';
import DiscrepancyCard from '../../components/admin/DiscrepancyCard';
import DiscrepancyStatistics from '../../components/admin/DiscrepancyStatistics';
import CourseTypeSelector from '../../components/common/CourseTypeSelector';
import SelectionCheckbox from '../../components/common/SelectionCheckbox';
import TablePagination from '../../components/common/TablePagination';
import BulkActionsToolbar from '../../components/common/BulkActionsToolbar';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import { toast } from 'react-hot-toast';
import { exportFromServer } from '../../utils/export';

const PAGE_LIMIT = 10;
const SEARCH_DEBOUNCE_MS = 400;

type StatFilterKey = 'total' | 'typeA' | 'typeB' | 'resolved' | 'ignored';

export default function VerificationDiscrepancies() {
  const { currentPeriod } = usePeriod();
  const [courseType, setCourseType] = useState<CourseType>('PRE_THESIS');
  const [statusFilter, setStatusFilter] = useState<DiscrepancyStatus | undefined>(undefined);
  const [typeFilter, setTypeFilter] = useState<DiscrepancyType | undefined>(undefined);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [activeStatFilter, setActiveStatFilter] = useState<StatFilterKey>('total');
  const [page, setPage] = useState(1);

  // Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkResolveModalOpen, setBulkResolveModalOpen] = useState(false);
  const [bulkResolution, setBulkResolution] = useState('');

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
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
    page,
    limit: PAGE_LIMIT,
  });

  const discrepancies = result?.data ?? [];
  const meta = result?.meta;

  // Mutations
  const resolveMutation = useResolveDiscrepancy();
  const ignoreMutation = useIgnoreDiscrepancy();
  const bulkResolveMutation = useBulkResolveDiscrepancies();
  const bulkIgnoreMutation = useBulkIgnoreDiscrepancies();

  const handleResolve = async (id: string, resolution: string) => {
    await resolveMutation.mutateAsync({ id, resolution });
  };

  const handleIgnore = async (id: string) => {
    await ignoreMutation.mutateAsync(id);
  };

  const handleStatFilterChange = (discrepancyType?: DiscrepancyType, status?: DiscrepancyStatus) => {
    setPage(1);
    setSelectedIds(new Set());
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
    setPage(1);
    setSelectedIds(new Set());
  };

  const hasActiveFilters = !!(statusFilter || typeFilter || searchInput);

  const handleClearAll = () => {
    setStatusFilter(undefined);
    setTypeFilter(undefined);
    setSearchInput('');
    setSearch('');
    setActiveStatFilter('total');
    setPage(1);
    setSelectedIds(new Set());
  };

  // Selection helpers
  const toggleRow = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const togglePage = () => {
    const pageIds = discrepancies.map(d => d.id);
    setSelectedIds(prev => {
      const allSelected = pageIds.every(id => prev.has(id));
      if (allSelected) {
        const next = new Set(prev);
        pageIds.forEach(id => next.delete(id));
        return next;
      } else {
        const next = new Set(prev);
        pageIds.forEach(id => next.add(id));
        return next;
      }
    });
  };

  const pageIds = discrepancies.map(d => d.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every(id => selectedIds.has(id));
  const somePageSelected = pageIds.some(id => selectedIds.has(id));

  const handleBulkResolve = async () => {
    const ids = Array.from(selectedIds);
    try {
      await bulkResolveMutation.mutateAsync({ ids, resolution: bulkResolution });
      setSelectedIds(new Set());
      setBulkResolveModalOpen(false);
      setBulkResolution('');
    } catch {
      toast.error('Failed to bulk resolve.');
    }
  };

  const handleBulkIgnore = async () => {
    const ids = Array.from(selectedIds);
    try {
      await bulkIgnoreMutation.mutateAsync(ids);
      setSelectedIds(new Set());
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
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
              <input
                type="text"
                placeholder="Search by ID or name..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-8 pr-7 py-1.5 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] w-52"
              />
              {searchInput && (
                <button
                  onClick={() => { setSearchInput(''); setSearch(''); }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="h-3 w-3" strokeWidth={1.5} />
                </button>
              )}
            </div>
            {hasActiveFilters && (
              <button
                onClick={handleClearAll}
                className="flex items-center space-x-1 text-xs text-gray-500 hover:text-[#7C2946] px-2 py-2 rounded-md hover:bg-gray-50 transition-colors"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Clear all</span>
              </button>
            )}
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-[#7C2946] px-2 py-2 rounded-md hover:bg-gray-50 transition-colors ml-auto"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Export CSV</span>
            </button>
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
            {/* Select all on page */}
            <div className="flex items-center gap-2 mb-2">
              <SelectionCheckbox
                checked={allPageSelected}
                indeterminate={somePageSelected && !allPageSelected}
                onChange={togglePage}
              />
              <span className="text-xs text-gray-500">Select all on this page</span>
            </div>

            <div className="space-y-2">
              {discrepancies.map((discrepancy) => (
                <div key={discrepancy.id} className="flex items-start gap-2">
                  <div className="pt-3">
                    <SelectionCheckbox
                      checked={selectedIds.has(discrepancy.id)}
                      onChange={() => toggleRow(discrepancy.id)}
                    />
                  </div>
                  <div className="flex-1">
                    <DiscrepancyCard
                      discrepancy={discrepancy}
                      onResolve={handleResolve}
                      onIgnore={handleIgnore}
                      isResolving={resolveMutation.isPending}
                      isIgnoring={ignoreMutation.isPending}
                    />
                  </div>
                </div>
              ))}
            </div>

            {meta && meta.totalPages > 1 && (
              <div className="bg-white rounded-lg shadow-sm mt-3">
                <TablePagination
                  page={page}
                  totalPages={meta.totalPages}
                  total={meta.total}
                  limit={meta.limit}
                  onPageChange={(p) => { setPage(p); setSelectedIds(new Set()); }}
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* Bulk Actions */}
      <BulkActionsToolbar
        selectedCount={selectedIds.size}
        totalCount={meta?.total ?? 0}
        selectAllMatching={false}
        onSelectAll={() => {}}
        onClearSelection={() => setSelectedIds(new Set())}
        actions={[
          {
            label: 'Bulk Resolve',
            icon: <CheckCircle className="h-3.5 w-3.5" strokeWidth={1.5} />,
            onClick: () => setBulkResolveModalOpen(true),
          },
          {
            label: 'Bulk Ignore',
            icon: <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} />,
            onClick: handleBulkIgnore,
            isLoading: bulkIgnoreMutation.isPending,
          },
          {
            label: 'Export',
            icon: <Download className="h-3.5 w-3.5" strokeWidth={1.5} />,
            onClick: handleExport,
          },
        ]}
      />

      {/* Bulk Resolve Modal */}
      <Modal
        isOpen={bulkResolveModalOpen}
        onClose={() => { setBulkResolveModalOpen(false); setBulkResolution(''); }}
        title="Bulk Resolve Discrepancies"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Resolve {selectedIds.size} selected discrepancy(ies) with a shared resolution note.
          </p>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Resolution</label>
            <textarea
              value={bulkResolution}
              onChange={(e) => setBulkResolution(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              placeholder="Explain how these discrepancies were resolved..."
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => { setBulkResolveModalOpen(false); setBulkResolution(''); }}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleBulkResolve}
              isLoading={bulkResolveMutation.isPending}
              disabled={!bulkResolution.trim()}
            >
              Resolve All
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
