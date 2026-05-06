import { useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { usePeriod } from '../../contexts/PeriodContext';
import { useSetNavbarInfo } from '../../contexts/NavbarInfoContext';
import PageHeader from '../../components/common/PageHeader';
import GradingRoleTab from '../../components/instructor/GradingRoleTab';
import CriteriaGradeForm from '../../components/instructor/CriteriaGradeForm';
import {
  useMyGrades,
  useSubmitSupervisorGrade,
  useSubmitReviewerGrade,
  useSubmitCommitteeGrade,
  useGradingCriteria,
} from '../../hooks';
import { exportFromServer } from '../../utils/export';
import { PendingGradeThesis, CommitteeRole, ThesisStatus } from '../../types';
import { ClipboardCheck, BookOpen, Award, ArrowLeft, Shield, Download, Pencil, Lock } from 'lucide-react';
import Modal from '../../components/common/Modal';

type GradingRole = 'supervisor' | 'reviewer' | 'council';

// ─── Status Badge ─────────────────────────────────────────────────────────────
const STATUS_BADGE_CONFIG: Partial<Record<ThesisStatus, { label: string; className: string }>> = {
  PHASE1_GRADING:        { label: 'Grading',          className: 'bg-amber-100 text-amber-700' },
  ELIGIBLE_FOR_DEFENSE:  { label: 'Eligible',          className: 'bg-green-100 text-green-700' },
  NOT_ELIGIBLE:          { label: 'Not Eligible',      className: 'bg-[#7C2946]/10 text-[#7C2946]' },
  DEFENSE_SCHEDULED:     { label: 'Defense Scheduled', className: 'bg-indigo-100 text-indigo-700' },
  COMPLETED:             { label: 'Completed',          className: 'bg-green-100 text-green-700' },
  FAILED:                { label: 'Failed',             className: 'bg-[#7C2946]/10 text-[#7C2946]' },
};

function ThesisStatusBadge({ status }: { status: ThesisStatus }) {
  const config = STATUS_BADGE_CONFIG[status];
  if (!config) return null;
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${config.className}`}>
      {config.label}
    </span>
  );
}

// ─── Thesis Row ────────────────────────────────────────────────────────────────
function ThesisRow({
  thesis,
  criteriaDefinitions,
  onGrade,
  onExport,
  isExporting,
  showSupervisor,
}: {
  thesis: PendingGradeThesis;
  criteriaDefinitions?: { index: number; maxScore: number; description: string }[];
  onGrade: () => void;
  onExport?: () => void;
  isExporting?: boolean;
  showSupervisor?: boolean;
}) {
  const navigate = useNavigate();
  const graded = !!thesis.existingGrade;

  return (
    <tr className="hover:bg-gray-50/50 transition-colors">
      <td className="px-4 py-2">
        <button
          onClick={() => navigate(`/instructor/thesis/${thesis.id}`)}
          className="text-sm font-medium text-gray-900 hover:text-[#7C2946] transition-colors text-left truncate block max-w-sm"
        >
          {thesis.thesisTitle || 'Untitled Thesis'}
        </button>
        <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500 flex-wrap">
          <span>{thesis.studentName}</span>
          <span className="text-gray-300">&middot;</span>
          <span>{thesis.studentUserId}</span>
          {showSupervisor && thesis.supervisorName && (
            <>
              <span className="text-gray-300">|</span>
              <span className="text-gray-400">Supervisor: {thesis.supervisorName}</span>
            </>
          )}
          <ThesisStatusBadge status={thesis.status} />
        </div>
      </td>
      {/* Criteria score cells */}
      {criteriaDefinitions?.map((cd) => {
        const scored = thesis.existingGrade?.criteria?.find(
          (c) => c.criterionIndex === cd.index,
        );
        return (
          <td key={cd.index} className="px-2 py-2 text-center whitespace-nowrap">
            {scored ? (
              <span className="text-xs tabular-nums font-medium text-gray-700">
                {scored.score}<span className="text-gray-400">/{cd.maxScore}</span>
              </span>
            ) : (
              <span className="text-xs tabular-nums text-gray-300">
                —/{cd.maxScore}
              </span>
            )}
          </td>
        );
      })}
      {/* Total */}
      <td className="px-3 py-2 text-center whitespace-nowrap">
        {graded ? (
          <span
            className={`text-sm font-semibold tabular-nums ${
              thesis.existingGrade!.score >= 50 ? 'text-gray-900' : 'text-[#7C2946]'
            }`}
          >
            {thesis.existingGrade!.score}
          </span>
        ) : (
          <span className="text-xs text-gray-300">—</span>
        )}
      </td>
      {/* Actions */}
      <td className="px-3 py-2 text-right whitespace-nowrap">
        <div className="flex items-center justify-end gap-1">
          {thesis.isEditable ? (
            <button
              onClick={onGrade}
              className="p-1.5 text-gray-400 hover:text-[#7C2946] rounded-md hover:bg-gray-50 transition-colors"
              aria-label={graded ? 'Edit grade' : 'Grade thesis'}
              title={graded ? 'Edit grade' : 'Grade'}
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          ) : (
            <button
              onClick={graded ? onGrade : undefined}
              className="p-1.5 text-gray-300 rounded-md cursor-default"
              aria-label="Grade locked — committee assigned"
              title="Grade locked — committee has been assigned"
              disabled={!graded}
            >
              <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          )}
          {onExport && (
            <button
              onClick={onExport}
              disabled={isExporting}
              className={`p-1.5 rounded-md transition-colors ${
                isExporting
                  ? 'text-gray-300 cursor-not-allowed'
                  : 'text-gray-400 hover:text-[#7C2946] hover:bg-gray-50'
              }`}
              aria-label="Export grade form"
              title="Export"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

// ─── Shared Grading Section (supervisor/reviewer) ──────────────────────────────
function GradingSection({
  title,
  icon: Icon,
  theses,
  gradeType,
  criteria,
  onSubmit,
  isLoading,
  emptyMessage,
}: {
  title: string;
  icon: React.ElementType;
  theses: PendingGradeThesis[];
  gradeType: 'SUPERVISOR' | 'REVIEWER';
  criteria: { index: number; maxScore: number; description: string }[] | undefined;
  onSubmit: (data: {
    thesisId: string;
    criteria: { criterionIndex: number; score: number }[];
    comment?: string;
  }) => void;
  isLoading: boolean;
  emptyMessage: string;
}) {
  const [filterPending, setFilterPending] = useState(false);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [gradingThesis, setGradingThesis] = useState<PendingGradeThesis | null>(null);

  const handleExportForm = useCallback(async (thesisId: string) => {
    const endpoint = gradeType === 'SUPERVISOR'
      ? `/thesis-grades/export/supervisor-form/${thesisId}`
      : `/thesis-grades/export/reviewer-form/${thesisId}`;
    const prefix = gradeType === 'SUPERVISOR' ? 'supervisor' : 'reviewer';
    setExportingId(thesisId);
    try {
      await exportFromServer(endpoint, {}, `${prefix}-grade-${Date.now()}.docx`);
    } catch {
      toast.error('Failed to export grade form');
    } finally {
      setExportingId(null);
    }
  }, [gradeType]);

  const handleSubmitAndClose = useCallback((data: Parameters<typeof onSubmit>[0]) => {
    onSubmit(data);
    setGradingThesis(null);
  }, [onSubmit]);

  const pendingCount = theses.filter((t) => !t.existingGrade).length;
  const gradedCount = theses.filter((t) => t.existingGrade).length;
  const lockedCount = theses.filter((t) => !t.isEditable).length;

  const displayedTheses = filterPending ? theses.filter((t) => !t.existingGrade) : theses;

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-gray-500" strokeWidth={1.5} />
          <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
          <span className="text-xs text-gray-400">
            {theses.length} {theses.length === 1 ? 'thesis' : 'theses'}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs">
          {pendingCount > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-700 font-medium">
              {pendingCount} pending
            </span>
          )}
          {gradedCount > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-green-100 text-green-700 font-medium">
              {gradedCount} graded
            </span>
          )}
          {lockedCount > 0 && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-gray-100 text-gray-500 font-medium">
              <Lock className="h-2.5 w-2.5" strokeWidth={1.5} />
              {lockedCount} locked
            </span>
          )}
          {theses.length > 0 && (
            <button
              onClick={() => setFilterPending((v) => !v)}
              className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                filterPending
                  ? 'bg-[#7C2946]/10 text-[#7C2946]'
                  : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
              }`}
            >
              {filterPending ? 'Pending only' : 'All'}
            </button>
          )}
        </div>
      </div>

      {displayedTheses.length === 0 ? (
        <p className="text-sm text-gray-400 italic text-center py-6">
          {filterPending ? 'No theses pending your grade.' : emptyMessage}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Thesis</th>
                {criteria?.map((c) => (
                  <th
                    key={c.index}
                    className="px-2 py-2 text-center text-xs font-medium text-gray-500 w-14"
                    title={c.description}
                  >
                    C{c.index}
                  </th>
                ))}
                <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 w-16">Total</th>
                <th className="px-3 py-2 w-20" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {displayedTheses.map((thesis) => (
                <ThesisRow
                  key={thesis.id}
                  thesis={thesis}
                  criteriaDefinitions={criteria}
                  onGrade={() => setGradingThesis(thesis)}
                  onExport={() => handleExportForm(thesis.id)}
                  isExporting={exportingId === thesis.id}
                  showSupervisor={gradeType === 'REVIEWER'}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Grading modal — only opens for editable theses */}
      <Modal
        isOpen={!!gradingThesis}
        onClose={() => setGradingThesis(null)}
        title={gradingThesis?.thesisTitle || 'Grade Thesis'}
        size="2xl"
      >
        {gradingThesis && criteria && (
          <CriteriaGradeForm
            key={gradingThesis.id}
            thesisId={gradingThesis.id}
            criteria={criteria}
            existingGrade={gradingThesis.existingGrade}
            onSubmit={handleSubmitAndClose}
            isLoading={isLoading}
            defaultEditing={gradingThesis.isEditable}
          />
        )}
      </Modal>
    </div>
  );
}

// ─── Council Card ──────────────────────────────────────────────────────────────
const ROLE_COLORS: Record<CommitteeRole, string> = {
  CHAIR: 'bg-indigo-50 text-indigo-700 ring-indigo-600/10',
  SECRETARY: 'bg-blue-50 text-blue-700 ring-blue-600/10',
  MEMBER: 'bg-gray-100 text-gray-600 ring-gray-500/10',
};
const ROLE_LABELS: Record<CommitteeRole, string> = {
  CHAIR: 'Chair',
  SECRETARY: 'Secretary',
  MEMBER: 'Member',
};

interface GroupedCommittee {
  councilId: string;
  councilName: string;
  councilRole: CommitteeRole;
  theses: PendingGradeThesis[];
  pendingCount: number;
  gradedCount: number;
}

function CommitteeCard({
  committee,
  onClick,
}: {
  committee: GroupedCommittee;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="bg-white rounded-lg shadow-sm p-4 text-left hover:shadow-md transition-all duration-150"
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[15px] font-bold text-gray-900">{committee.councilName}</h3>
        <span className="text-[11px] text-gray-400 font-medium">
          {committee.theses.length} thesis{committee.theses.length !== 1 ? 'es' : ''}
        </span>
      </div>

      <div className="flex items-center gap-2 mb-3">
        <span className="text-xs text-gray-500">Your role:</span>
        <span
          className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-md ring-1 ring-inset ${ROLE_COLORS[committee.councilRole]}`}
        >
          {ROLE_LABELS[committee.councilRole]}
        </span>
      </div>

      <div className="pt-2.5 border-t border-gray-100">
        <div className="flex items-center gap-3 text-xs">
          {committee.pendingCount > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-700 font-medium">
              {committee.pendingCount} pending
            </span>
          )}
          {committee.gradedCount > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-green-100 text-green-700 font-medium">
              {committee.gradedCount} graded
            </span>
          )}
          {committee.pendingCount === 0 && committee.gradedCount === 0 && (
            <span className="text-gray-400">No theses assigned</span>
          )}
        </div>
      </div>
    </button>
  );
}

// ─── Council Tab Content ───────────────────────────────────────────────────────
function CommitteeSection({
  theses,
  criteria,
  onSubmit,
  isSubmitting,
}: {
  theses: PendingGradeThesis[];
  criteria: { index: number; maxScore: number; description: string }[] | undefined;
  onSubmit: (data: {
    thesisId: string;
    criteria: { criterionIndex: number; score: number }[];
    comment?: string;
  }) => void;
  isSubmitting: boolean;
}) {
  const [selectedCommitteeId, setSelectedCommitteeId] = useState<string | null>(null);
  const [filterPending, setFilterPending] = useState(false);
  const [isExportingSheet, setIsExportingSheet] = useState(false);
  const [gradingThesis, setGradingThesis] = useState<PendingGradeThesis | null>(null);

  const handleSubmitAndClose = useCallback((data: Parameters<typeof onSubmit>[0]) => {
    onSubmit(data);
    setGradingThesis(null);
  }, [onSubmit]);

  const handleExportMemberSheet = useCallback(async (councilId: string) => {
    setIsExportingSheet(true);
    try {
      await exportFromServer(
        `/defense-councils/${councilId}/export/member-grade`,
        {},
        `committee-member-grade-${Date.now()}.xlsx`,
      );
    } catch {
      toast.error('Failed to export grading sheet');
    } finally {
      setIsExportingSheet(false);
    }
  }, []);

  // Group theses by committee
  const committees = useMemo(() => {
    const map = new Map<string, GroupedCommittee>();
    for (const t of theses) {
      if (!t.councilId) continue;
      if (!map.has(t.councilId)) {
        map.set(t.councilId, {
          councilId: t.councilId,
          councilName: t.councilName || 'Unnamed Committee',
          councilRole: t.councilRole || 'MEMBER',
          theses: [],
          pendingCount: 0,
          gradedCount: 0,
        });
      }
      const group = map.get(t.councilId)!;
      group.theses.push(t);
      if (t.existingGrade) {
        group.gradedCount++;
      } else {
        group.pendingCount++;
      }
    }
    return Array.from(map.values());
  }, [theses]);

  const selectedCommittee = committees.find((c) => c.councilId === selectedCommitteeId);

  // Drill-in view
  if (selectedCommittee && criteria) {
    const displayedTheses = filterPending
      ? selectedCommittee.theses.filter((t) => !t.existingGrade)
      : selectedCommittee.theses;

    const pendingCount = selectedCommittee.theses.filter((t) => !t.existingGrade).length;
    const gradedCount = selectedCommittee.theses.filter((t) => t.existingGrade).length;

    return (
      <div className="space-y-4">
        <button
          onClick={() => setSelectedCommitteeId(null)}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#7C2946] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          Back to committees
        </button>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-semibold text-gray-900">
              {selectedCommittee.councilName}
            </h3>
            <span
              className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-md ring-1 ring-inset ${ROLE_COLORS[selectedCommittee.councilRole]}`}
            >
              {ROLE_LABELS[selectedCommittee.councilRole]}
            </span>
            <span className="text-xs text-gray-400">
              {selectedCommittee.theses.length} thesis{selectedCommittee.theses.length !== 1 ? 'es' : ''}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {/* Status summary + filter */}
            <div className="flex items-center gap-2 text-xs">
              {pendingCount > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-700 font-medium">
                  {pendingCount} pending
                </span>
              )}
              {gradedCount > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-green-100 text-green-700 font-medium">
                  {gradedCount} graded
                </span>
              )}
              {selectedCommittee.theses.length > 0 && (
                <button
                  onClick={() => setFilterPending((v) => !v)}
                  className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                    filterPending
                      ? 'bg-[#7C2946]/10 text-[#7C2946]'
                      : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                  }`}
                >
                  {filterPending ? 'Pending only' : 'All'}
                </button>
              )}
            </div>
            <button
              onClick={() => handleExportMemberSheet(selectedCommittee.councilId)}
              disabled={isExportingSheet}
              className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md transition-colors ${
                isExportingSheet
                  ? 'text-gray-300 cursor-not-allowed'
                  : 'text-gray-600 hover:text-[#7C2946] hover:bg-gray-50'
              }`}
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{isExportingSheet ? 'Exporting...' : 'Export Grading Sheet'}</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Thesis</th>
                {criteria?.map((c) => (
                  <th
                    key={c.index}
                    className="px-2 py-2 text-center text-xs font-medium text-gray-500 w-14"
                    title={c.description}
                  >
                    C{c.index}
                  </th>
                ))}
                <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 w-16">Total</th>
                <th className="px-3 py-2 w-20" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {displayedTheses.length === 0 ? (
                <tr>
                  <td colSpan={criteria ? criteria.length + 3 : 3} className="px-4 py-6 text-center text-sm text-gray-400 italic">
                    No theses pending your grade.
                  </td>
                </tr>
              ) : (
                displayedTheses.map((thesis) => (
                  <ThesisRow
                    key={thesis.id}
                    thesis={thesis}
                    criteriaDefinitions={criteria}
                    onGrade={() => setGradingThesis(thesis)}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Grading modal */}
        <Modal
          isOpen={!!gradingThesis}
          onClose={() => setGradingThesis(null)}
          title={gradingThesis?.thesisTitle || 'Grade Thesis'}
          size="2xl"
        >
          {gradingThesis && criteria && (
            <CriteriaGradeForm
              key={gradingThesis.id}
              thesisId={gradingThesis.id}
              criteria={criteria}
              existingGrade={gradingThesis.existingGrade}
              onSubmit={handleSubmitAndClose}
              isLoading={isSubmitting}
              defaultEditing={gradingThesis.isEditable}
            />
          )}
        </Modal>
      </div>
    );
  }

  // Grid view
  if (committees.length === 0) {
    return (
      <div className="py-8 text-center">
        <Shield className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
        <p className="text-sm text-gray-600">
          You are not assigned to any defense committees this semester.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      {committees.map((committee) => (
        <CommitteeCard
          key={committee.councilId}
          committee={committee}
          onClick={() => setSelectedCommitteeId(committee.councilId)}
        />
      ))}
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export default function InstructorGrading() {
  const { currentPeriod } = usePeriod();
  const { data, isLoading } = useMyGrades(currentPeriod?.id);
  const [tab, setTab] = useState<GradingRole>('supervisor');

  useSetNavbarInfo('Grading Dashboard', (
    <div className="space-y-4">
      <p className="text-xs text-gray-500">
        View and submit grades for all theses you are involved in. Use the filter toggle to show only pending grades.
      </p>
      <div>
        <p className="text-xs font-semibold text-gray-900 mb-1.5">Grade Types</p>
        <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
          <li><strong>Supervisor</strong> — Grade for theses you supervise (Phase 1, 7 criteria)</li>
          <li><strong>Reviewer</strong> — Grade for theses you review (Phase 1, 7 criteria)</li>
          <li><strong>Committee Member</strong> — Grade for theses in your defense committee (Phase 2, 7 criteria)</li>
        </ul>
      </div>
      <div>
        <p className="text-xs font-semibold text-gray-900 mb-1.5">Grade Locking</p>
        <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
          <li>Supervisor and reviewer grades are <strong>locked</strong> once a thesis is assigned to a defense committee</li>
          <li>Locked grades are shown with a lock icon and cannot be edited</li>
        </ul>
      </div>
      <div>
        <p className="text-xs font-semibold text-gray-900 mb-1.5">Auto-Calculation</p>
        <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
          <li>Phase 1: When both supervisor + reviewer grades are submitted, eligibility is auto-calculated (avg &ge; 50 = eligible)</li>
          <li>Phase 2: When all committee grades are in, final grade is auto-calculated</li>
        </ul>
      </div>
    </div>
  ));

  const { data: criteria } = useGradingCriteria();
  const supervisorGrade = useSubmitSupervisorGrade();
  const reviewerGrade = useSubmitReviewerGrade();
  const committeeGrade = useSubmitCommitteeGrade();

  const counts = {
    supervisor: data?.asSupervisor.length || 0,
    reviewer: data?.asReviewer.length || 0,
    council: data?.asCouncilMember.length || 0,
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Grading" />
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
        </div>
      </div>
    );
  }

  const isEmpty =
    data &&
    data.asSupervisor.length === 0 &&
    data.asReviewer.length === 0 &&
    data.asCouncilMember.length === 0;

  if (isEmpty) {
    return (
      <div className="space-y-4">
        <PageHeader title="Grading" />
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <Award className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm text-gray-600">
            No grading activity this semester.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Grading" />

      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-4 pt-3">
          <GradingRoleTab value={tab} onChange={setTab} counts={counts} />
        </div>
        <div className="p-4">
          {tab === 'supervisor' && (
            <GradingSection
              title="Theses You Supervise"
              icon={BookOpen}
              theses={data?.asSupervisor || []}
              gradeType="SUPERVISOR"
              criteria={criteria}
              onSubmit={(d) => supervisorGrade.mutate(d)}
              isLoading={supervisorGrade.isPending}
              emptyMessage="No theses to grade as supervisor."
            />
          )}
          {tab === 'reviewer' && (
            <GradingSection
              title="Theses You Review"
              icon={ClipboardCheck}
              theses={data?.asReviewer || []}
              gradeType="REVIEWER"
              criteria={criteria}
              onSubmit={(d) => reviewerGrade.mutate(d)}
              isLoading={reviewerGrade.isPending}
              emptyMessage="No theses to grade as reviewer."
            />
          )}
          {tab === 'council' && (
            <CommitteeSection
              theses={data?.asCouncilMember || []}
              criteria={criteria}
              onSubmit={(d) => committeeGrade.mutate(d)}
              isSubmitting={committeeGrade.isPending}
            />
          )}
        </div>
      </div>
    </div>
  );
}
