import { PreThesisApplication } from '../../types';
import Modal from '../common/Modal';
import { User, FileText, Calendar, CheckCircle, XCircle, Download, ExternalLink, Mail, BookOpen } from 'lucide-react';
import Button from '../common/Button';
import { format } from 'date-fns';
import CollapsibleText from '../common/CollapsibleText';

interface PreThesisDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  application: PreThesisApplication;
  phase1Deadline?: Date | string | null;
  phase2Deadline?: Date | string | null;
  onDownloadFile?: (submissionId: string, fileName: string) => void;
}

export default function PreThesisDetailModal({
  isOpen,
  onClose,
  application,
  phase1Deadline,
  phase2Deadline,
  onDownloadFile,
}: PreThesisDetailModalProps) {
  // Group submissions by phase
  const phase1Submissions = application.submissions?.filter(s => s.phase === 1) || [];
  const phase2Submissions = application.submissions?.filter(s => s.phase === 2) || [];

  const handleDownload = (submissionId: string, fileName: string) => {
    if (onDownloadFile) {
      onDownloadFile(submissionId, fileName);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Pre-Thesis Application Details"
      size="6xl"
    >
      {/* Two-column layout: Left (narrow) for metadata, Right (wide) for content */}
      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
        {/* LEFT COLUMN - Compact Metadata */}
        <div className="space-y-4">
          {/* Topic Info Card */}
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <BookOpen className="h-4 w-4 text-[#7C2946]" strokeWidth={1.5} />
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Topic</h4>
            </div>
            <h3 className="text-base font-medium text-gray-900 leading-snug">
              {application.topic?.title || 'Untitled Topic'}
            </h3>
            {application.topic?.topicCode && (
              <p className="text-xs text-gray-500 mt-1">{application.topic.topicCode}</p>
            )}
            {application.topic?.instructor && (
              <div className="mt-3 pt-3 border-t border-gray-200">
                <p className="text-xs text-gray-500">Instructor</p>
                <p className="text-sm text-gray-900">{application.topic.instructor.fullName}</p>
                <p className="text-xs text-gray-600">{application.topic.instructor.email}</p>
              </div>
            )}
          </div>

          {/* Student Info */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Student</h4>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <User className="h-3.5 w-3.5 text-[#7C2946]" strokeWidth={1.5} />
                <span className="text-sm font-medium text-gray-900">{application.student?.fullName}</span>
              </div>
              <p className="text-xs text-gray-600 ml-5.5 mb-1">{application.student?.userId}</p>
              <div className="ml-5.5 space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs">
                  <Mail className="h-3 w-3 text-gray-400" strokeWidth={1.5} />
                  <span className={application.student?.email ? 'text-gray-700' : 'text-gray-400 italic'}>
                    {application.student?.email || 'No email'}
                  </span>
                </div>
                {application.student?.major && (
                  <p className="text-xs text-gray-600">Major: {application.student.major}</p>
                )}
                {application.student?.program && (
                  <p className="text-xs text-gray-600">Program: {application.student.program}</p>
                )}
              </div>
            </div>
          </div>

          {/* Application Status */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Status</h4>
            <span className={`inline-flex px-2.5 py-1 text-xs rounded-full font-medium ${
              application.status === 'VERIFIED' ? 'bg-green-100 text-green-700' :
              application.status === 'INSTRUCTOR_ACCEPTED' ? 'bg-amber-100 text-amber-700' :
              'bg-gray-100 text-gray-700'
            }`}>
              {application.status.replace(/_/g, ' ')}
            </span>
            {application.reviewedAt && (
              <p className="text-xs text-gray-500 mt-2">
                Reviewed: {format(new Date(application.reviewedAt), 'PP')}
              </p>
            )}
            {application.verifiedAt && (
              <p className="text-xs text-gray-500">
                Verified: {format(new Date(application.verifiedAt), 'PP')}
              </p>
            )}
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
        </div>

        {/* RIGHT COLUMN - Topic Details & Motivation */}
        <div className="space-y-4">
          {/* Motivation Letter */}
          <div className="bg-amber-50 rounded-lg border border-amber-200 overflow-hidden">
            <div className="px-5 py-3 border-b border-amber-200 bg-amber-100/50">
              <h4 className="text-sm font-semibold text-amber-900">Motivation Letter</h4>
            </div>
            <div className="px-5 py-4">
              {application.motivationLetter ? (
                <div className="prose prose-sm max-w-none">
                  <CollapsibleText
                    text={application.motivationLetter}
                    maxLines={12}
                    expandLabel="Show full letter"
                    collapseLabel="Show less"
                  />
                </div>
              ) : (
                <p className="text-sm text-gray-500 italic">No motivation letter provided</p>
              )}
            </div>
          </div>

          {/* Topic Description */}
          {application.topic?.description && (
            <div className="bg-gray-50 rounded-lg border border-gray-200 overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-200 bg-gray-100/50">
                <h4 className="text-sm font-semibold text-gray-700">Topic Description</h4>
              </div>
              <div className="px-5 py-4">
                <div className="prose prose-sm max-w-none">
                  <CollapsibleText
                    text={application.topic.description}
                    maxLines={8}
                    expandLabel="Show full description"
                    collapseLabel="Show less"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Phase Requirements from Topic (if any) */}
          {(application.topic?.phase1Requirements || application.topic?.phase2Requirements) && (
            <div className="bg-gray-50 rounded-lg border border-gray-200 overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-200 bg-gray-100/50">
                <h4 className="text-sm font-semibold text-gray-700">Topic Phase Requirements</h4>
              </div>
              <div className="px-5 py-4 space-y-4">
                {application.topic?.phase1Requirements && (
                  <div>
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Phase 1</p>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                      {application.topic.phase1Requirements}
                    </p>
                  </div>
                )}
                {application.topic?.phase2Requirements && (
                  <div className={application.topic?.phase1Requirements ? 'pt-4 border-t border-gray-200' : ''}>
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Phase 2</p>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                      {application.topic.phase2Requirements}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Instructor Comment (if any) */}
          {application.instructorComment && (
            <div className="bg-gray-50 rounded-lg border border-gray-200 overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-200 bg-gray-100/50">
                <h4 className="text-sm font-semibold text-gray-700">Instructor Comment</h4>
              </div>
              <div className="px-5 py-4">
                <p className="text-sm text-gray-700 whitespace-pre-wrap">
                  {application.instructorComment}
                </p>
              </div>
            </div>
          )}

          {/* Admin Comment (if any) */}
          {application.adminComment && (
            <div className="bg-gray-50 rounded-lg border border-gray-200 overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-200 bg-gray-100/50">
                <h4 className="text-sm font-semibold text-gray-700">Admin Comment</h4>
              </div>
              <div className="px-5 py-4">
                <p className="text-sm text-gray-700 whitespace-pre-wrap">
                  {application.adminComment}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex justify-end pt-4 mt-6 border-t border-gray-100">
        <Button onClick={onClose}>
          Close
        </Button>
      </div>
    </Modal>
  );
}
