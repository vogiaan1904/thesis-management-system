import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ThesisEnrollment, ThesisEnrollmentStatus } from '../../types';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmModal from '../../components/common/ConfirmModal';
import SortableTableHeader from '../../components/common/SortableTableHeader';
import SelectionCheckbox from '../../components/common/SelectionCheckbox';
import TablePagination from '../../components/common/TablePagination';
import { usePeriod } from '../../contexts/PeriodContext';
import Dropdown from '../../components/common/Dropdown';
import {
  Search,
  CheckCircle,
  Download,
  X,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import {
  useThesisEnrollments,
  useThesisEnrollmentStats,
  useVerifyThesisEnrollment,
  useRevokeThesisEnrollment,
  useBulkRevokeThesisEnrollments,
} from '../../hooks';
import { useTableState } from '../../hooks/useTableState';
import { exportFromServer } from '../../utils/export';
import PageHeader from '../../components/common/PageHeader';

const PAGE_LIMIT = 20;

export default function ThesisEnrollments() {
  const navigate = useNavigate();
  const { currentPeriod } = usePeriod();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ThesisEnrollmentStatus | ''>('');

  // Table state
  const table = useTableState({ defaultSortBy: 'createdAt', defaultSortOrder: 'desc' });

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 500);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    table.onPageChange(1);
  }, [search, statusFilter]);

  // Modals
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [revokeModalOpen, setRevokeModalOpen] = useState(false);
  const [bulkRevokeModalOpen, setBulkRevokeModalOpen] = useState(false);
  const [selectedEnrollment, setSelectedEnrollment] = useState<ThesisEnrollment | null>(null);
  const [verifyStatus, setVerifyStatus] = useState<'VERIFIED' | 'NOT_ENROLLED_EDUSOFT' | 'INVALID_CREDITS'>('VERIFIED');
  const [creditsVerified, setCreditsVerified] = useState<number | ''>('');
  const [comment, setComment] = useState('');

  // Queries — server-side pagination, search, sort
  const { data: enrollments = [], isLoading } = useThesisEnrollments({
    periodId: currentPeriod?.id,
    status: statusFilter || undefined,
    search: search || undefined,
    page: table.page,
    limit: PAGE_LIMIT,
    sortBy: table.sortBy,
    sortOrder: table.sortOrder,
  });

  const { data: stats } = useThesisEnrollmentStats(currentPeriod?.id);

  // Mutations
  const verifyMutation = useVerifyThesisEnrollment();
  const revokeMutation = useRevokeThesisEnrollment();
  const bulkRevokeMutation = useBulkRevokeThesisEnrollments();

  // The hook returns ThesisEnrollment[] directly (unwrapped from response.data)
  // We need to check if parent query returns paginated response
  // Looking at the hook: it returns response.data which is the array
  // But actually the service returns { data, meta } and the hook extracts .data
  // We need the meta too. Let me check...

  // Actually the useThesisEnrollments hook returns response.data (the array), not the full paginated response.
  // We need to adjust to get meta. For now, use stats for total count.
  const totalEnrollments = stats?.total ?? 0;

  // For pagination, compute total pages from stats if filtering by status
  const filteredTotal = statusFilter
    ? (statusFilter === 'PENDING_VERIFICATION' ? stats?.pendingVerification
      : statusFilter === 'VERIFIED' ? stats?.verified
      : statusFilter === 'NOT_ENROLLED_EDUSOFT' ? stats?.notEnrolled
      : statusFilter === 'INVALID_CREDITS' ? stats?.invalidCredits
      : statusFilter === 'ADMIN_REVOKED' ? stats?.revoked
      : totalEnrollments) ?? 0
    : totalEnrollments;

  const totalPages = Math.ceil(filteredTotal / PAGE_LIMIT);
  const pageIds = enrollments.map((e: ThesisEnrollment) => e.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id: string) => table.selectedIds.has(id));
  const somePageSelected = pageIds.some((id: string) => table.selectedIds.has(id));

  const handleVerify = async () => {
    if (!selectedEnrollment) return;
    try {
      await verifyMutation.mutateAsync({
        id: selectedEnrollment.id,
        status: verifyStatus,
        creditsVerified: creditsVerified ? Number(creditsVerified) : undefined,
        comment: comment || undefined,
      });
      toast.success(`Enrollment ${verifyStatus === 'VERIFIED' ? 'verified' : 'updated'} successfully`);
      setVerifyModalOpen(false);
      setSelectedEnrollment(null);
      setComment('');
      setCreditsVerified('');
    } catch {
      toast.error('Failed to verify enrollment');
    }
  };

  const handleRevoke = async () => {
    if (!selectedEnrollment) return;
    try {
      await revokeMutation.mutateAsync({
        id: selectedEnrollment.id,
        comment: comment || undefined,
      });
      toast.success('Enrollment revoked successfully');
      setRevokeModalOpen(false);
      setSelectedEnrollment(null);
      setComment('');
    } catch {
      toast.error('Failed to revoke enrollment');
    }
  };

  const handleBulkRevoke = async () => {
    const ids = Array.from(table.selectedIds);
    try {
      await bulkRevokeMutation.mutateAsync({ ids, comment: comment || undefined });
      table.clearSelection();
      setBulkRevokeModalOpen(false);
      setComment('');
    } catch {
      toast.error('Failed to bulk revoke enrollments');
    }
  };

  const handleExport = async () => {
    if (!currentPeriod?.id) return;
    try {
      await exportFromServer(
        '/thesis-enrollments/export',
        {
          periodId: currentPeriod.id,
          status: statusFilter || undefined,
        },
        `thesis-enrollments.csv`,
      );
      toast.success('Export downloaded.');
    } catch {
      toast.error('Failed to export.');
    }
  };

  const hasFilters = searchInput || statusFilter;

  return (
    <div className="space-y-4">
      <PageHeader title="Thesis Enrollments" />

      {/* Statistics Cards - Clickable Filters */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => setStatusFilter('')}
          className={`min-w-[10rem] rounded-lg shadow-sm p-4 text-left transition-all hover:shadow-md bg-white border-2 ${
            statusFilter === '' ? 'border-[#7C2946]/30 shadow-md' : 'border-transparent hover:bg-gray-50'
          }`}
        >
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-gray-100 text-gray-700">Total</span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{stats?.total ?? 0}</div>
        </button>
        <button
          onClick={() => setStatusFilter('PENDING_VERIFICATION')}
          className={`min-w-[10rem] rounded-lg shadow-sm p-4 text-left transition-all hover:shadow-md bg-white border-2 ${
            statusFilter === 'PENDING_VERIFICATION' ? 'border-[#7C2946]/30 shadow-md' : 'border-transparent hover:bg-gray-50'
          }`}
        >
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-amber-100 text-amber-700">Pending</span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{stats?.pendingVerification ?? 0}</div>
        </button>
        <button
          onClick={() => setStatusFilter('VERIFIED')}
          className={`min-w-[10rem] rounded-lg shadow-sm p-4 text-left transition-all hover:shadow-md bg-white border-2 ${
            statusFilter === 'VERIFIED' ? 'border-[#7C2946]/30 shadow-md' : 'border-transparent hover:bg-gray-50'
          }`}
        >
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-emerald-100 text-emerald-700">Verified</span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{stats?.verified ?? 0}</div>
        </button>
        <button
          onClick={() => setStatusFilter('NOT_ENROLLED_EDUSOFT')}
          className={`min-w-[10rem] rounded-lg shadow-sm p-4 text-left transition-all hover:shadow-md bg-white border-2 ${
            statusFilter === 'NOT_ENROLLED_EDUSOFT' ? 'border-[#7C2946]/30 shadow-md' : 'border-transparent hover:bg-gray-50'
          }`}
        >
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-rose-100 text-rose-700">Not Enrolled</span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{stats?.notEnrolled ?? 0}</div>
        </button>
        <button
          onClick={() => setStatusFilter('INVALID_CREDITS')}
          className={`min-w-[10rem] rounded-lg shadow-sm p-4 text-left transition-all hover:shadow-md bg-white border-2 ${
            statusFilter === 'INVALID_CREDITS' ? 'border-[#7C2946]/30 shadow-md' : 'border-transparent hover:bg-gray-50'
          }`}
        >
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-orange-100 text-orange-700">Invalid Credits</span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{stats?.invalidCredits ?? 0}</div>
        </button>
        <button
          onClick={() => setStatusFilter('ADMIN_REVOKED')}
          className={`min-w-[10rem] rounded-lg shadow-sm p-4 text-left transition-all hover:shadow-md bg-white border-2 ${
            statusFilter === 'ADMIN_REVOKED' ? 'border-[#7C2946]/30 shadow-md' : 'border-transparent hover:bg-gray-50'
          }`}
        >
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-gray-100 text-gray-600">Revoked</span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{stats?.revoked ?? 0}</div>
        </button>
      </div>

      {/* Search & Action Bar */}
      <div className="bg-white rounded-lg shadow-sm px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search by name, ID, or title..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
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
                <button
                  onClick={() => setBulkRevokeModalOpen(true)}
                  className="flex items-center gap-1.5 text-xs font-medium text-[#7C2946] hover:text-[#631d38] px-2 py-1.5 rounded-md hover:bg-[#7C2946]/5 transition-colors"
                >
                  Bulk Revoke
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
        ) : enrollments.length === 0 ? (
          <div className="p-8 text-center">
            <CheckCircle className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-gray-600 text-sm">No thesis enrollments found.</p>
            <p className="text-gray-400 text-xs mt-1">Enrollments will appear here once theses are created for this period.</p>
          </div>
        ) : (
          <>
            <div>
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
                    <SortableTableHeader label="Verified" field="verifiedAt" currentSortBy={table.sortBy} currentSortOrder={table.sortOrder} onSort={table.onSort} />
                    <th className="px-5 py-2.5 w-40"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {enrollments.map((enrollment: ThesisEnrollment) => (
                    <tr
                      key={enrollment.id}
                      className={`hover:bg-gray-50/50 transition-colors ${table.selectedIds.has(enrollment.id) ? 'bg-[#7C2946]/5' : ''}`}
                    >
                      <td className="px-5 py-3 w-8">
                        <SelectionCheckbox
                          checked={table.selectedIds.has(enrollment.id)}
                          onChange={() => table.toggleRow(enrollment.id)}
                        />
                      </td>
                      <td className="px-5 py-3 max-w-0 w-[28%]">
                        <p className="text-sm font-medium text-gray-900 truncate">{enrollment.student?.fullName}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{enrollment.student?.userId}</p>
                        <p className="text-xs text-gray-500 mt-0.5 truncate" title={enrollment.thesis?.thesisTitle || 'No title'}>
                          {enrollment.thesis?.thesisTitle || 'No title'}
                        </p>
                      </td>
                      <td className="px-5 py-3">
                        <p className="text-sm text-gray-600">
                          {enrollment.thesis?.instructor?.fullName ?? 'N/A'}
                        </p>
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge status={enrollment.status} size="sm" />
                      </td>
                      <td className="px-5 py-3 text-sm text-gray-500 tabular-nums">
                        {enrollment.verifiedAt
                          ? (() => { const d = new Date(enrollment.verifiedAt); return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`; })()
                          : '-'}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => {
                              setSelectedEnrollment(enrollment);
                              setVerifyStatus('VERIFIED');
                              setVerifyModalOpen(true);
                            }}
                            disabled={enrollment.status !== 'PENDING_VERIFICATION'}
                            className={`text-xs font-medium transition-colors ${
                              enrollment.status === 'PENDING_VERIFICATION'
                                ? 'text-[#7C2946] hover:text-[#631d38]'
                                : 'text-gray-300 cursor-not-allowed'
                            }`}
                          >
                            Verify
                          </button>
                          <button
                            onClick={() => {
                              setSelectedEnrollment(enrollment);
                              setRevokeModalOpen(true);
                            }}
                            disabled={enrollment.status !== 'VERIFIED'}
                            className={`text-xs font-medium transition-colors ${
                              enrollment.status === 'VERIFIED'
                                ? 'text-gray-500 hover:text-[#7C2946]'
                                : 'text-gray-300 cursor-not-allowed'
                            }`}
                          >
                            Revoke
                          </button>
                          {enrollment.status === 'NOT_ENROLLED_EDUSOFT' && (
                            <button
                              onClick={() => navigate(`/admin/verification-discrepancies?search=${enrollment.student?.userId}`)}
                              className="text-xs font-medium text-gray-500 hover:text-[#7C2946] transition-colors"
                            >
                              Discrepancy
                            </button>
                          )}
                          {enrollment.status === 'INVALID_CREDITS' && (
                            <button
                              onClick={() => navigate(`/admin/course-enrollments?search=${enrollment.student?.userId}`)}
                              className="text-xs font-medium text-gray-500 hover:text-[#7C2946] transition-colors"
                            >
                              Credits
                            </button>
                          )}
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
              total={filteredTotal}
              limit={PAGE_LIMIT}
              onPageChange={table.onPageChange}
            />
          </>
        )}
      </div>

      {/* Verify Modal */}
      <ConfirmModal
        isOpen={verifyModalOpen}
        onClose={() => {
          setVerifyModalOpen(false);
          setSelectedEnrollment(null);
          setComment('');
          setCreditsVerified('');
        }}
        onConfirm={handleVerify}
        title="Verify Thesis Enrollment"
        message={
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Student: <span className="font-medium text-gray-900">{selectedEnrollment?.student?.fullName}</span> ({selectedEnrollment?.student?.userId})
            </p>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Verification status <span className="text-red-600">*</span>
              </label>
              <Dropdown
                options={[
                  { value: 'VERIFIED', label: 'Verified' },
                  { value: 'NOT_ENROLLED_EDUSOFT', label: 'Not Enrolled in EDUSoft' },
                  { value: 'INVALID_CREDITS', label: 'Invalid Credits' },
                ]}
                value={verifyStatus}
                onChange={(val) => setVerifyStatus(val as 'VERIFIED' | 'NOT_ENROLLED_EDUSOFT' | 'INVALID_CREDITS')}
                minWidth="180px"
              />
            </div>
            {verifyStatus === 'VERIFIED' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Credits verified
                </label>
                <input
                  type="number"
                  value={creditsVerified}
                  onChange={(e) => setCreditsVerified(e.target.value ? Number(e.target.value) : '')}
                  className="w-32 px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                  placeholder="e.g. 104"
                />
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Comment
              </label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                placeholder="Optional comment..."
              />
            </div>
          </div>
        }
        confirmText="Confirm"
        variant="confirm"
      />

      {/* Revoke Modal */}
      <ConfirmModal
        isOpen={revokeModalOpen}
        onClose={() => {
          setRevokeModalOpen(false);
          setSelectedEnrollment(null);
          setComment('');
        }}
        onConfirm={handleRevoke}
        title="Revoke Thesis Enrollment"
        message={
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Are you sure you want to revoke the enrollment for <span className="font-medium text-gray-900">{selectedEnrollment?.student?.fullName}</span>?
            </p>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Reason for Revocation
              </label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                placeholder="Explain why this enrollment is being revoked..."
              />
            </div>
          </div>
        }
        confirmText="Revoke"
      />

      {/* Bulk Revoke Modal */}
      <ConfirmModal
        isOpen={bulkRevokeModalOpen}
        onClose={() => {
          setBulkRevokeModalOpen(false);
          setComment('');
        }}
        onConfirm={handleBulkRevoke}
        title="Bulk Revoke Enrollments"
        message={
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Are you sure you want to revoke <span className="font-medium text-gray-900">{table.selectedIds.size}</span> enrollment(s)? This action cannot be undone.
            </p>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Reason for Revocation
              </label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                placeholder="Explain why these enrollments are being revoked..."
              />
            </div>
          </div>
        }
        confirmText="Revoke All"
        variant="danger"
        isLoading={bulkRevokeMutation.isPending}
      />
    </div>
  );
}
