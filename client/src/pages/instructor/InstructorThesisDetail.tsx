import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { usePeriod } from '../../contexts/PeriodContext';
import { thesisService, registrationFormService } from '../../services/api';
import { Thesis, RegistrationFormSignatureStatus } from '../../types';
import Button from '../../components/common/Button';
import InstructorSignatureModal from '../../components/instructor/InstructorSignatureModal';
import CollapsibleText from '../../components/common/CollapsibleText';
import { ArrowLeft, FileText, ExternalLink, Download, CheckCircle, XCircle, Circle, Pencil, PenTool } from 'lucide-react';
import { format } from 'date-fns';
import ThesisStatusBadge from '../../components/thesis/ThesisStatusBadge';

export default function InstructorThesisDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentPeriod } = usePeriod();

  const [thesis, setThesis] = useState<Thesis | null>(null);
  const [signatureStatus, setSignatureStatus] = useState<RegistrationFormSignatureStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);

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
    <div className="space-y-4">
      {/* Back button + Title + Actions */}
      <div className="flex items-start gap-3">
        <button
          onClick={() => navigate('/instructor/student-theses')}
          className="p-1.5 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors mt-0.5"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-semibold text-gray-900 truncate">
            {thesis.thesisTitle || thesis.registration?.topic?.title || 'Untitled'}
          </h1>
          {thesis.registration?.topic?.topicCode && (
            <p className="text-xs text-gray-500">{thesis.registration.topic.topicCode}</p>
          )}
        </div>
        <ThesisStatusBadge status={thesis.status} size="sm" />
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-2">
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
      </div>

      {/* Students info */}
      <div className="bg-white rounded-lg shadow-sm p-5">
        <div className="space-y-2 text-sm">
          <div className="flex">
            <span className="text-gray-500 w-36 flex-shrink-0">Student 1</span>
            <span className="font-medium text-gray-900">{thesis.student1Name}</span>
            <span className="text-gray-400 ml-2">{thesis.student1UserId}</span>
          </div>
          {thesis.student1PersonalEmail && (
            <div className="flex">
              <span className="text-gray-500 w-36 flex-shrink-0">Email</span>
              <span className="text-gray-700">{thesis.student1PersonalEmail}</span>
            </div>
          )}
          {thesis.student1Phone && (
            <div className="flex">
              <span className="text-gray-500 w-36 flex-shrink-0">Phone</span>
              <span className="text-gray-700">{thesis.student1Phone}</span>
            </div>
          )}
          {thesis.student2Id && (
            <>
              <div className="border-t border-gray-100 my-2" />
              <div className="flex">
                <span className="text-gray-500 w-36 flex-shrink-0">Student 2</span>
                <span className="font-medium text-gray-900">{thesis.student2Name}</span>
                <span className="text-gray-400 ml-2">{thesis.student2UserId}</span>
              </div>
              {thesis.student2PersonalEmail && (
                <div className="flex">
                  <span className="text-gray-500 w-36 flex-shrink-0">Email</span>
                  <span className="text-gray-700">{thesis.student2PersonalEmail}</span>
                </div>
              )}
              {thesis.student2Phone && (
                <div className="flex">
                  <span className="text-gray-500 w-36 flex-shrink-0">Phone</span>
                  <span className="text-gray-700">{thesis.student2Phone}</span>
                </div>
              )}
            </>
          )}
          {submissionDeadline && (
            <>
              <div className="border-t border-gray-100 my-2" />
              <div className="flex">
                <span className="text-gray-500 w-36 flex-shrink-0">Deadline</span>
                <span className="text-gray-900">{format(new Date(submissionDeadline), 'PP')}</span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Registration Form Signatures */}
      {signatureStatus && (
        <div className="bg-white rounded-lg shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Registration Form Signatures</h3>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              {signatureStatus.student1Signed ? (
                <CheckCircle className="h-3.5 w-3.5 text-green-600" strokeWidth={1.5} />
              ) : (
                <Circle className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
              )}
              <span className="text-xs text-gray-700">
                Student 1
                {signatureStatus.student1SignedAt && (
                  <span className="text-gray-400 ml-1">— signed {new Date(signatureStatus.student1SignedAt).toLocaleDateString()}</span>
                )}
              </span>
            </div>
            {signatureStatus.hasSecondStudent && (
              <div className="flex items-center gap-2">
                {signatureStatus.student2Signed ? (
                  <CheckCircle className="h-3.5 w-3.5 text-green-600" strokeWidth={1.5} />
                ) : (
                  <Circle className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                )}
                <span className="text-xs text-gray-700">
                  Student 2
                  {signatureStatus.student2SignedAt && (
                    <span className="text-gray-400 ml-1">— signed {new Date(signatureStatus.student2SignedAt).toLocaleDateString()}</span>
                  )}
                </span>
              </div>
            )}
            <div className="flex items-center gap-2">
              {signatureStatus.instructorSigned ? (
                <CheckCircle className="h-3.5 w-3.5 text-green-600" strokeWidth={1.5} />
              ) : (
                <Circle className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
              )}
              <span className="text-xs text-gray-700">
                Instructor
                {signatureStatus.instructorSignedAt && (
                  <span className="text-gray-400 ml-1">— signed {new Date(signatureStatus.instructorSignedAt).toLocaleDateString()}</span>
                )}
              </span>
            </div>
            {signatureStatus.allSigned && (
              <p className="text-xs text-green-700 mt-1">All signatures collected</p>
            )}
          </div>
        </div>
      )}

      {/* Submissions */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-5 py-3 flex items-center gap-1.5">
          {submissions.length > 0 ? (
            <CheckCircle className="h-3.5 w-3.5 text-green-600" strokeWidth={1.5} />
          ) : (
            <XCircle className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
          )}
          <h3 className="text-sm font-semibold text-gray-700">Submissions ({submissions.length})</h3>
        </div>
        <div className="px-5 pb-4">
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

      {/* Goals & Objectives */}
      {thesis.goals && (
        <div className="bg-white rounded-lg shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-2">Goals & Objectives</h3>
          <div className="prose prose-sm max-w-none">
            <CollapsibleText text={thesis.goals} maxLines={12} expandLabel="Show full goals" collapseLabel="Show less" />
          </div>
        </div>
      )}

      {/* Agreed Requirements */}
      {thesis.agreedRequirements && (
        <div className="bg-white rounded-lg shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-2">Agreed Requirements</h3>
          <div className="prose prose-sm max-w-none">
            <CollapsibleText text={thesis.agreedRequirements} maxLines={12} expandLabel="Show full requirements" collapseLabel="Show less" />
          </div>
        </div>
      )}

      {/* Topic Requirements */}
      {(thesis.registration?.topic?.phase1Requirements || thesis.registration?.topic?.phase2Requirements) && (
        <div className="bg-white rounded-lg shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Topic Requirements</h3>
          <div className="space-y-3">
            {thesis.registration.topic.phase1Requirements && (
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Phase 1</p>
                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{thesis.registration.topic.phase1Requirements}</p>
              </div>
            )}
            {thesis.registration.topic.phase2Requirements && (
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Phase 2</p>
                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{thesis.registration.topic.phase2Requirements}</p>
              </div>
            )}
          </div>
        </div>
      )}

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
    </div>
  );
}
