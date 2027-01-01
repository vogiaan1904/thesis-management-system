import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Spinner from '../../components/common/Spinner';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useSetNavbarInfo } from '../../contexts/NavbarInfoContext';
import { ThesisStatus, ThesisEnrollmentStatus } from '../../types';
import ThesisStatusBadge from '../../components/thesis/ThesisStatusBadge';
import StatusBadge from '../../components/common/StatusBadge';
import Button from '../../components/common/Button';
import ConfirmModal from '../../components/common/ConfirmModal';
import SortableTableHeader from '../../components/common/SortableTableHeader';
import TableHeader from '../../components/common/TableHeader';
import SelectionCheckbox from '../../components/common/SelectionCheckbox';
import TablePagination from '../../components/common/TablePagination';
import Dropdown from '../../components/common/Dropdown';
import PageHeader from '../../components/common/PageHeader';
import BulkAssignReviewerModal from '../../components/admin/BulkAssignReviewerModal';
import ReviewerPlanOverview from '../../components/admin/ReviewerPlanOverview';
import ReviewerPlanDraftPanel from '../../components/admin/ReviewerPlanDraftPanel';
import { usePeriod } from '../../contexts/PeriodContext';
import { ReviewerPlan } from '../../types';
import { Search, X, Send, Download, UserPlus, ShieldCheck, ShieldOff, MoreHorizontal, ExternalLink, Zap, ChevronRight } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { exportFromServer } from '../../utils/export';
import {
  useAllTheses,
  useThesisStats,
  useBulkMarkSubmitted,
  useThesisEnrollmentStats,
  useVerifyThesisEnrollment,
  useRevokeThesisEnrollment,
  useBulkRevokeThesisEnrollments,
} from '../../hooks';
import { useTableState } from '../../hooks/useTableState';
import { useInstructors } from '../../hooks/useInstructors';

const PAGE_LIMIT = 20;

const ENROLLMENT_STATUS_BASE = [
  { value: '', enrollmentKey: null as null, label: 'All Enrollment Statuses' },
  { value: 'PENDING_VERIFICATION', enrollmentKey: 'pendingVerification' as const, label: 'Pending Verification' },
  { value: 'VERIFIED', enrollmentKey: 'verified' as const, label: 'Verified' },
  { value: 'NOT_ENROLLED_EDUSOFT', enrollmentKey: 'notEnrolled' as const, label: 'Not Enrolled (EDUSoft)' },
  { value: 'INVALID_CREDITS', enrollmentKey: 'invalidCredits' as const, label: 'Invalid Credits' },
  { value: 'PENDING_CREDIT_UPDATE', enrollmentKey: 'pendingCreditUpdate' as const, label: 'Pending Credit Update' },
  { value: 'ADMIN_REVOKED', enrollmentKey: 'revoked' as const, label: 'Revoked' },
];

const STATUS_BASE = [
  { value: '', statsKey: null as null, label: 'All Statuses' },
  { value: 'IN_PROGRESS', statsKey: 'inProgress' as const, label: 'In Progress' },
  { value: 'SUBMITTED', statsKey: 'submitted' as const, label: 'Submitted' },
  { value: 'PHASE1_GRADING', statsKey: 'phase1Grading' as const, label: 'Phase 1 Grading' },
  { value: 'ELIGIBLE_FOR_DEFENSE', statsKey: 'eligibleForDefense' as const, label: 'Eligible for Defense' },
  { value: 'NOT_ELIGIBLE', statsKey: 'notEligible' as const, label: 'Not Eligible' },
  { value: 'DEFENSE_SCHEDULED', statsKey: 'defenseScheduled' as const, label: 'Defense Scheduled' },
  { value: 'COMPLETED', statsKey: 'completed' as const, label: 'Completed' },
  { value: 'FAILED', statsKey: 'failed' as const, label: 'Failed' },
  { value: 'DROPPED', statsKey: 'dropped' as const, label: 'Dropped' },
];

export default function ThesisManagement() {
  const navigate = useNavigate();
  const { currentPeriod } = usePeriod();

  useSetNavbarInfo('Thesis Management', (
    <div className="space-y-4">
      <p className="text-xs text-gray-500">
        Manage thesis status transitions throughout the grading pipeline. Use this page to mark theses as submitted, assign reviewers, and track progress through grading phases.
      </p>
      <div>
        <p className="text-xs font-semibold text-gray-900 mb-1.5">Status Flow</p>
        <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
          <li>In Progress → Submitted (admin bulk action)</li>
          <li>Submitted → Phase 1 Grading (auto on reviewer assign)</li>
          <li>Phase 1 → Eligible / Not Eligible (auto on grades)</li>
          <li>Eligible → Defense Scheduled (auto on committee assign)</li>
          <li>Defense → Completed / Failed (auto on final grades)</li>
        </ul>
      </div>
      <div>
        <p className="text-xs font-semibold text-gray-900 mb-1.5">Bulk Actions</p>
        <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
          <li>Mark Submitted — select IN_PROGRESS theses</li>
          <li>Assign Reviewer — select SUBMITTED theses only</li>
          <li>Click any row to view thesis details and grade summary</li>
        </ul>
      </div>
    </div>
  ));
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ThesisStatus | ''>('');
  const [enrollmentStatusFilter, setEnrollmentStatusFilter] = useState<ThesisEnrollmentStatus | ''>('');
  const [instructorFilter, setInstructorFilter] = useState('');
  const [reviewerFilter, setReviewerFilter] = useState('');
  const [showBulkSubmitModal, setShowBulkSubmitModal] = useState(false);
  const [showBulkAssignModal, setShowBulkAssignModal] = useState(false);
  const [showBulkRevokeModal, setShowBulkRevokeModal] = useState(false);
  const [confirmVerifyId, setConfirmVerifyId] = useState<string | null>(null);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [singleAssignThesisId, setSingleAssignThesisId] = useState<string | null>(null);
  const [showPlanView, setShowPlanView] = useState(false);
  const [reviewerPlanState, setReviewerPlanState] = useState<{ plan: ReviewerPlan; warnings: string[] } | null>(null);

  const table = useTableState({ defaultSortBy: 'createdAt', defaultSortOrder: 'desc' });

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 500);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    table.onPageChange(1);
  }, [search, statusFilter, enrollmentStatusFilter, instructorFilter, reviewerFilter]);

  const { data: instructorsData } = useInstructors();

  const { data: statsData } = useThesisStats(currentPeriod?.id || '');
  const { data: enrollmentStatsData } = useThesisEnrollmentStats(currentPeriod?.id || '');

  const statusOptions = useMemo(() =>
    STATUS_BASE.map((opt) => ({
      value: opt.value,
      label: opt.statsKey && statsData
        ? `${opt.label} (${statsData[opt.statsKey] ?? 0})`
        : opt.label,
    })),
    [statsData]
  );

  const enrollmentStatusOptions = useMemo(() =>
    ENROLLMENT_STATUS_BASE.map((opt) => ({
      value: opt.value,
      label: opt.enrollmentKey && enrollmentStatsData
        ? `${opt.label} (${enrollmentStatsData[opt.enrollmentKey] ?? 0})`
        : opt.label,
    })),
    [enrollmentStatsData]
  );

  const verifyEnrollmentMutation = useVerifyThesisEnrollment();
  const revokeEnrollmentMutation = useRevokeThesisEnrollment();
  const bulkRevokeEnrollmentMutation = useBulkRevokeThesisEnrollments();

  const instructorOptions = useMemo(() => {
    const opts = [{ value: '', label: 'All Supervisors' }];
    if (instructorsData) {
      for (const inst of instructorsData) {
        const label = inst.academicTitle
          ? `${inst.academicTitle} ${inst.fullName}`
          : inst.fullName;
        opts.push({ value: inst.id, label });
      }
    }
    return opts;
  }, [instructorsData]);

  const reviewerOptions = useMemo(() => {
    const opts = [{ value: '', label: 'All Reviewers' }];
    if (instructorsData) {
      for (const inst of instructorsData) {
        const label = inst.academicTitle
          ? `${inst.academicTitle} ${inst.fullName}`
          : inst.fullName;
        opts.push({ value: inst.id, label });
      }
    }
    return opts;
  }, [instructorsData]);

  const { data: thesesData, isLoading } = useAllTheses({
    periodId: currentPeriod?.id,
    status: statusFilter || undefined,
    enrollmentStatus: enrollmentStatusFilter || undefined,
    instructorId: instructorFilter || undefined,
    reviewerId: reviewerFilter || undefined,
    search: search || undefined,
    page: table.page,
    limit: PAGE_LIMIT,
    sortBy: table.sortBy,
    sortOrder: table.sortOrder,
  });

  const bulkSubmitMutation = useBulkMarkSubmitted();

  const theses = thesesData?.data || [];
  const totalPages = thesesData?.meta?.totalPages || 0;
  const total = thesesData?.meta?.total || 0;

  const selectedTheses = useMemo(
    () => theses.filter((t) => table.selectedIds.has(t.id)),
    [theses, table.selectedIds]
  );

  const selectedInProgress = selectedTheses.filter((t) => t.status === 'IN_PROGRESS');

  const allSelectedAreSubmitted = selectedTheses.length > 0 &&
    selectedTheses.every((t) => t.status === 'SUBMITTED');

  const selectedSubmittedIds = useMemo(
    () => selectedTheses.filter((t) => t.status === 'SUBMITTED').map((t) => t.id),
    [selectedTheses]
  );

  const handleBulkSubmit = async () => {
    const ids = selectedInProgress.map((t) => t.id);
    try {
      const result = await bulkSubmitMutation.mutateAsync(ids);
      if (result.failed.length > 0) {
        toast.error(`${result.failed.length} thesis(es) failed to update.`);
      }
      table.clearSelection();
      setShowBulkSubmitModal(false);
    } catch {
      setShowBulkSubmitModal(false);
    }
  };

  const hasFilters = searchInput || statusFilter || enrollmentStatusFilter || instructorFilter || reviewerFilter;

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setStatusFilter('');
    setEnrollmentStatusFilter('');
    setInstructorFilter('');
    setReviewerFilter('');
    table.resetAll();
  };

  const selectedRevocableEnrollments = selectedTheses.filter(
    (t) => t.enrollmentStatus && t.enrollmentStatus !== 'ADMIN_REVOKED',
  );

  const handleVerifyEnrollment = async (thesisId: string) => {
    try {
      await verifyEnrollmentMutation.mutateAsync({
        thesisId,
        data: { status: 'VERIFIED' },
      });
      setConfirmVerifyId(null);
    } catch {
      setConfirmVerifyId(null);
    }
  };

  const handleRevokeEnrollment = async (thesisId: string) => {
    try {
      await revokeEnrollmentMutation.mutateAsync({ thesisId });
      setConfirmRevokeId(null);
    } catch {
      setConfirmRevokeId(null);
    }
  };

  const handleBulkRevokeEnrollment = async () => {
    const ids = selectedRevocableEnrollments.map((t) => t.id);
    try {
      await bulkRevokeEnrollmentMutation.mutateAsync({ thesisIds: ids });
      table.clearSelection();
      setShowBulkRevokeModal(false);
    } catch {
      setShowBulkRevokeModal(false);
    }
  };

  const [isExporting, setIsExporting] = useState(false);
  const [isExportingReviewers, setIsExportingReviewers] = useState(false);

  const handleExportReviewerAssignments = useCallback(async () => {
    if (!currentPeriod?.id) return;
    setIsExportingReviewers(true);
    try {
      await exportFromServer(
        '/thesis-grades/export/reviewer-assignments',
        { periodId: currentPeriod.id },
        `reviewer-assignments-${currentPeriod.code || currentPeriod.id}.xlsx`,
      );
      toast.success('Reviewer assignments exported');
    } catch {
      toast.error('Failed to export reviewer assignments');
    } finally {
      setIsExportingReviewers(false);
    }
  }, [currentPeriod]);

  const handleExportGradeSummary = useCallback(async () => {
    if (!currentPeriod?.id) return;
    setIsExporting(true);
    try {
      await exportFromServer(
        '/thesis-grades/export/phase1-summary',
        { periodId: currentPeriod.id },
        `phase1-grade-summary-${currentPeriod.code || currentPeriod.id}.xlsx`,
      );
      toast.success('Grade summary exported');
    } catch {
      toast.error('Failed to export grade summary');
    } finally {
      setIsExporting(false);
    }
  }, [currentPeriod]);

  const pageIds = theses.map((t) => t.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => table.selectedIds.has(id));
  const somePageSelected = pageIds.some((id) => table.selectedIds.has(id));

  // ─── Breadcrumb helper ───────────────────────────────────
  const Breadcrumb = ({ items }: { items: { label: string; onClick?: () => void }[] }) => (
    <div className="flex items-center gap-1 text-xs">
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="h-3 w-3 text-gray-400" strokeWidth={1.5} />}
          {item.onClick ? (
            <button
              onClick={item.onClick}
              className="text-gray-500 hover:text-[#7C2946] transition-colors"
            >
              {item.label}
            </button>
          ) : (
            <span className="text-gray-700 font-medium">{item.label}</span>
          )}
        </span>
      ))}
    </div>
  );

  // ─── Reviewer Plan Draft View ────────────────────────────
  if (reviewerPlanState) {
    return (
      <div className="space-y-4">
        <PageHeader title="Thesis Management" />
        <Breadcrumb items={[
          { label: 'Thesis list', onClick: () => { setReviewerPlanState(null); setShowPlanView(false); } },
          { label: 'Reviewer Configuration', onClick: () => setReviewerPlanState(null) },
          { label: 'Reviewer Plan' },
        ]} />
        <ReviewerPlanDraftPanel
          plan={reviewerPlanState.plan}
          stalenessWarnings={reviewerPlanState.warnings}
          onDiscard={() => setReviewerPlanState(null)}
          onApplied={() => {
            setReviewerPlanState(null);
            setShowPlanView(false);
          }}
        />
      </div>
    );
  }

  // ─── Reviewer Plan Overview View ─────────────────────────
  if (showPlanView) {
    return (
      <div className="space-y-4">
        <PageHeader title="Thesis Management" />
        <Breadcrumb items={[
          { label: 'Thesis list', onClick: () => setShowPlanView(false) },
          { label: 'Reviewer Configuration' },
        ]} />
        <ReviewerPlanOverview
          submittedCount={statsData?.submitted ?? 0}
          onGenerated={(result) => setReviewerPlanState(result)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Thesis Management" />
      <div className="flex justify-end">
        <Button
          variant="danger"
          onClick={() => setShowPlanView(true)}
          disabled={(statsData?.submitted ?? 0) === 0}
          title={(statsData?.submitted ?? 0) === 0 ? 'All submitted theses already have reviewers assigned' : undefined}
        >
          <Zap className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
          Generate Reviewer Plan
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-lg shadow-sm px-4 py-3 space-y-2">
        {/* Summary strip — action-oriented counts only */}
        {(statsData || enrollmentStatsData) && (
          <div className="flex items-center gap-1.5 text-xs text-gray-500 pb-2 border-b border-gray-100">
            <span className="tabular-nums font-medium text-gray-700">{statsData?.total ?? 0}</span>
            <span>theses total</span>
            <span className="text-gray-300">&middot;</span>
            <span className="tabular-nums font-medium text-gray-700">{enrollmentStatsData?.pendingVerification ?? 0}</span>
            <span>pending verification</span>
            <span className="text-gray-300">&middot;</span>
            <span className="tabular-nums font-medium text-gray-700">{statsData?.submitted ?? 0}</span>
            <span>submitted without reviewer</span>
          </div>
        )}
        {/* Row 1: Search + filter dropdowns */}
        <div className="flex items-center gap-3">
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search by student name or thesis title..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
            />
          </div>
          <Dropdown
            options={statusOptions}
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val as ThesisStatus | '');
              table.clearSelection();
            }}
            placeholder="All Statuses"
            minWidth="200px"
          />
          <Dropdown
            options={enrollmentStatusOptions}
            value={enrollmentStatusFilter}
            onChange={(val) => {
              setEnrollmentStatusFilter(val as ThesisEnrollmentStatus | '');
              table.clearSelection();
            }}
            placeholder="All Enrollment Statuses"
            minWidth="230px"
          />
          <Dropdown
            options={instructorOptions}
            value={instructorFilter}
            onChange={(val) => {
              setInstructorFilter(val);
              table.clearSelection();
            }}
            placeholder="All Supervisors"
            minWidth="180px"
          />
          <Dropdown
            options={reviewerOptions}
            value={reviewerFilter}
            onChange={(val) => {
              setReviewerFilter(val);
              table.clearSelection();
            }}
            placeholder="All Reviewers"
            minWidth="180px"
          />
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center space-x-1 text-xs text-gray-500 hover:text-[#7C2946] px-2 py-1.5 rounded-md hover:bg-gray-50 transition-colors"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Clear</span>
            </button>
          )}
        </div>

        {/* Row 2: Selection info + bulk actions + export (always visible; buttons disable when no selection) */}
        <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
          <span className={`text-xs tabular-nums ${table.selectedIds.size > 0 ? 'text-gray-500' : 'text-gray-400'}`}>
            {table.selectedIds.size} selected
          </span>
          <button
            onClick={table.clearSelection}
            disabled={table.selectedIds.size === 0}
            className={`p-1 rounded-md transition-colors ${
              table.selectedIds.size > 0
                ? 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
                : 'text-gray-300 cursor-not-allowed'
            }`}
          >
            <X className="h-3 w-3" strokeWidth={1.5} />
          </button>
          <span className="text-gray-200">|</span>
          <button
            onClick={() => setShowBulkSubmitModal(true)}
            disabled={selectedInProgress.length === 0 || bulkSubmitMutation.isPending}
            className={`flex items-center gap-1 text-xs font-medium px-2 py-1.5 rounded-md transition-colors ${
              selectedInProgress.length > 0
                ? 'text-gray-700 hover:text-[#7C2946] hover:bg-gray-50'
                : 'text-gray-300 cursor-not-allowed'
            }`}
          >
            <Send className="h-3 w-3" strokeWidth={1.5} />
            Mark Submitted ({selectedInProgress.length})
          </button>
          <span className="text-gray-200">|</span>
          <button
            onClick={() => setShowBulkAssignModal(true)}
            disabled={!allSelectedAreSubmitted}
            className={`flex items-center gap-1 text-xs font-medium px-2 py-1.5 rounded-md transition-colors ${
              allSelectedAreSubmitted
                ? 'text-gray-700 hover:text-[#7C2946] hover:bg-gray-50'
                : 'text-gray-300 cursor-not-allowed'
            }`}
            title={allSelectedAreSubmitted ? 'Assign reviewer to selected theses' : 'All selected theses must be in Submitted status'}
          >
            <UserPlus className="h-3 w-3" strokeWidth={1.5} />
            Assign Reviewer ({selectedSubmittedIds.length})
          </button>
          <span className="text-gray-200">|</span>
          <button
            onClick={() => setShowBulkRevokeModal(true)}
            disabled={selectedRevocableEnrollments.length === 0 || bulkRevokeEnrollmentMutation.isPending}
            className={`flex items-center gap-1 text-xs font-medium px-2 py-1.5 rounded-md transition-colors ${
              selectedRevocableEnrollments.length > 0
                ? 'text-gray-700 hover:text-[#7C2946] hover:bg-gray-50'
                : 'text-gray-300 cursor-not-allowed'
            }`}
            title="Revoke enrollment for selected theses"
          >
            <ShieldOff className="h-3 w-3" strokeWidth={1.5} />
            Revoke Enrollment ({selectedRevocableEnrollments.length})
          </button>
          <span className="text-gray-200">|</span>
          <button
            onClick={handleExportGradeSummary}
            disabled={isExporting}
            className={`flex items-center gap-1.5 text-xs px-2 py-1.5 rounded-md transition-colors ${
              isExporting
                ? 'text-gray-300 cursor-not-allowed'
                : 'text-gray-700 hover:text-[#7C2946] hover:bg-gray-50'
            }`}
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>{isExporting ? 'Exporting...' : 'Export Grade Summary'}</span>
          </button>
          <button
            onClick={handleExportReviewerAssignments}
            disabled={isExportingReviewers}
            className={`flex items-center gap-1.5 text-xs px-2 py-1.5 rounded-md transition-colors ${
              isExportingReviewers
                ? 'text-gray-300 cursor-not-allowed'
                : 'text-gray-700 hover:text-[#7C2946] hover:bg-gray-50'
            }`}
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>{isExportingReviewers ? 'Exporting...' : 'Export Reviewer List'}</span>
          </button>
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Spinner size="lg" />
        </div>
      ) : theses.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <p className="text-sm text-gray-600">No theses found.</p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <TableHeader className="w-10">
                    <SelectionCheckbox
                      checked={allPageSelected}
                      indeterminate={somePageSelected && !allPageSelected}
                      onChange={() => table.togglePage(pageIds)}
                    />
                  </TableHeader>
                  <SortableTableHeader
                    label="Students"
                    field="student1.fullName"
                    currentSortBy={table.sortBy}
                    currentSortOrder={table.sortOrder}
                    onSort={table.onSort}
                  />
                  <SortableTableHeader
                    label="Thesis Title"
                    field="thesisTitle"
                    currentSortBy={table.sortBy}
                    currentSortOrder={table.sortOrder}
                    onSort={table.onSort}
                  />
                  <TableHeader>Supervisor</TableHeader>
                  <TableHeader>Reviewer</TableHeader>
                  <SortableTableHeader
                    label="Status"
                    field="status"
                    currentSortBy={table.sortBy}
                    currentSortOrder={table.sortOrder}
                    onSort={table.onSort}
                  />
                  <TableHeader>Enrollment</TableHeader>
                  <TableHeader className="w-32 sticky right-0 bg-gray-50 [box-shadow:-4px_0_6px_-4px_rgba(0,0,0,0.06)]" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {theses.map((thesis) => {
                  const isSelected = table.selectedIds.has(thesis.id);
                  return (
                    <tr
                      key={thesis.id}
                      className={`group ${isSelected ? 'bg-[#7C2946]/5' : 'hover:bg-gray-50'} cursor-pointer`}
                      onClick={() => navigate(`/admin/thesis-management/${thesis.id}`)}
                    >
                      <td className="px-4 py-2" onClick={(e) => e.stopPropagation()}>
                        <SelectionCheckbox
                          checked={isSelected}
                          onChange={() => table.toggleRow(thesis.id)}
                        />
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900 leading-tight">
                          {thesis.studentName}
                        </div>
                        <div className="text-xs text-gray-500 leading-tight">
                          {thesis.studentUserId}
                        </div>
                      </td>
                      <td className="px-4 py-2 w-full max-w-0">
                        <div className="text-sm text-gray-900 truncate" title={thesis.thesisTitle || 'Untitled'}>
                          {thesis.thesisTitle || 'Untitled'}
                        </div>
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap">
                        <div className="text-sm text-gray-700">
                          {thesis.instructor?.fullName || thesis.instructorName || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap">
                        <ReviewerCell thesis={thesis} />
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap">
                        <ThesisStatusBadge status={thesis.status} size="sm" />
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap">
                        {thesis.enrollmentStatus ? (
                          <StatusBadge status={thesis.enrollmentStatus} size="sm" />
                        ) : (
                          <span className="text-sm text-gray-400">—</span>
                        )}
                      </td>
                      <td
                        className={`px-4 py-2 whitespace-nowrap sticky right-0 [box-shadow:-4px_0_6px_-4px_rgba(0,0,0,0.06)] ${
                          isSelected ? 'bg-[#7C2946]/5' : 'bg-white group-hover:bg-gray-50'
                        }`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-1">
                          {thesis.enrollmentStatus !== 'VERIFIED' && thesis.enrollmentStatus !== 'ADMIN_REVOKED' && (
                            <button
                              onClick={() => setConfirmVerifyId(thesis.id)}
                              disabled={verifyEnrollmentMutation.isPending}
                              className="p-1.5 rounded-md text-gray-400 hover:text-green-700 hover:bg-green-50 transition-colors disabled:text-gray-300 disabled:cursor-not-allowed"
                              title="Verify enrollment"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                            </button>
                          )}
                          {thesis.enrollmentStatus !== 'ADMIN_REVOKED' && (
                            <button
                              onClick={() => setConfirmRevokeId(thesis.id)}
                              disabled={revokeEnrollmentMutation.isPending}
                              className="p-1.5 rounded-md text-gray-400 hover:text-[#7C2946] hover:bg-[#7C2946]/5 transition-colors disabled:text-gray-300 disabled:cursor-not-allowed"
                              title="Revoke enrollment"
                            >
                              <ShieldOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                            </button>
                          )}
                          <RowMenu
                            thesisId={thesis.id}
                            thesisStatus={thesis.status}
                            hasReviewer={!!thesis.reviewer}
                            onAssignReviewer={(id) => setSingleAssignThesisId(id)}
                            onViewDetail={(id) => navigate(`/admin/thesis-management/${id}`)}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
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
        </div>
      )}

      {/* Bulk Submit Confirmation Modal */}
      <ConfirmModal
        isOpen={showBulkSubmitModal}
        onClose={() => setShowBulkSubmitModal(false)}
        onConfirm={handleBulkSubmit}
        title="Mark Theses as Submitted"
        message={`Are you sure you want to mark ${selectedInProgress.length} thesis(es) as submitted to the department? This will transition them from "In Progress" to "Submitted" status.`}
        variant="confirm"
        isLoading={bulkSubmitMutation.isPending}
      />

      {/* Bulk Assign Reviewer Modal */}
      <BulkAssignReviewerModal
        isOpen={showBulkAssignModal}
        onClose={() => setShowBulkAssignModal(false)}
        thesisIds={selectedSubmittedIds}
        onSuccess={() => table.clearSelection()}
      />

      {/* Single Assign Reviewer Modal (from row "..." menu) */}
      <BulkAssignReviewerModal
        isOpen={!!singleAssignThesisId}
        onClose={() => setSingleAssignThesisId(null)}
        thesisIds={singleAssignThesisId ? [singleAssignThesisId] : []}
        onSuccess={() => setSingleAssignThesisId(null)}
      />

      {/* Verify Enrollment Confirmation */}
      <ConfirmModal
        isOpen={!!confirmVerifyId}
        onClose={() => setConfirmVerifyId(null)}
        onConfirm={() => confirmVerifyId && handleVerifyEnrollment(confirmVerifyId)}
        title="Verify Enrollment"
        message="Mark this thesis enrollment as verified? The student will be notified."
        variant="confirm"
        isLoading={verifyEnrollmentMutation.isPending}
      />

      {/* Revoke Enrollment Confirmation */}
      <ConfirmModal
        isOpen={!!confirmRevokeId}
        onClose={() => setConfirmRevokeId(null)}
        onConfirm={() => confirmRevokeId && handleRevokeEnrollment(confirmRevokeId)}
        title="Revoke Enrollment"
        message="Revoke this thesis enrollment? The thesis will be marked as Dropped, which cannot be undone. The student and instructor will be notified."
        variant="danger"
        isLoading={revokeEnrollmentMutation.isPending}
      />

      {/* Bulk Revoke Enrollment Confirmation */}
      <ConfirmModal
        isOpen={showBulkRevokeModal}
        onClose={() => setShowBulkRevokeModal(false)}
        onConfirm={handleBulkRevokeEnrollment}
        title="Bulk Revoke Enrollments"
        message={`Revoke enrollment for ${selectedRevocableEnrollments.length} thesis(es)? They will be marked as Dropped, which cannot be undone. Already-revoked entries will be skipped.`}
        variant="danger"
        isLoading={bulkRevokeEnrollmentMutation.isPending}
      />
    </div>
  );
}

function RowMenu({
  thesisId,
  thesisStatus,
  hasReviewer,
  onAssignReviewer,
  onViewDetail,
}: {
  thesisId: string;
  thesisStatus: string;
  hasReviewer: boolean;
  onAssignReviewer: (id: string) => void;
  onViewDetail: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, right: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);

  const menuItems: { label: string; icon: React.ReactNode; onClick: () => void; disabled: boolean }[] = [
    {
      label: 'View Detail',
      icon: <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />,
      onClick: () => onViewDetail(thesisId),
      disabled: false,
    },
    {
      label: 'Assign Reviewer',
      icon: <UserPlus className="h-3.5 w-3.5" strokeWidth={1.5} />,
      onClick: () => onAssignReviewer(thesisId),
      disabled: thesisStatus !== 'SUBMITTED' || hasReviewer,
    },
  ];

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setMenuPos({ top: rect.bottom + 4, right: window.innerWidth - rect.right });
    }
    setOpen(true);
  };

  return (
    <>
      <button
        ref={btnRef}
        onClick={handleOpen}
        className="p-1.5 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
        title="More actions"
      >
        <MoreHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />
      </button>
      {open && createPortal(
        <>
          <div className="fixed inset-0 z-[99]" onClick={() => setOpen(false)} />
          <div
            className="fixed bg-white rounded-md shadow-lg border border-gray-200 py-1 z-[100] min-w-[160px]"
            style={{ top: menuPos.top, right: menuPos.right }}
          >
            {menuItems.map((item, i) => (
              <button
                key={i}
                disabled={item.disabled}
                onClick={(e) => { e.stopPropagation(); item.onClick(); setOpen(false); }}
                className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left transition-colors ${
                  item.disabled
                    ? 'text-gray-300 cursor-not-allowed'
                    : 'text-gray-700 hover:bg-gray-50 cursor-pointer'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        </>,
        document.body,
      )}
    </>
  );
}

function ReviewerCell({ thesis }: { thesis: { reviewer?: { reviewer: { fullName: string; academicTitle?: string | null; email: string } } | null } | { status: string } }) {
  const t = thesis as { reviewer?: { reviewer: { fullName: string; academicTitle?: string | null; email: string } } | null; status: string };
  if (t.reviewer) {
    const r = t.reviewer.reviewer;
    return (
      <div>
        <div className="text-sm font-medium text-gray-900">
          {r.academicTitle ? `${r.academicTitle} ` : ''}{r.fullName}
        </div>
        <div className="text-xs text-gray-500">{r.email}</div>
      </div>
    );
  }

  if (t.status === 'SUBMITTED') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md bg-amber-50 text-amber-700">
        <UserPlus className="h-3 w-3" strokeWidth={1.5} />
        Unassigned
      </span>
    );
  }

  return <span className="text-sm text-gray-400">—</span>;
}
