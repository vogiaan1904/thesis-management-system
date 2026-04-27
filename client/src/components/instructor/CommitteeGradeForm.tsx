import { useState, useMemo } from 'react';
import Button from '../common/Button';
import { Check, Pencil, X, Minus, Plus } from 'lucide-react';
import type { CommitteeCriterion, CommitteeCriteriaScore } from '../../types';

interface CommitteeGradeFormProps {
  thesisId: string;
  criteria: CommitteeCriterion[];
  existingGrade: {
    score: number;
    comment?: string | null;
    gradedAt: string;
    criteria?: CommitteeCriteriaScore[];
  } | null;
  onSubmit: (data: {
    thesisId: string;
    criteria: { criterionIndex: number; score: number }[];
    comment?: string;
  }) => void;
  isLoading: boolean;
}

function CriterionStepper({
  value,
  max,
  onChange,
}: {
  value: string;
  max: number;
  onChange: (v: string) => void;
}) {
  const num = parseFloat(value);
  const atMin = !isNaN(num) && num <= 0;
  const atMax = !isNaN(num) && num >= max;

  const adjust = (delta: number) => {
    const current = isNaN(num) ? 0 : num;
    const next = Math.round(Math.min(max, Math.max(0, current + delta)) * 10) / 10;
    onChange(String(next));
  };

  const btnBase =
    'flex items-center justify-center w-7 h-full text-gray-500 transition-colors select-none';
  const btnEnabled = 'hover:bg-gray-100 hover:text-gray-800 active:bg-gray-200';
  const btnDisabled = 'text-gray-300 cursor-not-allowed';

  return (
    <div className="inline-flex items-stretch h-[30px] border border-gray-300 rounded-md overflow-hidden focus-within:ring-2 focus-within:ring-[#7C2946] focus-within:border-[#7C2946]">
      <button
        type="button"
        onClick={() => adjust(-1)}
        disabled={atMin}
        aria-label="Decrease score"
        className={`${btnBase} ${atMin ? btnDisabled : btnEnabled} border-r border-gray-200`}
      >
        <Minus className="h-3 w-3" strokeWidth={2} />
      </button>
      <input
        type="number"
        min={0}
        max={max}
        step="0.1"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="—"
        aria-label={`Score (0–${max})`}
        className="w-12 text-center text-sm tabular-nums focus:outline-none bg-transparent [appearance:textfield] [&::-webkit-inner-spin-button]:hidden [&::-webkit-outer-spin-button]:hidden"
      />
      <button
        type="button"
        onClick={() => adjust(1)}
        disabled={atMax}
        aria-label="Increase score"
        className={`${btnBase} ${atMax ? btnDisabled : btnEnabled} border-l border-gray-200`}
      >
        <Plus className="h-3 w-3" strokeWidth={2} />
      </button>
    </div>
  );
}

export default function CommitteeGradeForm({
  thesisId,
  criteria,
  existingGrade,
  onSubmit,
  isLoading,
}: CommitteeGradeFormProps) {
  const [isEditing, setIsEditing] = useState(!existingGrade);
  const [scores, setScores] = useState<Record<number, string>>(() => {
    if (existingGrade?.criteria) {
      const map: Record<number, string> = {};
      for (const c of existingGrade.criteria) {
        map[c.criterionIndex] = String(c.score);
      }
      return map;
    }
    return {};
  });
  const [comment, setComment] = useState(existingGrade?.comment || '');

  const total = useMemo(() => {
    return criteria.reduce((sum, c) => {
      const val = parseFloat(scores[c.index] || '0');
      return sum + (isNaN(val) ? 0 : val);
    }, 0);
  }, [criteria, scores]);

  const isValid = useMemo(() => {
    return criteria.every((c) => {
      const val = parseFloat(scores[c.index] || '');
      return !isNaN(val) && val >= 0 && val <= c.maxScore;
    });
  }, [criteria, scores]);

  const handleSubmit = () => {
    if (!isValid) return;
    onSubmit({
      thesisId,
      criteria: criteria.map((c) => ({
        criterionIndex: c.index,
        score: parseFloat(scores[c.index] || '0'),
      })),
      comment: comment.trim() || undefined,
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    if (existingGrade) {
      if (existingGrade.criteria) {
        const map: Record<number, string> = {};
        for (const c of existingGrade.criteria) {
          map[c.criterionIndex] = String(c.score);
        }
        setScores(map);
      }
      setComment(existingGrade.comment || '');
      setIsEditing(false);
    }
  };

  const updateScore = (index: number, value: string) => {
    setScores((prev) => ({ ...prev, [index]: value }));
  };

  // Read-only view
  if (!isEditing && existingGrade) {
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-500">Committee Grade:</span>
          <span
            className={`text-sm font-semibold tabular-nums ${
              existingGrade.score >= 50 ? 'text-gray-900' : 'text-[#7C2946]'
            }`}
          >
            {existingGrade.score}/100
          </span>
          {existingGrade.comment && (
            <span className="text-xs text-gray-400 truncate max-w-[200px]">
              — {existingGrade.comment}
            </span>
          )}
          <button
            onClick={() => setIsEditing(true)}
            className="p-1 text-gray-400 hover:text-[#7C2946] transition-colors"
            title="Edit grade"
          >
            <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
        {existingGrade.criteria && existingGrade.criteria.length > 0 && (
          <div className="grid grid-cols-7 gap-1">
            {existingGrade.criteria.map((c) => (
              <div
                key={c.criterionIndex}
                className="text-center"
                title={`Criterion ${c.criterionIndex}`}
              >
                <span className="text-[10px] text-gray-400 block">C{c.criterionIndex}</span>
                <span className="text-xs tabular-nums font-medium text-gray-700">
                  {c.score}/{c.maxScore}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Editing form
  return (
    <div className="space-y-3">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-gray-500">
            <th className="text-left font-medium py-1 w-8">#</th>
            <th className="text-left font-medium py-1">Criteria</th>
            <th className="text-center font-medium py-1 w-16">Max</th>
            <th className="text-center font-medium py-1 w-28">Score</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {criteria.map((c) => (
            <tr key={c.index}>
              <td className="py-2 text-xs text-gray-400 tabular-nums">{c.index}</td>
              <td className="py-2 pr-3">
                <p className="text-xs text-gray-700 leading-relaxed">{c.description}</p>
              </td>
              <td className="py-2 text-center">
                <span className="text-xs font-medium text-gray-500 tabular-nums">
                  {c.maxScore}
                </span>
              </td>
              <td className="py-2 flex justify-center">
                <CriterionStepper
                  value={scores[c.index] || ''}
                  max={c.maxScore}
                  onChange={(v) => updateScore(c.index, v)}
                />
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-gray-200">
            <td colSpan={2} className="py-2 text-sm font-semibold text-gray-900">
              Total
            </td>
            <td className="py-2 text-center text-sm font-semibold text-gray-500 tabular-nums">
              100
            </td>
            <td className="py-2 text-center">
              <span
                className={`text-sm font-semibold tabular-nums ${
                  isValid && total >= 50 ? 'text-gray-900' : isValid ? 'text-[#7C2946]' : 'text-gray-400'
                }`}
              >
                {isValid ? total : '—'}
              </span>
            </td>
          </tr>
        </tfoot>
      </table>

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Comment (optional)"
          className="flex-1 max-w-xs px-2 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
        />
        <Button
          size="sm"
          onClick={handleSubmit}
          disabled={!isValid}
          isLoading={isLoading}
        >
          <Check className="h-3.5 w-3.5 mr-1" strokeWidth={1.5} />
          Submit
        </Button>
        {existingGrade && (
          <button
            onClick={handleCancel}
            className="p-1.5 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        )}
      </div>
    </div>
  );
}
