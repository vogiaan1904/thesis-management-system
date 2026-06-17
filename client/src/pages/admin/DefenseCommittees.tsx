import { useState, useCallback } from 'react';
import Spinner from '../../components/common/Spinner';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { usePeriod } from '../../contexts/PeriodContext';
import { useSetNavbarInfo } from '../../contexts/NavbarInfoContext';
import {
  useDefenseCommittees,
  useDefenseCommittee,
  useDeleteDefenseCommittee,
  useRemoveThesisFromCommittee,
} from '../../hooks/useDefenseCommittees';
import { useThesisGrades, useGradingCriteria } from '../../hooks/useThesisGrades';
import PageHeader from '../../components/common/PageHeader';
import TableHeader from '../../components/common/TableHeader';
import Button from '../../components/common/Button';
import ConfirmModal from '../../components/common/ConfirmModal';
import ThesisStatusBadge from '../../components/thesis/ThesisStatusBadge';
import AssignThesesModal from '../../components/admin/AssignThesesModal';
import CommitteeGenerationOverview from '../../components/admin/CommitteeGenerationOverview';
import DraftReviewPanel from '../../components/admin/DraftReviewPanel';
import { exportFromServer } from '../../utils/export';
import { DefenseCommittee, DefenseCommitteeThesis, CommitteeMember, DraftCommittee, CommitteeRole, GenerateDraftResponse } from '../../types';
import {
  Plus,
  ArrowLeft,
  Users,
  FileText,
  Trash2,
  Shield,
  BookOpen,
  Zap,
  Download,
  ExternalLink,
} from 'lucide-react';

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
const ROLE_ACCENT: Record<CommitteeRole, string> = {
  CHAIR: 'bg-indigo-400',
  SECRETARY: 'bg-blue-400',
  MEMBER: 'bg-gray-300',
};

function RoleBadge({ role }: { role: CommitteeRole }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-md ring-1 ring-inset ${ROLE_COLORS[role]}`}
    >
      {ROLE_LABELS[role]}
    </span>
  );
}

export default function DefenseCommittees() {
  const { currentPeriod } = usePeriod();
  const navigate = useNavigate();

  useSetNavbarInfo('Defense Committees', (
    <div className="space-y-4">
      <p className="text-xs text-gray-500">
        Generate defense committees automatically, then review and finalize. Each committee evaluates theses during a defense session.
      </p>
      <div>
        <p className="text-xs font-semibold text-gray-900 mb-1.5">How it works</p>
        <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
          <li>Configure committee size and theses per committee, then click Generate</li>
          <li>Algorithm groups theses by domain and assigns instructors optimally</li>
          <li>Review the draft: adjust members, roles, positions, move theses</li>
          <li>Assign Chair and Secretary for each committee, then Create All</li>
          <li>All eligible theses transition to Defense Scheduled</li>
          <li>Cannot delete committees or remove theses once grading has started</li>
        </ul>
      </div>
    </div>
  ));
  const [selectedCommitteeId, setSelectedCommitteeId] = useState<string | null>(null);
  const [selectedCommitteeThesis, setSelectedCommitteeThesis] = useState<DefenseCommitteeThesis | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [deleteCommitteeId, setDeleteCommitteeId] = useState<string | null>(null);
  const [removeThesis, setRemoveThesis] = useState<{
    committeeId: string;
    thesisId: string;
  } | null>(null);
  const [draftState, setDraftState] = useState<{ drafts: DraftCommittee[]; canApply: boolean; warnings: string[] } | null>(null);
  const [isExportingSummary, setIsExportingSummary] = useState(false);

  const handleExportGradeSummary = useCallback(async () => {
    if (!selectedCommitteeId) return;
    setIsExportingSummary(true);
    try {
      await exportFromServer(
        `/defense-councils/${selectedCommitteeId}/export/grade-summary`,
        {},
        `committee-grade-summary-${selectedCommitteeId}.xlsx`,
      );
      toast.success('Grade summary exported');
    } catch {
      toast.error('Failed to export grade summary');
    } finally {
      setIsExportingSummary(false);
    }
  }, [selectedCommitteeId]);

  const handleGenerated = (result: GenerateDraftResponse) => {
    setDraftState({ drafts: result.councils, canApply: result.canApply, warnings: result.warnings ?? [] });
  };
  const [showConfigView, setShowConfigView] = useState(false);

  const { data: committees, isLoading } = useDefenseCommittees(currentPeriod?.id || '');
  const { data: committeeDetail, isLoading: loadingDetail } = useDefenseCommittee(
    selectedCommitteeId || '',
  );
  const deleteMutation = useDeleteDefenseCommittee();
  const removeMutation = useRemoveThesisFromCommittee();

  const handleDeleteCommittee = async () => {
    if (!deleteCommitteeId) return;
    try {
      await deleteMutation.mutateAsync(deleteCommitteeId);
      setDeleteCommitteeId(null);
      if (selectedCommitteeId === deleteCommitteeId) setSelectedCommitteeId(null);
    } catch {
      // Error handled by interceptor
    }
  };

  const handleRemoveThesis = async () => {
    if (!removeThesis) return;
    try {
      await removeMutation.mutateAsync(removeThesis);
      setRemoveThesis(null);
    } catch {
      // Error handled by interceptor
    }
  };

  // ─── Draft Review View ──────────────────────────────────────
  if (draftState) {
    return (
      <div className="space-y-4">
        <PageHeader title="Defense Committees" />
        <DraftReviewPanel
          drafts={draftState.drafts}
          canApply={draftState.canApply}
          stalenessWarnings={draftState.warnings}
          onUpdateDrafts={(drafts) => setDraftState((prev) => prev ? { ...prev, drafts } : null)}
          onDiscard={() => setDraftState(null)}
          onCreated={() => { setDraftState(null); setShowConfigView(false); }}
        />
      </div>
    );
  }

  // ─── Config View ────────────────────────────────────────────
  if (showConfigView) {
    return (
      <div className="space-y-4">
        <PageHeader title="Defense Committees" />
        <button
          onClick={() => setShowConfigView(false)}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#7C2946] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          Back to committees
        </button>
        <CommitteeGenerationOverview onGenerated={handleGenerated} />
      </div>
    );
  }

  // ─── Thesis Grade Sub-view ──────────────────────────────────
  if (selectedCommitteeId && selectedCommitteeThesis) {
    return (
      <ThesisGradeSubView
        committeeThesis={selectedCommitteeThesis}
        committeeName={committeeDetail?.name ?? ''}
        committeeMembers={committeeDetail?.members ?? []}
        onBack={() => setSelectedCommitteeThesis(null)}
        onNavigateToThesis={(id) => navigate(`/admin/thesis-management/${id}`)}
      />
    );
  }

  // ─── Detail View ───────────────────────────────────────────
  if (selectedCommitteeId) {
    return (
      <div className="space-y-4">
        <PageHeader title="Defense Committees" />

        {/* Sub-header: back on left, actions on right */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => setSelectedCommitteeId(null)}
            className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#7C2946] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
            Back to committees
          </button>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={handleExportGradeSummary}
              isLoading={isExportingSummary}
              disabled={isExportingSummary}
            >
              <Download className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
              Export Grade Summary
            </Button>
            <Button onClick={() => setShowAssignModal(true)}>
              <Plus className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
              Assign Theses
            </Button>
            <Button variant="danger" onClick={() => setDeleteCommitteeId(selectedCommitteeId)}>
              <Trash2 className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
              Delete
            </Button>
          </div>
        </div>

        {loadingDetail ? (
          <div className="flex items-center justify-center py-8">
            <Spinner size="lg" />
          </div>
        ) : !committeeDetail ? (
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-sm text-gray-600">Committee not found.</p>
          </div>
        ) : (
          <>
            {/* Committee summary + members — unified card */}
            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
              {/* Title row with inline stats */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                <h2 className="text-base font-semibold text-gray-900">{committeeDetail.name}</h2>
                <div className="flex items-center gap-3 text-xs text-gray-400">
                  <span>
                    <span className="font-medium text-gray-700">{committeeDetail.members.length}</span>{' '}members
                  </span>
                  <span>·</span>
                  <span>
                    <span className="font-medium text-gray-700">{committeeDetail.theses?.length || 0}</span>{' '}theses assigned
                  </span>
                </div>
              </div>
              {/* Members list */}
              <div className="divide-y divide-gray-100">
                {[...committeeDetail.members]
                  .sort((a, b) => {
                    const order: Record<string, number> = { CHAIR: 0, SECRETARY: 1, MEMBER: 2 };
                    return (order[a.role] ?? 3) - (order[b.role] ?? 3);
                  })
                  .map(member => (
                    <div key={member.id} className="flex items-center gap-4 px-6 py-3 hover:bg-gray-50/50">
                      <div className={`w-0.5 self-stretch rounded-full flex-shrink-0 ${ROLE_ACCENT[member.role]}`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900">
                          {member.user.academicTitle ? `${member.user.academicTitle} ` : ''}
                          {member.user.fullName}
                        </p>
                        {member.user.email && (
                          <p className="text-xs text-gray-500 mt-0.5">{member.user.email}</p>
                        )}
                      </div>
                      <RoleBadge role={member.role} />
                    </div>
                  ))}
              </div>
            </div>

            {/* Theses */}
            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100">
                <h3 className="text-sm font-semibold text-gray-900">Assigned Theses</h3>
              </div>
              {!committeeDetail.theses || committeeDetail.theses.length === 0 ? (
                <div className="py-8 text-center">
                  <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
                  <p className="text-sm text-gray-600">
                    No theses assigned to this committee yet.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <TableHeader>Students</TableHeader>
                        <TableHeader>Thesis</TableHeader>
                        <TableHeader>Supervisor</TableHeader>
                        <TableHeader>Reviewer</TableHeader>
                        <TableHeader>Status</TableHeader>
                        <TableHeader className="w-12" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {committeeDetail.theses.map(ct => {
                        const t = ct.thesis;
                        const isGraded = t.status === 'COMPLETED' || t.status === 'FAILED';
                        const reviewerName = t.reviewer
                          ? `${t.reviewer.reviewer.academicTitle ? t.reviewer.reviewer.academicTitle + ' ' : ''}${t.reviewer.reviewer.fullName}`
                          : '—';
                        return (
                          <tr
                            key={ct.id}
                            onClick={() => setSelectedCommitteeThesis(ct)}
                            className="hover:bg-gray-50/50 cursor-pointer"
                          >
                            <td className="px-4 py-2">
                              <p className="text-sm font-medium text-gray-900 leading-tight">
                                {t.studentName}
                              </p>
                              <p className="text-xs text-gray-500 leading-tight">{t.studentUserId}</p>
                            </td>
                            <td className="px-4 py-2">
                              <p className="text-sm text-gray-900 max-w-xs truncate">
                                {t.thesisTitle || 'Untitled'}
                              </p>
                            </td>
                            <td className="px-4 py-2">
                              <p className="text-sm text-gray-700">
                                {t.instructor?.academicTitle
                                  ? `${t.instructor.academicTitle} `
                                  : ''}
                                {t.instructor?.fullName || '—'}
                              </p>
                            </td>
                            <td className="px-4 py-2">
                              <p className="text-sm text-gray-700">{reviewerName}</p>
                            </td>
                            <td className="px-4 py-2 whitespace-nowrap">
                              <ThesisStatusBadge status={t.status} size="sm" />
                            </td>
                            <td
                              className="px-4 py-2 whitespace-nowrap"
                              onClick={e => e.stopPropagation()}
                            >
                              <button
                                onClick={() =>
                                  setRemoveThesis({
                                    committeeId: selectedCommitteeId,
                                    thesisId: ct.thesisId,
                                  })
                                }
                                disabled={isGraded}
                                className={`p-1.5 rounded-md transition-colors ${
                                  isGraded
                                    ? 'text-gray-300 cursor-not-allowed'
                                    : 'text-gray-400 hover:text-[#7C2946] hover:bg-[#7C2946]/5'
                                }`}
                              >
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {showAssignModal && selectedCommitteeId && (
          <AssignThesesModal
            isOpen={showAssignModal}
            onClose={() => setShowAssignModal(false)}
            committeeId={selectedCommitteeId}
          />
        )}

        <ConfirmModal
          isOpen={!!deleteCommitteeId}
          onClose={() => setDeleteCommitteeId(null)}
          onConfirm={handleDeleteCommittee}
          title="Delete Committee"
          message="Are you sure you want to delete this committee? Assigned theses will revert to Eligible for Defense. This cannot be undone."
          variant="danger"
          isLoading={deleteMutation.isPending}
        />

        <ConfirmModal
          isOpen={!!removeThesis}
          onClose={() => setRemoveThesis(null)}
          onConfirm={handleRemoveThesis}
          title="Remove Thesis"
          message="Are you sure you want to remove this thesis from the committee? Its status will revert to Eligible for Defense."
          variant="warning"
          isLoading={removeMutation.isPending}
        />
      </div>
    );
  }

  // ─── List View ─────────────────────────────────────────────
  return (
    <div className="space-y-4">
      <PageHeader title="Defense Committees" />
      <div className="flex justify-end">
        <Button variant="danger" onClick={() => setShowConfigView(true)}>
          <Zap className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
          Generate Committees
        </Button>
      </div>

      {/* Committee List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Spinner size="lg" />
        </div>
      ) : !committees || committees.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <Shield className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm text-gray-600">No defense committees created yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {committees.map(committee => (
            <CommitteeCard
              key={committee.id}
              committee={committee}
              onClick={() => setSelectedCommitteeId(committee.id)}
            />
          ))}
        </div>
      )}

    </div>
  );
}

// ─── Thesis Grade Sub-view ──────────────────────────────────

function ThesisGradeSubView({
  committeeThesis,
  committeeName,
  committeeMembers,
  onBack,
  onNavigateToThesis,
}: {
  committeeThesis: DefenseCommitteeThesis;
  committeeName: string;
  committeeMembers: CommitteeMember[];
  onBack: () => void;
  onNavigateToThesis: (thesisId: string) => void;
}) {
  const t = committeeThesis.thesis;
  const { data: gradesData, isLoading: gradesLoading } = useThesisGrades(committeeThesis.thesisId);
  const { data: criteria, isLoading: criteriaLoading } = useGradingCriteria();

  const isLoading = gradesLoading || criteriaLoading;

  const supervisorGrade = gradesData?.grades.find(g => g.gradeType === 'SUPERVISOR');
  const reviewerGrade = gradesData?.grades.find(g => g.gradeType === 'REVIEWER');
  const councilGradesByGraderId = new Map(
    (gradesData?.grades.filter(g => g.gradeType === 'COUNCIL') ?? []).map(g => [g.graderId, g]),
  );

  // Sort members: CHAIR first, then SECRETARY, then MEMBER — consistent column order
  const sortedMembers = [...committeeMembers].sort(
    (a, b) => (ROLE_ORDER[a.role] ?? 3) - (ROLE_ORDER[b.role] ?? 3),
  );

  const supervisorName = supervisorGrade
    ? `${supervisorGrade.grader.academicTitle ? supervisorGrade.grader.academicTitle + ' ' : ''}${supervisorGrade.grader.fullName}`
    : t.instructor
      ? `${t.instructor.academicTitle ? t.instructor.academicTitle + ' ' : ''}${t.instructor.fullName}`
      : '—';

  const reviewerName = reviewerGrade
    ? `${reviewerGrade.grader.academicTitle ? reviewerGrade.grader.academicTitle + ' ' : ''}${reviewerGrade.grader.fullName}`
    : t.reviewer
      ? `${t.reviewer.reviewer.academicTitle ? t.reviewer.reviewer.academicTitle + ' ' : ''}${t.reviewer.reviewer.fullName}`
      : '—';

  return (
    <div className="space-y-4">
      <PageHeader title="Defense Committees" />

      <div className="flex items-center gap-2">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#7C2946] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          Back to {committeeName}
        </button>
      </div>

      {/* Thesis info card */}
      <div className="bg-white rounded-lg shadow-sm px-6 py-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div>
              <p className="text-xs text-gray-500 mb-0.5">Thesis</p>
              <p className="text-sm font-semibold text-gray-900">{t.thesisTitle || 'Untitled'}</p>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-1.5">
              <div>
                <p className="text-xs text-gray-500 mb-0.5">Student</p>
                <p className="text-sm text-gray-900">{t.studentName}</p>
                <p className="text-xs text-gray-500">{t.studentUserId}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 mb-0.5">Supervisor</p>
                <p className="text-sm text-gray-900">{supervisorName}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 mb-0.5">Reviewer</p>
                <p className="text-sm text-gray-900">{reviewerName}</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <ThesisStatusBadge status={t.status} size="sm" />
            <button
              onClick={() => onNavigateToThesis(committeeThesis.thesisId)}
              className="flex items-center gap-1.5 text-xs font-medium text-[#7C2946] hover:bg-[#7C2946]/10 px-3 py-1.5 rounded-md transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
              View Thesis Detail
            </button>
          </div>
        </div>
      </div>

      {/* Grade table */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h3 className="text-sm font-semibold text-gray-900">Grade Breakdown</h3>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Spinner size="md" />
          </div>
        ) : !criteria || criteria.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-gray-600">No grading criteria available.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <TableHeader className="w-8">#</TableHeader>
                  <TableHeader>Criterion</TableHeader>
                  <TableHeader className="w-20 text-center">Max</TableHeader>
                  <TableHeader className="w-24 text-center">Supervisor</TableHeader>
                  <TableHeader className="w-24 text-center">Reviewer</TableHeader>
                  {sortedMembers.map((member) => (
                    <TableHeader key={member.id} className="w-24 text-center">
                      <span className="block">{ROLE_LABELS[member.role]}</span>
                      <span className="block text-[10px] font-normal text-gray-400 truncate max-w-[80px]">
                        {member.user.fullName.split(' ').slice(-1)[0]}
                      </span>
                    </TableHeader>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {criteria.map(criterion => {
                  const supScore = supervisorGrade?.criteria?.find(
                    c => c.criterionIndex === criterion.index,
                  );
                  const revScore = reviewerGrade?.criteria?.find(
                    c => c.criterionIndex === criterion.index,
                  );
                  return (
                    <tr key={criterion.index} className="hover:bg-gray-50/50">
                      <td className="px-4 py-2 text-xs text-gray-500 tabular-nums">
                        {criterion.index}
                      </td>
                      <td className="px-4 py-2 text-sm text-gray-700">{criterion.description}</td>
                      <td className="px-4 py-2 text-center text-xs text-gray-500 tabular-nums">
                        {criterion.maxScore}
                      </td>
                      <td className="px-4 py-2 text-center">
                        <GradeCell score={supScore?.score ?? null} max={criterion.maxScore} />
                      </td>
                      <td className="px-4 py-2 text-center">
                        <GradeCell score={revScore?.score ?? null} max={criterion.maxScore} />
                      </td>
                      {sortedMembers.map(member => {
                        const memberGrade = councilGradesByGraderId.get(member.user.id);
                        const cs = memberGrade?.criteria?.find(
                          c => c.criterionIndex === criterion.index,
                        );
                        return (
                          <td key={member.id} className="px-4 py-2 text-center">
                            <GradeCell score={cs?.score ?? null} max={criterion.maxScore} />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
              {/* Totals row */}
              <tfoot className="bg-gray-50 border-t border-gray-200">
                <tr>
                  <td className="px-4 py-2" colSpan={2}>
                    <span className="text-xs font-semibold text-gray-700">Total</span>
                  </td>
                  <td className="px-4 py-2 text-center text-xs font-semibold text-gray-700 tabular-nums">
                    {criteria.reduce((sum, c) => sum + c.maxScore, 0)}
                  </td>
                  <td className="px-4 py-2 text-center">
                    <TotalCell score={gradesData?.summary.supervisorScore ?? null} />
                  </td>
                  <td className="px-4 py-2 text-center">
                    <TotalCell score={gradesData?.summary.reviewerScore ?? null} />
                  </td>
                  {sortedMembers.map(member => {
                    const memberGrade = councilGradesByGraderId.get(member.user.id);
                    return (
                      <td key={member.id} className="px-4 py-2 text-center">
                        <TotalCell score={memberGrade?.score ?? null} />
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Comments */}
      {(supervisorGrade?.comment || reviewerGrade?.comment ||
        sortedMembers.some(m => councilGradesByGraderId.get(m.user.id)?.comment)) && (
        <div className="bg-white rounded-lg shadow-sm px-6 py-4 space-y-3">
          <h3 className="text-sm font-semibold text-gray-900">Comments</h3>
          {supervisorGrade?.comment && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-0.5">Supervisor</p>
              <p className="text-sm text-gray-700">{supervisorGrade.comment}</p>
            </div>
          )}
          {reviewerGrade?.comment && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-0.5">Reviewer</p>
              <p className="text-sm text-gray-700">{reviewerGrade.comment}</p>
            </div>
          )}
          {sortedMembers.map((member) => {
            const memberGrade = councilGradesByGraderId.get(member.user.id);
            return memberGrade?.comment ? (
              <div key={member.id}>
                <p className="text-xs font-medium text-gray-500 mb-0.5">
                  {ROLE_LABELS[member.role]} — {member.user.fullName}
                </p>
                <p className="text-sm text-gray-700">{memberGrade.comment}</p>
              </div>
            ) : null;
          })}
        </div>
      )}
    </div>
  );
}

function GradeCell({ score, max }: { score: number | null; max: number }) {
  if (score === null) return <span className="text-xs text-gray-300">—</span>;
  const pct = max > 0 ? score / max : 0;
  return (
    <span
      className={`text-sm font-medium tabular-nums ${
        pct >= 0.5 ? 'text-gray-900' : 'text-[#7C2946]'
      }`}
    >
      {score % 1 === 0 ? score : score.toFixed(1)}
    </span>
  );
}

function TotalCell({ score }: { score: number | null }) {
  if (score === null) return <span className="text-xs text-gray-300">—</span>;
  return (
    <span className="text-sm font-bold tabular-nums text-gray-900">
      {score % 1 === 0 ? score : score.toFixed(1)}
    </span>
  );
}

// ─── Sub-components ────────────────────────────────────────

const ROLE_ORDER: Record<string, number> = { CHAIR: 0, SECRETARY: 1, MEMBER: 2 };

function CommitteeCard({
  committee,
  onClick,
}: {
  committee: DefenseCommittee;
  onClick: () => void;
}) {
  const sorted = [...committee.members].sort(
    (a, b) => (ROLE_ORDER[a.role] ?? 3) - (ROLE_ORDER[b.role] ?? 3),
  );
  const thesisCount = committee._count?.theses || 0;

  return (
    <button
      onClick={onClick}
      className="bg-white rounded-lg border border-gray-200 p-4 text-left hover:shadow-md hover:border-gray-300 transition-all duration-150"
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[15px] font-bold text-gray-900">{committee.name}</h3>
        <span className="text-[11px] text-gray-400 font-medium">
          {thesisCount} thesis{thesisCount !== 1 ? 'es' : ''}
        </span>
      </div>

      <div className="space-y-1.5 mb-3">
        {sorted.map(member => (
          <div key={member.id} className="flex items-center gap-2">
            <span className="text-sm text-gray-700 truncate flex-1">
              {member.user.academicTitle ? `${member.user.academicTitle} ` : ''}
              {member.user.fullName}
            </span>
            <RoleBadge role={member.role} />
          </div>
        ))}
      </div>

      <div className="pt-2.5 border-t border-gray-100">
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <Users className="h-3 w-3" strokeWidth={1.5} />
          <span>{committee.members.length} members</span>
          <span>·</span>
          <BookOpen className="h-3 w-3" strokeWidth={1.5} />
          <span>{thesisCount} theses</span>
        </div>
      </div>
    </button>
  );
}
