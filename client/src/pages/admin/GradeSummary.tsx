import { GraduationCap } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import ThesisStatusBadge from '../../components/thesis/ThesisStatusBadge';
import { usePeriodGradeSummary } from '../../hooks/useThesisGrades';
import { usePeriod } from '../../contexts/PeriodContext';

export default function GradeSummary() {
  const { currentPeriod } = usePeriod();
  const { data: theses, isLoading } = usePeriodGradeSummary(currentPeriod?.id || '');

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
      </div>
    );
  }

  if (!currentPeriod) {
    return (
      <div className="space-y-4">
        <PageHeader title="Grade Summary" />
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <p className="text-sm text-gray-600">Please select a semester.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Grade Summary" />

      {/* Stats */}
      {theses && theses.length > 0 && (
        <div className="flex flex-wrap gap-3">
          <div className="min-w-[10rem] rounded-lg shadow-sm p-4 bg-white">
            <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-gray-100 text-gray-700">Total Theses</span>
            <p className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{theses.length}</p>
          </div>
          <div className="min-w-[10rem] rounded-lg shadow-sm p-4 bg-white">
            <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-emerald-100 text-emerald-700">Completed</span>
            <p className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{theses.filter(t => t.status === 'COMPLETED').length}</p>
          </div>
          <div className="min-w-[10rem] rounded-lg shadow-sm p-4 bg-white">
            <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-rose-100 text-rose-700">Failed</span>
            <p className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{theses.filter(t => t.status === 'FAILED').length}</p>
          </div>
          <div className="min-w-[10rem] rounded-lg shadow-sm p-4 bg-white">
            <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-amber-100 text-amber-700">Not Eligible</span>
            <p className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{theses.filter(t => t.status === 'NOT_ELIGIBLE').length}</p>
          </div>
          <div className="min-w-[10rem] rounded-lg shadow-sm p-4 bg-white">
            <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-sky-100 text-sky-700">Avg Grade</span>
            <p className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">
              {theses.filter(t => t.finalGrade !== null).length > 0
                ? (theses.filter(t => t.finalGrade !== null).reduce((s, t) => s + (t.finalGrade ?? 0), 0) / theses.filter(t => t.finalGrade !== null).length).toFixed(1)
                : '—'}
            </p>
          </div>
        </div>
      )}

      {/* Grade Table */}
      <div className="bg-white rounded-lg shadow-sm overflow-x-auto">
        <table className="min-w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">#</th>
              <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">Student ID</th>
              <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">Student</th>
              <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">Thesis Title</th>
              <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">Supervisor</th>
              <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">Reviewer</th>
              <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase">Sup.</th>
              <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase">Rev.</th>
              <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase">M1</th>
              <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase">M2</th>
              <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase">M3</th>
              <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase font-bold">Avg</th>
              <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {theses?.map((thesis, index) => (
              <tr key={thesis.thesisId} className="hover:bg-gray-50">
                <td className="px-3 py-2.5 text-sm text-gray-500">{index + 1}</td>
                <td className="px-3 py-2.5 text-sm text-gray-900 font-medium">{thesis.student1UserId}</td>
                <td className="px-3 py-2.5 text-sm text-gray-700">
                  {thesis.student1Name}
                  {thesis.student2Name && <div className="text-xs text-gray-500">{thesis.student2Name}</div>}
                </td>
                <td className="px-3 py-2.5 text-sm text-gray-700 max-w-[200px] truncate">{thesis.thesisTitle}</td>
                <td className="px-3 py-2.5 text-sm text-gray-600 whitespace-nowrap">
                  {thesis.supervisor.academicTitle && <span className="text-xs text-gray-400">{thesis.supervisor.academicTitle} </span>}
                  {thesis.supervisor.fullName}
                </td>
                <td className="px-3 py-2.5 text-sm text-gray-600 whitespace-nowrap">
                  {thesis.reviewer ? (
                    <>
                      {thesis.reviewer.academicTitle && <span className="text-xs text-gray-400">{thesis.reviewer.academicTitle} </span>}
                      {thesis.reviewer.fullName}
                    </>
                  ) : <span className="text-gray-400">—</span>}
                </td>
                <GradeCell score={thesis.supervisorScore} />
                <GradeCell score={thesis.reviewerScore} />
                <GradeCell score={thesis.councilGrades[0]?.score} />
                <GradeCell score={thesis.councilGrades[1]?.score} />
                <GradeCell score={thesis.councilGrades[2]?.score} />
                <td className="px-3 py-2.5 text-center">
                  {thesis.finalGrade !== null ? (
                    <span className={`text-sm font-bold ${thesis.finalGrade >= 50 ? 'text-green-700' : 'text-red-700'}`}>
                      {thesis.finalGrade.toFixed(0)}
                    </span>
                  ) : <span className="text-gray-400">—</span>}
                </td>
                <td className="px-3 py-2.5 text-center">
                  <ThesisStatusBadge status={thesis.status} size="sm" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {(!theses || theses.length === 0) && (
          <div className="p-8 text-center">
            <GraduationCap className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-sm text-gray-600">No theses found for this semester.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function GradeCell({ score }: { score?: number | null }) {
  return (
    <td className="px-3 py-2.5 text-center text-sm tabular-nums">
      {score !== null && score !== undefined ? (
        <span className={score >= 50 ? 'text-gray-900' : 'text-red-600'}>{score}</span>
      ) : (
        <span className="text-gray-400">—</span>
      )}
    </td>
  );
}
