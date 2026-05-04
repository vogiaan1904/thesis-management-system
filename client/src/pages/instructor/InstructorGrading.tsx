import { useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { usePeriod } from '../../contexts/PeriodContext';
import { useSetNavbarInfo } from '../../contexts/NavbarInfoContext';
import PageHeader from '../../components/common/PageHeader';
import GradeEntryForm from '../../components/instructor/GradeEntryForm';
import GradingRoleTab from '../../components/instructor/GradingRoleTab';
import CommitteeGradeForm from '../../components/instructor/CommitteeGradeForm';
import {
  useMyPendingGrades,
  useSubmitSupervisorGrade,
  useSubmitReviewerGrade,
  useSubmitCommitteeGrade,
  useCommitteeCriteria,
} from '../../hooks';
import { exportFromServer } from '../../utils/export';
import { PendingGradeThesis, CommitteeRole } from '../../types';
import { ClipboardCheck, BookOpen, Award, ArrowLeft, Shield, Download } from 'lucide-react';

type GradingRole = 'supervisor' | 'reviewer' | 'council';

// ─── Shared Grading Section (supervisor/reviewer) ──────────────────
function GradingSection({
  title,
  icon: Icon,
  theses,
  gradeType,
  onSubmit,
  isLoading,
  emptyMessage,
}: {
  title: string;
  icon: React.ElementType;
  theses: PendingGradeThesis[];
  gradeType: 'SUPERVISOR' | 'REVIEWER';
  onSubmit: (data: { thesisId: string; score: number; comment?: string }) => void;
  isLoading: boolean;
  emptyMessage: string;
}) {
  const navigate = useNavigate();
  const [exportingId, setExportingId] = useState<string | null>(null);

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

  const pendingCount = theses.filter((t) => !t.existingGrade).length;
  const gradedCount = theses.filter((t) => t.existingGrade).length;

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
        </div>
      </div>
      {theses.length === 0 ? (
        <p className="text-sm text-gray-400 italic text-center py-6">
          {emptyMessage}
        </p>
      ) : (
        <div className="space-y-3">
          {theses.map((thesis) => (
            <div
              key={thesis.id}
              className={`rounded-lg border p-4 ${
                thesis.existingGrade
                  ? 'border-gray-100 bg-gray-50/50'
                  : 'border-gray-200'
              }`}
            >
              <div className="flex items-start justify-between gap-4 mb-2">
                <div className="min-w-0 flex-1">
                  <button
                    onClick={() => navigate(`/instructor/thesis/${thesis.id}`)}
                    className="text-sm font-medium text-gray-900 hover:text-[#7C2946] transition-colors text-left truncate block max-w-md"
                  >
                    {thesis.thesisTitle || 'Untitled Thesis'}
                  </button>
                  <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500">
                    <span>{thesis.studentName}</span>
                    <span className="text-gray-300">·</span>
                    <span>{thesis.studentUserId}</span>
                    {thesis.supervisorName && (
                      <>
                        <span className="text-gray-300">|</span>
                        <span className="text-gray-400">
                          Supervisor: {thesis.supervisorName}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => handleExportForm(thesis.id)}
                  disabled={exportingId === thesis.id}
                  className="flex items-center gap-1 text-xs text-gray-500 hover:text-[#7C2946] px-2 py-1 rounded-md hover:bg-gray-50 transition-colors flex-shrink-0"
                  title="Export grade form"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              </div>
              <GradeEntryForm
                thesisId={thesis.id}
                gradeType={gradeType}
                existingGrade={thesis.existingGrade}
                onSubmit={onSubmit}
                isLoading={isLoading}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Council Card ──────────────────────────────────────────────────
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
      className="bg-white rounded-lg border border-gray-200 p-4 text-left hover:shadow-md hover:border-gray-300 transition-all duration-150"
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

// ─── Council Tab Content ───────────────────────────────────────────
function CommitteeSection({
  theses,
  onSubmit,
  isSubmitting,
}: {
  theses: PendingGradeThesis[];
  onSubmit: (data: {
    thesisId: string;
    criteria: { criterionIndex: number; score: number }[];
    comment?: string;
  }) => void;
  isSubmitting: boolean;
}) {
  const navigate = useNavigate();
  const [selectedCommitteeId, setSelectedCommitteeId] = useState<string | null>(null);
  const [isExportingSheet, setIsExportingSheet] = useState(false);
  const { data: criteria } = useCommitteeCriteria();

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

        <div className="space-y-3">
          {selectedCommittee.theses.map((thesis) => (
            <div
              key={thesis.id}
              className={`rounded-lg border p-4 ${
                thesis.existingGrade
                  ? 'border-gray-100 bg-gray-50/50'
                  : 'border-gray-200'
              }`}
            >
              <div className="mb-3">
                <button
                  onClick={() => navigate(`/instructor/thesis/${thesis.id}`)}
                  className="text-sm font-medium text-gray-900 hover:text-[#7C2946] transition-colors text-left truncate block max-w-md"
                >
                  {thesis.thesisTitle || 'Untitled Thesis'}
                </button>
                <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500">
                  <span>{thesis.studentName}</span>
                  <span className="text-gray-300">·</span>
                  <span>{thesis.studentUserId}</span>
                </div>
              </div>
              <CommitteeGradeForm
                thesisId={thesis.id}
                criteria={criteria}
                existingGrade={thesis.existingGrade}
                onSubmit={onSubmit}
                isLoading={isSubmitting}
              />
            </div>
          ))}
        </div>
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

// ─── Main Page ─────────────────────────────────────────────────────
export default function InstructorGrading() {
  const { currentPeriod } = usePeriod();
  const { data, isLoading } = useMyPendingGrades(currentPeriod?.id);
  const [tab, setTab] = useState<GradingRole>('supervisor');

  useSetNavbarInfo('Grading Dashboard', (
    <div className="space-y-4">
      <p className="text-xs text-gray-500">
        Submit grades for theses you are involved in. Grades are organized by your role.
      </p>
      <div>
        <p className="text-xs font-semibold text-gray-900 mb-1.5">Grade Types</p>
        <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
          <li><strong>Supervisor</strong> — Grade for theses you supervise (Phase 1)</li>
          <li><strong>Reviewer</strong> — Grade for theses you review (Phase 1)</li>
          <li><strong>Committee Member</strong> — Grade for theses in your defense committee (Phase 2, 7 criteria)</li>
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

  const supervisorGrade = useSubmitSupervisorGrade();
  const reviewerGrade = useSubmitReviewerGrade();
  const committeeGrade = useSubmitCommitteeGrade();

  const counts = {
    supervisor: data?.asSupervisor.length || 0,
    reviewer: data?.asReviewer.length || 0,
    council: data?.asCouncilMember.length || 0,
  };

  const totalPending =
    (data?.asSupervisor.filter((t) => !t.existingGrade).length || 0) +
    (data?.asReviewer.filter((t) => !t.existingGrade).length || 0) +
    (data?.asCouncilMember.filter((t) => !t.existingGrade).length || 0);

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
            No theses pending grading this semester.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Grading"
        badge={
          totalPending > 0 ? (
            <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-700 text-xs font-medium">
              {totalPending} pending
            </span>
          ) : undefined
        }
      />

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
              onSubmit={(d) => supervisorGrade.mutate(d)}
              isLoading={supervisorGrade.isPending}
              emptyMessage="No theses pending your supervisor grade."
            />
          )}
          {tab === 'reviewer' && (
            <GradingSection
              title="Theses You Review"
              icon={ClipboardCheck}
              theses={data?.asReviewer || []}
              gradeType="REVIEWER"
              onSubmit={(d) => reviewerGrade.mutate(d)}
              isLoading={reviewerGrade.isPending}
              emptyMessage="No theses pending your reviewer grade."
            />
          )}
          {tab === 'council' && (
            <CommitteeSection
              theses={data?.asCouncilMember || []}
              onSubmit={(d) => committeeGrade.mutate(d)}
              isSubmitting={committeeGrade.isPending}
            />
          )}
        </div>
      </div>
    </div>
  );
}
