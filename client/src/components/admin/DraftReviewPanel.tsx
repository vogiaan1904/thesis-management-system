import { useMemo } from 'react';
import { usePeriod } from '../../contexts/PeriodContext';
import { useInstructors } from '../../hooks/useInstructors';
import { useBulkCreateCommittees, useSaveCommitteeDraft } from '../../hooks/useDefenseCommittees';
import { DraftCommittee } from '../../types';
import Button from '../common/Button';
import ConfirmModal from '../common/ConfirmModal';
import DraftCommitteeCard from './DraftCommitteeCard';
import { COMMITTEE_CONSTRAINTS } from '../../constants';
import { useState } from 'react';
import { ArrowLeft, CheckCircle, AlertCircle, Save } from 'lucide-react';

interface Props {
  drafts: DraftCommittee[];
  canApply: boolean;
  stalenessWarnings?: string[];
  onUpdateDrafts: (drafts: DraftCommittee[]) => void;
  onDiscard: () => void;
  onCreated: () => void;
}

export default function DraftReviewPanel({
  drafts,
  canApply,
  stalenessWarnings = [],
  onUpdateDrafts,
  onDiscard,
  onCreated,
}: Props) {
  const { currentPeriod } = usePeriod();
  const { data: instructorsData } = useInstructors();
  const bulkCreateMutation = useBulkCreateCommittees();
  const saveDraftMutation = useSaveCommitteeDraft();
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  // Validate all committees
  const validationResults = useMemo(() => {
    return drafts.map((committee) => {
      const errors: string[] = [];
      const chairs = committee.members.filter((m) => m.role === 'CHAIR');
      const secretaries = committee.members.filter(
        (m) => m.role === 'SECRETARY',
      );
      if (chairs.length !== 1) errors.push('Missing CHAIR');
      if (secretaries.length !== 1) errors.push('Missing SECRETARY');
      if (committee.members.length < COMMITTEE_CONSTRAINTS.MIN_MEMBERS || committee.members.length > COMMITTEE_CONSTRAINTS.MAX_MEMBERS)
        errors.push('Invalid member count');
      return { name: committee.name, errors, isValid: errors.length === 0 };
    });
  }, [drafts]);

  const allValid = validationResults.every((v) => v.isValid);
  const invalidCount = validationResults.filter((v) => !v.isValid).length;

  // Available instructors for adding members
  const availableInstructors = useMemo(() => {
    if (!instructorsData) return [];
    return instructorsData.map((inst: any) => ({
      id: inst.id,
      fullName: inst.fullName,
      email: inst.email,
      academicTitle: inst.academicTitle,
      domains: inst.domains || [],
    }));
  }, [instructorsData]);

  const allCommitteeNames = drafts.map((d) => d.name);

  const handleUpdateCommittee = (index: number, updated: DraftCommittee) => {
    const newDrafts = [...drafts];
    newDrafts[index] = updated;
    onUpdateDrafts(newDrafts);
  };

  const handleMoveThesis = (
    sourceIndex: number,
    thesisId: string,
    targetName: string,
  ) => {
    const targetIndex = drafts.findIndex((d) => d.name === targetName);
    if (targetIndex < 0) return;

    const thesis = drafts[sourceIndex].theses.find((t) => t.id === thesisId);
    if (!thesis) return;

    const newDrafts = [...drafts];

    // Remove from source
    newDrafts[sourceIndex] = {
      ...newDrafts[sourceIndex],
      theses: newDrafts[sourceIndex].theses.filter((t) => t.id !== thesisId),
      stats: {
        ...newDrafts[sourceIndex].stats,
        thesisCount: newDrafts[sourceIndex].stats.thesisCount - 1,
      },
    };

    // Add to target
    newDrafts[targetIndex] = {
      ...newDrafts[targetIndex],
      theses: [...newDrafts[targetIndex].theses, thesis],
      stats: {
        ...newDrafts[targetIndex].stats,
        thesisCount: newDrafts[targetIndex].stats.thesisCount + 1,
      },
    };

    onUpdateDrafts(newDrafts);
  };

  const handleSaveDraft = async () => {
    if (!currentPeriod) return;
    try {
      await saveDraftMutation.mutateAsync({
        periodId: currentPeriod.id,
        committees: drafts.map((d) => ({
          name: d.name,
          members: d.members.map((m) => ({ userId: m.userId, role: m.role })),
          thesisIds: d.theses.map((t) => t.id),
        })),
      });
    } catch {
      // Error handled by interceptor
    }
  };

  const handleBulkCreate = async () => {
    if (!currentPeriod || !allValid || !canApply) return;
    try {
      await bulkCreateMutation.mutateAsync({
        periodId: currentPeriod.id,
        councils: drafts.map((d) => ({
          name: d.name,
          members: d.members.map((m) => ({
            userId: m.userId,
            role: m.role,
          })),
          thesisIds: d.theses.map((t) => t.id),
        })),
      });
      onCreated();
    } catch {
      // Error handled by interceptor
    }
  };

  const totalTheses = drafts.reduce((sum, d) => sum + d.theses.length, 0);
  const uniqueMembers = new Set(drafts.flatMap((d) => d.members.map((m) => m.userId)));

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
            <p className="text-xs text-[#7C2946] mt-1.5 font-medium">Generate a new suggestion to get an up-to-date draft.</p>
          </div>
        </div>
      )}

      {/* Phase 1 grading notice */}
      {!canApply && stalenessWarnings.length === 0 && (
        <div className="bg-white rounded-lg shadow-sm px-4 py-3 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" strokeWidth={1.5} />
          <div>
            <p className="text-sm font-medium text-gray-900">Apply is not available yet</p>
            <p className="text-xs text-gray-500 mt-0.5">
              Some theses in this draft are still in Phase 1 grading. Save the draft and come back once all theses reach Eligible for Defense.
            </p>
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
          <h2 className="text-sm font-semibold text-gray-900">
            Review Generated Committees
          </h2>
          <div className="flex items-center gap-2 text-xs text-gray-400 ml-1">
            <span>{drafts.length} committees</span>
            <span>&middot;</span>
            <span>{totalTheses} theses</span>
            <span>&middot;</span>
            <span>{uniqueMembers.size} instructors</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {!allValid && (
            <span className="inline-flex items-center gap-1 text-xs text-gray-400 font-medium">
              <AlertCircle className="h-3 w-3" strokeWidth={2} />
              {invalidCount} need attention
            </span>
          )}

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
            onClick={handleBulkCreate}
            disabled={!allValid || !canApply || stalenessWarnings.length > 0}
            isLoading={bulkCreateMutation.isPending}
            title={!canApply ? 'Not available until all theses reach Eligible for Defense' : undefined}
          >
            <CheckCircle className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
            Create All Committees
          </Button>
        </div>
      </div>

      {/* Committee Cards */}
      <div className="space-y-3">
        {drafts.map((committee, index) => (
          <DraftCommitteeCard
            key={index}
            committee={committee}
            committeeIndex={index}
            allCommitteeNames={allCommitteeNames}
            availableInstructors={availableInstructors}
            onUpdate={(updated) => handleUpdateCommittee(index, updated)}
            onMoveThesis={(thesisId, targetName) =>
              handleMoveThesis(index, thesisId, targetName)
            }
          />
        ))}
      </div>

      {/* Discard Confirmation */}
      <ConfirmModal
        isOpen={showDiscardConfirm}
        onClose={() => setShowDiscardConfirm(false)}
        onConfirm={() => {
          setShowDiscardConfirm(false);
          onDiscard();
        }}
        title="Discard Generated Committees"
        message="Are you sure you want to discard all generated committees? You can regenerate them at any time."
        variant="warning"
      />
    </div>
  );
}
