import { PreThesis } from '../../types';
import Modal from '../common/Modal';
import { User, FileText, Calendar, CheckCircle, XCircle, Download, ExternalLink, Mail, BookOpen } from 'lucide-react';
import { format } from 'date-fns';
import { preThesisService } from '../../services/api';
import toast from 'react-hot-toast';

interface PreThesisDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  preThesis: PreThesis;
  submissionDeadline?: Date | string | null;
}

export default function PreThesisDetailModal({
  isOpen,
  onClose,
  preThesis,
  submissionDeadline,
}: PreThesisDetailModalProps) {
  const submissions = preThesis.submissions || [];

  const handleDownload = async (submissionId: string, fileName: string) => {
    try {
      const blob = await preThesisService.downloadFile(submissionId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch {
      toast.error('Failed to download file');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Pre-Thesis Details"
      size="4xl"
    >
      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">
        {/* LEFT COLUMN - Compact Metadata */}
        <div className="space-y-4">
          {/* Topic Info Card */}
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <BookOpen className="h-4 w-4 text-[#7C2946]" strokeWidth={1.5} />
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Topic</h4>
            </div>
            <h3 className="text-base font-medium text-gray-900 leading-snug">
              {preThesis.topic?.title || 'Untitled Topic'}
            </h3>
            {preThesis.topic?.topicCode && (
              <p className="text-xs text-gray-500 mt-1">{preThesis.topic.topicCode}</p>
            )}
          </div>

          {/* Student Info */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Student</h4>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <User className="h-3.5 w-3.5 text-[#7C2946]" strokeWidth={1.5} />
                <span className="text-sm font-medium text-gray-900">{preThesis.student?.fullName}</span>
              </div>
              <p className="text-xs text-gray-600 ml-5.5 mb-1">{preThesis.student?.userId}</p>
              <div className="ml-5.5 space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs">
                  <Mail className="h-3 w-3 text-gray-400" strokeWidth={1.5} />
                  <span className={preThesis.student?.email ? 'text-gray-700' : 'text-gray-400 italic'}>
                    {preThesis.student?.email || 'No email'}
                  </span>
                </div>
                {preThesis.student?.major && (
                  <p className="text-xs text-gray-600">Major: {preThesis.student.major}</p>
                )}
                {preThesis.student?.program && (
                  <p className="text-xs text-gray-600">Program: {preThesis.student.program}</p>
                )}
              </div>
            </div>
          </div>

          {/* Status */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Status</h4>
            <span className="inline-flex px-2.5 py-1 text-xs rounded-full font-medium bg-yellow-100 text-yellow-800">
              IN PROGRESS
            </span>
            <p className="text-xs text-gray-500 mt-2">
              Created: {format(new Date(preThesis.createdAt), 'PP')}
            </p>
          </div>

          {/* Deadline */}
          {submissionDeadline && (
            <div className="bg-gray-50 rounded-lg p-4">
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Deadline</h4>
              <div className="flex items-start gap-2">
                <Calendar className="h-3.5 w-3.5 text-gray-400 mt-0.5" strokeWidth={1.5} />
                <div>
                  <p className="text-xs font-medium text-gray-600">Submission Deadline</p>
                  <p className="text-sm text-gray-900">{format(new Date(submissionDeadline), 'PP')}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN - Submissions */}
        <div className="space-y-4">
          {/* Submissions */}
          <div className="bg-gray-50 rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-200 bg-gray-100/50">
              <div className="flex items-center gap-1.5">
                {submissions.length > 0 ? (
                  <CheckCircle className="h-3.5 w-3.5 text-green-600" strokeWidth={1.5} />
                ) : (
                  <XCircle className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                )}
                <h4 className="text-sm font-semibold text-gray-700">
                  Submissions ({submissions.length})
                </h4>
              </div>
            </div>
            <div className="px-5 py-4">
              {submissions.length > 0 ? (
                <div className="space-y-3">
                  {submissions.map((submission) => (
                    <div key={submission.id} className="flex items-center justify-between gap-3 p-3 rounded-lg border border-gray-200 bg-white">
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
                          {submission.description && (
                            <p className="text-xs text-gray-500 mt-0.5">{submission.description}</p>
                          )}
                        </div>
                      </div>
                      {submission.type === 'REPORT' ? (
                        <button
                          onClick={() => handleDownload(submission.id, submission.fileName || 'report.pdf')}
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

          {/* Topic Description */}
          {preThesis.topic?.description && (
            <div className="bg-gray-50 rounded-lg border border-gray-200 overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-200 bg-gray-100/50">
                <h4 className="text-sm font-semibold text-gray-700">Topic Description</h4>
              </div>
              <div className="px-5 py-4">
                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                  {preThesis.topic.description}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
