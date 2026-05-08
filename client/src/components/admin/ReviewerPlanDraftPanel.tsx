import { useState, useMemo } from 'react';
import { usePeriod } from '../../contexts/PeriodContext';
import { useApplyReviewerPlan, useSaveReviewerPlanDraft } from '../../hooks/useThesisReviewers';
import { ReviewerPlan, ReviewerPlanGroup, ReviewerPlanThesis } from '../../types';
import Button from '../common/Button';
import ConfirmModal from '../common/ConfirmModal';
import Dropdown from '../common/Dropdown';
import { ArrowLeft, CheckCircle, AlertCircle, BookOpen, UserCheck, Save, Download } from 'lucide-react';
import { exportFromServer } from '../../utils/export';
import toast from 'react-hot-toast';

interface Props {
  plan: ReviewerPlan;
  stalenessWarnings?: string[];
  onDiscard: () => void;
  onApplied: () => void;
}

export default function ReviewerPlanDraftPanel({ plan, stalenessWarnings = [], onDiscard, onApplied }: Props) {
  const { currentPeriod } = usePeriod();
  const applyMutation = useApplyReviewerPlan();
  const saveDraftMutation = useSaveReviewerPlanDraft();
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [groups, setGroups] = useState<ReviewerPlanGroup[]>(() =>
    plan.reviewerGroups.map((g) => ({ ...g, theses: [...g.theses] }))
  );

  // Compute current assignments from groups
  const assignments = useMemo(() =>
    groups.flatMap((g) =>
      g.theses.map((t) => ({ thesisId: t.id, reviewerId: g.reviewer.id }))
    ),
    [groups]
  );

  // Options for reassigning a thesis to a different reviewer
  const reviewerOptions = useMemo(() =>
    groups.map((g) => ({
      value: g.reviewer.id,
      label: g.reviewer.academicTitle
        ? `${g.reviewer.academicTitle} ${g.reviewer.fullName}`
        : g.reviewer.fullName,
    })),
    [groups]
  );

  const handleReassign = (thesis: ReviewerPlanThesis, currentReviewerId: string, newReviewerId: string) => {
    if (currentReviewerId === newReviewerId) return;
    setGroups((prev) => {
      const updated = prev.map((g) => ({ ...g, theses: [...g.theses] }));
      // Remove from old group
      const oldGroup = updated.find((g) => g.reviewer.id === currentReviewerId);
      if (oldGroup) {
        oldGroup.theses = oldGroup.theses.filter((t) => t.id !== thesis.id);
        oldGroup.newAssignments = Math.max(0, oldGroup.newAssignments - 1);
      }
      // Add to new group
      const newGroup = updated.find((g) => g.reviewer.id === newReviewerId);
      if (newGroup) {
        newGroup.theses = [...newGroup.theses, thesis];
        newGroup.newAssignments = newGroup.newAssignments + 1;
      }
      return updated;
    });
  };

  const handleSaveDraft = async () => {
    if (!currentPeriod) return;
    try {
      await saveDraftMutation.mutateAsync({
        periodId: currentPeriod.id,
        assignments,
      });
      toast.success('Reviewer plan draft saved');
    } catch {
      // Error handled by interceptor
    }
  };

  const handleApply = async () => {
    if (!currentPeriod) return;
    try {
      await applyMutation.mutateAsync({ periodId: currentPeriod.id, assignments });
      onApplied();
    } catch {
      // Error handled by interceptor
    }
  };

  const handleExportPlan = async () => {
    if (!currentPeriod) return;
    setIsExporting(true);
    try {
      // Save draft first to ensure export reflects current state
      await saveDraftMutation.mutateAsync({
        periodId: currentPeriod.id,
        assignments,
      });
      await exportFromServer(
        '/thesis-grades/export/reviewer-plan',
        { periodId: currentPeriod.id },
        `reviewer-plan-${currentPeriod.code || currentPeriod.id}.xlsx`,
      );
      toast.success('Reviewer plan exported');
    } catch {
      toast.error('Failed to export reviewer plan');
    } finally {
      setIsExporting(false);
    }
  };

  const totalTheses = groups.reduce((sum, g) => sum + g.theses.length, 0);
  const { summary, unassigned } = plan;

  return (
    <div className="space-y-4">
      {/* Staleness warnings */}
      {stalenessWarnings.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm px-4 py-3 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-[#7C2946] flex-shrink-0 mt-0.5" strokeWidth={1.5} />
          <div>
            <p className="text-sm font-medium text-gray-900">Draft is stale</p>
            <div className="mt-1 space-y-0.5">
              {stalenessWarnings.map((w, i) => (
                <p key={i} className="text-xs text-gray-500">{w}</p>
              ))}
            </div>
            <p className="text-xs text-[#7C2946] mt-1.5 font-medium">Generate a new plan to get an up-to-date draft.</p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowDiscardConfirm(true)}
            className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#7C2946] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
            Discard
          </button>
          <div className="h-4 w-px bg-gray-200" />
          <h2 className="text-sm font-semibold text-gray-900">Review Reviewer Plan</h2>
          <div className="flex items-center gap-2 text-xs text-gray-400 ml-1">
            <span>{groups.length} reviewers</span>
            <span>·</span>
            <span>{totalTheses} theses</span>
            {unassigned.length > 0 && (
              <>
                <span>·</span>
                <span className="text-[#7C2946] font-medium">{unassigned.length} unassigned</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            onClick={handleSaveDraft}
            isLoading={saveDraftMutation.isPending}
            disabled={saveDraftMutation.isPending}
          >
            <Save className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
            Save Draft
          </Button>
          <Button
            variant="secondary"
            onClick={handleExportPlan}
            isLoading={isExporting}
            disabled={isExporting || assignments.length === 0}
          >
            <Download className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
            Export
          </Button>
          <Button
            onClick={handleApply}
            isLoading={applyMutation.isPending}
            disabled={assignments.length === 0 || stalenessWarnings.length > 0}
            title={stalenessWarnings.length > 0 ? 'Generate a new plan to apply' : undefined}
          >
            <CheckCircle className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
            Apply Plan
          </Button>
        </div>
      </div>

      {/* Warnings */}
      {summary.warnings.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm px-4 py-3 flex items-start gap-2 text-xs text-gray-500">
          <AlertCircle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5 text-gray-400" strokeWidth={1.5} />
          <div className="space-y-0.5">
            {summary.warnings.map((w, i) => <p key={i}>{w}</p>)}
          </div>
        </div>
      )}

      {/* Reviewer Group Cards */}
      <div className="space-y-3">
        {groups.map((group) => (
          <ReviewerGroupCard
            key={group.reviewer.id}
            group={group}
            reviewerOptions={reviewerOptions}
            onReassign={(thesis, newReviewerId) =>
              handleReassign(thesis, group.reviewer.id, newReviewerId)
            }
          />
        ))}
      </div>

      {/* Unassigned */}
      {unassigned.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-[#7C2946]" strokeWidth={1.5} />
            <h3 className="text-sm font-semibold text-gray-900">
              Unassigned ({unassigned.length})
            </h3>
          </div>
          <div className="divide-y divide-gray-100">
            {unassigned.map((u) => (
              <div key={u.thesisId} className="px-4 py-2.5 flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-900">{u.thesisTitle || 'Untitled'}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{u.reason}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={showDiscardConfirm}
        onClose={() => setShowDiscardConfirm(false)}
        onConfirm={() => {
          setShowDiscardConfirm(false);
          onDiscard();
        }}
        title="Discard Reviewer Plan"
        message="Are you sure you want to discard this plan? You can regenerate at any time."
        variant="warning"
      />
    </div>
  );
}

// ─── Sub-component ─────────────────────────────────────────

function ReviewerGroupCard({
  group,
  reviewerOptions,
  onReassign,
}: {
  group: ReviewerPlanGroup;
  reviewerOptions: { value: string; label: string }[];
  onReassign: (thesis: ReviewerPlanThesis, newReviewerId: string) => void;
}) {
  const { reviewer, currentWorkload, newAssignments, theses } = group;

  return (
    <div className="bg-white rounded-lg shadow-sm overflow-hidden">
      {/* Reviewer header */}
      <div className="px-4 py-3 border-b border-gray-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
            <span className="text-sm font-semibold text-gray-900">
              {reviewer.academicTitle ? `${reviewer.academicTitle} ` : ''}
              {reviewer.fullName}
            </span>
            {reviewer.domains.length > 0 && (
              <div className="flex flex-wrap gap-1 ml-1">
                {reviewer.domains.slice(0, 3).map((d) => (
                  <span
                    key={d.id}
                    className="inline-flex items-center px-1.5 py-0.5 text-[11px] rounded-md bg-gray-50 text-gray-600 ring-1 ring-inset ring-gray-200"
                  >
                    {d.name}
                  </span>
                ))}
                {reviewer.domains.length > 3 && (
                  <span className="text-[11px] text-gray-400">+{reviewer.domains.length - 3}</span>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs text-gray-400">
            <span>Current: <span className="font-medium text-gray-700 tabular-nums">{currentWorkload}</span></span>
            <span>·</span>
            <span>New: <span className="font-medium text-[#7C2946] tabular-nums">{newAssignments}</span></span>
          </div>
        </div>
      </div>

      {/* Thesis list */}
      {theses.length === 0 ? (
        <div className="px-4 py-3 text-xs text-gray-400">All theses moved away.</div>
      ) : (
        <div className="divide-y divide-gray-100">
          {theses.map((thesis) => (
            <div key={thesis.id} className="px-4 py-2.5 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm text-gray-900 truncate">{thesis.thesisTitle || 'Untitled'}</p>
                  {(thesis.domainMatchCount > 0 || thesis.domainGroupMatchCount > 0) && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] rounded-md bg-green-50 text-green-700 ring-1 ring-inset ring-green-600/10 flex-shrink-0">
                      <BookOpen className="h-2.5 w-2.5" strokeWidth={2} />
                      {thesis.domainMatchCount} exact{thesis.domainGroupMatchCount > 0 ? ` + ${thesis.domainGroupMatchCount} related` : ''}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-400">
                  <span>{thesis.studentName}</span>
                  <span>·</span>
                  <span>Supervisor: {thesis.supervisor.fullName}</span>
                </div>
              </div>
              <div className="flex-shrink-0 w-48">
                <Dropdown
                  options={reviewerOptions.filter((o) => o.value !== group.reviewer.id)}
                  value=""
                  onChange={(newId) => onReassign(thesis, newId)}
                  placeholder="Move to..."
                  minWidth="190px"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
