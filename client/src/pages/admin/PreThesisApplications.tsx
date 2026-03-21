import { useState, useEffect } from 'react';
import { applicationService } from '../../services/api';
import { ThesisApplication } from '../../types';
import StatusBadge from '../../components/common/StatusBadge';
import SortableTableHeader from '../../components/common/SortableTableHeader';
import SelectionCheckbox from '../../components/common/SelectionCheckbox';
import TablePagination from '../../components/common/TablePagination';
import BulkActionsToolbar from '../../components/common/BulkActionsToolbar';

import AdminApplicationDetailModal from '../../components/admin/AdminApplicationDetailModal';
import RevokeModal from '../../components/admin/RevokeModal';
import ConfirmModal from '../../components/common/ConfirmModal';
import { usePeriod } from '../../contexts/PeriodContext';
import {
  Search,
  FileText,
  Download,
  X,
} from 'lucide-react';
import Dropdown from '../../components/common/Dropdown';
import { toast } from 'react-hot-toast';
import { useAdminApplications } from '../../hooks/useAdminApplications';
import { useTableState } from '../../hooks/useTableState';
import { exportFromServer } from '../../utils/export';

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'All Statuses' },
  { value: 'INSTRUCTOR_ACCEPTED', label: 'Instructor Accepted' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'INVALID_CREDITS', label: 'Invalid Credits' },
  { value: 'NOT_ENROLLED_EDUSOFT', label: 'Not Enrolled EDUSoft' },
  { value: 'ADMIN_REVOKED', label: 'Department Revoked' },
];

const PAGE_LIMIT = 20;

export default function PreThesisApplications() {
  const { currentPeriod } = usePeriod();
  const [selectedApplication, setSelectedApplication] = useState<ThesisApplication | null>(null);
  const [isRevokeModalOpen, setIsRevokeModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const table = useTableState({ defaultSortBy: 'createdAt', defaultSortOrder: 'desc' });

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 500);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    table.onPageChange(1);
  }, [search, statusFilter]);

  // Server-side query
  const { data: result, isLoading, refetch } = useAdminApplications({
    periodId: currentPeriod?.id,
    status: statusFilter || undefined,
    search: search || undefined,
    page: table.page,
    limit: PAGE_LIMIT,
    sortBy: table.sortBy,
    sortOrder: table.sortOrder,
  });

  const applications = result?.data ?? [];
  const meta = result?.meta;
  const totalPages = meta?.totalPages ?? 1;
  const total = meta?.total ?? 0;

  const pageIds = applications.map((a: ThesisApplication) => a.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id: string) => table.selectedIds.has(id));
  const somePageSelected = pageIds.some((id: string) => table.selectedIds.has(id));

  const handleRevokeClick = (app: ThesisApplication) => {
    setSelectedApplication(app);
    setIsRevokeModalOpen(true);
  };

  const handleViewDetails = (app: ThesisApplication) => {
    setSelectedApplication(app);
    setIsDetailModalOpen(true);
  };

  const handleSendEmail = (app: ThesisApplication) => {
    if (app.student?.email) {
      window.location.href = `mailto:${app.student.email}?subject=Thesis Registration - ${app.topic?.title || 'Update'}`;
    }
  };

  const handleDeleteClick = (app: ThesisApplication) => {
    setSelectedApplication(app);
    setIsDeleteModalOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedApplication) return;
    setDeleteLoading(true);
    try {
      await applicationService.delete(selectedApplication.id);
      toast.success('Registration deleted successfully');
      setIsDeleteModalOpen(false);
      setSelectedApplication(null);
      refetch();
    } catch {
      toast.error('Failed to delete registration');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleExport = async () => {
    if (!currentPeriod?.id) return;
    try {
      await exportFromServer(
        '/pre-thesis-applications/export',
        {
          periodId: currentPeriod.id,
          status: statusFilter || undefined,
        },
        `pre-thesis-applications.csv`,
      );
      toast.success('Export downloaded.');
    } catch {
      toast.error('Failed to export.');
    }
  };

  const hasFilters = searchInput || statusFilter;

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="bg-white rounded-lg shadow-sm px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search by student name, ID, email, topic, or instructor..."
              className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <Dropdown
            options={STATUS_OPTIONS}
            value={statusFilter}
            onChange={setStatusFilter}
            placeholder="All Statuses"
            minWidth="200px"
          />
          {hasFilters && (
            <button
              onClick={() => { setSearchInput(''); setSearch(''); setStatusFilter(''); }}
              className="flex items-center space-x-1 text-xs text-gray-500 hover:text-[#7C2946] px-2 py-2 rounded-md hover:bg-gray-50 transition-colors"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} /><span>Clear</span>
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

      {/* Table */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946]"></div>
          </div>
        ) : applications.length === 0 ? (
          <div className="p-8 text-center">
            <FileText className="h-12 w-12 text-gray-300 mx-auto mb-4" strokeWidth={1.5} />
            <p className="text-gray-500">
              {total === 0
                ? 'No registrations found'
                : 'No registrations match your filters'}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="px-5 py-2.5 w-8">
                      <SelectionCheckbox
                        checked={allPageSelected}
                        indeterminate={somePageSelected && !allPageSelected}
                        onChange={() => table.togglePage(pageIds)}
                      />
                    </th>
                    <SortableTableHeader label="Student" field="studentName" currentSortBy={table.sortBy} currentSortOrder={table.sortOrder} onSort={table.onSort} />
                    <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Topic</th>
                    <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Instructor</th>
                    <SortableTableHeader label="Status" field="status" currentSortBy={table.sortBy} currentSortOrder={table.sortOrder} onSort={table.onSort} />
                    <SortableTableHeader label="Date" field="createdAt" currentSortBy={table.sortBy} currentSortOrder={table.sortOrder} onSort={table.onSort} />
                    <th className="px-5 py-2.5 w-20"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {applications.map((app: ThesisApplication) => (
                    <tr
                      key={app.id}
                      className={`hover:bg-gray-50/50 transition-colors ${table.selectedIds.has(app.id) ? 'bg-[#7C2946]/5' : ''}`}
                    >
                      <td className="px-5 py-3 w-8">
                        <SelectionCheckbox
                          checked={table.selectedIds.has(app.id)}
                          onChange={() => table.toggleRow(app.id)}
                        />
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <p className="text-sm font-medium text-gray-900">{app.student?.fullName}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{app.student?.userId}</p>
                      </td>
                      <td className="px-5 py-3">
                        <p className="text-sm text-gray-900 max-w-xs line-clamp-2">{app.topic?.title}</p>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <span className="text-sm text-gray-900">{app.topic?.instructor?.fullName}</span>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <StatusBadge status={app.status} size="sm" />
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap text-sm text-gray-500 tabular-nums">
                        {new Date(app.createdAt).toLocaleDateString('en-GB', {
                          day: '2-digit', month: '2-digit', year: 'numeric',
                        })}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <button
                          onClick={() => handleViewDetails(app)}
                          className="text-sm text-[#7C2946] hover:bg-[#7C2946]/10 font-medium px-3 py-1 rounded-md transition-colors"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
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
          </>
        )}
      </div>

      {/* Bulk Actions */}
      <BulkActionsToolbar
        selectedCount={table.selectedIds.size}
        totalCount={total}
        selectAllMatching={table.selectAllMatching}
        onSelectAll={table.selectAll}
        onClearSelection={table.clearSelection}
        actions={[
          {
            label: 'Export Selected',
            icon: <Download className="h-3.5 w-3.5" strokeWidth={1.5} />,
            onClick: handleExport,
          },
        ]}
      />

      {/* Detail Modal */}
      {isDetailModalOpen && selectedApplication && (
        <AdminApplicationDetailModal
          isOpen={isDetailModalOpen}
          onClose={() => {
            setIsDetailModalOpen(false);
            setSelectedApplication(null);
          }}
          application={selectedApplication}
          onRevoke={(app) => {
            setIsDetailModalOpen(false);
            handleRevokeClick(app);
          }}
          onDelete={(app) => {
            setIsDetailModalOpen(false);
            handleDeleteClick(app);
          }}
          onEmail={handleSendEmail}
        />
      )}

      {selectedApplication && (
        <RevokeModal
          isOpen={isRevokeModalOpen}
          onClose={() => {
            setIsRevokeModalOpen(false);
            setSelectedApplication(null);
            refetch();
          }}
          application={selectedApplication}
        />
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setSelectedApplication(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Registration"
        message={
          <div>
            <p className="font-medium text-gray-900 mb-1">
              Are you sure you want to delete this registration?
            </p>
            <p>
              This will permanently remove the registration for{' '}
              <span className="font-medium">{selectedApplication?.student?.fullName}</span>.
              This action cannot be undone.
            </p>
          </div>
        }
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        isLoading={deleteLoading}
      />
    </div>
  );
}
