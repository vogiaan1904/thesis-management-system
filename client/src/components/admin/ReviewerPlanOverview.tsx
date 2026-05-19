import { useState, useMemo } from 'react';
import { usePeriod } from '../../contexts/PeriodContext';
import { useInstructors } from '../../hooks/useInstructors';
import { useGenerateReviewerPlan, useReviewerPlanDraft, useDeleteReviewerPlanDraft } from '../../hooks/useThesisReviewers';
import Button from '../common/Button';
import ConfirmModal from '../common/ConfirmModal';
import { ReviewerPlan, InstructorProfile } from '../../types';
import { Zap, AlertTriangle, X, UserPlus, Users, Info, FolderOpen, AlertCircle } from 'lucide-react';

interface Props {
  submittedCount: number;
  onGenerated: (result: { plan: ReviewerPlan; warnings: string[] }) => void;
}

export default function ReviewerPlanOverview({ submittedCount, onGenerated }: Props) {
  const { currentPeriod } = usePeriod();
  const generateMutation = useGenerateReviewerPlan();
  const { data: existingDraft } = useReviewerPlanDraft(currentPeriod?.id || '');
  const deleteDraftMutation = useDeleteReviewerPlanDraft();
  const [maxReviewLoad, setMaxReviewLoad] = useState<string>('');
  const [selectedReviewers, setSelectedReviewers] = useState<InstructorProfile[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [showOverwriteConfirm, setShowOverwriteConfirm] = useState(false);
  const [pendingGenerateData, setPendingGenerateData] = useState<Parameters<typeof generateMutation.mutateAsync>[0] | null>(null);

  const { data: allInstructors } = useInstructors(currentPeriod?.id);

  // Instructors supervising theses in the current period
  const activeInstructors = useMemo(
    () => (allInstructors ?? []).filter((i) => (i._count?.thesesAsInstructor ?? 0) > 0),
    [allInstructors],
  );

  // Filter for search in the add dropdown
  const availableInstructors = useMemo(() => {
    const selectedIds = new Set(selectedReviewers.map((r) => r.id));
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
  }, [allInstructors, selectedReviewers, searchInput]);

  const canGenerate = submittedCount > 0 && selectedReviewers.length > 0;

  const blockingReasons: string[] = [];
  if (submittedCount === 0) {
    blockingReasons.push('No SUBMITTED theses without reviewers in this period');
  }
  if (selectedReviewers.length === 0) {
    blockingReasons.push('Add at least one available reviewer to generate a plan');
  }

  const handleAddAll = () => {
    const selectedIds = new Set(selectedReviewers.map((r) => r.id));
    const toAdd = activeInstructors.filter((i) => !selectedIds.has(i.id));
    setSelectedReviewers((prev) => [...prev, ...toAdd]);
  };

  const handleAdd = (instructor: InstructorProfile) => {
    setSelectedReviewers((prev) => [...prev, instructor]);
    setSearchInput('');
  };

  const handleRemove = (id: string) => {
    setSelectedReviewers((prev) => prev.filter((r) => r.id !== id));
  };

  const buildGenerateData = () => ({
    periodId: currentPeriod!.id,
    maxReviewLoad: maxReviewLoad ? Number(maxReviewLoad) : undefined,
    availableReviewerIds: selectedReviewers.map((r) => r.id),
  });

  const doGenerate = async (data: Parameters<typeof generateMutation.mutateAsync>[0]) => {
    try {
      const plan = await generateMutation.mutateAsync(data);
      onGenerated({ plan, warnings: [] });
    } catch {
      // Error handled by interceptor
    }
  };

  const handleGenerate = async () => {
    if (!currentPeriod) return;
    if (existingDraft && existingDraft.status === 'SAVED') {
      setPendingGenerateData(buildGenerateData());
      setShowOverwriteConfirm(true);
      return;
    }
    await doGenerate(buildGenerateData());
  };

  const handleLoadDraft = () => {
    if (!existingDraft) return;
    onGenerated({ plan: existingDraft.data as ReviewerPlan, warnings: existingDraft.warnings });
  };

  const displayName = (inst: InstructorProfile) =>
    inst.academicTitle ? `${inst.academicTitle} ${inst.fullName}` : inst.fullName;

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
              <p className="text-xs text-gray-500 mt-0.5">Ready to apply</p>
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

    <div className="bg-white rounded-lg shadow-sm overflow-hidden">
      {/* Description header */}
      <div className="px-5 py-4 border-b border-gray-100">
        <h3 className="text-sm font-semibold text-gray-900">Reviewer Configuration</h3>
        <p className="text-xs text-gray-500 mt-1">
          Configure which instructors are available as reviewers, then generate an assignment plan based on domain expertise and workload balance.
        </p>
      </div>

      {/* Compact stats strip */}
      <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-1.5 text-xs text-gray-500">
        <span className="tabular-nums font-medium text-gray-700">{submittedCount}</span>
        <span>submitted theses without reviewer</span>
        <span className="text-gray-300">&middot;</span>
        <span className="tabular-nums font-medium text-gray-700">{selectedReviewers.length}</span>
        <span>reviewers selected</span>
        <span className="text-gray-300">&middot;</span>
        <span className={`font-medium ${canGenerate ? 'text-gray-700' : 'text-[#7C2946]'}`}>
          {canGenerate ? 'Ready to generate' : 'Configure reviewers first'}
        </span>
      </div>

      {/* Reviewer List Section */}
      <div className="px-5 py-4 border-b border-gray-100">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-semibold text-gray-700">Available Reviewers</h4>
            <span className="text-xs text-gray-400 tabular-nums">({selectedReviewers.length})</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleAddAll}
              className="flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-[#7C2946] hover:bg-gray-50 px-2 py-1 rounded-md transition-colors"
              title="Add all instructors currently supervising theses in this period"
            >
              <Users className="h-3 w-3" strokeWidth={1.5} />
              Add all active
            </button>
            <div className="group relative">
              <Info className="h-3 w-3 text-gray-400 cursor-help" strokeWidth={1.5} />
              <div className="absolute right-0 top-5 z-10 hidden group-hover:block w-52 px-2.5 py-2 text-[11px] text-gray-500 bg-white rounded-md shadow-lg border border-gray-200">
                Adds all instructors currently supervising theses in this period ({activeInstructors.length} instructors).
              </div>
            </div>
          </div>
        </div>

        {/* Search to add individual instructors */}
        <div className="relative mb-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <UserPlus className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search instructors to add..."
                className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              />
            </div>
          </div>
          {/* Search results dropdown */}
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

        {/* Selected reviewer list */}
        {selectedReviewers.length > 0 ? (
          <ul
            role="list"
            className="border border-gray-200 rounded-md divide-y divide-gray-100 max-h-72 overflow-y-auto bg-white"
          >
            {selectedReviewers.map((inst) => (
              <li
                key={inst.id}
                className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-gray-50/70 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-gray-700 truncate">{displayName(inst)}</p>
                  <p className="text-xs text-gray-400 truncate">{inst.email}</p>
                </div>
                <button
                  onClick={() => handleRemove(inst.id)}
                  aria-label={`Remove ${displayName(inst)}`}
                  className="flex-shrink-0 p-1 text-gray-400 hover:text-[#7C2946] hover:bg-gray-100 rounded transition-colors"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="border border-dashed border-gray-200 rounded-md px-3 py-6 text-center">
            <p className="text-xs text-gray-400">
              No reviewers selected. Use "Add all active" or search to add instructors.
            </p>
          </div>
        )}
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

      <ConfirmModal
        isOpen={showOverwriteConfirm}
        onClose={() => { setShowOverwriteConfirm(false); setPendingGenerateData(null); }}
        onConfirm={() => {
          setShowOverwriteConfirm(false);
          if (pendingGenerateData) doGenerate(pendingGenerateData);
          setPendingGenerateData(null);
        }}
        title="Overwrite Saved Draft"
        message="A saved draft already exists for this period. Generating a new plan will overwrite it. Continue?"
        variant="warning"
      />
    </div>
  );
}
