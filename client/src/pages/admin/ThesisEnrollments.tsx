import { useState, useEffect, useMemo } from 'react';
import { ThesisEnrollment, ThesisEnrollmentStatus } from '../../types';
import StatusBadge from '../../components/common/StatusBadge';
import Button from '../../components/common/Button';
import ConfirmModal from '../../components/common/ConfirmModal';
import { usePeriod } from '../../contexts/PeriodContext';
import {
  Search,
  CheckCircle,
  XCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useThesisEnrollments, useVerifyThesisEnrollment, useRevokeThesisEnrollment } from '../../hooks';


export default function ThesisEnrollments() {
  const { currentPeriod } = usePeriod();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ThesisEnrollmentStatus | ''>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage] = useState(20);

  // Modals
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [revokeModalOpen, setRevokeModalOpen] = useState(false);
  const [selectedEnrollment, setSelectedEnrollment] = useState<ThesisEnrollment | null>(null);
  const [verifyStatus, setVerifyStatus] = useState<'VERIFIED' | 'NOT_ENROLLED_EDUSOFT' | 'INVALID_CREDITS'>('VERIFIED');
  const [creditsVerified, setCreditsVerified] = useState<number | ''>('');
  const [comment, setComment] = useState('');

  // Fetch all enrollments for the period (no status filter for fetching, we filter client-side)
  const { data: allEnrollments = [], isLoading, refetch } = useThesisEnrollments({
    periodId: currentPeriod?.id,
  });

  // Calculate statistics from fetched data
  const stats = useMemo(() => {
    return {
      total: allEnrollments.length,
      pendingVerification: allEnrollments.filter(e => e.status === 'PENDING_VERIFICATION').length,
      verified: allEnrollments.filter(e => e.status === 'VERIFIED').length,
      notEnrolled: allEnrollments.filter(e => e.status === 'NOT_ENROLLED_EDUSOFT').length,
      invalidCredits: allEnrollments.filter(e => e.status === 'INVALID_CREDITS').length,
      revoked: allEnrollments.filter(e => e.status === 'ADMIN_REVOKED').length,
    };
  }, [allEnrollments]);

  // Filter enrollments by status
  const enrollments = useMemo(() => {
    if (!statusFilter) return allEnrollments;
    return allEnrollments.filter(e => e.status === statusFilter);
  }, [allEnrollments, statusFilter]);

  // Mutations
  const verifyMutation = useVerifyThesisEnrollment();
  const revokeMutation = useRevokeThesisEnrollment();

  // Filter enrollments by search
  const filteredEnrollments = enrollments.filter((enrollment) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      enrollment.student?.userId.toLowerCase().includes(query) ||
      enrollment.student?.fullName.toLowerCase().includes(query) ||
      enrollment.thesis?.thesisTitle?.toLowerCase().includes(query)
    );
  });

  // Pagination
  const totalPages = Math.ceil(filteredEnrollments.length / rowsPerPage);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;
  const paginatedEnrollments = filteredEnrollments.slice(startIndex, endIndex);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter]);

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
      refetch();
    } catch (error) {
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
      refetch();
    } catch (error) {
      toast.error('Failed to revoke enrollment');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header with Search and Actions */}
      <div className="flex items-center space-x-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" strokeWidth={1.5} />
          <input
            type="text"
            placeholder="Search by student name, ID, or thesis title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#7C2946]/20 focus:border-[#7C2946]"
          />
        </div>

        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="text-sm text-[#7C2946] hover:text-[#631d38] font-medium whitespace-nowrap"
          >
            Clear filters
          </button>
        )}

        <Button
          onClick={() => refetch()}
          variant="secondary"
          className="flex items-center space-x-1"
        >
          <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Statistics Cards - Clickable Filters */}
      <div className="grid grid-cols-6 gap-4">
        <button
          onClick={() => setStatusFilter('')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === ''
              ? 'bg-gray-200'
              : 'bg-white hover:bg-gray-50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats?.total || 0}</div>
          <div className="text-xs text-gray-600 mt-1">Total</div>
        </button>
        <button
          onClick={() => setStatusFilter('PENDING_VERIFICATION')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'PENDING_VERIFICATION'
              ? 'bg-yellow-100'
              : 'bg-white hover:bg-yellow-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats?.pendingVerification || 0}</div>
          <div className="text-xs text-yellow-600 mt-1">Pending</div>
        </button>
        <button
          onClick={() => setStatusFilter('VERIFIED')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'VERIFIED'
              ? 'bg-green-100'
              : 'bg-white hover:bg-green-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats?.verified || 0}</div>
          <div className="text-xs text-green-600 mt-1">Verified</div>
        </button>
        <button
          onClick={() => setStatusFilter('NOT_ENROLLED_EDUSOFT')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'NOT_ENROLLED_EDUSOFT'
              ? 'bg-red-100'
              : 'bg-white hover:bg-red-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats?.notEnrolled || 0}</div>
          <div className="text-xs text-red-600 mt-1">Not Enrolled</div>
        </button>
        <button
          onClick={() => setStatusFilter('INVALID_CREDITS')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'INVALID_CREDITS'
              ? 'bg-orange-100'
              : 'bg-white hover:bg-orange-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats?.invalidCredits || 0}</div>
          <div className="text-xs text-orange-600 mt-1">Invalid Credits</div>
        </button>
        <button
          onClick={() => setStatusFilter('ADMIN_REVOKED')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'ADMIN_REVOKED'
              ? 'bg-gray-200'
              : 'bg-white hover:bg-gray-50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats?.revoked || 0}</div>
          <div className="text-xs text-gray-600 mt-1">Revoked</div>
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946]"></div>
          </div>
        ) : filteredEnrollments.length === 0 ? (
          <div className="p-8 text-center">
            <CheckCircle className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-gray-600 text-sm">No thesis enrollments found.</p>
            <p className="text-gray-400 text-xs mt-1">Enrollments will appear here once theses are created for this period.</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Student</th>
                    <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Thesis Title</th>
                    <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Instructor</th>
                    <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Status</th>
                    <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Verified</th>
                    <th className="px-5 py-2.5 w-20"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {paginatedEnrollments.map((enrollment) => (
                    <tr key={enrollment.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-5 py-3">
                        <p className="text-sm font-medium text-gray-900">{enrollment.student?.fullName}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{enrollment.student?.userId}</p>
                      </td>
                      <td className="px-5 py-3">
                        <p className="text-sm text-gray-900 max-w-md truncate">
                          {enrollment.thesis?.thesisTitle || 'No title'}
                        </p>
                      </td>
                      <td className="px-5 py-3">
                        <p className="text-sm text-gray-600">
                          {enrollment.thesis ? 'Instructor' : 'N/A'}
                        </p>
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge status={enrollment.status} />
                      </td>
                      <td className="px-5 py-3 text-sm text-gray-500 tabular-nums">
                        {enrollment.verifiedAt
                          ? (() => { const d = new Date(enrollment.verifiedAt); return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`; })()
                          : '-'}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {enrollment.status === 'PENDING_VERIFICATION' && (
                            <button
                              onClick={() => {
                                setSelectedEnrollment(enrollment);
                                setVerifyStatus('VERIFIED');
                                setVerifyModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#7C2946] rounded-lg hover:bg-[#631d38] transition-colors"
                            >
                              <CheckCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                              Verify
                            </button>
                          )}
                          {enrollment.status === 'VERIFIED' && (
                            <button
                              onClick={() => {
                                setSelectedEnrollment(enrollment);
                                setRevokeModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-gray-300 transition-colors"
                            >
                              <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                              Revoke
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination inside the table card */}
            {filteredEnrollments.length > 0 && (
              <div className="px-5 py-2.5 border-t border-gray-100 flex items-center justify-between">
                <p className="text-xs text-gray-400">
                  Showing <span className="text-gray-600 font-medium">{startIndex + 1}–{Math.min(endIndex, filteredEnrollments.length)}</span> of <span className="text-gray-600 font-medium">{filteredEnrollments.length}</span>
                </p>
                {totalPages > 1 && (
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                      disabled={currentPage === 1}
                      className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronLeft className="h-3.5 w-3.5 text-gray-500" strokeWidth={1.5} />
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                      .map((p, idx, arr) => {
                        const prev = arr[idx - 1];
                        return (
                          <span key={p} className="flex items-center">
                            {prev && p - prev > 1 && <span className="px-1 text-gray-300 text-xs">...</span>}
                            <button
                              onClick={() => setCurrentPage(p)}
                              className={`min-w-[28px] px-2 py-1 rounded-md text-xs font-medium transition-colors ${
                                currentPage === p
                                  ? 'bg-[#7C2946] text-white'
                                  : 'text-gray-600 hover:bg-gray-100'
                              }`}
                            >
                              {p}
                            </button>
                          </span>
                        );
                      })}
                    <button
                      onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                      disabled={currentPage === totalPages}
                      className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronRight className="h-3.5 w-3.5 text-gray-500" strokeWidth={1.5} />
                    </button>
                  </div>
                )}
              </div>
            )}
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
                Verification Status <span className="text-red-600">*</span>
              </label>
              <select
                value={verifyStatus}
                onChange={(e) => setVerifyStatus(e.target.value as any)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              >
                <option value="VERIFIED">Verified</option>
                <option value="NOT_ENROLLED_EDUSOFT">Not Enrolled in EDUSoft</option>
                <option value="INVALID_CREDITS">Invalid Credits</option>
              </select>
            </div>
            {verifyStatus === 'VERIFIED' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Credits Verified
                </label>
                <input
                  type="number"
                  value={creditsVerified}
                  onChange={(e) => setCreditsVerified(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                  placeholder="Enter credits verified"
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
    </div>
  );
}
