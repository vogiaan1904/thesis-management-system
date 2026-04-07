import { Award, Clock, Shield } from 'lucide-react';
import { useThesisGrades } from '../../hooks';
import { ThesisStatus } from '../../types';

interface ThesisGradeCardProps {
  thesisId: string;
  status: ThesisStatus;
}

/**
 * Statuses where Phase 1 grades are visible to student.
 * Only shown after the phase completes (ELIGIBLE_FOR_DEFENSE or NOT_ELIGIBLE onwards).
 */
const PHASE1_VISIBLE: ThesisStatus[] = [
  'ELIGIBLE_FOR_DEFENSE',
  'NOT_ELIGIBLE',
  'DEFENSE_SCHEDULED',
  'COMPLETED',
  'FAILED',
];

/**
 * Statuses where Phase 2 grades are visible to student.
 * Only shown after the defense is complete (COMPLETED or FAILED).
 */
const PHASE2_VISIBLE: ThesisStatus[] = ['COMPLETED', 'FAILED'];

/** Statuses where the card should show a "grading in progress" message. */
const GRADING_IN_PROGRESS: ThesisStatus[] = [
  'SUBMITTED',
  'PHASE1_GRADING',
];

function ScoreCell({ score }: { score: number }) {
  return (
    <span
      className={`text-sm font-semibold tabular-nums ${
        score >= 50 ? 'text-green-700' : 'text-red-600'
      }`}
    >
      {score % 1 === 0 ? score : score.toFixed(1)}
    </span>
  );
}

function GraderName({ name }: { name: string }) {
  return <span className="text-xs text-gray-400 truncate">{name}</span>;
}

export default function ThesisGradeCard({ thesisId, status }: ThesisGradeCardProps) {
  const showPhase1 = PHASE1_VISIBLE.includes(status);
  const showPhase2 = PHASE2_VISIBLE.includes(status);
  const showInProgress = GRADING_IN_PROGRESS.includes(status);

  // Don't show the card at all for early statuses or DROPPED
  if (!showPhase1 && !showInProgress) return null;

  const { data, isLoading } = useThesisGrades(thesisId);

  if (isLoading) {
    return (
      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-gray-500" strokeWidth={1.5} />
            <h2 className="text-sm font-semibold text-gray-900">Grades & Results</h2>
          </div>
        </div>
        <div className="px-6 py-8 flex justify-center">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#7C2946]" />
        </div>
      </div>
    );
  }

  // "Grading in progress" state — no individual grades shown
  if (showInProgress) {
    return (
      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-gray-500" strokeWidth={1.5} />
            <h2 className="text-sm font-semibold text-gray-900">Grades & Results</h2>
          </div>
        </div>
        <div className="px-6 py-6 text-center">
          <Clock className="h-8 w-8 text-gray-300 mx-auto mb-2" strokeWidth={1.5} />
          <p className="text-sm text-gray-600">Grading in progress</p>
          <p className="text-xs text-gray-400 mt-1">
            Grades will be visible after each phase completes.
          </p>
        </div>
      </div>
    );
  }

  const summary = data?.summary;
  if (!summary) return null;

  const phase1Eligible = status !== 'NOT_ELIGIBLE';
  const phase2Passed = status === 'COMPLETED';

  return (
    <div className="bg-white rounded-lg shadow-sm">
      <div className="px-6 py-4 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-gray-500" strokeWidth={1.5} />
          <h2 className="text-sm font-semibold text-gray-900">Grades & Results</h2>
        </div>
      </div>
      <div className="px-6 py-4 space-y-5">
        {/* Phase 1: Reviewer Grading */}
        {showPhase1 && (
          <div>
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">
              Phase 1 — Reviewer Grading
            </p>
            <div className="grid grid-cols-3 gap-px bg-gray-100 rounded-lg overflow-hidden">
              {/* Supervisor */}
              <div className="bg-white px-3 py-2">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">
                  Supervisor
                </p>
                {summary.supervisorScore !== null ? (
                  <ScoreCell score={summary.supervisorScore} />
                ) : (
                  <span className="text-xs text-gray-300">—</span>
                )}
              </div>
              {/* Reviewer */}
              <div className="bg-white px-3 py-2">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">
                  Reviewer
                </p>
                {summary.reviewerScore !== null ? (
                  <ScoreCell score={summary.reviewerScore} />
                ) : (
                  <span className="text-xs text-gray-300">—</span>
                )}
              </div>
              {/* Phase 1 Average */}
              <div className="bg-white px-3 py-2">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">
                  Average
                </p>
                {summary.phase1Average !== null ? (
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold tabular-nums text-gray-900">
                      {summary.phase1Average % 1 === 0
                        ? summary.phase1Average
                        : summary.phase1Average.toFixed(1)}
                    </span>
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded-md ${
                        phase1Eligible
                          ? 'bg-green-100 text-green-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {phase1Eligible ? 'Eligible' : 'Not Eligible'}
                    </span>
                  </div>
                ) : (
                  <span className="text-xs text-gray-300">—</span>
                )}
              </div>
            </div>
            {/* Grader names */}
            {data?.grades && (
              <div className="flex items-center gap-4 mt-1.5 px-1">
                {data.grades
                  .filter((g) => g.gradeType === 'SUPERVISOR' || g.gradeType === 'REVIEWER')
                  .map((g) => (
                    <GraderName
                      key={g.id}
                      name={`${g.gradeType === 'SUPERVISOR' ? 'Supervisor' : 'Reviewer'}: ${g.grader.academicTitle ? g.grader.academicTitle + ' ' : ''}${g.grader.fullName}`}
                    />
                  ))}
              </div>
            )}
          </div>
        )}

        {/* Phase 2: Defense Council */}
        {showPhase2 && summary.councilGrades.length > 0 && (
          <div>
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">
              Phase 2 — Defense Council
            </p>
            <div
              className="grid gap-px bg-gray-100 rounded-lg overflow-hidden"
              style={{
                gridTemplateColumns: `repeat(${summary.councilGrades.length + 1}, minmax(0, 1fr))`,
              }}
            >
              {summary.councilGrades.map((cg, idx) => (
                <div key={cg.graderId} className="bg-white px-3 py-2">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">
                    Member {idx + 1}
                  </p>
                  <ScoreCell score={cg.score} />
                </div>
              ))}
              {/* Final Grade */}
              <div className="bg-white px-3 py-2">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">
                  Final Grade
                </p>
                {summary.finalGrade !== null ? (
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold tabular-nums text-gray-900">
                      {summary.finalGrade % 1 === 0
                        ? summary.finalGrade
                        : summary.finalGrade.toFixed(1)}
                    </span>
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded-md ${
                        phase2Passed
                          ? 'bg-green-100 text-green-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {phase2Passed ? 'Passed' : 'Failed'}
                    </span>
                  </div>
                ) : (
                  <span className="text-xs text-gray-300">—</span>
                )}
              </div>
            </div>
            {/* Council grader names */}
            <div className="flex items-center gap-4 mt-1.5 px-1 flex-wrap">
              {summary.councilGrades.map((cg, idx) => (
                <GraderName key={cg.graderId} name={`Member ${idx + 1}: ${cg.graderName}`} />
              ))}
            </div>
          </div>
        )}

        {/* Defense Scheduled but not yet graded */}
        {status === 'DEFENSE_SCHEDULED' && (
          <div className="flex items-center gap-2 px-1">
            <Shield className="h-4 w-4 text-indigo-500" strokeWidth={1.5} />
            <p className="text-sm text-gray-600">
              Defense scheduled — council grading in progress.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
