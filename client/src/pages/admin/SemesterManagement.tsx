import { useState, useEffect } from 'react';
import { semesterService } from '../../services/api';
import {
  useSemester,
  getSemesterStatusLabel,
  getSemesterStatusColor,
} from '../../contexts/SemesterContext';
import { Semester, SemesterFormData, SemesterStatus } from '../../types';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import {
  Calendar,
  Plus,
  Edit2,
  Trash2,
  ArrowRight,
  CheckCircle,
  Settings,
  AlertCircle,
  Play,
  Archive,
  Clock,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';

// Valid status transitions
const STATUS_TRANSITIONS: Record<SemesterStatus, SemesterStatus[]> = {
  PLANNING: ['REGISTRATION'],
  REGISTRATION: ['REVIEW'],
  REVIEW: ['VERIFICATION'],
  VERIFICATION: ['COMPLETED'],
  COMPLETED: [],
};

const STATUS_ICONS: Record<SemesterStatus, React.ElementType> = {
  PLANNING: Settings,
  REGISTRATION: Play,
  REVIEW: Clock,
  VERIFICATION: CheckCircle,
  COMPLETED: Archive,
};

export default function SemesterManagement() {
  const { availableSemesters, refreshSemesters, currentSemester } = useSemester();
  const [loading, setLoading] = useState(false);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isTransitionModalOpen, setIsTransitionModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedSemester, setSelectedSemester] = useState<Semester | null>(null);
  const [targetStatus, setTargetStatus] = useState<SemesterStatus | null>(null);
  const [semesterStats, setSemesterStats] = useState<Record<string, any>>({});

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
    maxApplicationsPerStudent: 3,
  };

  const [formData, setFormData] = useState<SemesterFormData>(initialFormData);

  // Fetch semesters on mount
  useEffect(() => {
    refreshSemesters();
  }, []);

  // Fetch stats for each semester
  useEffect(() => {
    const fetchStats = async () => {
      const stats: Record<string, any> = {};
      for (const semester of availableSemesters) {
        try {
          const data = await semesterService.getStats(semester.id);
          stats[semester.id] = data;
        } catch {
          stats[semester.id] = null;
        }
      }
      setSemesterStats(stats);
    };

    if (availableSemesters.length > 0) {
      fetchStats();
    }
  }, [availableSemesters]);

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
        ? new Date(semester.planningStartDate).toISOString().slice(0, 16)
        : undefined,
      planningEndDate: semester.planningEndDate
        ? new Date(semester.planningEndDate).toISOString().slice(0, 16)
        : undefined,
      registrationStartDate: semester.registrationStartDate
        ? new Date(semester.registrationStartDate).toISOString().slice(0, 16)
        : undefined,
      registrationEndDate: semester.registrationEndDate
        ? new Date(semester.registrationEndDate).toISOString().slice(0, 16)
        : undefined,
      reviewDeadline: semester.reviewDeadline
        ? new Date(semester.reviewDeadline).toISOString().slice(0, 16)
        : undefined,
      verificationDate: semester.verificationDate
        ? new Date(semester.verificationDate).toISOString().slice(0, 16)
        : undefined,
      maxApplicationsPerStudent: semester.maxApplicationsPerStudent,
    });
    setIsFormModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (selectedSemester) {
        await semesterService.update(selectedSemester.id, formData);
      } else {
        await semesterService.create(formData);
      }
      setIsFormModalOpen(false);
      refreshSemesters();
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
      await semesterService.transition(selectedSemester.id, targetStatus);
      setIsTransitionModalOpen(false);
      refreshSemesters();
    } catch (error: any) {
      // Error already handled by api service
    } finally {
      setLoading(false);
    }
  };

  const handleActivate = async (semester: Semester) => {
    setLoading(true);
    try {
      await semesterService.activate(semester.id);
      refreshSemesters();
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
      await semesterService.delete(selectedSemester.id);
      setIsDeleteModalOpen(false);
      refreshSemesters();
    } catch (error: any) {
      // Error already handled by api service
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date: string | Date | null | undefined) => {
    if (!date) return 'Not set';
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getNextStatuses = (status: SemesterStatus): SemesterStatus[] => {
    return STATUS_TRANSITIONS[status] || [];
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 px-6 py-4">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Semester Management</h1>
            <p className="text-sm text-gray-500 mt-1">
              Create and manage academic semesters
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <Button variant="secondary" onClick={() => refreshSemesters()}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
            <Button onClick={handleCreate}>
              <Plus className="h-4 w-4 mr-2" />
              Create Semester
            </Button>
          </div>
        </div>
      </div>

      {/* Active Semester Banner */}
      {currentSemester && (
        <div className="bg-gradient-to-r from-[#7C2946] to-[#a13a5c] rounded-lg p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/80 text-sm mb-1">Current Active Semester</p>
              <h2 className="text-2xl font-bold">
                {currentSemester.code} - {currentSemester.name}
              </h2>
              <p className="text-white/90 mt-1">
                Academic Year: {currentSemester.academicYear}
              </p>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-white/20">
                {getSemesterStatusLabel(currentSemester.status)}
              </span>
              {currentSemester.status === 'REGISTRATION' &&
                currentSemester.registrationStartDate && currentSemester.registrationEndDate && (
                <p className="text-white/80 text-sm mt-2">
                  Registration: {formatDate(currentSemester.registrationStartDate)} -{' '}
                  {formatDate(currentSemester.registrationEndDate)}
                </p>
              )}
              {currentSemester.status === 'REVIEW' && currentSemester.reviewDeadline && (
                <p className="text-white/80 text-sm mt-2">
                  Review Deadline: {formatDate(currentSemester.reviewDeadline)}
                </p>
              )}
              {currentSemester.status === 'VERIFICATION' && currentSemester.verificationDate && (
                <p className="text-white/80 text-sm mt-2">
                  Verification Date: {formatDate(currentSemester.verificationDate)}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Semester Cards */}
      <div className="space-y-4">
          {availableSemesters.length === 0 ? (
            <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
              <Calendar className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Semesters Yet</h3>
              <p className="text-gray-500 mb-4">
                Create your first semester to start managing thesis registrations.
              </p>
              <Button onClick={handleCreate}>
                <Plus className="h-4 w-4 mr-2" />
                Create First Semester
              </Button>
            </div>
          ) : (
            availableSemesters.map((semester) => {
              const StatusIcon = STATUS_ICONS[semester.status];
              const stats = semesterStats[semester.id];
              const nextStatuses = getNextStatuses(semester.status);

              return (
                <div
                  key={semester.id}
                  className={`bg-white rounded-lg border ${
                    semester.isActive ? 'border-[#7C2946] ring-2 ring-[#7C2946]/20' : 'border-gray-200'
                  } overflow-hidden`}
                >
                  {/* Card Header */}
                  <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div
                        className={`p-2 rounded-lg ${getSemesterStatusColor(semester.status)}`}
                      >
                        <StatusIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <h3 className="text-lg font-semibold text-gray-900">
                            {semester.code}
                          </h3>
                          {semester.isActive && (
                            <span className="px-2 py-0.5 text-xs font-medium bg-green-100 text-green-800 rounded-full">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-500">{semester.name}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span
                        className={`px-3 py-1 text-sm font-medium rounded-full ${getSemesterStatusColor(
                          semester.status
                        )}`}
                      >
                        {getSemesterStatusLabel(semester.status)}
                      </span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="px-6 py-4 space-y-3">
                    {/* Row 1: Settings & Statistics */}
                    <div className="flex items-center justify-between text-sm">
                      {/* Left: Settings */}
                      <div className="flex items-center space-x-4">
                        <div className="flex items-center space-x-1.5">
                          <span className="text-gray-500">Year:</span>
                          <span className="font-medium text-gray-900">{semester.academicYear}</span>
                        </div>
                        <span className="text-gray-300">|</span>
                        <div className="flex items-center space-x-1.5">
                          <span className="text-gray-500">Max Apps:</span>
                          <span className="font-medium text-gray-900">{semester.maxApplicationsPerStudent}/student</span>
                        </div>
                      </div>
                      {/* Right: Statistics */}
                      <div className="flex items-center space-x-4">
                        <div className="flex items-center space-x-1.5">
                          <span className="text-gray-500">Topics:</span>
                          <span className="font-semibold text-[#7C2946] tabular-nums">{semester._count?.topics || stats?.totalTopics || 0}</span>
                        </div>
                        <span className="text-gray-300">|</span>
                        <div className="flex items-center space-x-1.5">
                          <span className="text-gray-500">Registrations:</span>
                          <span className="font-semibold text-[#7C2946] tabular-nums">{stats?.totalRegistrations || 0}</span>
                        </div>
                      </div>
                    </div>

                    {/* Row 2: Timeline Dates */}
                    <div className="flex items-center bg-gray-50 rounded-lg px-4 py-2.5 text-sm">
                      <div className="flex items-center space-x-2 flex-1 min-w-0">
                        <Calendar className="h-4 w-4 text-gray-400 flex-shrink-0" />
                        <span className="text-gray-500 flex-shrink-0">Registration:</span>
                        <span className="text-gray-900 truncate">
                          {semester.registrationStartDate
                            ? `${formatDate(semester.registrationStartDate)}${semester.registrationEndDate ? ` → ${formatDate(semester.registrationEndDate)}` : ''}`
                            : 'Not set'}
                        </span>
                      </div>
                      <div className="h-4 w-px bg-gray-300 mx-3 flex-shrink-0"></div>
                      <div className="flex items-center space-x-2 flex-shrink-0">
                        <Clock className="h-4 w-4 text-gray-400" />
                        <span className="text-gray-500">Review:</span>
                        <span className="text-gray-900">{formatDate(semester.reviewDeadline)}</span>
                      </div>
                      <div className="h-4 w-px bg-gray-300 mx-3 flex-shrink-0"></div>
                      <div className="flex items-center space-x-2 flex-shrink-0">
                        <CheckCircle className="h-4 w-4 text-gray-400" />
                        <span className="text-gray-500">Verify:</span>
                        <span className="text-gray-900">{formatDate(semester.verificationDate)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="px-6 py-3 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      {/* Transition Buttons */}
                      {nextStatuses.map((status) => (
                        <Button
                          key={status}
                          variant="secondary"
                          size="sm"
                          onClick={() => handleTransitionClick(semester, status)}
                          disabled={loading}
                        >
                          <ArrowRight className="h-4 w-4 mr-1" />
                          Move to {getSemesterStatusLabel(status)}
                        </Button>
                      ))}

                      {/* Activate Button */}
                      {!semester.isActive && semester.status !== 'COMPLETED' && (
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

                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleEdit(semester)}
                        className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                        title="Edit Semester"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      {semester.status === 'PLANNING' &&
                        (!semester._count?.topics || semester._count.topics === 0) && (
                          <button
                            onClick={() => handleDeleteClick(semester)}
                            className="p-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete Semester"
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
        title={selectedSemester ? 'Edit Semester' : 'Create New Semester'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Semester Code *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., HK252"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                disabled={!!selectedSemester}
              />
              <p className="text-xs text-gray-500 mt-1">
                Format: HK + Year (2 digits) + Semester (1 digit)
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Academic Year *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., 2024-2025"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                value={formData.academicYear}
                onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Semester Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Học kỳ 2 năm 2025"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="border-t border-gray-200 pt-4 mt-4">
            <h4 className="text-sm font-medium text-gray-900 mb-3">Period Configuration</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Registration Start
                </label>
                <input
                  type="datetime-local"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  value={formData.registrationStartDate || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, registrationStartDate: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Registration End
                </label>
                <input
                  type="datetime-local"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  value={formData.registrationEndDate || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, registrationEndDate: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Review Deadline
                </label>
                <input
                  type="datetime-local"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  value={formData.reviewDeadline || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, reviewDeadline: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Verification Date
                </label>
                <input
                  type="datetime-local"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  value={formData.verificationDate || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, verificationDate: e.target.value })
                  }
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Max Applications Per Student
            </label>
            <input
              type="number"
              min={1}
              max={10}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              value={formData.maxApplicationsPerStudent || 3}
              onChange={(e) =>
                setFormData({ ...formData, maxApplicationsPerStudent: parseInt(e.target.value) })
              }
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsFormModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Saving...' : selectedSemester ? 'Update Semester' : 'Create Semester'}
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
        <div className="space-y-4">
          <div className="flex items-center justify-center space-x-4 py-6">
            <div className="text-center">
              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getSemesterStatusColor(
                  selectedSemester?.status || 'PLANNING'
                )}`}
              >
                {getSemesterStatusLabel(selectedSemester?.status || 'PLANNING')}
              </span>
            </div>
            <ChevronRight className="h-6 w-6 text-gray-400" />
            <div className="text-center">
              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getSemesterStatusColor(
                  targetStatus || 'PLANNING'
                )}`}
              >
                {getSemesterStatusLabel(targetStatus || 'PLANNING')}
              </span>
            </div>
          </div>

          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <div className="flex">
              <AlertCircle className="h-5 w-5 text-yellow-600 mr-3 flex-shrink-0" />
              <div>
                <h4 className="text-sm font-medium text-yellow-800">Important</h4>
                <p className="text-sm text-yellow-700 mt-1">
                  {targetStatus === 'REGISTRATION' &&
                    'This will open registration for students. Make sure all topics are configured.'}
                  {targetStatus === 'REVIEW' &&
                    'This will close registration. Students will no longer be able to apply.'}
                  {targetStatus === 'VERIFICATION' &&
                    'This will close the review period. Instructors will no longer be able to review applications.'}
                  {targetStatus === 'COMPLETED' &&
                    'This will archive the semester. No further changes will be allowed.'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <Button variant="secondary" onClick={() => setIsTransitionModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleTransition} disabled={loading}>
              {loading ? 'Processing...' : 'Confirm Transition'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete Semester"
      >
        <div className="space-y-4">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex">
              <AlertCircle className="h-5 w-5 text-red-600 mr-3 flex-shrink-0" />
              <div>
                <h4 className="text-sm font-medium text-red-800">Warning</h4>
                <p className="text-sm text-red-700 mt-1">
                  Are you sure you want to delete semester{' '}
                  <strong>{selectedSemester?.code}</strong>? This action cannot be undone.
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <Button variant="secondary" onClick={() => setIsDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleDelete}
              disabled={loading}
              className="bg-red-600 hover:bg-red-700"
            >
              {loading ? 'Deleting...' : 'Delete Semester'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

