import { useState, useMemo } from 'react';
import {
  useGenerationOverview,
  useGenerateDraftCommittees,
  useCheckCommitteeFeasibility,
  useCommitteeDraft,
  useDeleteCommitteeDraft,
} from '../../hooks/useDefenseCommittees';
import { useInstructors } from '../../hooks/useInstructors';
import { usePeriod } from '../../contexts/PeriodContext';
import Button from '../common/Button';
import Dropdown from '../common/Dropdown';
import ConfirmModal from '../common/ConfirmModal';
import { DraftCommittee, GenerateDraftResponse, InstructorProfile } from '../../types';
import { Zap, AlertTriangle, X, UserPlus, Users, Info, FolderOpen, AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';

interface ChairCandidate {
  instructor: InstructorProfile;
  maxCouncils: string; // '' means NOT SET
}

interface Props {
  onGenerated: (result: GenerateDraftResponse) => void;
}

export default function CommitteeGenerationOverview({ onGenerated }: Props) {
  const { currentPeriod } = usePeriod();
  const { data: overview, isLoading } = useGenerationOverview(
    currentPeriod?.id || '',
  );
  const generateMutation = useGenerateDraftCommittees();
  const feasibilityMutation = useCheckCommitteeFeasibility();
  const [feasibility, setFeasibility] = useState<{
    feasible: boolean;
    reasons: string[];
    councilEstimate: number;
  } | null>(null);
  const { data: existingDraft } = useCommitteeDraft(currentPeriod?.id || '');
  const deleteDraftMutation = useDeleteCommitteeDraft();
  const { data: allInstructors } = useInstructors(currentPeriod?.id);

  const [maxTheses, setMaxTheses] = useState(10);
  const [councilSize, setCouncilSize] = useState(5);
  const [chairCandidates, setChairCandidates] = useState<ChairCandidate[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [showOverwriteConfirm, setShowOverwriteConfirm] = useState(false);
  const [pendingGenerateData, setPendingGenerateData] = useState<Parameters<typeof generateMutation.mutateAsync>[0] | null>(null);

  // Instructors supervising theses in the current period
  const activeInstructors = useMemo(
    () => (allInstructors ?? []).filter((i) => (i._count?.thesesAsInstructor ?? 0) > 0),
    [allInstructors],
  );

  // Filter for search in the add dropdown
  const availableInstructors = useMemo(() => {
    const selectedIds = new Set(chairCandidates.map((c) => c.instructor.id));
    return (allInstructors ?? []).filter((i) => {
      if (selectedIds.has(i.id)) return false;
      if (!searchInput.trim()) return false;
      const q = searchInput.toLowerCase();
      return (
        i.fullName.toLowerCase().includes(q) ||
        i.email.toLowerCase().includes(q) ||
        (i.academicTitle && i.academicTitle.toLowerCase().includes(q))
      );
    });
  }, [allInstructors, chairCandidates, searchInput]);

  const handleAddAllActive = () => {
    const selectedIds = new Set(chairCandidates.map((c) => c.instructor.id));
    const toAdd = activeInstructors
      .filter((i) => !selectedIds.has(i.id))
      .map((i) => ({ instructor: i, maxCouncils: '' }));
    setChairCandidates((prev) => [...prev, ...toAdd]);
    setFeasibility(null);
  };

  const handleValidate = async () => {
    if (!currentPeriod) return;
    try {
      const result = await feasibilityMutation.mutateAsync(buildGenerateData());
      setFeasibility({
        feasible: result.feasible,
        reasons: result.reasons,
        councilEstimate: result.councilEstimate,
      });
    } catch {
      // Error handled by interceptor
    }
  };

  const handleAdd = (instructor: InstructorProfile) => {
    setChairCandidates((prev) => [...prev, { instructor, maxCouncils: '' }]);
    setSearchInput('');
    setFeasibility(null);
  };

  const handleRemove = (id: string) => {
    setChairCandidates((prev) => prev.filter((c) => c.instructor.id !== id));
    setFeasibility(null);
  };

  const handleMaxCouncilsChange = (id: string, value: string) => {
    setChairCandidates((prev) =>
      prev.map((c) =>
        c.instructor.id === id ? { ...c, maxCouncils: value } : c,
      ),
    );
    setFeasibility(null);
  };

  const buildGenerateData = () => ({
    periodId: currentPeriod!.id,
    maxThesesPerCouncil: maxTheses,
    councilSize,
    chairCandidates: chairCandidates.length > 0
      ? chairCandidates.map((c) => ({
          userId: c.instructor.id,
          maxCouncils: c.maxCouncils ? Number(c.maxCouncils) : undefined,
        }))
      : undefined,
  });

  const handleGenerate = async () => {
    if (!currentPeriod) return;
    // If a saved draft exists, confirm overwrite
    if (existingDraft && existingDraft.status === 'SAVED') {
      setPendingGenerateData(buildGenerateData());
      setShowOverwriteConfirm(true);
      return;
    }
    await doGenerate(buildGenerateData());
  };

  const doGenerate = async (data: Parameters<typeof generateMutation.mutateAsync>[0]) => {
    try {
      const result = await generateMutation.mutateAsync(data);
      onGenerated(result);
    } catch {
      // Error handled by interceptor
    }
  };

  const handleLoadDraft = () => {
    if (!existingDraft) return;
    onGenerated({
      councils: existingDraft.data as DraftCommittee[],
      canApply: existingDraft.canApply,
      warnings: existingDraft.warnings,
    });
  };

  const displayName = (inst: InstructorProfile) =>
    inst.academicTitle ? `${inst.academicTitle} ${inst.fullName}` : inst.fullName;

  if (isLoading || !overview) return null;

  const hasSavedDraft = existingDraft && existingDraft.status === 'SAVED';

  return (
    <div className="space-y-3">
      {/* Saved draft banner */}
      {hasSavedDraft && (
        <div className="bg-white rounded-lg shadow-sm px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-[#7C2946] flex-shrink-0" strokeWidth={1.5} />
            <div>
              <p className="text-sm font-medium text-gray-900">Saved draft available</p>
              {existingDraft.warnings.length > 0 ? (
                <p className="text-xs text-[#7C2946] flex items-center gap-1 mt-0.5">
                  <AlertCircle className="h-3 w-3" strokeWidth={2} />
                  {existingDraft.warnings.length} stale thesis(es) — load to review warnings
                </p>
              ) : (
                <p className="text-xs text-gray-500 mt-0.5">
                  {existingDraft.canApply ? 'Ready to apply' : 'Some theses still grading — save only'}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => deleteDraftMutation.mutate(currentPeriod?.id || '')}
              className="text-xs text-gray-400 hover:text-[#7C2946] transition-colors"
              disabled={deleteDraftMutation.isPending}
            >
              Discard
            </button>
            <Button size="sm" onClick={handleLoadDraft}>
              <FolderOpen className="h-3 w-3 mr-1" strokeWidth={1.5} />
              Load Draft
            </Button>
          </div>
        </div>
      )}

    <div className="bg-white rounded-lg shadow-sm">
      {/* Header */}
      <div className="px-5 py-4 border-b border-gray-100">
        <h3 className="text-sm font-semibold text-gray-900">Committee Configuration</h3>
        <p className="text-xs text-gray-500 mt-1">
          Configure committee parameters and chair assignments, then generate draft committees for review.
        </p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-px bg-gray-100 overflow-hidden">
        <div className="bg-white px-4 py-3">
          <p className="text-xs font-medium text-gray-500 mb-0.5">
            Eligible theses
          </p>
          <p className="text-xl font-bold tabular-nums text-gray-900">
            {overview.eligibleThesesCount}
          </p>
        </div>
        <div className="bg-white px-4 py-3">
          <p className="text-xs font-medium text-gray-500 mb-0.5">
            Unresolved
          </p>
          <p className={`text-xl font-bold tabular-nums ${overview.unresolvedCount > 0 ? 'text-[#7C2946]' : 'text-gray-900'}`}>
            {overview.unresolvedCount}
          </p>
        </div>
        <div className="bg-white px-4 py-3">
          <p className="text-xs font-medium text-gray-500 mb-0.5">
            Available instructors
          </p>
          <p className="text-xl font-bold tabular-nums text-gray-900">
            {overview.availableInstructorsCount}
          </p>
        </div>
        <div className="bg-white px-4 py-3">
          <p className="text-xs font-medium text-gray-500 mb-0.5">
            Existing committees
          </p>
          <p className="text-xl font-bold tabular-nums text-gray-900">
            {overview.existingCouncilsCount}
          </p>
        </div>
      </div>

      {/* Config sections */}
      <div className="px-5 py-4 border-t border-gray-100 space-y-4">
        {/* Domain Distribution */}
        {overview.domainDistribution.length > 0 && (
          <div>
            <p className="text-xs font-medium text-gray-500 mb-1.5">
              Domain distribution
            </p>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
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

        {/* Chair Candidates Section */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-semibold text-gray-700">Chair Candidates</h4>
              <span className="text-xs text-gray-400 tabular-nums">({chairCandidates.length})</span>
              <span className="text-xs text-amber-600">(required)</span>
            </div>
            <div className="group relative">
              <Info className="h-3 w-3 text-gray-400 cursor-help" strokeWidth={1.5} />
              <div className="absolute right-0 top-5 z-10 hidden group-hover:block w-56 px-2.5 py-2 text-[11px] text-gray-500 bg-white rounded-md shadow-lg border border-gray-200">
                <p className="mb-1">Restrict who can be assigned the Chair role. Each chair can have an optional max committee cap.</p>
                <p>Adds all instructors currently supervising theses in this period ({activeInstructors.length} instructors).</p>
                <p className="mt-1 text-gray-400">A chair cannot sit on a committee including students they supervise.</p>
              </div>
            </div>
          </div>

          {/* Search to add individual instructors */}
          <div className="flex items-center gap-2 mb-3">
            <div className="relative max-w-sm flex-1">
              <div className="relative">
                <UserPlus className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search instructors..."
                  className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                />
              </div>
              {searchInput.trim() && availableInstructors.length > 0 && (
                <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-md shadow-lg max-h-40 overflow-y-auto">
                  {availableInstructors.slice(0, 10).map((inst) => (
                    <button
                      key={inst.id}
                      onClick={() => handleAdd(inst)}
                      className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center justify-between"
                    >
                      <span>{displayName(inst)}</span>
                      <span className="text-xs text-gray-400">{inst.email}</span>
                    </button>
                  ))}
                </div>
              )}
              {searchInput.trim() && availableInstructors.length === 0 && (
                <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-md shadow-lg px-3 py-2 text-xs text-gray-500">
                  No matching instructors found
                </div>
              )}
            </div>
            <button
              onClick={handleAddAllActive}
              className="flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-[#7C2946] hover:bg-gray-50 px-2 py-1.5 rounded-md transition-colors whitespace-nowrap"
              title="Add all instructors currently supervising theses in this period"
            >
              <Users className="h-3 w-3" strokeWidth={1.5} />
              Add all active
            </button>
          </div>

          {/* Chair candidate list with max committee cap setting */}
          {chairCandidates.length > 0 ? (
            <div className="border border-gray-200 rounded-md overflow-hidden">
              <table className="min-w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-3 py-1.5 text-left text-xs font-medium text-gray-500">Instructor</th>
                    <th className="px-3 py-1.5 text-left text-xs font-medium text-gray-500 w-40">Max committees</th>
                    <th className="px-3 py-1.5 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {chairCandidates.map((c) => (
                    <tr key={c.instructor.id} className="hover:bg-gray-50/50">
                      <td className="px-3 py-1.5">
                        <span className="text-sm text-gray-700">{displayName(c.instructor)}</span>
                        <span className="text-xs text-gray-400 ml-2">{c.instructor.email}</span>
                      </td>
                      <td className="px-3 py-1.5">
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={c.maxCouncils}
                          onChange={(e) => handleMaxCouncilsChange(c.instructor.id, e.target.value)}
                          placeholder="No limit"
                          className="w-28 px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                        />
                      </td>
                      <td className="px-3 py-1.5 text-center">
                        <button
                          onClick={() => handleRemove(c.instructor.id)}
                          className="text-gray-400 hover:text-[#7C2946] transition-colors"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-amber-600 italic">
              At least one chair candidate is required before generating committees.
            </p>
          )}
        </div>

        {/* Config + Generate */}
        <div className="flex items-end gap-3 justify-end">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Max theses/committee
            </label>
            <input
              type="number"
              min={5}
              max={20}
              value={maxTheses}
              onChange={(e) => {
                setMaxTheses(Number(e.target.value));
                setFeasibility(null);
              }}
              className="w-24 px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1" title="Maximum members per committee. Committees may be smaller (down to 3) when fewer natural members exist.">
              Max committee size
            </label>
            <Dropdown
              options={[
                { value: '3', label: 'Up to 3' },
                { value: '4', label: 'Up to 4' },
                { value: '5', label: 'Up to 5' },
              ]}
              value={String(councilSize)}
              onChange={(v) => {
                setCouncilSize(Number(v));
                setFeasibility(null);
              }}
              minWidth="130px"
            />
          </div>
          <Button
            variant="secondary"
            onClick={handleValidate}
            disabled={!overview.canGenerate || chairCandidates.length === 0}
            isLoading={feasibilityMutation.isPending}
          >
            <ShieldCheck className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
            Validate
          </Button>
          <Button
            onClick={handleGenerate}
            disabled={!overview.canGenerate || chairCandidates.length === 0}
            isLoading={generateMutation.isPending}
          >
            <Zap className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
            Generate Committees
          </Button>
        </div>

        {/* Feasibility result */}
        {feasibility && (
          feasibility.feasible ? (
            <div className="flex items-start gap-2 text-xs text-green-800 bg-green-50 rounded-md px-3 py-2">
              <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 mt-0.5 text-green-600" strokeWidth={1.5} />
              <p>
                Configuration is feasible. Generation will produce approximately{' '}
                <span className="font-medium">{feasibility.councilEstimate}</span> committee(s).
              </p>
            </div>
          ) : (
            <div className="flex items-start gap-2 text-xs text-[#7C2946] bg-[#7C2946]/5 rounded-md px-3 py-2">
              <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" strokeWidth={1.5} />
              <div className="space-y-0.5">
                <p className="font-medium">Cannot generate with the current configuration.</p>
                {feasibility.reasons.map((reason, i) => (
                  <p key={i} className="text-gray-700">{reason}</p>
                ))}
              </div>
            </div>
          )
        )}

        {/* Blocking Reasons */}
        {overview.blockingReasons.length > 0 && (
          <div className="flex items-start gap-2 text-xs text-gray-500 bg-gray-50 rounded-md px-3 py-2">
            <AlertTriangle
              className="h-3.5 w-3.5 flex-shrink-0 mt-0.5 text-gray-400"
              strokeWidth={1.5}
            />
            <div className="space-y-0.5">
              {overview.blockingReasons.map((reason, i) => (
                <p key={i}>{reason}</p>
              ))}
            </div>
          </div>
        )}

        {/* Phase 1 grading notice */}
        {overview.phase1GradingCount > 0 && overview.canGenerate && (
          <div className="flex items-start gap-2 text-xs text-gray-500 bg-gray-50 rounded-md px-3 py-2">
            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5 text-amber-500" strokeWidth={1.5} />
            <p>
              <span className="font-medium text-gray-700">{overview.phase1GradingCount}</span> theses still in Phase 1 grading.
              You can generate and save a draft now, but applying will only be available once all theses reach Eligible for Defense.
            </p>
          </div>
        )}
      </div>
    </div>

      <ConfirmModal
        isOpen={showOverwriteConfirm}
        onClose={() => { setShowOverwriteConfirm(false); setPendingGenerateData(null); }}
        onConfirm={() => {
          setShowOverwriteConfirm(false);
          if (pendingGenerateData) doGenerate(pendingGenerateData);
          setPendingGenerateData(null);
        }}
        title="Overwrite Saved Draft"
        message="A saved draft already exists for this period. Generating a new suggestion will overwrite it. Continue?"
        variant="warning"
      />
    </div>
  );
}
