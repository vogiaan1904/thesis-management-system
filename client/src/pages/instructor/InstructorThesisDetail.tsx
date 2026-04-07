import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { usePeriod } from '../../contexts/PeriodContext';
import { useAuth } from '../../contexts/AuthContext';
import { thesisService, registrationFormService } from '../../services/api';
import { Thesis, RegistrationFormSignatureStatus } from '../../types';
import Button from '../../components/common/Button';
import ConfirmModal from '../../components/common/ConfirmModal';
import InstructorSignatureModal from '../../components/instructor/InstructorSignatureModal';
import GradeEntryForm from '../../components/instructor/GradeEntryForm';
import { FileText, ExternalLink, Download, Check, Pencil, PenTool, Award } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import { format } from 'date-fns';
import {
  useThesisGrades,
  useThesisReviewer,
  useSubmitSupervisorGrade,
  useSubmitReviewerGrade,
  useMarkDropped,
} from '../../hooks';

const GRADING_STATUSES = ['PHASE1_GRADING', 'ELIGIBLE_FOR_DEFENSE', 'NOT_ELIGIBLE', 'DEFENSE_SCHEDULED', 'COMPLETED', 'FAILED'];

export default function InstructorThesisDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentPeriod } = usePeriod();
  const { user } = useAuth();

  const [thesis, setThesis] = useState<Thesis | null>(null);
  const [signatureStatus, setSignatureStatus] = useState<RegistrationFormSignatureStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);
  const [showDropModal, setShowDropModal] = useState(false);

  const fetchData = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const [thesisData, sigStatus] = await Promise.all([
        thesisService.getById(id),
        registrationFormService.getSignatureStatus(id).catch(() => null),
      ]);
      setThesis(thesisData);
      setSignatureStatus(sigStatus);
    } catch {
      console.error('Failed to fetch thesis');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  const handleDownloadForm = async () => {
    if (!id) return;
    try {
      await registrationFormService.downloadFormWithSignatures(id);
    } catch {
      console.error('Failed to download form');
    }
  };

  const submissionDeadline = currentPeriod?.submissionDeadline;
  const submissions = thesis?.submissions || [];

  // Grading data
  const showGrades = thesis && GRADING_STATUSES.includes(thesis.status);
  const { data: gradesData } = useThesisGrades(showGrades ? id! : '');
  const { data: reviewerData } = useThesisReviewer(showGrades ? id! : '');
  const supervisorGrade = useSubmitSupervisorGrade();
  const reviewerGrade = useSubmitReviewerGrade();

  const markDropped = useMarkDropped();

  const isSupervisor = thesis && user && thesis.instructorId === user.id;
  const canDrop = isSupervisor && thesis?.status === 'IN_PROGRESS';
  const isReviewer = reviewerData && user && reviewerData.reviewerId === user.id;

  const supervisorGradeData = gradesData?.grades.find((g) => g.gradeType === 'SUPERVISOR');
  const reviewerGradeData = gradesData?.grades.find((g) => g.gradeType === 'REVIEWER');
  const councilGrades = gradesData?.grades.filter((g) => g.gradeType === 'COUNCIL') || [];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
      </div>
    );
  }

  if (!thesis) {
    return (
      <div className="bg-white rounded-lg shadow-sm p-8 text-center">
        <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
        <p className="text-sm text-gray-600">Thesis not found.</p>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title={thesis.thesisTitle || 'Untitled Thesis'}
        parentTitle="Student Theses"
        parentPath="/instructor/student-theses"
      >
        <Button
          variant="secondary"
          size="sm"
          onClick={() => navigate(`/thesis/${thesis.id}/edit`)}
        >
          <Pencil className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
          Edit Info
        </Button>
        {signatureStatus && !signatureStatus.instructorSigned && (
          <Button
            size="sm"
            onClick={() => setIsSignatureModalOpen(true)}
          >
            <PenTool className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
            Sign Form
          </Button>
        )}
        {signatureStatus?.allSigned && (
          <Button
            variant="secondary"
            size="sm"
            onClick={handleDownloadForm}
          >
            <Download className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
            Download PDF
          </Button>
        )}
        {canDrop && (
          <Button
            variant="danger"
            size="sm"
            onClick={() => setShowDropModal(true)}
          >
            Mark as Dropped
          </Button>
        )}
      </PageHeader>
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Header Card: Title + Key Info */}
      <div className="bg-white rounded-lg shadow-sm px-6 py-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">
              {thesis.thesisTitle || 'Untitled Thesis'}
            </h1>
            <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
              <span>
                Semester <span className="text-gray-600 font-medium">{thesis.period?.code || '—'}</span>
              </span>
              {submissionDeadline && (
                <>
                  <span>·</span>
                  <span>
                    Deadline <span className="text-gray-600 font-medium">{format(new Date(submissionDeadline), 'PP')}</span>
                  </span>
                </>
              )}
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
        </div>
      </div>

      {/* Project Details */}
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

      {/* Topic Requirements */}
      {(thesis.registration?.topic?.phase1Requirements || thesis.registration?.topic?.phase2Requirements) && (
        <div className="bg-white rounded-lg shadow-sm">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Topic Requirements</h2>
          </div>
          <div className="px-6 py-4 space-y-4">
            {thesis.registration.topic.phase1Requirements && (
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Phase 1</p>
                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{thesis.registration.topic.phase1Requirements}</p>
              </div>
            )}
            {thesis.registration.topic.phase2Requirements && (
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Phase 2</p>
                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{thesis.registration.topic.phase2Requirements}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Students */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-900">Students</h2>
        </div>
        <div className="px-6 py-4 space-y-3">
          {/* Student 1 */}
          <div>
            <div className="flex items-baseline gap-2">
              <p className="text-sm font-medium text-gray-900">{thesis.student1Name}</p>
              <span className="text-xs text-gray-400">{thesis.student1UserId}</span>
              {signatureStatus?.student1Signed && (
                <span className="text-[11px] text-green-600 font-medium">(signed)</span>
              )}
            </div>
            <div className="flex items-center gap-x-3 text-xs text-gray-500 mt-0.5">
              <span>{thesis.student1PersonalEmail || <span className="text-gray-400 italic">No email</span>}</span>
              {thesis.student1Phone && (
                <>
                  <span className="text-gray-300">·</span>
                  <span>{thesis.student1Phone}</span>
                </>
              )}
            </div>
          </div>
          {/* Student 2 */}
          {thesis.student2Id && (
            <div>
              <div className="flex items-baseline gap-2">
                <p className="text-sm font-medium text-gray-900">{thesis.student2Name}</p>
                <span className="text-xs text-gray-400">{thesis.student2UserId}</span>
                {signatureStatus?.student2Signed && (
                  <span className="text-[11px] text-green-600 font-medium">(signed)</span>
                )}
              </div>
              <div className="flex items-center gap-x-3 text-xs text-gray-500 mt-0.5">
                <span>{thesis.student2PersonalEmail || <span className="text-gray-400 italic">No email</span>}</span>
                {thesis.student2Phone && (
                  <>
                    <span className="text-gray-300">·</span>
                    <span>{thesis.student2Phone}</span>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Registration Form */}
      {signatureStatus && (
        <div className="bg-white rounded-lg shadow-sm">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Registration Form</h2>
          </div>
          <div className="px-6 py-4 space-y-4">
            {/* All signed notice */}
            {signatureStatus.allSigned && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 bg-gray-50">
                <Check className="h-3.5 w-3.5 text-green-600 flex-shrink-0" strokeWidth={2} />
                <p className="text-xs text-gray-600">All signatures collected — form is ready for download.</p>
              </div>
            )}

            {/* Download options */}
            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-3">Download</p>
              <div className="flex items-center gap-3">
                <button
                  onClick={async () => {
                    try {
                      await registrationFormService.downloadFormWithoutSignatures(thesis.id);
                    } catch { /* handled by interceptor */ }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Unsigned Form
                </button>
                <button
                  onClick={handleDownloadForm}
                  disabled={!signatureStatus.student1Signed && !signatureStatus.student2Signed && !signatureStatus.instructorSigned}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#7C2946] bg-[#7C2946]/5 border border-[#7C2946]/20 rounded-lg hover:bg-[#7C2946]/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                  With Signatures
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Grading Section */}
      {showGrades && (
        <div className="bg-white rounded-lg shadow-sm">
          <div className="px-6 py-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-gray-500" strokeWidth={1.5} />
              <h2 className="text-sm font-semibold text-gray-900">Grades</h2>
              {gradesData?.summary.phase1Average != null && (
                <span
                  className={`ml-auto px-2 py-0.5 rounded-md text-xs font-medium ${
                    gradesData.summary.phase1Average >= 50
                      ? 'bg-green-100 text-green-700'
                      : 'bg-red-100 text-red-700'
                  }`}
                >
                  Phase 1 Avg: {gradesData.summary.phase1Average.toFixed(1)}
                </span>
              )}
              {gradesData?.summary.finalGrade != null && (
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-medium ${
                    gradesData.summary.finalGrade >= 50
                      ? 'bg-green-100 text-green-700'
                      : 'bg-red-100 text-red-700'
                  }`}
                >
                  Final: {gradesData.summary.finalGrade.toFixed(1)}
                </span>
              )}
            </div>
          </div>
          <div className="px-6 py-4 space-y-4">
            {/* Phase 1: Supervisor & Reviewer */}
            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">
                Phase 1 — Supervisor & Reviewer
              </p>
              <div className="space-y-3">
                {/* Supervisor Grade */}
                {isSupervisor && thesis.status === 'PHASE1_GRADING' ? (
                  <GradeEntryForm
                    thesisId={thesis.id}
                    gradeType="SUPERVISOR"
                    existingGrade={
                      supervisorGradeData
                        ? { score: supervisorGradeData.score, comment: supervisorGradeData.comment, gradedAt: supervisorGradeData.gradedAt }
                        : null
                    }
                    onSubmit={(d) => supervisorGrade.mutate(d)}
                    isLoading={supervisorGrade.isPending}
                  />
                ) : supervisorGradeData ? (
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-xs text-gray-500">Supervisor:</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        supervisorGradeData.score >= 50 ? 'text-green-700' : 'text-red-600'
                      }`}
                    >
                      {supervisorGradeData.score}
                    </span>
                    <span className="text-xs text-gray-400">
                      by {supervisorGradeData.grader.fullName}
                    </span>
                  </div>
                ) : (
                  <div className="text-xs text-gray-400 italic">Supervisor grade not yet submitted</div>
                )}

                {/* Reviewer Grade */}
                {isReviewer && thesis.status === 'PHASE1_GRADING' ? (
                  <GradeEntryForm
                    thesisId={thesis.id}
                    gradeType="REVIEWER"
                    existingGrade={
                      reviewerGradeData
                        ? { score: reviewerGradeData.score, comment: reviewerGradeData.comment, gradedAt: reviewerGradeData.gradedAt }
                        : null
                    }
                    onSubmit={(d) => reviewerGrade.mutate(d)}
                    isLoading={reviewerGrade.isPending}
                  />
                ) : reviewerGradeData ? (
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-xs text-gray-500">Reviewer:</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        reviewerGradeData.score >= 50 ? 'text-green-700' : 'text-red-600'
                      }`}
                    >
                      {reviewerGradeData.score}
                    </span>
                    <span className="text-xs text-gray-400">
                      by {reviewerGradeData.grader.fullName}
                    </span>
                  </div>
                ) : (
                  <div className="text-xs text-gray-400 italic">Reviewer grade not yet submitted</div>
                )}
              </div>
            </div>

            {/* Phase 2: Council Grades (show when defense scheduled or later) */}
            {['DEFENSE_SCHEDULED', 'COMPLETED', 'FAILED'].includes(thesis.status) && (
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">
                  Phase 2 — Defense Council
                </p>
                {councilGrades.length > 0 ? (
                  <div className="space-y-2">
                    {councilGrades.map((cg) => (
                      <div key={cg.id} className="flex items-center gap-2 text-sm">
                        <span className="text-xs text-gray-500">Council:</span>
                        <span
                          className={`font-semibold tabular-nums ${
                            cg.score >= 50 ? 'text-green-700' : 'text-red-600'
                          }`}
                        >
                          {cg.score}
                        </span>
                        <span className="text-xs text-gray-400">
                          by {cg.grader.fullName}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-gray-400 italic">
                    No council grades submitted yet
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Submissions */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-6 py-4 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Submissions</h2>
            {submissionDeadline && (
              <span className="text-xs text-gray-400">
                Due {format(new Date(submissionDeadline), 'PP')}
              </span>
            )}
          </div>
        </div>
        <div className="px-6 py-4">
          {submissions.length > 0 ? (
            <div className="space-y-2">
              {submissions.map((submission) => (
                <div key={submission.id} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-gray-50">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {submission.type === 'REPORT' ? (
                      <FileText className="h-4 w-4 text-gray-400 flex-shrink-0" strokeWidth={1.5} />
                    ) : (
                      <ExternalLink className="h-4 w-4 text-gray-400 flex-shrink-0" strokeWidth={1.5} />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {submission.type === 'REPORT' ? submission.fileName : submission.repositoryName || 'Repository'}
                      </p>
                      <p className="text-xs text-gray-400">
                        {format(new Date(submission.submittedAt), 'PP p')}
                        {submission.fileSize && ` · ${(submission.fileSize / 1024 / 1024).toFixed(2)} MB`}
                      </p>
                    </div>
                  </div>
                  {submission.type === 'REPORT' ? (
                    <button
                      onClick={() => console.log('Download:', submission.id)}
                      className="p-1.5 text-gray-400 hover:text-[#7C2946] transition-colors"
                    >
                      <Download className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  ) : submission.repositoryUrl && (
                    <a
                      href={submission.repositoryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 text-gray-400 hover:text-[#7C2946] transition-colors"
                    >
                      <ExternalLink className="h-4 w-4" strokeWidth={1.5} />
                    </a>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400 italic text-center py-4">No submissions yet</p>
          )}
        </div>
      </div>

      {/* Signature Modal */}
      {thesis && signatureStatus && (
        <InstructorSignatureModal
          isOpen={isSignatureModalOpen}
          onClose={() => setIsSignatureModalOpen(false)}
          thesis={thesis}
          signatureStatus={signatureStatus}
          onSuccess={() => {
            setIsSignatureModalOpen(false);
            fetchData();
          }}
        />
      )}

      {/* Drop Thesis Confirmation */}
      <ConfirmModal
        isOpen={showDropModal}
        onClose={() => setShowDropModal(false)}
        onConfirm={async () => {
          if (!thesis) return;
          await markDropped.mutateAsync(thesis.id);
          setShowDropModal(false);
          fetchData();
        }}
        title="Mark Thesis as Dropped"
        message={`Are you sure you want to mark "${thesis?.thesisTitle || 'this thesis'}" as dropped? This action is permanent and cannot be undone. The thesis will be removed from the grading pipeline.`}
        variant="danger"
        isLoading={markDropped.isPending}
      />
    </div>
    </>
  );
}
