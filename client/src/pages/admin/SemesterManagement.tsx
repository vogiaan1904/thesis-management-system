import { useState } from 'react';
import { periodService } from '../../services/api';
import {
  usePeriod,
  getPeriodStatusLabel,
  getPeriodStatusColor,
  getPeriodStatusDescription,
} from '../../contexts/PeriodContext';
import { usePeriodsWithStats } from '../../hooks';
import { Semester, SemesterFormData, SemesterStatus } from '../../types';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import ConfirmModal from '../../components/common/ConfirmModal';
import {
  Calendar,
  Plus,
  Edit2,
  Trash2,
  ChevronRight,
  RefreshCw,
  Clock,
  CheckCircle,
  Users,
  FileText,
  AlertCircle,
  ChevronLeft,
  Archive,
} from 'lucide-react';

// Valid status transitions
const STATUS_TRANSITIONS: Record<SemesterStatus, SemesterStatus[]> = {
  PLANNING: ['REGISTRATION'],
  REGISTRATION: ['REVIEW'],
  REVIEW: ['VERIFICATION'],
  VERIFICATION: ['EXECUTION'],
  EXECUTION: [],
  ARCHIVED: [],
};

const ITEMS_PER_PAGE = 5;

export default function SemesterManagement() {
  const { currentPeriod, refreshPeriods } = usePeriod();
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  
  // Use React Query to fetch semesters with stats - single API call, cached, paginated
  const { data: semestersResponse, refetch: refetchSemesters } = usePeriodsWithStats({
    page: currentPage,
    limit: ITEMS_PER_PAGE,
    includeStats: true,
  });
  
  // Extract data and pagination from response
  const semesters = semestersResponse?.data || [];
  const pagination = semestersResponse?.pagination || { page: 1, total: 0, totalPages: 1, hasMore: false };
  
  const [loading, setLoading] = useState(false);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isTransitionModalOpen, setIsTransitionModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isArchiveModalOpen, setIsArchiveModalOpen] = useState(false);
  const [selectedSemester, setSelectedSemester] = useState<Semester | null>(null);
  const [targetStatus, setTargetStatus] = useState<SemesterStatus | null>(null);

  const initialFormData: SemesterFormData = {
    code: '',
    name: '',
    academicYear: '',
    planningStartDate: undefined,
    planningEndDate: undefined,
    registrationStartDate: undefined,
    registrationEndDate: undefined,
    reviewDeadline: undefined,
    verificationDate: undefined,
    phase1Deadline: undefined,
    phase2Deadline: undefined,
    maxApplicationsPerStudent: 3,
    autoTransition: true,
  };

  const [formData, setFormData] = useState<SemesterFormData>(initialFormData);

  const handleCreate = () => {
    setSelectedSemester(null);
    setFormData(initialFormData);
    setIsFormModalOpen(true);
  };

  const handleEdit = (semester: Semester) => {
    setSelectedSemester(semester);
    setFormData({
      code: semester.code,
      name: semester.name,
      academicYear: semester.academicYear,
      planningStartDate: semester.planningStartDate
        ? new Date(semester.planningStartDate).toISOString().slice(0, 10)
        : undefined,
      planningEndDate: semester.planningEndDate
        ? new Date(semester.planningEndDate).toISOString().slice(0, 10)
        : undefined,
      registrationStartDate: semester.registrationStartDate
        ? new Date(semester.registrationStartDate).toISOString().slice(0, 10)
        : undefined,
      registrationEndDate: semester.registrationEndDate
        ? new Date(semester.registrationEndDate).toISOString().slice(0, 10)
        : undefined,
      reviewDeadline: semester.reviewDeadline
        ? new Date(semester.reviewDeadline).toISOString().slice(0, 10)
        : undefined,
      verificationDate: semester.verificationDate
        ? new Date(semester.verificationDate).toISOString().slice(0, 10)
        : undefined,
      phase1Deadline: semester.phase1Deadline
        ? new Date(semester.phase1Deadline).toISOString().slice(0, 10)
        : undefined,
      phase2Deadline: semester.phase2Deadline
        ? new Date(semester.phase2Deadline).toISOString().slice(0, 10)
        : undefined,
      maxApplicationsPerStudent: semester.maxApplicationsPerStudent,
      autoTransition: semester.autoTransition,
    });
    setIsFormModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (selectedSemester) {
        await periodService.update(selectedSemester.id, formData);
      } else {
        await periodService.create(formData);
      }
      setIsFormModalOpen(false);
      // Refresh both context and paginated list
      await Promise.all([refreshPeriods(), refetchSemesters()]);
    } catch (error: any) {
      // Error already handled by api service
    } finally {
      setLoading(false);
    }
  };

  const handleTransitionClick = (semester: Semester, status: SemesterStatus) => {
    setSelectedSemester(semester);
    setTargetStatus(status);
    setIsTransitionModalOpen(true);
  };

  const handleTransition = async () => {
    if (!selectedSemester || !targetStatus) return;

    setLoading(true);
    try {
      await periodService.transition(selectedSemester.id, targetStatus);
      setIsTransitionModalOpen(false);
      // Refresh both context and paginated list
      await Promise.all([refreshPeriods(), refetchSemesters()]);
    } catch (error: any) {
      // Error already handled by api service
    } finally {
      setLoading(false);
    }
  };

  const handleActivate = async (semester: Semester) => {
    setLoading(true);
    try {
      await periodService.setCurrent(semester.id);
      // Refresh both context and paginated list
      await Promise.all([refreshPeriods(), refetchSemesters()]);
    } catch (error: any) {
      // Error already handled by api service
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteClick = (semester: Semester) => {
    setSelectedSemester(semester);
    setIsDeleteModalOpen(true);
  };

  const handleDelete = async () => {
    if (!selectedSemester) return;

    setLoading(true);
    try {
      await periodService.delete(selectedSemester.id);
      setIsDeleteModalOpen(false);
      // Refresh both context and paginated list
      await Promise.all([refreshPeriods(), refetchSemesters()]);
    } catch (error: any) {
      // Error already handled by api service
    } finally {
      setLoading(false);
    }
  };

  const handleArchiveClick = (semester: Semester) => {
    setSelectedSemester(semester);
    setIsArchiveModalOpen(true);
  };

  const handleArchive = async () => {
    if (!selectedSemester) return;

    setLoading(true);
    try {
      await periodService.archive(selectedSemester.id);
      setIsArchiveModalOpen(false);
      // Refresh both context and paginated list
      await Promise.all([refreshPeriods(), refetchSemesters()]);
    } catch (error: any) {
      // Error already handled by api service
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date: string | Date | null | undefined) => {
    if (!date) return 'Not set';
    const options: Intl.DateTimeFormatOptions = {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    };
    return new Date(date).toLocaleDateString('en-US', options);
  };

  const getNextStatuses = (status: SemesterStatus): SemesterStatus[] => {
    return STATUS_TRANSITIONS[status] || [];
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-end space-x-3">
        <Button variant="secondary" onClick={() => { refetchSemesters(); refreshPeriods(); }}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
        <Button onClick={handleCreate}>
          <Plus className="h-4 w-4 mr-2" />
          Create Period
        </Button>
      </div>

      {/* Active Semester Banner */}
      {currentPeriod && (
        <div className="bg-gradient-to-r from-[#7C2946] to-[#9e3a5d] rounded-xl p-6 text-white shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/70 text-sm font-medium mb-1">Current Active Period</p>
              <h2 className="text-2xl font-bold">
                {currentPeriod.code} - {currentPeriod.name}
              </h2>
              <p className="text-white/80 mt-1">
                Academic Year: {currentPeriod.academicYear}
              </p>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center px-4 py-1.5 rounded-full text-sm font-medium bg-white/20 backdrop-blur-sm">
                {getPeriodStatusLabel(currentPeriod.status)}
              </span>
              <p className="text-white/70 text-xs mt-2 max-w-xs">
                {getPeriodStatusDescription(currentPeriod.status)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Pagination Info & Controls */}
      {pagination.total > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-600">
            Showing <span className="font-medium text-gray-900">{(pagination.page - 1) * ITEMS_PER_PAGE + 1}</span> to{' '}
            <span className="font-medium text-gray-900">{Math.min(pagination.page * ITEMS_PER_PAGE, pagination.total)}</span> of{' '}
            <span className="font-medium text-gray-900">{pagination.total}</span> periods
          </p>
          {pagination.totalPages > 1 && (
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="h-4 w-4 text-gray-600" />
              </button>
              <div className="flex items-center space-x-1">
                {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                  .filter((page) => page === 1 || page === pagination.totalPages || Math.abs(page - currentPage) <= 1)
                  .map((page, idx, arr) => {
                    const prevPage = arr[idx - 1];
                    const showEllipsis = prevPage && page - prevPage > 1;
                    return (
                      <span key={page} className="flex items-center">
                        {showEllipsis && <span className="px-2 text-gray-400">...</span>}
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
              <button
                onClick={() => setCurrentPage((p) => Math.min(pagination.totalPages, p + 1))}
                disabled={currentPage === pagination.totalPages}
                className="p-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="h-4 w-4 text-gray-600" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Semester List */}
      <div className="space-y-4">
        {semesters.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <Calendar className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Periods Yet</h3>
            <p className="text-gray-500 mb-6">
              Create your first period to start managing thesis registrations.
            </p>
            <Button onClick={handleCreate}>
              <Plus className="h-4 w-4 mr-2" />
              Create First Period
            </Button>
          </div>
        ) : (
          semesters.map((semester: any) => {
            const nextStatuses = getNextStatuses(semester.status);
            // Stats now come directly from the semester object (included in API response)
            const topicCount = semester._count?.topics || semester.stats?.totalTopics || 0;
            const registrationCount = semester.stats?.totalRegistrations || 0;

            return (
              <div
                key={semester.id}
                className={`bg-white rounded-xl border ${
                  semester.isActive
                    ? 'border-[#7C2946] ring-1 ring-[#7C2946]/20'
                    : 'border-gray-200'
                } overflow-hidden transition-shadow hover:shadow-md`}
              >
                {/* Card Header */}
                <div className="px-6 py-4 flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-3">
                      <h3 className="text-lg font-semibold text-gray-900">{semester.code}</h3>
                      {semester.isActive && (
                        <span className="px-2.5 py-0.5 text-xs font-medium bg-green-100 text-green-700 rounded-full">
                          Active
                        </span>
                      )}
                    </div>
                    <span className="text-gray-300">•</span>
                    <p className="text-gray-600">{semester.name}</p>
                  </div>
                  <span
                    className={`px-3 py-1 text-sm font-medium rounded-full ${getPeriodStatusColor(semester.status)}`}
                  >
                    {getPeriodStatusLabel(semester.status)}
                  </span>
                </div>

                {/* Card Body */}
                <div className="px-6 pb-4 space-y-4">
                  {/* Info Row */}
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center space-x-6 text-gray-600">
                      <div className="flex items-center space-x-1.5">
                        <Calendar className="h-4 w-4 text-gray-400" />
                        <span>{semester.academicYear}</span>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <Users className="h-4 w-4 text-gray-400" />
                        <span>Max {semester.maxApplicationsPerStudent} apps/student</span>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="flex items-center space-x-1.5">
                        <FileText className="h-4 w-4 text-[#7C2946]" />
                        <span className="text-gray-700">
                          <span className="font-medium text-gray-900">{topicCount}</span> Topics
                        </span>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <CheckCircle className="h-4 w-4 text-[#7C2946]" />
                        <span className="text-gray-700">
                          <span className="font-medium text-gray-900">{registrationCount}</span> Registrations
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Timeline */}
                  <div className="bg-gray-50 rounded-lg px-4 py-3">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center space-x-2">
                        <div className="flex items-center space-x-1.5 text-gray-600">
                          <Calendar className="h-3.5 w-3.5" />
                          <span className="font-medium">Registration:</span>
                        </div>
                        <span className="text-gray-900">
                          {semester.registrationStartDate
                            ? `${formatDate(semester.registrationStartDate)} → ${formatDate(semester.registrationEndDate)}`
                            : 'Not set'}
                        </span>
                      </div>
                      <div className="h-4 w-px bg-gray-300"></div>
                      <div className="flex items-center space-x-2">
                        <div className="flex items-center space-x-1.5 text-gray-600">
                          <Clock className="h-3.5 w-3.5" />
                          <span className="font-medium">Review:</span>
                        </div>
                        <span className="text-gray-900">{formatDate(semester.reviewDeadline)}</span>
                      </div>
                      <div className="h-4 w-px bg-gray-300"></div>
                      <div className="flex items-center space-x-2">
                        <div className="flex items-center space-x-1.5 text-gray-600">
                          <CheckCircle className="h-3.5 w-3.5" />
                          <span className="font-medium">Verify:</span>
                        </div>
                        <span className="text-gray-900">{formatDate(semester.verificationDate)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="px-6 py-3 bg-gray-50/50 border-t border-gray-100 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    {/* Status Transition Buttons */}
                    {nextStatuses.map((status) => (
                      <Button
                        key={status}
                        variant="secondary"
                        size="sm"
                        onClick={() => handleTransitionClick(semester, status)}
                        disabled={loading}
                      >
                        <ChevronRight className="h-4 w-4 mr-1" />
                        Move to {getPeriodStatusLabel(status)}
                      </Button>
                    ))}

                    {/* Archive Button - for EXECUTION semesters */}
                    {semester.status === 'EXECUTION' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleArchiveClick(semester)}
                        disabled={loading}
                      >
                        <Archive className="h-4 w-4 mr-1" />
                        Archive Period
                      </Button>
                    )}

                    {/* Activate Button */}
                    {!semester.isActive && semester.status !== 'EXECUTION' && semester.status !== 'ARCHIVED' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleActivate(semester)}
                        disabled={loading}
                      >
                        <CheckCircle className="h-4 w-4 mr-1" />
                        Set as Active
                      </Button>
                    )}
                  </div>

                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => handleEdit(semester)}
                      className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                      title="Edit Period"
                      disabled={semester.status === 'EXECUTION' || semester.status === 'ARCHIVED'}
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    {semester.status === 'PLANNING' &&
                      (!semester._count?.topics || semester._count.topics === 0) && (
                        <button
                          onClick={() => handleDeleteClick(semester)}
                          className="p-2 text-gray-500 hover:text-[#7C2946] hover:bg-[#7C2946]/10 rounded-lg transition-colors"
                          title="Delete Period"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create/Edit Modal */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        title={selectedSemester ? 'Edit Period' : 'Create New Period'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Period Code *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., HK252"
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946]/20 focus:border-[#7C2946]"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                disabled={!!selectedSemester}
              />
              <p className="text-xs text-gray-500 mt-1">
                Format: HK + Year (2 digits) + Semester (1 digit)
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Academic Year *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., 2024-2025"
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946]/20 focus:border-[#7C2946]"
                value={formData.academicYear}
                onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Period Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Học kỳ 2 năm 2025"
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946]/20 focus:border-[#7C2946]"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="border-t border-gray-200 pt-6">
            <h4 className="text-sm font-semibold text-gray-900 mb-4">Period Configuration</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Registration Start
                </label>
                <input
                  type="date"
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946]/20 focus:border-[#7C2946]"
                  value={formData.registrationStartDate || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, registrationStartDate: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Registration End
                </label>
                <input
                  type="date"
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946]/20 focus:border-[#7C2946]"
                  value={formData.registrationEndDate || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, registrationEndDate: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Review Deadline
                </label>
                <input
                  type="date"
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946]/20 focus:border-[#7C2946]"
                  value={formData.reviewDeadline || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, reviewDeadline: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Verification Date
                </label>
                <input
                  type="date"
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946]/20 focus:border-[#7C2946]"
                  value={formData.verificationDate || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, verificationDate: e.target.value })
                  }
                />
              </div>
            </div>
          </div>

          <div className="border-t border-gray-200 pt-6">
            <h4 className="text-sm font-semibold text-gray-900 mb-4">Thesis Deadlines</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Phase 1 Deadline (Preliminary Report)
                </label>
                <input
                  type="date"
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946]/20 focus:border-[#7C2946]"
                  value={formData.phase1Deadline || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, phase1Deadline: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Phase 2 Deadline (Final Report)
                </label>
                <input
                  type="date"
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946]/20 focus:border-[#7C2946]"
                  value={formData.phase2Deadline || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, phase2Deadline: e.target.value })
                  }
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Max Applications Per Student
              </label>
              <input
                type="number"
                min={1}
                max={10}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946]/20 focus:border-[#7C2946]"
                value={formData.maxApplicationsPerStudent || 3}
                onChange={(e) =>
                  setFormData({ ...formData, maxApplicationsPerStudent: parseInt(e.target.value) })
                }
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Auto-Transition
              </label>
              <label className="flex items-center space-x-3 mt-2 cursor-pointer">
                <div className="relative">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={formData.autoTransition ?? true}
                    onChange={(e) =>
                      setFormData({ ...formData, autoTransition: e.target.checked })
                    }
                  />
                  <div className="w-10 h-5 bg-gray-300 rounded-full peer-checked:bg-[#7C2946] transition-colors"></div>
                  <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full shadow peer-checked:translate-x-5 transition-transform"></div>
                </div>
                <span className="text-sm text-gray-600">
                  Automatically transition phases when deadlines pass
                </span>
              </label>
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsFormModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Saving...' : selectedSemester ? 'Update Period' : 'Create Period'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Transition Confirmation Modal */}
      <Modal
        isOpen={isTransitionModalOpen}
        onClose={() => setIsTransitionModalOpen(false)}
        title="Confirm Status Transition"
      >
        <div className="space-y-6">
          <div className="flex items-center justify-center space-x-4 py-4">
            <span
              className={`inline-flex items-center px-4 py-1.5 rounded-full text-sm font-medium ${getPeriodStatusColor(
                selectedSemester?.status || 'PLANNING'
              )}`}
            >
              {getPeriodStatusLabel(selectedSemester?.status || 'PLANNING')}
            </span>
            <ChevronRight className="h-5 w-5 text-gray-400" />
            <span
              className={`inline-flex items-center px-4 py-1.5 rounded-full text-sm font-medium ${getPeriodStatusColor(
                targetStatus || 'PLANNING'
              )}`}
            >
              {getPeriodStatusLabel(targetStatus || 'PLANNING')}
            </span>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <div className="flex">
              <AlertCircle className="h-5 w-5 text-amber-600 mr-3 flex-shrink-0" />
              <div>
                <h4 className="text-sm font-medium text-amber-800">Important</h4>
                <p className="text-sm text-amber-700 mt-1">
                  {targetStatus === 'REGISTRATION' &&
                    'This will open registration for students. Make sure all topics are configured.'}
                  {targetStatus === 'REVIEW' &&
                    'This will close registration. Students will no longer be able to apply.'}
                  {targetStatus === 'VERIFICATION' &&
                    'This will close the review period. Instructors will no longer be able to review applications.'}
                  {targetStatus === 'EXECUTION' &&
                    'This will move the period to execution phase. Students will begin thesis work and submissions.'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
            <Button variant="outline" onClick={() => setIsTransitionModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleTransition} disabled={loading}>
              {loading ? 'Processing...' : 'Confirm Transition'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDelete}
        title="Delete Period"
        message={
          <div>
            <p className="font-medium text-gray-900 mb-1">
              Are you sure you want to delete this period?
            </p>
            <p>
              Period <span className="font-medium">{selectedSemester?.code}</span> will be permanently deleted.
              This action cannot be undone.
            </p>
          </div>
        }
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        isLoading={loading}
      />

      {/* Archive Confirmation Modal */}
      <ConfirmModal
        isOpen={isArchiveModalOpen}
        onClose={() => setIsArchiveModalOpen(false)}
        onConfirm={handleArchive}
        title="Archive Period"
        message={
          <div>
            <p className="font-medium text-gray-900 mb-2">
              Are you sure you want to archive this period?
            </p>
            <p className="mb-3">
              Period <span className="font-medium">{selectedSemester?.code}</span> will be moved to ARCHIVED status.
            </p>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
              <div className="flex">
                <AlertCircle className="h-5 w-5 text-amber-600 mr-2 flex-shrink-0" />
                <div className="text-sm text-amber-700">
                  <p className="font-medium text-amber-800 mb-1">Requirements:</p>
                  <ul className="list-disc list-inside space-y-0.5">
                    <li>Period must be in EXECUTION status</li>
                    <li>All theses must be marked as COMPLETED</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        }
        confirmText="Archive"
        cancelText="Cancel"
        variant="warning"
        isLoading={loading}
      />
    </div>
  );
}
