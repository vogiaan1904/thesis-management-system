import { useState, useMemo } from 'react';
import Button from '../common/Button';
import { Check, Pencil, Minus, Plus } from 'lucide-react';
import type { CommitteeCriterion, CommitteeCriteriaScore } from '../../types';

interface CriteriaGradeFormProps {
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
  defaultEditing?: boolean;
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

export default function CriteriaGradeForm({
  thesisId,
  criteria,
  existingGrade,
  onSubmit,
  isLoading,
  defaultEditing,
}: CriteriaGradeFormProps) {
  const [isEditing, setIsEditing] = useState(defaultEditing ?? !existingGrade);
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
      <div className="space-y-4">
        {/* Score header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-gray-500">Total Score</span>
            <span
              className={`text-lg font-bold tabular-nums ${
                existingGrade.score >= 50 ? 'text-gray-900' : 'text-[#7C2946]'
              }`}
            >
              {existingGrade.score}
              <span className="text-sm font-medium text-gray-400 ml-0.5">/100</span>
            </span>
          </div>
          <button
            onClick={() => setIsEditing(true)}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-[#7C2946] px-2.5 py-1.5 rounded-md hover:bg-gray-50 transition-colors"
          >
            <Pencil className="h-3 w-3" strokeWidth={1.5} />
            Edit
          </button>
        </div>

        {/* Criteria breakdown */}
        {existingGrade.criteria && existingGrade.criteria.length > 0 && (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-gray-500">
                <th className="text-left font-medium py-1.5 w-8">#</th>
                <th className="text-left font-medium py-1.5">Criteria</th>
                <th className="text-right font-medium py-1.5 w-20">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {existingGrade.criteria.map((c) => {
                const criterion = criteria.find((cr) => cr.index === c.criterionIndex);
                return (
                  <tr key={c.criterionIndex}>
                    <td className="py-1.5 text-xs text-gray-400 tabular-nums">{c.criterionIndex}</td>
                    <td className="py-1.5 pr-3 text-xs text-gray-600">
                      {criterion?.description || `Criterion ${c.criterionIndex}`}
                    </td>
                    <td className="py-1.5 text-right">
                      <span className="text-xs tabular-nums font-medium text-gray-700">
                        {c.score}
                      </span>
                      <span className="text-xs text-gray-400">/{c.maxScore}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Comment */}
        {existingGrade.comment && (
          <div className="pt-3 border-t border-gray-100">
            <p className="text-xs font-medium text-gray-500 mb-1">Comment</p>
            <p className="text-sm text-gray-700">{existingGrade.comment}</p>
          </div>
        )}
      </div>
    );
  }

  // Editing form
  return (
    <div className="space-y-4">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-gray-500 border-b border-gray-100">
            <th className="text-left font-medium py-2 w-8">#</th>
            <th className="text-left font-medium py-2">Criteria</th>
            <th className="text-center font-medium py-2 w-16">Max</th>
            <th className="text-center font-medium py-2 w-28">Score</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {criteria.map((c) => (
            <tr key={c.index}>
              <td className="py-2.5 text-xs text-gray-400 tabular-nums">{c.index}</td>
              <td className="py-2.5 pr-3">
                <p className="text-xs text-gray-700 leading-relaxed">{c.description}</p>
              </td>
              <td className="py-2.5 text-center">
                <span className="text-xs font-medium text-gray-500 tabular-nums">
                  {c.maxScore}
                </span>
              </td>
              <td className="py-2.5 text-center">
                <div className="inline-flex justify-center">
                  <CriterionStepper
                    value={scores[c.index] || ''}
                    max={c.maxScore}
                    onChange={(v) => updateScore(c.index, v)}
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-gray-200">
            <td colSpan={2} className="py-2.5 text-sm font-semibold text-gray-900">
              Total
            </td>
            <td className="py-2.5 text-center text-sm font-semibold text-gray-500 tabular-nums">
              100
            </td>
            <td className="py-2.5 text-center">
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

      {/* Comment */}
      <div>
        <label htmlFor="grade-comment" className="text-xs font-medium text-gray-500 mb-1.5 block">
          Comment (optional)
        </label>
        <input
          id="grade-comment"
          type="text"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Add a comment..."
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
        />
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
        {existingGrade && (
          <button
            onClick={handleCancel}
            className="px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors"
          >
            Cancel
          </button>
        )}
        <Button
          size="sm"
          onClick={handleSubmit}
          disabled={!isValid}
          isLoading={isLoading}
        >
          <Check className="h-3.5 w-3.5 mr-1" strokeWidth={1.5} />
          Submit Grade
        </Button>
      </div>
    </div>
  );
}
