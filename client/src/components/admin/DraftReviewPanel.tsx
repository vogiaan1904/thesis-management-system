import { useMemo } from 'react';
import { usePeriod } from '../../contexts/PeriodContext';
import { useInstructors } from '../../hooks/useInstructors';
import { useBulkCreateCouncils } from '../../hooks/useDefenseCouncils';
import { DraftCouncil } from '../../types';
import Button from '../common/Button';
import ConfirmModal from '../common/ConfirmModal';
import DraftCouncilCard from './DraftCouncilCard';
import { useState } from 'react';
import { ArrowLeft, CheckCircle, AlertTriangle } from 'lucide-react';

interface Props {
  drafts: DraftCouncil[];
  onUpdateDrafts: (drafts: DraftCouncil[]) => void;
  onDiscard: () => void;
  onCreated: () => void;
}

export default function DraftReviewPanel({
  drafts,
  onUpdateDrafts,
  onDiscard,
  onCreated,
}: Props) {
  const { currentPeriod } = usePeriod();
  const { data: instructorsData } = useInstructors();
  const bulkCreateMutation = useBulkCreateCouncils();
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  // Validate all councils
  const validationResults = useMemo(() => {
    return drafts.map((council) => {
      const errors: string[] = [];
      const chairs = council.members.filter((m) => m.role === 'CHAIR');
      const secretaries = council.members.filter(
        (m) => m.role === 'SECRETARY',
      );
      const positions = council.members.map((m) => m.position);
      if (chairs.length !== 1) errors.push('Missing CHAIR');
      if (secretaries.length !== 1) errors.push('Missing SECRETARY');
      if (new Set(positions).size !== positions.length)
        errors.push('Duplicate positions');
      if (council.members.length < 3 || council.members.length > 4)
        errors.push('Invalid member count');
      return { name: council.name, errors, isValid: errors.length === 0 };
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

  const allCouncilNames = drafts.map((d) => d.name);

  const handleUpdateCouncil = (index: number, updated: DraftCouncil) => {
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

  const handleBulkCreate = async () => {
    if (!currentPeriod || !allValid) return;
    try {
      await bulkCreateMutation.mutateAsync({
        periodId: currentPeriod.id,
        councils: drafts.map((d) => ({
          name: d.name,
          members: d.members.map((m) => ({
            userId: m.userId,
            role: m.role,
            position: m.position,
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
      {/* Header */}
      <div className="flex items-center justify-between">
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
            Review Generated Councils
          </h2>
        </div>

        <div className="flex items-center gap-3">
          {/* Summary */}
          <div className="flex items-center gap-3 text-xs text-gray-400">
            <span>
              {drafts.length} council{drafts.length !== 1 ? 's' : ''}
            </span>
            <span>·</span>
            <span>{totalTheses} theses</span>
            <span>·</span>
            <span>{uniqueMembers.size} instructors</span>
          </div>

          {!allValid && (
            <span className="inline-flex items-center gap-1 text-xs text-amber-600">
              <AlertTriangle className="h-3 w-3" strokeWidth={1.5} />
              {invalidCount} council{invalidCount > 1 ? 's' : ''} need
              attention
            </span>
          )}

          <Button
            onClick={handleBulkCreate}
            disabled={!allValid}
            isLoading={bulkCreateMutation.isPending}
          >
            <CheckCircle className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
            Create All Councils
          </Button>
        </div>
      </div>

      {/* Council Cards */}
      <div className="space-y-3">
        {drafts.map((council, index) => (
          <DraftCouncilCard
            key={index}
            council={council}
            councilIndex={index}
            allCouncilNames={allCouncilNames}
            availableInstructors={availableInstructors}
            onUpdate={(updated) => handleUpdateCouncil(index, updated)}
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
        title="Discard Generated Councils"
        message="Are you sure you want to discard all generated councils? You can regenerate them at any time."
        variant="warning"
      />
    </div>
  );
}
