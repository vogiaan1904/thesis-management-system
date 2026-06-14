import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { periodService } from '../../services/api';
import {
  usePeriod,
  getPeriodStatusLabel,
  getPeriodStatusColor,
} from '../../contexts/PeriodContext';
import { usePeriodsWithStats } from '../../hooks';
import { Semester, SemesterFormData, SemesterStatus } from '../../types';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import ConfirmModal from '../../components/common/ConfirmModal';
import Dropdown from '../../components/common/Dropdown';
import {
  Calendar,
  Plus,
  Edit2,
  Trash2,
  ChevronRight,
  RefreshCw,
  Users,
  FileText,
  Archive,
  CheckCircle,
  ClipboardList,
  BookOpen,
  GraduationCap,
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import TablePagination from '../../components/common/TablePagination';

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

// Ordered lifecycle phases shown in the per-period tracker (ARCHIVED is terminal, not a node)
const LIFECYCLE_PHASES: SemesterStatus[] = [
  'PLANNING',
  'REGISTRATION',
  'REVIEW',
  'VERIFICATION',
  'EXECUTION',
];

const PHASE_LABELS: Record<string, string> = {
  PLANNING: 'Planning',
  REGISTRATION: 'Registration',
  REVIEW: 'Review',
  VERIFICATION: 'Verification',
  EXECUTION: 'Execution',
};

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MS_PER_DAY = 86_400_000;

const toDate = (value: string | Date | null | undefined): Date | null =>
  value ? new Date(value) : null;

// "09 Mar"
const formatDay = (d: Date) => `${String(d.getDate()).padStart(2, '0')} ${MONTH_ABBR[d.getMonth()]}`;

// "08–22 Feb" (same month) or "28 Jul – 03 Aug" (spanning months); single date falls back to formatDay
const formatRange = (start: Date | null, end: Date | null): string => {
  if (!start && !end) return '';
  if (start && end) {
    if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
      return `${String(start.getDate()).padStart(2, '0')}–${String(end.getDate()).padStart(2, '0')} ${MONTH_ABBR[start.getMonth()]}`;
    }
    return `${formatDay(start)} – ${formatDay(end)}`;
  }
  return formatDay((start || end) as Date);
};

// Compact relative duration: "5d", "3wk", "2mo"
const formatDuration = (days: number): string => {
  const d = Math.abs(days);
  if (d >= 45) return `${Math.round(d / 30)}mo`;
  if (d >= 14) return `${Math.round(d / 7)}wk`;
  return `${d}d`;
};

const getPhaseWindow = (
  phase: SemesterStatus,
  s: any,
): { start: Date | null; end: Date | null } => {
  switch (phase) {
    case 'PLANNING':
      return { start: toDate(s.planningStartDate), end: toDate(s.planningEndDate) };
    case 'REGISTRATION':
      return { start: toDate(s.registrationStartDate), end: toDate(s.registrationEndDate) };
    case 'REVIEW':
      return { start: null, end: toDate(s.reviewDeadline) };
    case 'VERIFICATION':
      return { start: null, end: toDate(s.verificationDate) };
    case 'EXECUTION':
      return { start: null, end: toDate(s.submissionDeadline) };
    default:
      return { start: null, end: null };
  }
};

const getPhaseDateLabel = (phase: SemesterStatus, s: any): string => {
  const { start, end } = getPhaseWindow(phase, s);
  if (phase === 'PLANNING' || phase === 'REGISTRATION') return formatRange(start, end);
  return end ? formatDay(end) : '';
};

type PhaseTiming = { label: string; tone: 'ok' | 'warn' | 'overdue' } | null;

// Today-relative status for the period's current phase (e.g. "6d left", "overdue 3mo")
const getCurrentPhaseTiming = (phase: SemesterStatus, s: any, now: Date): PhaseTiming => {
  const { start, end } = getPhaseWindow(phase, s);
  if (start && now < start) {
    const days = Math.ceil((start.getTime() - now.getTime()) / MS_PER_DAY);
    return { label: `starts in ${formatDuration(days)}`, tone: 'ok' };
  }
  if (!end) return null;
  const days = Math.ceil((end.getTime() - now.getTime()) / MS_PER_DAY);
  if (days < 0) return { label: `overdue ${formatDuration(days)}`, tone: 'overdue' };
  if (days === 0) return { label: 'due today', tone: 'warn' };
  if (days <= 3) return { label: `${formatDuration(days)} left`, tone: 'warn' };
  return { label: `${formatDuration(days)} left`, tone: 'ok' };
};

const TIMING_TONE: Record<string, string> = {
  ok: 'bg-green-100 text-green-700',
  warn: 'bg-yellow-100 text-yellow-800',
  overdue: 'bg-amber-100 text-amber-800',
};

// Horizontal lifecycle stepper: fuses period status with its phase dates and a today-relative hint
function LifecycleTracker({ semester }: { semester: any }) {
  const now = new Date();
  const isArchived = semester.status === 'ARCHIVED';
  const currentIndex = isArchived
    ? LIFECYCLE_PHASES.length
    : LIFECYCLE_PHASES.indexOf(semester.status as SemesterStatus);

  return (
    <div className="mt-3 flex items-start">
      {LIFECYCLE_PHASES.map((phase, i) => {
        const isDone = i < currentIndex;
        const isCurrent = i === currentIndex;
        const dateLabel = getPhaseDateLabel(phase, semester);
        const timing = isCurrent ? getCurrentPhaseTiming(phase, semester, now) : null;

        return (
          <div key={phase} className="flex-1 min-w-0">
            {/* Connector rail + node */}
            <div className="relative flex h-3 items-center justify-center">
              {i > 0 && (
                <span
                  className={`absolute left-0 top-1/2 h-0.5 w-1/2 -translate-y-1/2 ${
                    i <= currentIndex ? 'bg-[#7C2946]' : 'bg-gray-200'
                  }`}
                />
              )}
              {i < LIFECYCLE_PHASES.length - 1 && (
                <span
                  className={`absolute right-0 top-1/2 h-0.5 w-1/2 -translate-y-1/2 ${
                    i < currentIndex ? 'bg-[#7C2946]' : 'bg-gray-200'
                  }`}
                />
              )}
              <span
                className={`relative z-10 rounded-full ${
                  isCurrent
                    ? 'h-3 w-3 bg-[#7C2946] ring-4 ring-[#7C2946]/15'
                    : isDone
                    ? 'h-2.5 w-2.5 bg-[#7C2946]'
                    : 'h-2.5 w-2.5 border-2 border-gray-300 bg-white'
                }`}
              />
            </div>

            {/* Phase label + date + timing */}
            <div className="mt-1.5 px-1 text-center">
              <p
                className={`truncate text-[10px] font-semibold uppercase tracking-wide ${
                  isCurrent ? 'text-[#7C2946]' : isDone ? 'text-gray-500' : 'text-gray-400'
                }`}
              >
                {PHASE_LABELS[phase]}
              </p>
              <p
                className={`mt-0.5 truncate text-[11px] tabular-nums ${
                  isCurrent ? 'font-medium text-gray-900' : isDone ? 'text-gray-500' : 'text-gray-400'
                }`}
              >
                {dateLabel || '—'}
              </p>
              {timing && (
                <span
                  className={`mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${TIMING_TONE[timing.tone]}`}
                >
                  {timing.label}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function SemesterManagement() {
  const { refreshPeriods } = usePeriod();

  // Fetch the active period with aggregated stats from /periods/current
  const { data: currentPeriod, refetch: refetchCurrentPeriod } = useQuery({
    queryKey: ['periods', 'current-with-stats'],
    queryFn: () => periodService.getCurrent(),
    staleTime: 30_000,
  });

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
    semester: 0,
    academicYear: '',
    planningStartDate: undefined,
    planningEndDate: undefined,
    registrationStartDate: undefined,
    registrationEndDate: undefined,
    reviewDeadline: undefined,
    verificationDate: undefined,
    submissionDeadline: undefined,
    maxApplicationsPerStudent: 3,
    autoTransition: true,
  };

  const [formData, setFormData] = useState<SemesterFormData>(initialFormData);

  // Generate academic year options: current year ± 1
  const academicYearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return [
      `${currentYear - 1}-${currentYear}`,
      `${currentYear}-${currentYear + 1}`,
      `${currentYear + 1}-${currentYear + 2}`,
    ];
  }, []);

  // Auto-generate code from academicYear + semester
  const generatedCode = useMemo(() => {
    if (!formData.academicYear || !formData.semester) return '';
    const [y1, y2] = formData.academicYear.split('-');
    return `SEM${formData.semester}-${y1.substring(2)}${y2.substring(2)}`;
  }, [formData.academicYear, formData.semester]);

  const isEditMode = !!selectedSemester;

  const handleCreate = () => {
    setSelectedSemester(null);
    setFormData(initialFormData);
    setIsFormModalOpen(true);
  };

  const handleEdit = (semester: Semester) => {
    setSelectedSemester(semester);
    const derivedSemester = semester.semester ?? parseInt(semester.code.replace(/^(SEM|HK)/, '')[0]);
    setFormData({
      semester: derivedSemester,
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
      submissionDeadline: semester.submissionDeadline
        ? new Date(semester.submissionDeadline).toISOString().slice(0, 10)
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
        // Edit mode: only send editable fields (exclude semester/academicYear)
        const { semester: _s, academicYear: _a, ...editableFields } = formData;
        await periodService.update(selectedSemester.id, editableFields);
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

  const getNextStatuses = (status: SemesterStatus): SemesterStatus[] => {
    return STATUS_TRANSITIONS[status] || [];
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Periods">
        <Button variant="secondary" onClick={() => { refetchSemesters(); refetchCurrentPeriod(); refreshPeriods(); }}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
        <Button onClick={handleCreate}>
          <Plus className="h-4 w-4 mr-2" />
          Create Period
        </Button>
      </PageHeader>

      <div className="flex gap-4 items-start">
        {/* Active Period - sticky left column */}
        {currentPeriod && (
          <aside className="w-72 flex-shrink-0 sticky top-[72px]">
            <div className="bg-white rounded-xl shadow-sm overflow-hidden">
              {/* Gradient title strip */}
              <div className="bg-gradient-to-r from-[#7C2946] to-[#9e3a5d] px-5 py-3 text-white">
                <div className="flex items-center justify-between">
                  <p className="text-white/70 text-[10px] font-semibold tracking-wider">Current period</p>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-semibold tracking-wider bg-white/20 backdrop-blur-sm rounded">
                    <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    Active
                  </span>
                </div>
                <h2 className="text-lg font-bold leading-tight mt-1">{currentPeriod.code}</h2>
                <p className="text-white/85 text-xs">{currentPeriod.name} · {currentPeriod.academicYear}</p>
              </div>

              {/* Body */}
              <div className="px-5 py-4 space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-gray-600">Status</p>
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold ${getPeriodStatusColor(currentPeriod.status)}`}
                  >
                    {getPeriodStatusLabel(currentPeriod.status)}
                  </span>
                </div>

                {currentPeriod.stats && (
                  <>
                    <div className="border-t border-gray-100 pt-3">
                      <p className="text-xs font-semibold text-gray-600 mb-2 flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5 text-[#7C2946]" strokeWidth={1.5} />
                        Pre-Thesis Topics
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <p className="text-base font-semibold text-gray-900 tabular-nums leading-none">{currentPeriod.stats.topics.total}</p>
                          <p className="text-xs text-gray-600 mt-1">Total</p>
                        </div>
                        <div>
                          <p className="text-base font-semibold text-gray-900 tabular-nums leading-none">{currentPeriod.stats.topics.active}</p>
                          <p className="text-xs text-gray-600 mt-1">Active</p>
                        </div>
                        <div>
                          <p className="text-base font-semibold text-gray-900 tabular-nums leading-none">{currentPeriod.stats.topics.full}</p>
                          <p className="text-xs text-gray-600 mt-1">Full</p>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-gray-100 pt-3">
                      <p className="text-xs font-semibold text-gray-600 mb-2 flex items-center gap-1.5">
                        <ClipboardList className="h-3.5 w-3.5 text-[#7C2946]" strokeWidth={1.5} />
                        Applications
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <p className="text-base font-semibold text-gray-900 tabular-nums leading-none">{currentPeriod.stats.applications.total}</p>
                          <p className="text-xs text-gray-600 mt-1">Total</p>
                        </div>
                        <div>
                          <p className="text-base font-semibold text-gray-900 tabular-nums leading-none">{currentPeriod.stats.applications.pending}</p>
                          <p className="text-xs text-gray-600 mt-1">Pending</p>
                        </div>
                        <div>
                          <p className="text-base font-semibold text-gray-900 tabular-nums leading-none">{currentPeriod.stats.applications.verified}</p>
                          <p className="text-xs text-gray-600 mt-1">Verified</p>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-gray-100 pt-3">
                      <p className="text-xs font-semibold text-gray-600 mb-2 flex items-center gap-1.5">
                        <BookOpen className="h-3.5 w-3.5 text-[#7C2946]" strokeWidth={1.5} />
                        Thesis Enrollments
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <p className="text-base font-semibold text-gray-900 tabular-nums leading-none">{currentPeriod.stats.thesisEnrollments.total}</p>
                          <p className="text-xs text-gray-600 mt-1">Total</p>
                        </div>
                        <div>
                          <p className="text-base font-semibold text-gray-900 tabular-nums leading-none">{currentPeriod.stats.thesisEnrollments.pending}</p>
                          <p className="text-xs text-gray-600 mt-1">Pending</p>
                        </div>
                        <div>
                          <p className="text-base font-semibold text-gray-900 tabular-nums leading-none">{currentPeriod.stats.thesisEnrollments.verified}</p>
                          <p className="text-xs text-gray-600 mt-1">Verified</p>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-gray-100 pt-3">
                      <p className="text-xs font-semibold text-gray-600 mb-2 flex items-center gap-1.5">
                        <GraduationCap className="h-3.5 w-3.5 text-[#7C2946]" strokeWidth={1.5} />
                        Theses
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <p className="text-base font-semibold text-gray-900 tabular-nums leading-none">{currentPeriod.stats.theses.total}</p>
                          <p className="text-xs text-gray-600 mt-1">Total</p>
                        </div>
                        <div>
                          <p className="text-base font-semibold text-gray-900 tabular-nums leading-none">{currentPeriod.stats.theses.inProgress}</p>
                          <p className="text-xs text-gray-600 mt-1">Active</p>
                        </div>
                        <div>
                          <p className="text-base font-semibold text-gray-900 tabular-nums leading-none">{currentPeriod.stats.theses.completed}</p>
                          <p className="text-xs text-gray-600 mt-1">Done</p>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </aside>
        )}

        {/* Period list - right column */}
        <div className="flex-1 min-w-0 space-y-4">
          <TablePagination
            page={currentPage}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={ITEMS_PER_PAGE}
            onPageChange={setCurrentPage}
          />

          <div className="space-y-4">
        {semesters.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <Calendar className="h-12 w-12 text-gray-300 mx-auto mb-4" />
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
            const topicCount = semester._count?.preThesisTopics || semester.stats?.totalTopics || 0;
            const applicationCount = semester.stats?.totalApplications || 0;
            const thesisEnrollmentCount = semester.stats?.totalThesisEnrollments || 0;
            const isActive = semester.isCurrent;
            const isEditable = semester.status !== 'EXECUTION' && semester.status !== 'ARCHIVED';
            const isDeletable = semester.status === 'PLANNING' && (!semester._count?.preThesisTopics || semester._count.preThesisTopics === 0);

            return (
              <div
                key={semester.id}
                className={`bg-white rounded-xl shadow-sm transition-all duration-200 hover:shadow-md ${
                  isActive
                    ? 'ring-1 ring-[#7C2946]/20 border border-[#7C2946]/30'
                    : 'border border-gray-200'
                }`}
              >
                <div className="px-5 pt-4 pb-3">
                  {/* Header: Identity + Status + Counts */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] font-bold text-gray-900">{semester.code}</h3>
                        <span
                          className={`px-2 py-0.5 text-[11px] font-semibold rounded-md ${getPeriodStatusColor(semester.status)}`}
                        >
                          {getPeriodStatusLabel(semester.status)}
                        </span>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider bg-[#7C2946] text-white rounded">
                            <span className="w-1.5 h-1.5 rounded-full bg-white/70" />
                            Active
                          </span>
                        )}
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
                        <span>{semester.name}</span>
                        <span className="text-gray-300">·</span>
                        <span>{semester.academicYear}</span>
                        <span className="text-gray-300">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" strokeWidth={1.5} />
                          Max {semester.maxApplicationsPerStudent} apps
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <div className="flex items-center gap-1.5 text-xs text-gray-600">
                        <FileText className="h-3.5 w-3.5 text-[#7C2946]" strokeWidth={1.5} />
                        <span className="font-semibold text-gray-900">{topicCount}</span>
                        <span>topics</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-gray-600">
                        <ClipboardList className="h-3.5 w-3.5 text-[#7C2946]" strokeWidth={1.5} />
                        <span className="font-semibold text-gray-900">{applicationCount}</span>
                        <span>apps</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-gray-600">
                        <BookOpen className="h-3.5 w-3.5 text-[#7C2946]" strokeWidth={1.5} />
                        <span className="font-semibold text-gray-900">{thesisEnrollmentCount}</span>
                        <span>theses</span>
                      </div>
                    </div>
                  </div>

                  {/* Lifecycle tracker */}
                  <LifecycleTracker semester={semester} />
                </div>

                {/* Actions */}
                <div className="px-5 py-2.5 border-t border-gray-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {nextStatuses.map((status) => (
                      <button
                        key={status}
                        onClick={() => handleTransitionClick(semester, status)}
                        disabled={loading}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-gray-300 transition-colors disabled:opacity-40"
                      >
                        <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Move to {getPeriodStatusLabel(status)}
                      </button>
                    ))}

                    {semester.status === 'EXECUTION' && (
                      <button
                        onClick={() => handleArchiveClick(semester)}
                        disabled={loading}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-gray-300 transition-colors disabled:opacity-40"
                      >
                        <Archive className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Archive
                      </button>
                    )}

                    {!isActive && isEditable && (
                      <button
                        onClick={() => handleActivate(semester)}
                        disabled={loading}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#7C2946] bg-[#7C2946]/5 border border-[#7C2946]/20 rounded-lg hover:bg-[#7C2946]/10 transition-colors disabled:opacity-40"
                      >
                        <CheckCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Set as Active
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5">
                    {isEditable && (
                      <button
                        onClick={() => handleEdit(semester)}
                        className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-md transition-colors"
                        title="Edit Period"
                      >
                        <Edit2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    )}
                    {isDeletable && (
                      <button
                        onClick={() => handleDeleteClick(semester)}
                        className="p-1.5 text-gray-400 hover:text-[#7C2946] hover:bg-[#7C2946]/5 rounded-md transition-colors"
                        title="Delete Period"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
          </div>
        </div>
      </div>

      {/* Create/Edit Modal */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        title={selectedSemester ? 'Edit Period' : 'Create New Period'}
        size="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Academic Year + Semester + Code Preview */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Academic Year *
              </label>
              <Dropdown
                options={academicYearOptions.map((year) => ({ value: year, label: year }))}
                value={formData.academicYear}
                onChange={(val) => setFormData({ ...formData, academicYear: val, semester: 0 })}
                placeholder="Select year..."
                disabled={isEditMode}
                minWidth="auto"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Semester *
              </label>
              <Dropdown
                options={[
                  { value: '1', label: 'Semester 1' },
                  { value: '2', label: 'Semester 2' },
                  { value: '3', label: 'Semester 3' },
                ]}
                value={formData.semester ? String(formData.semester) : ''}
                onChange={(val) => setFormData({ ...formData, semester: parseInt(val) })}
                placeholder="Select semester..."
                disabled={isEditMode || !formData.academicYear}
                minWidth="auto"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Period Code
              </label>
              <div className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-gray-50 text-gray-500">
                {generatedCode || (isEditMode ? selectedSemester?.code : 'Auto-generated')}
              </div>
            </div>
          </div>

          <div className="border-t border-gray-200 pt-6">
            <h4 className="text-sm font-semibold text-gray-900 mb-4">Period Configuration</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Planning Start
                </label>
                <input
                  type="date"
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946]/20 focus:border-[#7C2946]"
                  value={formData.planningStartDate || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, planningStartDate: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Planning End
                </label>
                <input
                  type="date"
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946]/20 focus:border-[#7C2946]"
                  value={formData.planningEndDate || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, planningEndDate: e.target.value })
                  }
                />
              </div>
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
            <h4 className="text-sm font-semibold text-gray-900 mb-4">Thesis Deadline</h4>
            <div className="grid grid-cols-2 gap-4 items-end">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Submission Deadline
                </label>
                <input
                  type="date"
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946]/20 focus:border-[#7C2946]"
                  value={formData.submissionDeadline || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, submissionDeadline: e.target.value })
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
                  Automatically transition period status when deadlines pass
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
            <Button
              type="submit"
              disabled={loading || (!isEditMode && (!formData.academicYear || !formData.semester))}
            >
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
              className={`inline-flex items-center px-4 py-1.5 rounded-md text-sm font-medium ${getPeriodStatusColor(
                selectedSemester?.status || 'PLANNING'
              )}`}
            >
              {getPeriodStatusLabel(selectedSemester?.status || 'PLANNING')}
            </span>
            <ChevronRight className="h-5 w-5 text-gray-400" />
            <span
              className={`inline-flex items-center px-4 py-1.5 rounded-md text-sm font-medium ${getPeriodStatusColor(
                targetStatus || 'PLANNING'
              )}`}
            >
              {getPeriodStatusLabel(targetStatus || 'PLANNING')}
            </span>
          </div>

          <div className="rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-4 py-2 bg-gray-50 border-b border-gray-100">
              <p className="text-xs font-medium text-gray-500">Important</p>
            </div>
            <div className="px-4 py-3">
              <p className="text-sm text-gray-700">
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
            <p className="text-gray-900 font-medium">
              Period <span className="font-semibold">{selectedSemester?.code}</span> will be permanently deleted.
            </p>
            <p className="text-gray-500 mt-1">This action cannot be undone.</p>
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
            <p className="text-gray-900 font-medium">
              Period <span className="font-semibold">{selectedSemester?.code}</span> will be permanently archived.
            </p>
            <p className="text-gray-500 mt-1">This action cannot be undone.</p>
          </div>
        }
        details={
          <ul className="space-y-1.5">
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-gray-300 flex-shrink-0" />
              Period must be in EXECUTION status
            </li>
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-gray-300 flex-shrink-0" />
              All theses must be marked as COMPLETED
            </li>
          </ul>
        }
        confirmText="Archive"
        cancelText="Cancel"
        variant="warning"
        isLoading={loading}
      />
    </div>
  );
}
