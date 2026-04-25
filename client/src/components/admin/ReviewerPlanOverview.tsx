import { useState } from 'react';
import { usePeriod } from '../../contexts/PeriodContext';
import { useGenerateReviewerPlan } from '../../hooks/useThesisReviewers';
import Button from '../common/Button';
import { ReviewerPlan } from '../../types';
import { Zap, AlertTriangle } from 'lucide-react';

interface Props {
  submittedCount: number;
  onGenerated: (plan: ReviewerPlan) => void;
}

export default function ReviewerPlanOverview({ submittedCount, onGenerated }: Props) {
  const { currentPeriod } = usePeriod();
  const generateMutation = useGenerateReviewerPlan();
  const [maxReviewLoad, setMaxReviewLoad] = useState<string>('');

  const canGenerate = submittedCount > 0;

  const blockingReasons: string[] = [];
  if (submittedCount === 0) {
    blockingReasons.push('No SUBMITTED theses without reviewers in this period');
  }

  const handleGenerate = async () => {
    if (!currentPeriod) return;
    try {
      const plan = await generateMutation.mutateAsync({
        periodId: currentPeriod.id,
        maxReviewLoad: maxReviewLoad ? Number(maxReviewLoad) : undefined,
      });
      onGenerated(plan);
    } catch {
      // Error handled by interceptor
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm overflow-hidden">
      {/* Description header */}
      <div className="px-5 py-4 border-b border-gray-100">
        <h3 className="text-sm font-semibold text-gray-900">Auto-assign reviewers</h3>
        <p className="text-xs text-gray-500 mt-1">
          Matches submitted theses to available reviewers based on domain expertise, workload balance, and supervisor conflicts.
        </p>
      </div>

      {/* Compact stats strip */}
      <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-1.5 text-xs text-gray-500">
        <span className="tabular-nums font-medium text-gray-700">{submittedCount}</span>
        <span>submitted theses without reviewer</span>
        <span className="text-gray-300">&middot;</span>
        <span className={`font-medium ${canGenerate ? 'text-gray-700' : 'text-[#7C2946]'}`}>
          {canGenerate ? 'Ready to generate' : 'No submitted theses to assign'}
        </span>
      </div>

      {/* Config + Generate */}
      <div className="px-5 py-4">
        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-gray-500 whitespace-nowrap">
            Max reviews per instructor
            <span className="text-gray-400 font-normal ml-1">(optional)</span>
          </label>
          <input
            type="number"
            min={1}
            max={20}
            value={maxReviewLoad}
            onChange={(e) => setMaxReviewLoad(e.target.value)}
            placeholder="Auto"
            className="w-24 px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
          />
          <Button
            onClick={handleGenerate}
            disabled={!canGenerate}
            isLoading={generateMutation.isPending}
          >
            <Zap className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
            Generate Plan
          </Button>
        </div>

        {blockingReasons.length > 0 && (
          <div className="flex items-start gap-2 text-xs text-gray-500 bg-gray-50 rounded-md px-3 py-2 mt-3">
            <AlertTriangle
              className="h-3.5 w-3.5 flex-shrink-0 mt-0.5 text-gray-400"
              strokeWidth={1.5}
            />
            <div className="space-y-0.5">
              {blockingReasons.map((reason, i) => (
                <p key={i}>{reason}</p>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
