import { useNavigate } from 'react-router-dom';
import { usePeriod } from '../../contexts/PeriodContext';
import PageHeader from '../../components/common/PageHeader';
import GradeEntryForm from '../../components/instructor/GradeEntryForm';
import {
  useMyPendingGrades,
  useSubmitSupervisorGrade,
  useSubmitReviewerGrade,
  useSubmitCouncilGrade,
} from '../../hooks';
import { PendingGradeThesis } from '../../types';
import { ClipboardCheck, BookOpen, Users, Award } from 'lucide-react';

function GradingSection({
  title,
  icon: Icon,
  theses,
  gradeType,
  onSubmit,
  isLoading,
  emptyMessage,
}: {
  title: string;
  icon: React.ElementType;
  theses: PendingGradeThesis[];
  gradeType: 'SUPERVISOR' | 'REVIEWER' | 'COUNCIL';
  onSubmit: (data: { thesisId: string; score: number; comment?: string }) => void;
  isLoading: boolean;
  emptyMessage: string;
}) {
  const navigate = useNavigate();

  const pendingCount = theses.filter((t) => !t.existingGrade).length;
  const gradedCount = theses.filter((t) => t.existingGrade).length;

  return (
    <div className="bg-white rounded-lg shadow-sm">
      <div className="px-6 py-4 border-b border-gray-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Icon className="h-4 w-4 text-gray-500" strokeWidth={1.5} />
            <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
            <span className="text-xs text-gray-400">
              {theses.length} {theses.length === 1 ? 'thesis' : 'theses'}
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            {pendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-700 font-medium">
                {pendingCount} pending
              </span>
            )}
            {gradedCount > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-green-100 text-green-700 font-medium">
                {gradedCount} graded
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="px-6 py-4">
        {theses.length === 0 ? (
          <p className="text-sm text-gray-400 italic text-center py-4">
            {emptyMessage}
          </p>
        ) : (
          <div className="space-y-3">
            {theses.map((thesis) => (
              <div
                key={thesis.id}
                className={`rounded-lg border p-4 ${
                  thesis.existingGrade
                    ? 'border-gray-100 bg-gray-50/50'
                    : 'border-gray-200'
                }`}
              >
                <div className="flex items-start justify-between gap-4 mb-2">
                  <div className="min-w-0 flex-1">
                    <button
                      onClick={() => navigate(`/instructor/thesis/${thesis.id}`)}
                      className="text-sm font-medium text-gray-900 hover:text-[#7C2946] transition-colors text-left truncate block max-w-md"
                    >
                      {thesis.thesisTitle || 'Untitled Thesis'}
                    </button>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500">
                      <span>{thesis.student1Name}</span>
                      <span className="text-gray-300">·</span>
                      <span>{thesis.student1UserId}</span>
                      {thesis.student2Name && (
                        <>
                          <span className="text-gray-300">·</span>
                          <span>{thesis.student2Name}</span>
                        </>
                      )}
                      {thesis.supervisorName && (
                        <>
                          <span className="text-gray-300">|</span>
                          <span className="text-gray-400">
                            Supervisor: {thesis.supervisorName}
                          </span>
                        </>
                      )}
                      {thesis.councilName && (
                        <>
                          <span className="text-gray-300">|</span>
                          <span className="text-gray-400">
                            {thesis.councilName} ({thesis.councilRole})
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <GradeEntryForm
                  thesisId={thesis.id}
                  gradeType={gradeType}
                  existingGrade={thesis.existingGrade}
                  onSubmit={onSubmit}
                  isLoading={isLoading}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function InstructorGrading() {
  const { currentPeriod } = usePeriod();
  const { data, isLoading } = useMyPendingGrades(currentPeriod?.id);

  const supervisorGrade = useSubmitSupervisorGrade();
  const reviewerGrade = useSubmitReviewerGrade();
  const councilGrade = useSubmitCouncilGrade();

  const totalPending =
    (data?.asSupervisor.filter((t) => !t.existingGrade).length || 0) +
    (data?.asReviewer.filter((t) => !t.existingGrade).length || 0) +
    (data?.asCouncilMember.filter((t) => !t.existingGrade).length || 0);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Grading" />
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Grading"
        badge={
          totalPending > 0 ? (
            <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-700 text-xs font-medium">
              {totalPending} pending
            </span>
          ) : undefined
        }
        infoTitle="Grading Dashboard"
        infoContent={
          <div className="space-y-4">
            <p className="text-xs text-gray-500">
              Submit grades for theses you are involved in. Grades are organized by your role.
            </p>
            <div>
              <p className="text-xs font-semibold text-gray-900 mb-1.5">Grade Types</p>
              <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
                <li><strong>Supervisor</strong> — Grade for theses you supervise (Phase 1)</li>
                <li><strong>Reviewer</strong> — Grade for theses you review (Phase 1)</li>
                <li><strong>Council Member</strong> — Grade for theses in your defense council (Phase 2)</li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-900 mb-1.5">Auto-Calculation</p>
              <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
                <li>Phase 1: When both supervisor + reviewer grades are submitted, eligibility is auto-calculated (avg &ge; 50 = eligible)</li>
                <li>Phase 2: When all council grades are in, final grade is auto-calculated</li>
              </ul>
            </div>
          </div>
        }
      />

      {/* Summary Stats */}
      <div className="flex flex-wrap gap-3">
        <div className="min-w-[10rem] rounded-lg shadow-sm p-4 bg-white">
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold bg-purple-100 text-purple-700">
            As Supervisor
          </span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">
            {data?.asSupervisor.length || 0}
          </div>
        </div>
        <div className="min-w-[10rem] rounded-lg shadow-sm p-4 bg-white">
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold bg-blue-100 text-blue-700">
            As Reviewer
          </span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">
            {data?.asReviewer.length || 0}
          </div>
        </div>
        <div className="min-w-[10rem] rounded-lg shadow-sm p-4 bg-white">
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold bg-indigo-100 text-indigo-700">
            As Council Member
          </span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">
            {data?.asCouncilMember.length || 0}
          </div>
        </div>
      </div>

      {/* Grading Sections */}
      <GradingSection
        title="As Supervisor"
        icon={BookOpen}
        theses={data?.asSupervisor || []}
        gradeType="SUPERVISOR"
        onSubmit={(d) => supervisorGrade.mutate(d)}
        isLoading={supervisorGrade.isPending}
        emptyMessage="No theses pending your supervisor grade."
      />

      <GradingSection
        title="As Reviewer"
        icon={ClipboardCheck}
        theses={data?.asReviewer || []}
        gradeType="REVIEWER"
        onSubmit={(d) => reviewerGrade.mutate(d)}
        isLoading={reviewerGrade.isPending}
        emptyMessage="No theses pending your reviewer grade."
      />

      <GradingSection
        title="As Council Member"
        icon={Users}
        theses={data?.asCouncilMember || []}
        gradeType="COUNCIL"
        onSubmit={(d) => councilGrade.mutate(d)}
        isLoading={councilGrade.isPending}
        emptyMessage="No theses pending your council grade."
      />

      {/* All done state */}
      {data &&
        data.asSupervisor.length === 0 &&
        data.asReviewer.length === 0 &&
        data.asCouncilMember.length === 0 && (
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <Award className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-sm text-gray-600">
              No theses pending grading this semester.
            </p>
          </div>
        )}
    </div>
  );
}
