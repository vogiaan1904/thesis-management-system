import { useState, useEffect, useRef } from 'react';
import { applicationService } from '../../services/api';
import { ThesisApplication } from '../../types';
import StatusBadge from '../../components/common/StatusBadge';
import Button from '../../components/common/Button';
import SemesterSelector from '../../components/common/SemesterSelector';
import ExcelUploadModal from '../../components/admin/ExcelUploadModal';
import RevokeModal from '../../components/admin/RevokeModal';
import ConfirmModal from '../../components/common/ConfirmModal';
import { usePeriod } from '../../contexts/PeriodContext';
import {
  Upload,
  Search,
  MoreVertical,
  Eye,
  Mail,
  Trash2,
  XCircle,
  RefreshCw,
  FileText,
  Download,
} from 'lucide-react';
import Dropdown from '../../components/common/Dropdown';
import { toast } from 'react-hot-toast';

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'All Statuses' },
  { value: 'INSTRUCTOR_ACCEPTED', label: 'Instructor Accepted' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'INVALID_CREDITS', label: 'Invalid Credits' },
  { value: 'NOT_ENROLLED_EDUSOFT', label: 'Not Enrolled EDUSoft' },
  { value: 'ADMIN_REVOKED', label: 'Department Revoked' },
];

export default function AdminDashboard() {
  const { currentPeriod, canVerify } = usePeriod();
  const [applications, setApplications] = useState<ThesisApplication[]>([]);
  const [filteredApplications, setFilteredApplications] = useState<ThesisApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState<ThesisApplication | null>(null);
  const [isRevokeModalOpen, setIsRevokeModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 10;

  const menuRef = useRef<HTMLDivElement>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const appsData = await applicationService.getAll({
        periodId: currentPeriod?.id,
      });
      setApplications(appsData.data);
      setFilteredApplications(appsData.data);
    } catch (error) {
      console.error('Failed to fetch data:', error);
      toast.error('Failed to load registrations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentPeriod?.id]);

  // Apply filters
  useEffect(() => {
    let result = applications;

    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (app) =>
          app.student?.fullName?.toLowerCase().includes(query) ||
          app.student?.userId?.toLowerCase().includes(query) ||
          app.student?.email?.toLowerCase().includes(query) ||
          app.topic?.titleVn?.toLowerCase().includes(query) ||
          app.topic?.instructor?.fullName?.toLowerCase().includes(query)
      );
    }

    // Status filter
    if (statusFilter) {
      result = result.filter((app) => app.status === statusFilter);
    }

    setFilteredApplications(result);
    setCurrentPage(1); // Reset to first page when filters change
  }, [searchQuery, statusFilter, applications]);

  // Pagination calculations
  const totalPages = Math.ceil(filteredApplications.length / rowsPerPage);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;
  const paginatedApplications = filteredApplications.slice(startIndex, endIndex);

  // Check if row is near bottom of current page (for dropdown direction)
  const isNearBottom = (index: number) => {
    const positionInPage = index - startIndex;
    return positionInPage >= rowsPerPage - 2;
  };

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleRevokeClick = (app: ThesisApplication) => {
    setSelectedApplication(app);
    setIsRevokeModalOpen(true);
    setOpenMenuId(null);
  };

  const handleViewDetails = (app: ThesisApplication) => {
    setSelectedApplication(app);
    setIsDetailModalOpen(true);
    setOpenMenuId(null);
  };

  const handleSendEmail = (app: ThesisApplication) => {
    if (app.student?.email) {
      window.location.href = `mailto:${app.student.email}?subject=Thesis Registration - ${app.topic?.titleVn || 'Update'}`;
    }
    setOpenMenuId(null);
  };

  const handleDeleteClick = (app: ThesisApplication) => {
    setSelectedApplication(app);
    setIsDeleteModalOpen(true);
    setOpenMenuId(null);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedApplication) return;

    setDeleteLoading(true);
    try {
      await applicationService.delete(selectedApplication.id);
      toast.success('Registration deleted successfully');
      setIsDeleteModalOpen(false);
      setSelectedApplication(null);
      fetchData();
    } catch (error) {
      console.error('Failed to delete:', error);
      toast.error('Failed to delete registration');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      // Use the reports export endpoint
      const response = await fetch('/api/reports/export?type=registrations', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('auth_token')}`,
        },
      });

      if (!response.ok) throw new Error('Export failed');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `registrations-${new Date().toISOString().split('T')[0]}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('Export successful');
    } catch (error) {
      console.error('Export failed:', error);
      toast.error('Failed to export data');
    }
  };

  const getStatusStats = () => {
    const stats = {
      total: applications.length,
      accepted: applications.filter((a) => a.status === 'INSTRUCTOR_ACCEPTED').length,
      verified: applications.filter((a) => a.status === 'VERIFIED').length,
      invalidCredits: applications.filter((a) => a.status === 'INVALID_CREDITS').length,
      notEnrolled: applications.filter((a) => a.status === 'NOT_ENROLLED_EDUSOFT').length,
      revoked: applications.filter((a) => a.status === 'ADMIN_REVOKED').length,
    };
    return stats;
  };

  const stats = getStatusStats();

  return (
    <div className="flex flex-col h-[calc(100vh-7rem)]">
      {/* Header with Search, Filters, and Actions - STICKY */}
      <div className="flex-shrink-0 flex items-center space-x-3 mb-4">
        {/* Semester Selector */}
        <SemesterSelector showAll />
        
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" strokeWidth={1.5} />
          <input
            type="text"
            placeholder="Search by student name, ID, email, topic, or instructor..."
            className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#7C2946]/20 focus:border-[#7C2946]"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Status Filter */}
        <Dropdown
          options={STATUS_OPTIONS}
          value={statusFilter}
          onChange={setStatusFilter}
          placeholder="All Statuses"
          minWidth="200px"
        />

        {/* Clear Filters */}
        {(searchQuery || statusFilter) && (
          <button
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('');
            }}
            className="text-sm text-[#7C2946] hover:text-[#5a1f33] font-medium whitespace-nowrap"
          >
            Clear filters
          </button>
        )}

        {/* Action Buttons */}
        <Button
          variant="secondary"
          onClick={handleExportExcel}
          className="flex items-center space-x-1"
        >
          <Download className="h-4 w-4" strokeWidth={1.5} />
          <span>Export</span>
        </Button>
        <Button
          variant="secondary"
          onClick={() => setIsUploadModalOpen(true)}
          disabled={!canVerify}
          title={!canVerify ? `Verification only available in VERIFICATION phase. Current: ${currentPeriod?.status || 'No semester'}` : ''}
          className="flex items-center space-x-1"
        >
          <Upload className="h-4 w-4" strokeWidth={1.5} />
          <span>Upload EDUSoft</span>
        </Button>
        <Button onClick={fetchData} variant="secondary" className="flex items-center space-x-1">
          <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Statistics Cards - STICKY & CLICKABLE */}
      <div className="flex-shrink-0 grid grid-cols-6 gap-4 mb-4">
        <button
          onClick={() => setStatusFilter('')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === ''
              ? 'bg-gray-100'
              : 'bg-white hover:bg-gray-50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats.total}</div>
          <div className="text-xs text-gray-600 mt-1">Total</div>
        </button>
        <button
          onClick={() => setStatusFilter('INSTRUCTOR_ACCEPTED')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'INSTRUCTOR_ACCEPTED'
              ? 'bg-blue-50'
              : 'bg-white hover:bg-blue-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats.accepted}</div>
          <div className="text-xs text-blue-600 mt-1">Accepted</div>
        </button>
        <button
          onClick={() => setStatusFilter('VERIFIED')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'VERIFIED'
              ? 'bg-green-50'
              : 'bg-white hover:bg-green-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats.verified}</div>
          <div className="text-xs text-green-600 mt-1">Verified</div>
        </button>
        <button
          onClick={() => setStatusFilter('INVALID_CREDITS')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'INVALID_CREDITS'
              ? 'bg-red-50'
              : 'bg-white hover:bg-red-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats.invalidCredits}</div>
          <div className="text-xs text-red-600 mt-1">Invalid Credits</div>
        </button>
        <button
          onClick={() => setStatusFilter('NOT_ENROLLED_EDUSOFT')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'NOT_ENROLLED_EDUSOFT'
              ? 'bg-orange-50'
              : 'bg-white hover:bg-orange-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats.notEnrolled}</div>
          <div className="text-xs text-orange-600 mt-1">Not Enrolled</div>
        </button>
        <button
          onClick={() => setStatusFilter('ADMIN_REVOKED')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'ADMIN_REVOKED'
              ? 'bg-gray-100'
              : 'bg-white hover:bg-gray-50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats.revoked}</div>
          <div className="text-xs text-gray-600 mt-1">Revoked</div>
        </button>
      </div>

      {/* Results Count and Pagination - Above Table */}
      {!loading && filteredApplications.length > 0 && (
        <div className="flex-shrink-0 flex items-center justify-between mb-2">
          <div className="text-sm text-gray-600">
            Results: <span className="font-medium text-gray-900">{startIndex + 1}</span> - <span className="font-medium text-gray-900">{Math.min(endIndex, filteredApplications.length)}</span> of <span className="font-medium text-gray-900">{filteredApplications.length}</span>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center space-x-1">
              <button
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-sm font-medium text-gray-700"
              >
                Previous
              </button>
              <div className="flex items-center space-x-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((page) => page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1)
                  .map((page, idx, arr) => {
                    const prevPage = arr[idx - 1];
                    const showEllipsis = prevPage && page - prevPage > 1;
                    return (
                      <span key={page} className="flex items-center">
                        {showEllipsis && <span className="px-2 text-gray-400 text-sm">...</span>}
                        <button
                          onClick={() => setCurrentPage(page)}
                          className={`min-w-[36px] px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                            currentPage === page
                              ? 'bg-[#7C2946] text-white'
                              : 'bg-white border border-gray-300 hover:bg-gray-50 text-gray-700'
                          }`}
                        >
                          {page}
                        </button>
                      </span>
                    );
                  })}
              </div>
              <span className="text-sm text-gray-600 mx-2">of {totalPages}</span>
              <button
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-sm font-medium text-gray-700"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* Table Container - SCROLLABLE */}
      <div className="flex-1 bg-white rounded-lg shadow-sm overflow-hidden flex flex-col min-h-0">
        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946]"></div>
          </div>
        ) : filteredApplications.length === 0 ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <FileText className="h-12 w-12 text-gray-300 mx-auto mb-4" strokeWidth={1.5} />
              <p className="text-gray-500">
                {applications.length === 0
                  ? 'No registrations found'
                  : 'No registrations match your filters'}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-auto">
            <table className="w-full">
              <thead className="bg-gray-50/80 sticky top-0 z-10">
                <tr className="border-b border-gray-200">
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase bg-gray-50/95 backdrop-blur-sm">
                    No
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase bg-gray-50/95 backdrop-blur-sm">
                    Student
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase bg-gray-50/95 backdrop-blur-sm">
                    Topic
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase bg-gray-50/95 backdrop-blur-sm">
                    Instructor
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase bg-gray-50/95 backdrop-blur-sm">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase bg-gray-50/95 backdrop-blur-sm">
                    Date
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase bg-gray-50/95 backdrop-blur-sm">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedApplications.map((app, index) => (
                  <tr key={app.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
                      {startIndex + index + 1}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-gray-900">
                          {app.student?.fullName}
                        </span>
                        <span className="text-sm text-gray-500">
                          {app.student?.userId}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-900 max-w-xs line-clamp-2">
                        {app.topic?.titleVn}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-gray-900">
                        {app.topic?.instructor?.fullName}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <StatusBadge status={app.status} size="sm" />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-gray-600">
                        {new Date(app.createdAt).toLocaleDateString('en-GB', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric'
                        })}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="relative inline-block" ref={openMenuId === app.id ? menuRef : null}>
                        <button
                          onClick={() => setOpenMenuId(openMenuId === app.id ? null : app.id)}
                          className="p-2 hover:bg-gray-100 rounded-lg transition-colors inline-flex items-center justify-center"
                        >
                          <MoreVertical className="h-5 w-5 text-gray-500" strokeWidth={1.5} />
                        </button>

                        {/* Dropdown Menu */}
                        {openMenuId === app.id && (
                          <div 
                            className={`absolute right-0 bg-white rounded-lg shadow-xl py-1.5 min-w-[180px] z-[9999] ${
                              isNearBottom(startIndex + index) ? 'bottom-full mb-2' : 'top-full mt-2'
                            }`}
                          >
                            <button
                              onClick={() => handleViewDetails(app)}
                              className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center space-x-2.5 transition-colors"
                            >
                              <Eye className="h-4 w-4 text-gray-500" strokeWidth={1.5} />
                              <span>View Details</span>
                            </button>
                            <button
                              onClick={() => handleSendEmail(app)}
                              className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center space-x-2.5 transition-colors"
                            >
                              <Mail className="h-4 w-4 text-gray-500" strokeWidth={1.5} />
                              <span>Send Email</span>
                            </button>
                            {(app.status === 'INSTRUCTOR_ACCEPTED' ||
                              app.status === 'VERIFIED' ||
                              app.status === 'INVALID_CREDITS' ||
                              app.status === 'NOT_ENROLLED_EDUSOFT') && (
                              <button
                                onClick={() => handleRevokeClick(app)}
                                className="w-full px-4 py-2.5 text-left text-sm text-orange-600 hover:bg-orange-50 flex items-center space-x-2.5 transition-colors"
                              >
                                <XCircle className="h-4 w-4 text-orange-600" strokeWidth={1.5} />
                                <span>Revoke</span>
                              </button>
                            )}
                            <div className="border-t border-gray-100 my-1.5"></div>
                            <button
                              onClick={() => handleDeleteClick(app)}
                              className="w-full px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50 flex items-center space-x-2.5 transition-colors"
                            >
                              <Trash2 className="h-4 w-4 text-red-600" strokeWidth={1.5} />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {isDetailModalOpen && selectedApplication && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-lg font-semibold text-gray-900">Registration Details</h2>
              <button
                onClick={() => {
                  setIsDetailModalOpen(false);
                  setSelectedApplication(null);
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <XCircle className="h-6 w-6" />
              </button>
            </div>
            <div className="px-6 py-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500">Student Name</p>
                  <p className="font-medium">{selectedApplication.student?.fullName}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Student ID</p>
                  <p className="font-medium">{selectedApplication.student?.userId}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Email</p>
                  <p className="font-medium">{selectedApplication.student?.email}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Status</p>
                  <StatusBadge status={selectedApplication.status} />
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <p className="text-sm text-gray-500 mb-1">Topic</p>
                <p className="font-medium">{selectedApplication.topic?.titleVn}</p>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <p className="text-sm text-gray-500">Instructor</p>
                <p className="font-medium">{selectedApplication.topic?.instructor?.fullName}</p>
              </div>

              {selectedApplication.motivationLetter && (
                <div className="border-t border-gray-200 pt-4">
                  <p className="text-sm text-gray-500 mb-1">Motivation Letter</p>
                  <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded-lg">
                    {selectedApplication.motivationLetter}
                  </p>
                </div>
              )}

              {selectedApplication.instructorComment && (
                <div className="border-t border-gray-200 pt-4">
                  <p className="text-sm text-gray-500 mb-1">Instructor Comment</p>
                  <p className="text-sm text-gray-700 bg-blue-50 p-3 rounded-lg">
                    {selectedApplication.instructorComment}
                  </p>
                </div>
              )}

              {selectedApplication.adminComment && (
                <div className="border-t border-gray-200 pt-4">
                  <p className="text-sm text-gray-500 mb-1">Admin Comment</p>
                  <p className="text-sm text-gray-700 bg-yellow-50 p-3 rounded-lg">
                    {selectedApplication.adminComment}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 border-t border-gray-200 pt-4 text-sm text-gray-500">
                <div>
                  <p>Created: {new Date(selectedApplication.createdAt).toLocaleString()}</p>
                </div>
                <div>
                  <p>Updated: {new Date(selectedApplication.updatedAt).toLocaleString()}</p>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-gray-200 flex justify-end space-x-3">
              <Button
                variant="secondary"
                onClick={() => handleSendEmail(selectedApplication)}
                className="flex items-center space-x-1"
              >
                <Mail className="h-4 w-4" />
                <span>Send Email</span>
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setIsDetailModalOpen(false);
                  setSelectedApplication(null);
                }}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      <ExcelUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => {
          setIsUploadModalOpen(false);
          fetchData();
        }}
      />

      {selectedApplication && (
        <RevokeModal
          isOpen={isRevokeModalOpen}
          onClose={() => {
            setIsRevokeModalOpen(false);
            setSelectedApplication(null);
            fetchData();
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
