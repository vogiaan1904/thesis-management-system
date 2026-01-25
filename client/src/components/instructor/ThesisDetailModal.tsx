import { Thesis } from '../../types';
import Modal from '../common/Modal';
import { User, Users, FileText, Calendar, CheckCircle, XCircle, Download, ExternalLink } from 'lucide-react';
import Button from '../common/Button';
import { format } from 'date-fns';

interface ThesisDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  thesis: Thesis;
  phase1Deadline?: Date | string | null;
  phase2Deadline?: Date | string | null;
}

export default function ThesisDetailModal({
  isOpen,
  onClose,
  thesis,
  phase1Deadline,
  phase2Deadline,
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
      size="4xl"
    >
      <div className="space-y-6">
        {/* Student Information */}
        <div>
          <h3 className="text-base font-semibold text-gray-900 mb-3">Student Information</h3>
          <div className="bg-gray-50 rounded-lg p-4 border border-gray-200 space-y-3">
            <div className="flex items-start gap-3">
              <User className="h-5 w-5 text-gray-400 mt-0.5" strokeWidth={1.5} />
              <div>
                <p className="text-sm font-medium text-gray-700">Student</p>
                <p className="text-base text-gray-900">{thesis.registration?.student?.fullName}</p>
                <p className="text-sm text-gray-600">{thesis.registration?.student?.userId}</p>
                <p className="text-sm text-gray-600">{thesis.registration?.student?.email}</p>
              </div>
            </div>

            {thesis.teamMemberId && (
              <div className="flex items-start gap-3 pt-3 border-t border-gray-200">
                <Users className="h-5 w-5 text-gray-400 mt-0.5" strokeWidth={1.5} />
                <div>
                  <p className="text-sm font-medium text-gray-700">Team Member</p>
                  <p className="text-base text-gray-900">{thesis.teamMemberName}</p>
                  <p className="text-sm text-gray-600">{thesis.teamMemberId}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Project Details */}
        <div>
          <h3 className="text-base font-semibold text-gray-900 mb-3">Project Details</h3>
          <div className="bg-amber-50 rounded-lg p-4 border border-amber-200 space-y-3">
            <div>
              <p className="text-sm font-medium text-amber-900 mb-1">Title</p>
              <p className="text-gray-900">{thesis.thesisTitle || 'Untitled'}</p>
            </div>

            {thesis.goals && (
              <div>
                <p className="text-sm font-medium text-amber-900 mb-1">Goals & Objectives</p>
                <p className="text-gray-700 text-sm whitespace-pre-wrap leading-relaxed">{thesis.goals}</p>
              </div>
            )}

            {thesis.agreedRequirements && (
              <div>
                <p className="text-sm font-medium text-amber-900 mb-1">Agreed Requirements</p>
                <p className="text-gray-700 text-sm whitespace-pre-wrap leading-relaxed">{thesis.agreedRequirements}</p>
              </div>
            )}
          </div>
        </div>

        {/* Deadlines */}
        <div>
          <h3 className="text-base font-semibold text-gray-900 mb-3">Deadlines</h3>
          <div className="grid grid-cols-2 gap-4">
            {phase1Deadline && (
              <div className="bg-white rounded-lg p-4 border border-gray-200">
                <div className="flex items-center gap-2 mb-2">
                  <Calendar className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
                  <p className="text-sm font-medium text-gray-700">Phase 1 Deadline</p>
                </div>
                <p className="text-base text-gray-900">{format(new Date(phase1Deadline), 'PPP')}</p>
                <p className="text-xs text-gray-500 mt-1">{format(new Date(phase1Deadline), 'p')}</p>
              </div>
            )}

            {phase2Deadline && (
              <div className="bg-white rounded-lg p-4 border border-gray-200">
                <div className="flex items-center gap-2 mb-2">
                  <Calendar className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
                  <p className="text-sm font-medium text-gray-700">Phase 2 Deadline</p>
                </div>
                <p className="text-base text-gray-900">{format(new Date(phase2Deadline), 'PPP')}</p>
                <p className="text-xs text-gray-500 mt-1">{format(new Date(phase2Deadline), 'p')}</p>
              </div>
            )}
          </div>
        </div>

        {/* Submissions */}
        <div>
          <h3 className="text-base font-semibold text-gray-900 mb-3">Submissions</h3>

          {/* Phase 1 Submissions */}
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-2">
              {phase1Submissions.length > 0 ? (
                <CheckCircle className="h-4 w-4 text-green-600" strokeWidth={1.5} />
              ) : (
                <XCircle className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
              )}
              <h4 className="text-sm font-medium text-gray-700">Phase 1 - Preliminary Report</h4>
              <span className="text-xs text-gray-500">({phase1Submissions.length} submission{phase1Submissions.length !== 1 ? 's' : ''})</span>
            </div>

            {phase1Submissions.length > 0 ? (
              <div className="space-y-2">
                {phase1Submissions.map((submission) => (
                  <div key={submission.id} className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3 flex-1">
                        {submission.type === 'REPORT' ? (
                          <FileText className="h-4 w-4 text-gray-400 mt-0.5" strokeWidth={1.5} />
                        ) : (
                          <ExternalLink className="h-4 w-4 text-gray-400 mt-0.5" strokeWidth={1.5} />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {submission.type === 'REPORT' ? submission.fileName : submission.repositoryName}
                          </p>
                          {submission.description && (
                            <p className="text-xs text-gray-600 mt-1">{submission.description}</p>
                          )}
                          <p className="text-xs text-gray-500 mt-1">
                            Submitted {format(new Date(submission.submittedAt), 'PPP p')}
                          </p>
                        </div>
                      </div>

                      {submission.type === 'REPORT' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDownload(submission.id, submission.fileName || 'report.pdf')}
                          className="flex items-center gap-1.5 ml-3"
                        >
                          <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>Download</span>
                        </Button>
                      )}

                      {submission.type === 'REPOSITORY' && submission.repositoryUrl && (
                        <a
                          href={submission.repositoryUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-3 text-sm text-[#7C2946] hover:text-[#631d38] flex items-center gap-1"
                        >
                          <span>View</span>
                          <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500 italic">No submissions yet</p>
            )}
          </div>

          {/* Phase 2 Submissions */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              {phase2Submissions.length > 0 ? (
                <CheckCircle className="h-4 w-4 text-green-600" strokeWidth={1.5} />
              ) : (
                <XCircle className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
              )}
              <h4 className="text-sm font-medium text-gray-700">Phase 2 - Final Report</h4>
              <span className="text-xs text-gray-500">({phase2Submissions.length} submission{phase2Submissions.length !== 1 ? 's' : ''})</span>
            </div>

            {phase2Submissions.length > 0 ? (
              <div className="space-y-2">
                {phase2Submissions.map((submission) => (
                  <div key={submission.id} className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3 flex-1">
                        {submission.type === 'REPORT' ? (
                          <FileText className="h-4 w-4 text-gray-400 mt-0.5" strokeWidth={1.5} />
                        ) : (
                          <ExternalLink className="h-4 w-4 text-gray-400 mt-0.5" strokeWidth={1.5} />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {submission.type === 'REPORT' ? submission.fileName : submission.repositoryName}
                          </p>
                          {submission.description && (
                            <p className="text-xs text-gray-600 mt-1">{submission.description}</p>
                          )}
                          <p className="text-xs text-gray-500 mt-1">
                            Submitted {format(new Date(submission.submittedAt), 'PPP p')}
                          </p>
                        </div>
                      </div>

                      {submission.type === 'REPORT' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDownload(submission.id, submission.fileName || 'report.pdf')}
                          className="flex items-center gap-1.5 ml-3"
                        >
                          <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>Download</span>
                        </Button>
                      )}

                      {submission.type === 'REPOSITORY' && submission.repositoryUrl && (
                        <a
                          href={submission.repositoryUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-3 text-sm text-[#7C2946] hover:text-[#631d38] flex items-center gap-1"
                        >
                          <span>View</span>
                          <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500 italic">No submissions yet</p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end pt-4 border-t border-gray-200">
          <Button onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}
