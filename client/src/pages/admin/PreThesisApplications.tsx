import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { applicationService } from '../../services/api';
import { ThesisApplication } from '../../types';
import StatusBadge from '../../components/common/StatusBadge';
import SortableTableHeader from '../../components/common/SortableTableHeader';
import SelectionCheckbox from '../../components/common/SelectionCheckbox';
import TablePagination from '../../components/common/TablePagination';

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
import { toast } from 'react-hot-toast';
import { useAdminApplications, usePreThesisApplicationStats } from '../../hooks/useAdminApplications';
import { useTableState } from '../../hooks/useTableState';
import { exportFromServer } from '../../utils/export';

const PAGE_LIMIT = 20;

export default function PreThesisApplications() {
  const navigate = useNavigate();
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

  const { data: stats } = usePreThesisApplicationStats(currentPeriod?.id);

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
      {/* Statistics Cards - Clickable Filters */}
      <div className="grid grid-cols-6 gap-4">
        <button
          onClick={() => setStatusFilter('')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === '' ? 'bg-gray-200' : 'bg-white hover:bg-gray-50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats?.total ?? 0}</div>
          <div className="text-xs text-gray-600 mt-1">Total</div>
        </button>
        <button
          onClick={() => setStatusFilter('INSTRUCTOR_ACCEPTED')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'INSTRUCTOR_ACCEPTED' ? 'bg-blue-100' : 'bg-white hover:bg-blue-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats?.accepted ?? 0}</div>
          <div className="text-xs text-blue-600 mt-1">Accepted</div>
        </button>
        <button
          onClick={() => setStatusFilter('VERIFIED')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'VERIFIED' ? 'bg-green-100' : 'bg-white hover:bg-green-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats?.verified ?? 0}</div>
          <div className="text-xs text-green-600 mt-1">Verified</div>
        </button>
        <button
          onClick={() => setStatusFilter('NOT_ENROLLED_EDUSOFT')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'NOT_ENROLLED_EDUSOFT' ? 'bg-red-100' : 'bg-white hover:bg-red-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats?.notEnrolled ?? 0}</div>
          <div className="text-xs text-red-600 mt-1">Not Enrolled</div>
        </button>
        <button
          onClick={() => setStatusFilter('INVALID_CREDITS')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'INVALID_CREDITS' ? 'bg-orange-100' : 'bg-white hover:bg-orange-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats?.invalidCredits ?? 0}</div>
          <div className="text-xs text-orange-600 mt-1">Invalid Credits</div>
        </button>
        <button
          onClick={() => setStatusFilter('ADMIN_REVOKED')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'ADMIN_REVOKED' ? 'bg-gray-200' : 'bg-white hover:bg-gray-50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats?.revoked ?? 0}</div>
          <div className="text-xs text-gray-600 mt-1">Revoked</div>
        </button>
      </div>

      {/* Search & Action Bar */}
      <div className="bg-white rounded-lg shadow-sm px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search by name, ID, topic..."
              className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          {hasFilters && (
            <button
              onClick={() => { setSearchInput(''); setSearch(''); setStatusFilter(''); }}
              className="flex items-center space-x-1 text-xs text-gray-500 hover:text-[#7C2946] px-2 py-1.5 rounded-md hover:bg-gray-50 transition-colors"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} /><span>Clear</span>
            </button>
          )}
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
                    <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Instructor</th>
                    <SortableTableHeader label="Status" field="status" currentSortBy={table.sortBy} currentSortOrder={table.sortOrder} onSort={table.onSort} />
                    <SortableTableHeader label="Date" field="createdAt" currentSortBy={table.sortBy} currentSortOrder={table.sortOrder} onSort={table.onSort} />
                    <th className="px-5 py-2.5 w-40"></th>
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
                      <td className="px-5 py-3 max-w-0 w-[28%]">
                        <p className="text-sm font-medium text-gray-900 truncate">{app.student?.fullName}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{app.student?.userId}</p>
                        <p className="text-xs text-gray-500 mt-0.5 truncate" title={app.topic?.title || ''}>
                          {app.topic?.title || 'No topic'}
                        </p>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <span className="text-sm text-gray-600">{app.topic?.instructor?.fullName}</span>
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
                        <div className="flex items-center justify-between gap-2">
                          <button
                            onClick={() => handleViewDetails(app)}
                            className="text-xs font-medium text-[#7C2946] hover:text-[#631d38] transition-colors"
                          >
                            View
                          </button>
                          <div>
                            {app.status === 'NOT_ENROLLED_EDUSOFT' && (
                              <button
                                onClick={() => navigate(`/admin/verification-discrepancies?search=${app.student?.userId}`)}
                                className="text-xs font-medium text-gray-500 hover:text-[#7C2946] transition-colors"
                              >
                                Discrepancy
                              </button>
                            )}
                            {app.status === 'INVALID_CREDITS' && (
                              <button
                                onClick={() => navigate(`/admin/course-enrollments?search=${app.student?.userId}`)}
                                className="text-xs font-medium text-gray-500 hover:text-[#7C2946] transition-colors"
                              >
                                Credits
                              </button>
                            )}
                          </div>
                        </div>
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
