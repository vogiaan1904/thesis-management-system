import { useState } from 'react';
import {
  useGenerationOverview,
  useGenerateDraftCouncils,
} from '../../hooks/useDefenseCouncils';
import { usePeriod } from '../../contexts/PeriodContext';
import Button from '../common/Button';
import Dropdown from '../common/Dropdown';
import { DraftCouncil } from '../../types';
import { Zap, AlertTriangle } from 'lucide-react';

interface Props {
  onGenerated: (drafts: DraftCouncil[]) => void;
}

export default function CouncilGenerationOverview({ onGenerated }: Props) {
  const { currentPeriod } = usePeriod();
  const { data: overview, isLoading } = useGenerationOverview(
    currentPeriod?.id || '',
  );
  const generateMutation = useGenerateDraftCouncils();

  const [maxTheses, setMaxTheses] = useState(10);
  const [councilSize, setCouncilSize] = useState(3);

  const handleGenerate = async () => {
    if (!currentPeriod) return;
    try {
      const drafts = await generateMutation.mutateAsync({
        periodId: currentPeriod.id,
        maxThesesPerCouncil: maxTheses,
        councilSize,
      });
      onGenerated(drafts);
    } catch {
      // Error handled by interceptor
    }
  };

  if (isLoading || !overview) return null;

  return (
    <div className="rounded-lg border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="px-4 py-2 bg-gray-50 border-b border-gray-100">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
          Council Generation
        </p>
      </div>

      <div className="bg-white">
        {/* Stat grid — Stripe-style */}
        <div className="grid grid-cols-4 gap-px bg-gray-100">
          <div className="bg-white px-3 py-2">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">
              Eligible Theses
            </p>
            <p className="text-xl font-bold tabular-nums text-gray-900">
              {overview.eligibleThesesCount}
            </p>
          </div>
          <div className="bg-white px-3 py-2">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">
              Unresolved
            </p>
            <p className={`text-xl font-bold tabular-nums ${overview.unresolvedCount > 0 ? 'text-amber-600' : 'text-gray-900'}`}>
              {overview.unresolvedCount}
            </p>
          </div>
          <div className="bg-white px-3 py-2">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">
              Available Instructors
            </p>
            <p className="text-xl font-bold tabular-nums text-gray-900">
              {overview.availableInstructorsCount}
            </p>
          </div>
          <div className="bg-white px-3 py-2">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">
              Existing Councils
            </p>
            <p className="text-xl font-bold tabular-nums text-gray-900">
              {overview.existingCouncilsCount}
            </p>
          </div>
        </div>

        {/* Domain distribution + Config + Generate */}
        <div className="px-4 py-3 border-t border-gray-100">
          <div className="flex flex-col lg:flex-row lg:items-end gap-4">
            {/* Domain Distribution */}
            {overview.domainDistribution.length > 0 && (
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                  Domain Distribution
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {overview.domainDistribution.map((d) => (
                    <span
                      key={d.domainId}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-md bg-gray-50 text-gray-600 ring-1 ring-inset ring-gray-200"
                    >
                      {d.domainName}
                      <span className="text-gray-400 font-medium tabular-nums">
                        {d.count}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Config + Generate */}
            <div className="flex items-end gap-3 flex-shrink-0">
              <div>
                <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">
                  Max Theses/Council
                </label>
                <input
                  type="number"
                  min={5}
                  max={20}
                  value={maxTheses}
                  onChange={(e) => setMaxTheses(Number(e.target.value))}
                  className="w-24 px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">
                  Council Size
                </label>
                <Dropdown
                  options={[
                    { value: '3', label: '3 members' },
                    { value: '4', label: '4 members' },
                  ]}
                  value={String(councilSize)}
                  onChange={(v) => setCouncilSize(Number(v))}
                  minWidth="130px"
                />
              </div>
              <Button
                onClick={handleGenerate}
                disabled={!overview.canGenerate}
                isLoading={generateMutation.isPending}
              >
                <Zap className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
                Generate Councils
              </Button>
            </div>
          </div>

          {/* Blocking Reasons */}
          {overview.blockingReasons.length > 0 && (
            <div className="mt-3 flex items-start gap-2 text-xs text-amber-700 bg-amber-50 rounded-md px-3 py-2">
              <AlertTriangle
                className="h-3.5 w-3.5 flex-shrink-0 mt-0.5"
                strokeWidth={1.5}
              />
              <div className="space-y-0.5">
                {overview.blockingReasons.map((reason, i) => (
                  <p key={i}>{reason}</p>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
