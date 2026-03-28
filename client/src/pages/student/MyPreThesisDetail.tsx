import { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  ArrowLeft,
  Upload,
  Trash2,
  Download,
  ExternalLink,
  Github,
  FileUp,
  GraduationCap,
} from 'lucide-react';
import { usePeriod } from '../../contexts/PeriodContext';
import { usePeriodChangeRedirect } from '../../hooks/usePeriodChangeRedirect';
import { useMyPreThesis, useSubmitPreThesisDeliverable, useDeletePreThesisSubmission } from '../../hooks/usePreThesis';
import Button from '../../components/common/Button';
import { PreThesisSubmission, SubmissionType } from '../../types';
import { preThesisService } from '../../services/api';
import toast from 'react-hot-toast';

export default function MyPreThesisDetail() {
  const { currentPeriod } = usePeriod();
  usePeriodChangeRedirect('/student');
  const { data: preThesis, isLoading } = useMyPreThesis(currentPeriod?.id);

  // UI State
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [uploadType, setUploadType] = useState<SubmissionType>('REPORT');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [repositoryUrl, setRepositoryUrl] = useState('');
  const [repositoryName, setRepositoryName] = useState('');
  const [description, setDescription] = useState('');

  const submitMutation = useSubmitPreThesisDeliverable();
  const deleteMutation = useDeletePreThesisSubmission();

  const resetUploadForm = useCallback(() => {
    setShowUploadForm(false);
    setSelectedFile(null);
    setRepositoryUrl('');
    setRepositoryName('');
    setDescription('');
  }, []);

  const handleSubmit = async () => {
    if (!preThesis) return;

    if (uploadType === 'REPORT' && !selectedFile) {
      toast.error('Please select a file to upload');
      return;
    }
    if (uploadType === 'REPOSITORY' && !repositoryUrl) {
      toast.error('Please enter a repository URL');
      return;
    }

    submitMutation.mutate({
      preThesisId: preThesis.id,
      data: {
        type: uploadType,
        file: selectedFile || undefined,
        repositoryUrl: uploadType === 'REPOSITORY' ? repositoryUrl : undefined,
        repositoryName: uploadType === 'REPOSITORY' ? repositoryName : undefined,
        description: description || undefined,
      },
    }, {
      onSuccess: () => resetUploadForm(),
    });
  };

  const handleDownload = async (submission: PreThesisSubmission) => {
    try {
      const blob = await preThesisService.downloadFile(submission.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', submission.fileName || 'submission');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to download file');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946] mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading pre-thesis...</p>
        </div>
      </div>
    );
  }

  if (!preThesis) {
    return (
      <div className="bg-white rounded-lg shadow-sm p-8 text-center">
        <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
        <p className="text-sm text-gray-600">
          You don't have a verified pre-thesis yet.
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

  const submissionDeadline = preThesis.period?.submissionDeadline;
  const submissions = preThesis.submissions || [];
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
        Back to Applications
      </Link>

      {/* Header Card */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <GraduationCap className="h-4 w-4 text-[#7C2946]" strokeWidth={1.5} />
                <p className="text-[10px] font-semibold text-[#7C2946] uppercase tracking-wider">Pre-Thesis</p>
              </div>
              <h1 className="text-xl font-bold text-gray-900 leading-tight">
                {preThesis.topic?.title || 'Untitled Topic'}
              </h1>
              <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                {preThesis.topic?.topicCode && (
                  <>
                    <span>{preThesis.topic.topicCode}</span>
                    <span>·</span>
                  </>
                )}
                <span>
                  Semester <span className="text-gray-600 font-medium">{preThesis.period?.code || '—'}</span>
                </span>
                <span>·</span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-yellow-100 text-yellow-800">
                  IN PROGRESS
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Stat Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-px bg-gray-100 border-t border-gray-100">
          <div className="bg-white px-4 py-3">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Instructor</p>
            <p className="text-[13px] text-gray-900 font-medium truncate">
              {preThesis.topic?.instructor?.fullName || '—'}
            </p>
            <p className="text-[11px] text-gray-400 truncate">
              {preThesis.topic?.instructor?.email || ''}
            </p>
          </div>
          <div className="bg-white px-4 py-3">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Deadline</p>
            <p className="text-[13px] text-gray-900 font-medium">
              {submissionDeadline
                ? new Date(submissionDeadline).toLocaleDateString()
                : '—'}
            </p>
            {deadlinePassed && <p className="text-[11px] text-gray-400">Passed</p>}
          </div>
          <div className="bg-white px-4 py-3">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Submissions</p>
            <p className="text-[13px] text-gray-900 font-medium tabular-nums">{submissions.length}</p>
          </div>
        </div>
      </div>

      {/* Topic Description */}
      {preThesis.topic?.description && (
        <div className="bg-white rounded-lg shadow-sm">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Topic Description</h2>
          </div>
          <div className="px-6 py-4">
            <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
              {preThesis.topic.description}
            </p>
          </div>
        </div>
      )}

      {/* Submissions Section */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-6 py-4 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Submissions</h2>
            {!deadlinePassed && (
              <button
                onClick={() => setShowUploadForm(!showUploadForm)}
                className="flex items-center gap-1.5 text-xs font-medium text-[#7C2946] hover:text-[#631d38] transition-colors"
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                New Submission
              </button>
            )}
          </div>
        </div>
        <div className="px-6 py-4">
          {/* Upload Form */}
          {showUploadForm && (
            <div className="mb-5 p-4 rounded-lg border border-gray-200 space-y-4">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Upload Submission</p>

              {/* Submission Type */}
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-2">Type</label>
                <div className="flex space-x-4">
                  <label className="inline-flex items-center">
                    <input
                      type="radio"
                      name="type"
                      value="REPORT"
                      checked={uploadType === 'REPORT'}
                      onChange={() => setUploadType('REPORT')}
                      className="h-4 w-4 text-[#7C2946] focus:ring-[#7C2946] border-gray-300"
                    />
                    <span className="ml-2 text-sm text-gray-700">Report (PDF/DOCX)</span>
                  </label>
                  <label className="inline-flex items-center">
                    <input
                      type="radio"
                      name="type"
                      value="REPOSITORY"
                      checked={uploadType === 'REPOSITORY'}
                      onChange={() => setUploadType('REPOSITORY')}
                      className="h-4 w-4 text-[#7C2946] focus:ring-[#7C2946] border-gray-300"
                    />
                    <span className="ml-2 text-sm text-gray-700">Repository (GitHub/GitLab)</span>
                  </label>
                </div>
              </div>

              {/* File Upload or URL Input */}
              {uploadType === 'REPORT' ? (
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-2">
                    File <span className="text-red-500">*</span>
                  </label>
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-[#7C2946] transition-colors">
                    <input
                      type="file"
                      accept=".pdf,.docx,.doc"
                      onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                      className="hidden"
                      id="pre-thesis-file-upload"
                    />
                    <label htmlFor="pre-thesis-file-upload" className="cursor-pointer">
                      <FileUp className="h-8 w-8 text-gray-400 mx-auto mb-2" strokeWidth={1.5} />
                      {selectedFile ? (
                        <p className="text-sm text-gray-900">{selectedFile.name}</p>
                      ) : (
                        <>
                          <p className="text-sm text-gray-600">Click to upload or drag and drop</p>
                          <p className="text-xs text-gray-400 mt-1">PDF or DOCX (max 50MB)</p>
                        </>
                      )}
                    </label>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Repository URL <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="url"
                      value={repositoryUrl}
                      onChange={(e) => setRepositoryUrl(e.target.value)}
                      placeholder="https://github.com/username/repository"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Repository Name
                    </label>
                    <input
                      type="text"
                      value={repositoryName}
                      onChange={(e) => setRepositoryName(e.target.value)}
                      placeholder="My Pre-Thesis Project"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                    />
                  </div>
                </div>
              )}

              {/* Description */}
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Description (optional)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="Brief description of this submission..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end space-x-3">
                <Button variant="outline" onClick={resetUploadForm}>
                  Cancel
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={submitMutation.isPending}
                >
                  {submitMutation.isPending ? 'Uploading...' : 'Submit'}
                </Button>
              </div>
            </div>
          )}

          {/* Submissions List */}
          {submissions.length === 0 ? (
            <p className="text-sm text-gray-400 py-2">No submissions yet</p>
          ) : (
            <div className="space-y-2">
              {submissions.map((submission) => (
                <SubmissionItem
                  key={submission.id}
                  submission={submission}
                  preThesisId={preThesis.id}
                  onDownload={handleDownload}
                  onDelete={(sid) => deleteMutation.mutate({ preThesisId: preThesis.id, submissionId: sid })}
                  isDeleting={deleteMutation.isPending}
                  canDelete={!deadlinePassed}
                />
              ))}
            </div>
          )}

          {deadlinePassed && (
            <p className="text-xs text-gray-400 mt-3 pt-3 border-t border-gray-100">
              Deadline has passed. Submissions are no longer accepted.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function SubmissionItem({
  submission,
  onDownload,
  onDelete,
  isDeleting,
  canDelete,
}: {
  submission: PreThesisSubmission;
  preThesisId: string;
  onDownload: (submission: PreThesisSubmission) => void;
  onDelete: (id: string) => void;
  isDeleting: boolean;
  canDelete: boolean;
}) {
  const isReport = submission.type === 'REPORT';

  return (
    <div className="flex items-center justify-between p-3 rounded-lg border border-gray-200">
      <div className="flex items-center space-x-3 min-w-0">
        {isReport ? (
          <FileText className="h-4 w-4 text-gray-400 flex-shrink-0" strokeWidth={1.5} />
        ) : (
          <Github className="h-4 w-4 text-gray-400 flex-shrink-0" strokeWidth={1.5} />
        )}
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-900 truncate">
            {isReport
              ? submission.fileName
              : submission.repositoryName || 'Repository'}
          </p>
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <span>{new Date(submission.submittedAt).toLocaleString()}</span>
            {submission.fileSize && (
              <>
                <span>·</span>
                <span>{(submission.fileSize / 1024 / 1024).toFixed(2)} MB</span>
              </>
            )}
          </div>
          {submission.description && (
            <p className="text-xs text-gray-500 mt-1">{submission.description}</p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1 flex-shrink-0 ml-3">
        {isReport ? (
          <button
            onClick={() => onDownload(submission)}
            className="p-1.5 text-gray-400 hover:text-gray-600 rounded-md transition-colors"
            title="Download"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        ) : (
          <a
            href={submission.repositoryUrl || '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 text-gray-400 hover:text-gray-600 rounded-md transition-colors"
            title="Open Repository"
          >
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
          </a>
        )}
        {canDelete && (
          <button
            onClick={() => onDelete(submission.id)}
            disabled={isDeleting}
            className="p-1.5 text-gray-400 hover:text-[#7C2946] rounded-md transition-colors disabled:opacity-50"
            title="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        )}
      </div>
    </div>
  );
}
