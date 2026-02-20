import { FileText, Github, Download, Trash2, ExternalLink } from 'lucide-react';
import { ThesisSubmission } from '../../types';
import { useDeleteSubmission } from '../../hooks/useThesis';
import { thesisService } from '../../services/api';
import { useState } from 'react';

interface SubmissionListProps {
  submissions: ThesisSubmission[];
  thesisId: string;
  canDelete?: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function SubmissionList({
  submissions,
  thesisId,
  canDelete = false,
}: SubmissionListProps) {
  const deleteSubmission = useDeleteSubmission();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownload = async (submission: ThesisSubmission) => {
    if (!submission.fileName) return;
    
    setDownloadingId(submission.id);
    try {
      const blob = await thesisService.downloadFile(submission.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = submission.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Download failed:', error);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (submissionId: string) => {
    if (!confirm('Are you sure you want to delete this submission?')) return;
    
    try {
      await deleteSubmission.mutateAsync({ thesisId, submissionId });
    } catch (error) {
      // Error handled by API service
    }
  };

  if (submissions.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <FileText className="w-10 h-10 mx-auto mb-3 text-gray-300" />
        <p>No submissions yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {submissions.map((submission) => (
        <div
          key={submission.id}
          className="flex items-start p-4 bg-gray-50 rounded-lg border border-gray-100"
        >
          {/* Icon */}
          <div className="flex-shrink-0 mr-4">
            {submission.type === 'REPORT' ? (
              <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                <FileText className="w-5 h-5 text-red-600" />
              </div>
            ) : (
              <div className="w-10 h-10 bg-gray-800 rounded-lg flex items-center justify-center">
                <Github className="w-5 h-5 text-white" />
              </div>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            {submission.type === 'REPORT' ? (
              <>
                <p className="font-medium text-gray-900 truncate">
                  {submission.fileName || 'Report'}
                </p>
                {submission.fileSize && (
                  <p className="text-sm text-gray-500">
                    {formatFileSize(submission.fileSize)}
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="font-medium text-gray-900 truncate">
                  {submission.repositoryName || 'Repository'}
                </p>
                <a
                  href={submission.repositoryUrl || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-[#7C2946] hover:underline flex items-center"
                >
                  {submission.repositoryUrl}
                  <ExternalLink className="w-3 h-3 ml-1" />
                </a>
              </>
            )}

            {submission.description && (
              <p className="text-sm text-gray-600 mt-1">{submission.description}</p>
            )}

            <p className="text-xs text-gray-400 mt-2">
              Submitted {formatDate(submission.submittedAt)}
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center space-x-2 ml-4">
            {submission.type === 'REPORT' && submission.filePath && (
              <button
                onClick={() => handleDownload(submission)}
                disabled={downloadingId === submission.id}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
                title="Download"
              >
                <Download className="w-4 h-4" />
              </button>
            )}

            {submission.type === 'REPOSITORY' && submission.repositoryUrl && (
              <a
                href={submission.repositoryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                title="Open Repository"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}

            {canDelete && (
              <button
                onClick={() => handleDelete(submission.id)}
                disabled={deleteSubmission.isPending}
                className="p-2 text-gray-500 hover:text-[#7C2946] hover:bg-[#7C2946]/10 rounded-lg transition-colors disabled:opacity-50"
                title="Delete"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

