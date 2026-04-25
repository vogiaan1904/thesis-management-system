import { useState } from 'react';
import Button from '../common/Button';
import { Check, Minus, Pencil, Plus, X } from 'lucide-react';

interface GradeEntryFormProps {
  thesisId: string;
  gradeType: 'SUPERVISOR' | 'REVIEWER' | 'COUNCIL';
  existingGrade: {
    score: number;
    comment?: string | null;
    gradedAt: string;
  } | null;
  onSubmit: (data: { thesisId: string; score: number; comment?: string }) => void;
  isLoading: boolean;
}

function ScoreStepper({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const num = parseFloat(value);
  const atMin = !isNaN(num) && num <= 0;
  const atMax = !isNaN(num) && num >= 100;

  const adjust = (delta: number) => {
    const current = isNaN(num) ? 0 : num;
    const next = Math.round(Math.min(100, Math.max(0, current + delta)) * 10) / 10;
    onChange(String(next));
  };

  const stepBtnBase =
    'flex items-center justify-center w-7 h-full text-gray-500 transition-colors select-none';
  const stepBtnEnabled = 'hover:bg-gray-100 hover:text-gray-800 active:bg-gray-200';
  const stepBtnDisabled = 'text-gray-300 cursor-not-allowed';

  return (
    <div className="inline-flex items-stretch h-[30px] border border-gray-300 rounded-md overflow-hidden focus-within:ring-2 focus-within:ring-[#7C2946] focus-within:border-[#7C2946]">
      <button
        type="button"
        onClick={() => adjust(-1)}
        disabled={atMin}
        aria-label="Decrease score"
        className={`${stepBtnBase} ${atMin ? stepBtnDisabled : stepBtnEnabled} border-r border-gray-200`}
      >
        <Minus className="h-3 w-3" strokeWidth={2} />
      </button>

      <input
        type="number"
        min={0}
        max={100}
        step="0.1"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="—"
        aria-label="Score (0–100)"
        className="w-12 text-center text-sm tabular-nums focus:outline-none bg-transparent [appearance:textfield] [&::-webkit-inner-spin-button]:hidden [&::-webkit-outer-spin-button]:hidden"
      />

      <button
        type="button"
        onClick={() => adjust(1)}
        disabled={atMax}
        aria-label="Increase score"
        className={`${stepBtnBase} ${atMax ? stepBtnDisabled : stepBtnEnabled} border-l border-gray-200`}
      >
        <Plus className="h-3 w-3" strokeWidth={2} />
      </button>
    </div>
  );
}

export default function GradeEntryForm({
  thesisId,
  gradeType,
  existingGrade,
  onSubmit,
  isLoading,
}: GradeEntryFormProps) {
  const [isEditing, setIsEditing] = useState(!existingGrade);
  const [score, setScore] = useState<string>(
    existingGrade ? String(existingGrade.score) : ''
  );
  const [comment, setComment] = useState(existingGrade?.comment || '');

  const gradeLabel =
    gradeType === 'SUPERVISOR'
      ? 'Supervisor'
      : gradeType === 'REVIEWER'
        ? 'Reviewer'
        : 'Committee Member';

  const handleSubmit = () => {
    const numScore = parseFloat(score);
    if (isNaN(numScore) || numScore < 0 || numScore > 100) return;
    onSubmit({
      thesisId,
      score: numScore,
      comment: comment.trim() || undefined,
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    if (existingGrade) {
      setScore(String(existingGrade.score));
      setComment(existingGrade.comment || '');
      setIsEditing(false);
    }
  };

  const scoreNum = parseFloat(score);
  const isValid = !isNaN(scoreNum) && scoreNum >= 0 && scoreNum <= 100;

  if (!isEditing && existingGrade) {
    return (
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500">{gradeLabel}:</span>
          <span
            className={`text-sm font-semibold tabular-nums ${
              existingGrade.score >= 50 ? 'text-gray-900' : 'text-[#7C2946]'
            }`}
          >
            {existingGrade.score}
          </span>
          {existingGrade.comment && (
            <span className="text-xs text-gray-400 truncate max-w-[200px]">
              — {existingGrade.comment}
            </span>
          )}
        </div>
        <button
          onClick={() => setIsEditing(true)}
          className="p-1 text-gray-400 hover:text-[#7C2946] transition-colors"
          title="Edit grade"
        >
          <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-500 whitespace-nowrap">{gradeLabel}:</span>
      <ScoreStepper value={score} onChange={setScore} />
      <input
        type="text"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Comment (optional)"
        className="flex-1 min-w-[120px] max-w-[200px] px-2 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
      />
      <Button
        size="sm"
        onClick={handleSubmit}
        disabled={!isValid}
        isLoading={isLoading}
      >
        <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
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
  );
}
