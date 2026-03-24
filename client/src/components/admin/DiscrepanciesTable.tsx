import { useState } from 'react';
import { AlertTriangle, Search, X } from 'lucide-react';
import type { VerificationDiscrepancy, DiscrepancyAction, EnrollmentPaginatedResponse } from '../../types/enrollment';
import { getDiscrepancyTypeBadge, getDiscrepancyStatusBadge } from '../../utils/badges';
import SortableTableHeader from '../common/SortableTableHeader';
import SelectionCheckbox from '../common/SelectionCheckbox';
import TablePagination from '../common/TablePagination';
import Button from '../common/Button';
import DiscrepancyActionModal from './DiscrepancyActionModal';

const ACTION_BADGE: Record<DiscrepancyAction, { label: string; className: string }> = {
  RESOLVE: { label: 'Resolved', className: 'bg-green-100 text-green-800' },
  IGNORE: { label: 'Ignored', className: 'bg-gray-100 text-gray-800' },
  REMOVE_APPLICATION: { label: 'Removed', className: 'bg-red-100 text-red-800' },
  GRANT_EXEMPTION: { label: 'Exempted', className: 'bg-blue-100 text-blue-800' },
  AWAITING_STUDENT: { label: 'Awaiting Student', className: 'bg-yellow-100 text-yellow-800' },
};

interface DiscrepanciesTableProps {
  data: EnrollmentPaginatedResponse<VerificationDiscrepancy>;
  page: number;
  onPageChange: (page: number) => void;
  search?: string;
  onSearchChange?: (value: string) => void;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  onSort?: (field: string, order: 'asc' | 'desc' | undefined) => void;
  selectedIds?: Set<string>;
  onToggleRow?: (id: string) => void;
  onTogglePage?: (ids: string[]) => void;
  onAction: (id: string, action: DiscrepancyAction, resolution: string) => void;
  onIgnore: (id: string) => void;
  isActionPending?: boolean;
  isIgnoring?: boolean;
}

export default function DiscrepanciesTable({
  data,
  page,
  onPageChange,
  search = '',
  onSearchChange,
  sortBy,
  sortOrder,
  onSort,
  selectedIds,
  onToggleRow,
  onTogglePage,
  onAction,
  onIgnore,
  isActionPending = false,
  isIgnoring = false,
}: DiscrepanciesTableProps) {
  const { data: discrepancies, meta } = data;
  const [actionDiscrepancy, setActionDiscrepancy] = useState<VerificationDiscrepancy | null>(null);
  const [preselectedAction, setPreselectedAction] = useState<DiscrepancyAction | undefined>();

  const hasSelection = !!selectedIds && !!onToggleRow && !!onTogglePage;
  const pageIds = discrepancies.map((d) => d.id);
  const allPageSelected = hasSelection && pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const somePageSelected = hasSelection && pageIds.some((id) => selectedIds.has(id));

  const openActionModal = (discrepancy: VerificationDiscrepancy, action?: DiscrepancyAction) => {
    setActionDiscrepancy(discrepancy);
    setPreselectedAction(action);
  };

  if (discrepancies.length === 0 && page === 1 && !search) {
    return (
      <div className="bg-white rounded-lg shadow-sm p-8 text-center">
        <AlertTriangle className="h-12 w-12 text-gray-400 mx-auto mb-3" strokeWidth={1.5} />
        <p className="text-gray-600 text-sm">No discrepancies found.</p>
        <p className="text-gray-500 text-xs mt-1">All enrollments are properly verified.</p>
      </div>
    );
  }

  return (
    <>
      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-5 py-3 border-b border-gray-100">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-gray-900 shrink-0">
              Discrepancies
              <span className="text-xs font-normal text-gray-400 ml-1.5">({meta.total})</span>
            </h3>
            <div className="flex items-center gap-2">
              {onSearchChange && (
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search by ID or name..."
                    className="pl-8 pr-7 py-1.5 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] w-52"
                  />
                  {search && (
                    <button
                      onClick={() => onSearchChange('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      <X className="h-3 w-3" strokeWidth={1.5} />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead>
              <tr className="border-b border-gray-100">
                {hasSelection && (
                  <th className="px-5 py-2.5 w-8">
                    <SelectionCheckbox
                      checked={allPageSelected}
                      indeterminate={somePageSelected && !allPageSelected}
                      onChange={() => onTogglePage(pageIds)}
                    />
                  </th>
                )}
                {onSort ? (
                  <>
                    <SortableTableHeader label="Student ID" field="studentId" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={onSort} />
                    <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Full Name</th>
                    <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Type</th>
                    <SortableTableHeader label="Status" field="status" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={onSort} />
                    <SortableTableHeader label="Created At" field="createdAt" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={onSort} />
                  </>
                ) : (
                  <>
                    <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Student ID</th>
                    <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Full Name</th>
                    <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Type</th>
                    <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Status</th>
                    <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Created At</th>
                  </>
                )}
                <th className="px-5 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {discrepancies.length === 0 ? (
                <tr>
                  <td colSpan={hasSelection ? 7 : 6} className="px-5 py-8 text-center text-sm text-gray-500">
                    No discrepancies match &quot;{search}&quot;.
                  </td>
                </tr>
              ) : discrepancies.map((discrepancy) => {
                const isPending = discrepancy.status === 'PENDING';
                const isTypeB = discrepancy.discrepancyType === 'STUDENT_IN_TMS_NOT_EDUSOFT';
                return (
                  <tr key={discrepancy.id} className={`hover:bg-gray-50/50 transition-colors ${hasSelection && selectedIds.has(discrepancy.id) ? 'bg-[#7C2946]/5' : ''}`}>
                    {hasSelection && (
                      <td className="px-5 py-3 w-8">
                        <SelectionCheckbox
                          checked={selectedIds.has(discrepancy.id)}
                          onChange={() => onToggleRow(discrepancy.id)}
                        />
                      </td>
                    )}
                    <td className="px-5 py-3 whitespace-nowrap text-sm font-medium text-gray-900">
                      {discrepancy.studentId}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-sm text-gray-900">
                      {discrepancy.studentName || '-'}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      {getDiscrepancyTypeBadge(discrepancy.discrepancyType)}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      {discrepancy.action && ACTION_BADGE[discrepancy.action] ? (
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${ACTION_BADGE[discrepancy.action].className}`}>
                          {ACTION_BADGE[discrepancy.action].label}
                        </span>
                      ) : (
                        getDiscrepancyStatusBadge(discrepancy.status)
                      )}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-sm text-gray-500 tabular-nums">
                      {new Date(discrepancy.createdAt).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-right">
                      {isPending && isTypeB ? (
                        // Type B: Show action-specific buttons
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openActionModal(discrepancy, 'REMOVE_APPLICATION')}
                            disabled={isActionPending}
                          >
                            Remove
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openActionModal(discrepancy, 'GRANT_EXEMPTION')}
                            disabled={isActionPending}
                          >
                            Exempt
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openActionModal(discrepancy, 'AWAITING_STUDENT')}
                            disabled={isActionPending}
                          >
                            Awaiting
                          </Button>
                        </div>
                      ) : isPending && !isTypeB ? (
                        // Type A: Simple resolve / ignore
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openActionModal(discrepancy, 'RESOLVE')}
                            disabled={isActionPending}
                          >
                            Resolve
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onIgnore(discrepancy.id)}
                            disabled={isIgnoring}
                          >
                            Ignore
                          </Button>
                        </div>
                      ) : (discrepancy.status === 'RESOLVED' || discrepancy.status === 'IGNORED') && discrepancy.resolution ? (
                        <span className="text-xs text-gray-400 truncate max-w-[200px] inline-block" title={discrepancy.resolution}>
                          {discrepancy.resolution.slice(0, 40)}{discrepancy.resolution.length > 40 ? '...' : ''}
                        </span>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <TablePagination
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          limit={meta.limit}
          onPageChange={onPageChange}
        />
      </div>

      {actionDiscrepancy && (
        <DiscrepancyActionModal
          isOpen
          onClose={() => { setActionDiscrepancy(null); setPreselectedAction(undefined); }}
          onSubmit={(action, resolution) => {
            onAction(actionDiscrepancy.id, action, resolution);
            setActionDiscrepancy(null);
            setPreselectedAction(undefined);
          }}
          discrepancy={actionDiscrepancy}
          preselectedAction={preselectedAction}
          isLoading={isActionPending}
        />
      )}
    </>
  );
}
