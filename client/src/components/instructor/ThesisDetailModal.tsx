import { Thesis, RegistrationFormSignatureStatus } from '../../types';
import Modal from '../common/Modal';
import { User, Users, FileText, Calendar, CheckCircle, XCircle, Download, ExternalLink, Mail, Phone, BookOpen, Circle } from 'lucide-react';
import { format } from 'date-fns';
import CollapsibleText from '../common/CollapsibleText';

interface ThesisDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  thesis: Thesis;
  phase1Deadline?: Date | string | null;
  phase2Deadline?: Date | string | null;
  signatureStatus?: RegistrationFormSignatureStatus;
  onDownloadForm?: (thesisId: string) => void;
}

export default function ThesisDetailModal({
  isOpen,
  onClose,
  thesis,
  phase1Deadline,
  phase2Deadline,
  signatureStatus,
  onDownloadForm,
}: ThesisDetailModalProps) {
  // Group submissions by phase
  const phase1Submissions = thesis.submissions?.filter(s => s.phase === 1) || [];
  const phase2Submissions = thesis.submissions?.filter(s => s.phase === 2) || [];

  const handleDownload = async (submissionId: string, fileName: string) => {
    // TODO: Implement download functionality
    console.log('Download:', submissionId, fileName);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Thesis Details"
      size="6xl"
    >
      {/* Two-column layout: Left (narrow) for metadata, Right (wide) for content */}
      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
        {/* LEFT COLUMN - Compact Metadata */}
        <div className="space-y-4">
          {/* Thesis Title Card */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="text-base font-medium text-gray-900 leading-snug">
              {thesis.thesisTitle || thesis.registration?.topic?.title || 'Untitled'}
            </h3>
            {thesis.registration?.topic?.topicCode && (
              <div className="flex items-center space-x-2 mt-3 pt-3 border-t border-gray-200">
                <BookOpen className="w-3.5 h-3.5 text-gray-400" strokeWidth={1.5} />
                <span className="text-xs text-gray-600">
                  {thesis.registration.topic.topicCode}
                </span>
              </div>
            )}
          </div>

          {/* Students */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Students</h4>
            <div className="space-y-3">
              {/* Student 1 */}
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <User className="h-3.5 w-3.5 text-[#7C2946]" strokeWidth={1.5} />
                  <span className="text-sm font-medium text-gray-900">{thesis.student1Name}</span>
                </div>
                <p className="text-xs text-gray-600 ml-5.5 mb-1">{thesis.student1UserId}</p>
                <div className="ml-5.5 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs">
                    <Mail className="h-3 w-3 text-gray-400" strokeWidth={1.5} />
                    <span className={thesis.student1PersonalEmail ? 'text-gray-700' : 'text-gray-400 italic'}>
                      {thesis.student1PersonalEmail || 'No email'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <Phone className="h-3 w-3 text-gray-400" strokeWidth={1.5} />
                    <span className={thesis.student1Phone ? 'text-gray-700' : 'text-gray-400 italic'}>
                      {thesis.student1Phone || 'No phone'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Student 2 */}
              {thesis.student2Id && (
                <div className="pt-3 border-t border-gray-200">
                  <div className="flex items-center gap-2 mb-1">
                    <Users className="h-3.5 w-3.5 text-[#7C2946]" strokeWidth={1.5} />
                    <span className="text-sm font-medium text-gray-900">{thesis.student2Name}</span>
                  </div>
                  <p className="text-xs text-gray-600 ml-5.5 mb-1">{thesis.student2UserId}</p>
                  <div className="ml-5.5 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-xs">
                      <Mail className="h-3 w-3 text-gray-400" strokeWidth={1.5} />
                      <span className={thesis.student2PersonalEmail ? 'text-gray-700' : 'text-gray-400 italic'}>
                        {thesis.student2PersonalEmail || 'No email'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs">
                      <Phone className="h-3 w-3 text-gray-400" strokeWidth={1.5} />
                      <span className={thesis.student2Phone ? 'text-gray-700' : 'text-gray-400 italic'}>
                        {thesis.student2Phone || 'No phone'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Deadlines */}
          {(phase1Deadline || phase2Deadline) && (
            <div className="bg-gray-50 rounded-lg p-4">
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Deadlines</h4>
              <div className="space-y-2">
                {phase1Deadline && (
                  <div className="flex items-start gap-2">
                    <Calendar className="h-3.5 w-3.5 text-gray-400 mt-0.5" strokeWidth={1.5} />
                    <div>
                      <p className="text-xs font-medium text-gray-600">Phase 1</p>
                      <p className="text-sm text-gray-900">{format(new Date(phase1Deadline), 'PP')}</p>
                    </div>
                  </div>
                )}
                {phase2Deadline && (
                  <div className="flex items-start gap-2">
                    <Calendar className="h-3.5 w-3.5 text-gray-400 mt-0.5" strokeWidth={1.5} />
                    <div>
                      <p className="text-xs font-medium text-gray-600">Phase 2</p>
                      <p className="text-sm text-gray-900">{format(new Date(phase2Deadline), 'PP')}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Submissions */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Submissions</h4>
            <div className="space-y-3">
              {/* Phase 1 */}
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  {phase1Submissions.length > 0 ? (
                    <CheckCircle className="h-3.5 w-3.5 text-green-600" strokeWidth={1.5} />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                  )}
                  <span className="text-xs font-medium text-gray-700">Phase 1</span>
                  <span className="text-xs text-gray-500">({phase1Submissions.length})</span>
                </div>
                {phase1Submissions.length > 0 ? (
                  <div className="space-y-1 ml-5">
                    {phase1Submissions.map((submission) => (
                      <div key={submission.id} className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          {submission.type === 'REPORT' ? (
                            <FileText className="h-3 w-3 text-gray-400 flex-shrink-0" strokeWidth={1.5} />
                          ) : (
                            <ExternalLink className="h-3 w-3 text-gray-400 flex-shrink-0" strokeWidth={1.5} />
                          )}
                          <span className="text-xs text-gray-700 truncate">
                            {submission.type === 'REPORT' ? submission.fileName : submission.repositoryName}
                          </span>
                        </div>
                        {submission.type === 'REPORT' ? (
                          <button
                            onClick={() => handleDownload(submission.id, submission.fileName || 'report.pdf')}
                            className="p-1 text-gray-400 hover:text-[#7C2946] transition-colors"
                          >
                            <Download className="h-3 w-3" strokeWidth={1.5} />
                          </button>
                        ) : submission.repositoryUrl && (
                          <a
                            href={submission.repositoryUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 text-gray-400 hover:text-[#7C2946] transition-colors"
                          >
                            <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 italic ml-5">No submissions</p>
                )}
              </div>

              {/* Phase 2 */}
              <div className="pt-2 border-t border-gray-200">
                <div className="flex items-center gap-1.5 mb-2">
                  {phase2Submissions.length > 0 ? (
                    <CheckCircle className="h-3.5 w-3.5 text-green-600" strokeWidth={1.5} />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                  )}
                  <span className="text-xs font-medium text-gray-700">Phase 2</span>
                  <span className="text-xs text-gray-500">({phase2Submissions.length})</span>
                </div>
                {phase2Submissions.length > 0 ? (
                  <div className="space-y-1 ml-5">
                    {phase2Submissions.map((submission) => (
                      <div key={submission.id} className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          {submission.type === 'REPORT' ? (
                            <FileText className="h-3 w-3 text-gray-400 flex-shrink-0" strokeWidth={1.5} />
                          ) : (
                            <ExternalLink className="h-3 w-3 text-gray-400 flex-shrink-0" strokeWidth={1.5} />
                          )}
                          <span className="text-xs text-gray-700 truncate">
                            {submission.type === 'REPORT' ? submission.fileName : submission.repositoryName}
                          </span>
                        </div>
                        {submission.type === 'REPORT' ? (
                          <button
                            onClick={() => handleDownload(submission.id, submission.fileName || 'report.pdf')}
                            className="p-1 text-gray-400 hover:text-[#7C2946] transition-colors"
                          >
                            <Download className="h-3 w-3" strokeWidth={1.5} />
                          </button>
                        ) : submission.repositoryUrl && (
                          <a
                            href={submission.repositoryUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 text-gray-400 hover:text-[#7C2946] transition-colors"
                          >
                            <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 italic ml-5">No submissions</p>
                )}
              </div>
            </div>
          </div>

          {/* Registration Form & Signatures */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Registration Form</h4>
            <div className="space-y-2">
              {/* Student 1 signature status */}
              <div className="flex items-center gap-2">
                {signatureStatus?.student1Signed ? (
                  <CheckCircle className="h-3.5 w-3.5 text-green-600" strokeWidth={1.5} />
                ) : (
                  <Circle className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                )}
                <span className="text-xs text-gray-700">
                  Student 1 Signature
                  {signatureStatus?.student1SignedAt && (
                    <span className="text-gray-500 ml-1">
                      ({new Date(signatureStatus.student1SignedAt).toLocaleDateString()})
                    </span>
                  )}
                </span>
              </div>
              {/* Student 2 signature status (if team) */}
              {signatureStatus?.hasSecondStudent && (
                <div className="flex items-center gap-2">
                  {signatureStatus?.student2Signed ? (
                    <CheckCircle className="h-3.5 w-3.5 text-green-600" strokeWidth={1.5} />
                  ) : (
                    <Circle className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                  )}
                  <span className="text-xs text-gray-700">
                    Student 2 Signature
                    {signatureStatus?.student2SignedAt && (
                      <span className="text-gray-500 ml-1">
                        ({new Date(signatureStatus.student2SignedAt).toLocaleDateString()})
                      </span>
                    )}
                  </span>
                </div>
              )}
              {/* Instructor signature status */}
              <div className="flex items-center gap-2">
                {signatureStatus?.instructorSigned ? (
                  <CheckCircle className="h-3.5 w-3.5 text-green-600" strokeWidth={1.5} />
                ) : (
                  <Circle className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                )}
                <span className="text-xs text-gray-700">
                  Instructor Signature
                  {signatureStatus?.instructorSignedAt && (
                    <span className="text-gray-500 ml-1">
                      ({new Date(signatureStatus.instructorSignedAt).toLocaleDateString()})
                    </span>
                  )}
                </span>
              </div>
              {/* All signed message */}
              {signatureStatus?.allSigned && (
                <div className="mt-2 p-2 bg-green-50 border border-green-200 rounded text-xs text-green-700">
                  All signatures collected
                </div>
              )}
              {/* Download button */}
              {signatureStatus?.allSigned && onDownloadForm && (
                <button
                  onClick={() => onDownloadForm(thesis.id)}
                  className="w-full mt-2 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-normal bg-[#7C2946] text-white rounded-md hover:bg-[#5a1d33] transition-colors"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Download Signed Form</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN - Goals & Requirements (Wide, for paragraphs) */}
        <div className="space-y-4">
          {/* Goals Section */}
          <div className="bg-amber-50 rounded-lg border border-amber-200 overflow-hidden">
            <div className="px-5 py-3 border-b border-amber-200 bg-amber-100/50">
              <h4 className="text-sm font-semibold text-amber-900">Goals & Objectives</h4>
            </div>
            <div className="px-5 py-4">
              {thesis.goals ? (
                <div className="prose prose-sm max-w-none">
                  <CollapsibleText
                    text={thesis.goals}
                    maxLines={12}
                    expandLabel="Show full goals"
                    collapseLabel="Show less"
                  />
                </div>
              ) : (
                <p className="text-sm text-gray-500 italic">No goals specified</p>
              )}
            </div>
          </div>

          {/* Requirements Section */}
          <div className="bg-amber-50 rounded-lg border border-amber-200 overflow-hidden">
            <div className="px-5 py-3 border-b border-amber-200 bg-amber-100/50">
              <h4 className="text-sm font-semibold text-amber-900">Agreed Requirements</h4>
            </div>
            <div className="px-5 py-4">
              {thesis.agreedRequirements ? (
                <div className="prose prose-sm max-w-none">
                  <CollapsibleText
                    text={thesis.agreedRequirements}
                    maxLines={12}
                    expandLabel="Show full requirements"
                    collapseLabel="Show less"
                  />
                </div>
              ) : (
                <p className="text-sm text-gray-500 italic">No requirements specified</p>
              )}
            </div>
          </div>

          {/* Phase Requirements from Topic (if any) */}
          {(thesis.registration?.topic?.phase1Requirements || thesis.registration?.topic?.phase2Requirements) && (
            <div className="bg-gray-50 rounded-lg border border-gray-200 overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-200 bg-gray-100/50">
                <h4 className="text-sm font-semibold text-gray-700">Topic Phase Requirements</h4>
              </div>
              <div className="px-5 py-4 space-y-4">
                {thesis.registration?.topic?.phase1Requirements && (
                  <div>
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Phase 1</p>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                      {thesis.registration.topic.phase1Requirements}
                    </p>
                  </div>
                )}
                {thesis.registration?.topic?.phase2Requirements && (
                  <div className={thesis.registration?.topic?.phase1Requirements ? 'pt-4 border-t border-gray-200' : ''}>
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Phase 2</p>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                      {thesis.registration.topic.phase2Requirements}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

    </Modal>
  );
}
