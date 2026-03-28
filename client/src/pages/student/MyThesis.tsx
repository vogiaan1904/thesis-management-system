import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { FileText, ArrowLeft, AlertTriangle } from 'lucide-react';
import { useMyThesis } from '../../hooks/useThesis';
import { usePeriod } from '../../contexts/PeriodContext';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriodChangeRedirect } from '../../hooks/usePeriodChangeRedirect';
import ThesisDeadlineBanner from '../../components/thesis/ThesisDeadlineBanner';
import SubmissionForm from '../../components/thesis/SubmissionForm';
import SubmissionList from '../../components/thesis/SubmissionList';
import RegistrationFormSignatures from '../../components/student/RegistrationFormSignatures';
import ThesisStatusBadge from '../../components/thesis/ThesisStatusBadge';

export default function MyThesis() {
  const { currentPeriod } = usePeriod();
  const { user } = useAuth();
  usePeriodChangeRedirect('/student');
  const { data: thesis, isLoading, refetch } = useMyThesis(currentPeriod?.id);

  const studentNumber = useMemo((): 1 | 2 => {
    if (!thesis || !user?.id) return 1;
    return thesis.student2Id === user.id ? 2 : 1;
  }, [thesis, user?.id]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946] mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading thesis...</p>
        </div>
      </div>
    );
  }

  if (!thesis) {
    return (
      <div className="bg-white rounded-lg shadow-sm p-8 text-center">
        <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
        <p className="text-sm text-gray-600">
          You don't have a verified thesis registration yet.
        </p>
        <Link
          to="/student"
          className="text-xs font-medium text-[#7C2946] hover:text-[#631d38] mt-2 inline-block transition-colors"
        >
          View Applications
        </Link>
      </div>
    );
  }

  const submissionDeadline = thesis.period?.submissionDeadline;
  const submissions = thesis.submissions || [];
  const isInProgress = thesis.status === 'IN_PROGRESS';
  const isCompleted = thesis.status === 'COMPLETED';
  const now = new Date();
  const deadlinePassed = submissionDeadline ? now > new Date(submissionDeadline) : false;

  return (
    <div className="space-y-5">
      {/* Back link */}
      <Link
        to="/student"
        className="inline-flex items-center text-sm text-gray-500 hover:text-gray-900 transition-colors"
      >
        <ArrowLeft className="w-4 h-4 mr-1" strokeWidth={1.5} />
        Back to Dashboard
      </Link>

      {/* Deadline Banner */}
      <ThesisDeadlineBanner submissionDeadline={submissionDeadline} currentStatus={thesis.status} />

      {/* Header Card: Title + Status + Key Info */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-6 py-5">
          {/* Title row */}
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-bold text-gray-900 leading-tight">
                {thesis.thesisTitle || 'Untitled Thesis'}
              </h1>
              <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                <span>
                  Semester <span className="text-gray-600 font-medium">{thesis.period?.code || '—'}</span>
                </span>
                <span>·</span>
                <span>
                  Status <ThesisStatusBadge status={thesis.status} size="sm" />
                </span>
                {thesis.completedAt && (
                  <>
                    <span>·</span>
                    <span>
                      Completed <span className="text-gray-600 font-medium">{new Date(thesis.completedAt).toLocaleDateString()}</span>
                    </span>
                  </>
                )}
              </div>
            </div>
            <Link
              to={`/thesis/${thesis.id}/edit`}
              className="flex-shrink-0 text-xs font-medium text-[#7C2946] hover:text-[#631d38] transition-colors"
            >
              Edit Information
            </Link>
          </div>
        </div>

        {/* Stat Grid: Key metadata — dynamic columns based on content */}
        {(() => {
          const cells = [
            { label: 'Semester', value: thesis.period?.code || '—' },
            { label: 'Deadline', value: submissionDeadline ? new Date(submissionDeadline).toLocaleDateString() : '—' },
          ];
          const colClass = cells.length <= 2 ? 'grid-cols-2' : cells.length === 3 ? 'grid-cols-3' : 'grid-cols-2 md:grid-cols-4';
          return (
            <div className={`grid ${colClass} gap-px bg-gray-100 border-t border-gray-100`}>
              {cells.map((cell, i) => (
                <div key={i} className="bg-white px-4 py-3">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">{cell.label}</p>
                  <p className="text-[13px] text-gray-900 font-medium">{cell.value}</p>
                </div>
              ))}
            </div>
          );
        })()}
      </div>

      {/* Goals & Requirements */}
      {(thesis.goals || thesis.agreedRequirements) && (
        <div className="bg-white rounded-lg shadow-sm">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Project Details</h2>
          </div>
          <div className="px-6 py-4 space-y-4">
            {thesis.goals && (
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Goals & Objectives</p>
                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{thesis.goals}</p>
              </div>
            )}
            {thesis.agreedRequirements && (
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Agreed Requirements</p>
                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{thesis.agreedRequirements}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* People — Instructors, Students, Contact Info */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-900">People</h2>
        </div>
        <div className="px-6 py-4 space-y-5">
          {/* Contact Info Warning */}
          {(!thesis.student1PersonalEmail || !thesis.student1Phone) && (
            <div className="flex items-start gap-2 p-3 rounded-lg border border-gray-200 bg-gray-50">
              <AlertTriangle className="h-4 w-4 text-gray-400 flex-shrink-0 mt-0.5" strokeWidth={1.5} />
              <div>
                <p className="text-xs font-medium text-gray-700">Contact information incomplete</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  Please add your email and phone by clicking "Edit Information" above.
                </p>
              </div>
            </div>
          )}

          {/* Instructors row */}
          <div>
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Instructors</p>
            <div className="space-y-2">
              {/* Primary instructor */}
              <div className="flex items-baseline justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {thesis.instructor?.fullName || thesis.instructorName || '—'}
                  </p>
                  <p className="text-xs text-gray-400">
                    {thesis.instructor?.email || thesis.instructorEmail || ''}
                    {' '}
                    <span className="text-gray-300">·</span> Primary Advisor
                  </p>
                </div>
              </div>
              {/* Extra instructors (co-advisors) */}
              {thesis.extraInstructors?.map((ei, idx) => (
                <div key={idx}>
                  <p className="text-sm font-medium text-gray-900">
                    {ei.title ? `${ei.title} ` : ''}{ei.name}
                  </p>
                  <div className="flex items-center flex-wrap gap-x-1 text-xs text-gray-400">
                    {ei.email && <span>{ei.email}</span>}
                    {ei.company && (
                      <>
                        {ei.email && <span className="text-gray-300">·</span>}
                        <span>{ei.position ? `${ei.position}, ` : ''}{ei.company}</span>
                      </>
                    )}
                    {ei.university && (
                      <>
                        {(ei.email || ei.company) && <span className="text-gray-300">·</span>}
                        <span>{ei.department ? `${ei.department}, ` : ''}{ei.university}</span>
                      </>
                    )}
                    {ei.specialization && (
                      <>
                        <span className="text-gray-300">·</span>
                        <span>{ei.specialization}</span>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Students row */}
          <div className="border-t border-gray-100 pt-4">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Students</p>
            <div className={`grid ${thesis.student2Id ? 'grid-cols-2' : 'grid-cols-1'} gap-4`}>
              {/* Student 1 */}
              <div>
                <div className="flex items-baseline gap-2">
                  <p className="text-sm font-medium text-gray-900">{thesis.student1Name}</p>
                  <span className="text-xs text-gray-400">{thesis.student1UserId}</span>
                </div>
                <div className="flex items-center gap-x-3 text-xs text-gray-500 mt-0.5">
                  <span>
                    {thesis.student1PersonalEmail || <span className="text-gray-400 italic">No email</span>}
                  </span>
                  <span className="text-gray-300">·</span>
                  <span>
                    {thesis.student1Phone || <span className="text-gray-400 italic">No phone</span>}
                  </span>
                </div>
              </div>

              {/* Student 2 */}
              {thesis.student2Id && (
                <div>
                  <div className="flex items-baseline gap-2">
                    <p className="text-sm font-medium text-gray-900">{thesis.student2Name}</p>
                    <span className="text-xs text-gray-400">{thesis.student2UserId}</span>
                  </div>
                  <div className="flex items-center gap-x-3 text-xs text-gray-500 mt-0.5">
                    <span>
                      {thesis.student2PersonalEmail || <span className="text-gray-400 italic">No email</span>}
                    </span>
                    <span className="text-gray-300">·</span>
                    <span>
                      {thesis.student2Phone || <span className="text-gray-400 italic">No phone</span>}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Registration Form & Signatures */}
      <RegistrationFormSignatures
        thesisId={thesis.id}
        studentNumber={studentNumber}
        hasSecondStudent={!!thesis.student2Id}
      />

      {/* Submissions Section */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-6 py-4 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Submissions</h2>
            {submissionDeadline && (
              <span className="text-xs text-gray-400">
                Due {new Date(submissionDeadline).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>
        <div className="px-6 py-4">
          {/* Submissions List */}
          <div className="mb-4">
            <SubmissionList
              submissions={submissions}
              thesisId={thesis.id}
              canDelete={isInProgress && !deadlinePassed}
            />
          </div>

          {/* Submission Form */}
          {isInProgress && (
            <div className="pt-4 border-t border-gray-100">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-3">Add New Submission</p>
              <SubmissionForm
                thesisId={thesis.id}
                onSuccess={() => refetch()}
                disabled={deadlinePassed}
              />
              {deadlinePassed && (
                <p className="text-xs text-gray-500 mt-2">
                  Deadline has passed. Submissions are no longer accepted.
                </p>
              )}
            </div>
          )}

          {isCompleted && submissions.length > 0 && (
            <div className="pt-4 border-t border-gray-100">
              <p className="text-xs text-gray-500">
                Thesis completed — {submissions.length} submission{submissions.length !== 1 ? 's' : ''} on record.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
