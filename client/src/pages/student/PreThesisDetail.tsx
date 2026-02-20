import { useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FileText,
  User,
  BookOpen,
  ArrowLeft,
  Calendar,
  Upload,
  Trash2,
  Download,
  ExternalLink,
  Clock,
  CheckCircle,
  AlertCircle,
  Github,
  FileUp,
} from 'lucide-react';
// Auth is enforced by route protection
import { applicationService } from '../../services/api';
import { Card, CardHeader, CardBody } from '../../components/common/Card';
import StatusBadge from '../../components/common/StatusBadge';
import Button from '../../components/common/Button';
import { PreThesisSubmission, SubmissionType } from '../../types';
import toast from 'react-hot-toast';

export default function PreThesisDetail() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  // UI State
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [uploadPhase, setUploadPhase] = useState<1 | 2>(1);
  const [uploadType, setUploadType] = useState<SubmissionType>('REPORT');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [repositoryUrl, setRepositoryUrl] = useState('');
  const [repositoryName, setRepositoryName] = useState('');
  const [description, setDescription] = useState('');

  // Fetch application detail
  const {
    data: application,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['pre-thesis-application-detail', id],
    queryFn: () => applicationService.getDetail(id!),
    enabled: !!id,
  });

  // Submit mutation
  const submitMutation = useMutation({
    mutationFn: (data: {
      type: SubmissionType;
      phase: 1 | 2;
      file?: File;
      repositoryUrl?: string;
      repositoryName?: string;
      description?: string;
    }) => applicationService.submitDeliverable(id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pre-thesis-application-detail', id] });
      resetUploadForm();
    },
  });

  // Delete submission mutation
  const deleteMutation = useMutation({
    mutationFn: (submissionId: string) =>
      applicationService.deleteSubmission(id!, submissionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pre-thesis-application-detail', id] });
    },
  });

  const resetUploadForm = useCallback(() => {
    setShowUploadForm(false);
    setSelectedFile(null);
    setRepositoryUrl('');
    setRepositoryName('');
    setDescription('');
  }, []);

  const handleSubmit = async () => {
    if (uploadType === 'REPORT' && !selectedFile) {
      toast.error('Please select a file to upload');
      return;
    }

    if (uploadType === 'REPOSITORY' && !repositoryUrl) {
      toast.error('Please enter a repository URL');
      return;
    }

    submitMutation.mutate({
      type: uploadType,
      phase: uploadPhase,
      file: selectedFile || undefined,
      repositoryUrl: uploadType === 'REPOSITORY' ? repositoryUrl : undefined,
      repositoryName: uploadType === 'REPOSITORY' ? repositoryName : undefined,
      description: description || undefined,
    });
  };

  const handleDownload = async (submission: PreThesisSubmission) => {
    try {
      const blob = await applicationService.downloadSubmissionFile(submission.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', submission.fileName || 'submission');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      toast.error('Failed to download file');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946] mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading application...</p>
        </div>
      </div>
    );
  }

  if (error || !application) {
    return (
      <div className="max-w-2xl mx-auto py-20 text-center">
        <AlertCircle className="w-16 h-16 text-red-300 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Application Not Found</h2>
        <p className="text-gray-600 mb-6">
          The application you're looking for doesn't exist or you don't have permission to view it.
        </p>
        <Link
          to="/student"
          className="inline-flex items-center px-4 py-2 bg-[#7C2946] text-white rounded-lg hover:bg-[#6a2039] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to My Pre-Thesis
        </Link>
      </div>
    );
  }

  // Check if submissions are allowed
  const canSubmit =
    application.status === 'INSTRUCTOR_ACCEPTED' || application.status === 'VERIFIED';

  // Check deadline
  const now = new Date();
  const phase1Deadline = application.period?.phase1Deadline;
  const phase2Deadline = application.period?.phase2Deadline;
  const phase1DeadlinePassed = phase1Deadline ? now > new Date(phase1Deadline) : false;
  const phase2DeadlinePassed = phase2Deadline ? now > new Date(phase2Deadline) : false;

  // Group submissions by phase
  const phase1Submissions = application.submissions?.filter((s) => s.phase === 1) || [];
  const phase2Submissions = application.submissions?.filter((s) => s.phase === 2) || [];

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        to="/student"
        className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900"
      >
        <ArrowLeft className="w-4 h-4 mr-1" />
        Back to My Pre-Thesis
      </Link>

      {/* Status Banner */}
      <div className="bg-white rounded-lg shadow-sm p-4 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <FileText className="h-5 w-5 text-[#7C2946]" strokeWidth={1.5} />
            <span className="font-medium text-gray-900">Pre-Thesis Application</span>
          </div>
          <StatusBadge status={application.status} />
        </div>
        <div className="text-sm text-gray-500">
          Applied: {new Date(application.createdAt).toLocaleDateString()}
        </div>
      </div>

      {/* Topic Information Card */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-gray-900">Topic Information</h2>
        </CardHeader>
        <CardBody>
          <div className="space-y-4">
            {/* Topic Code and Title */}
            <div>
              <p className="text-xs text-gray-500 mb-1">{application.topic?.topicCode}</p>
              <h3 className="text-lg font-medium text-gray-900">{application.topic?.title}</h3>
            </div>

            {/* Description */}
            {application.topic?.description && (
              <p className="text-sm text-gray-600">{application.topic.description}</p>
            )}

            {/* Requirements */}
            {(application.topic?.phase1Requirements || application.topic?.phase2Requirements) && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-3">
                {application.topic.phase1Requirements && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-700 mb-1">Phase 1 Requirements</h4>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">
                      {application.topic.phase1Requirements}
                    </p>
                  </div>
                )}
                {application.topic.phase2Requirements && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-700 mb-1">Phase 2 Requirements</h4>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">
                      {application.topic.phase2Requirements}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Instructor */}
            {application.topic?.instructor && (
              <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <div className="h-10 w-10 rounded-full bg-[#7C2946]/10 flex items-center justify-center">
                  <User className="h-5 w-5 text-[#7C2946]" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">
                    {application.topic.instructor.fullName}
                  </p>
                  <p className="text-sm text-gray-500">{application.topic.instructor.email}</p>
                </div>
              </div>
            )}

            {/* Metadata */}
            <div className="grid grid-cols-2 gap-4 text-sm border-t pt-4">
              <div className="flex items-center space-x-2">
                <BookOpen className="w-4 h-4 text-gray-400" strokeWidth={1.5} />
                <span className="text-gray-600">
                  Period: {application.period?.code}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <Calendar className="w-4 h-4 text-gray-400" strokeWidth={1.5} />
                <span className="text-gray-600">
                  {application.period?.name}
                </span>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Motivation Letter */}
      {application.motivationLetter && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-gray-900">Your Motivation Letter</h2>
          </CardHeader>
          <CardBody>
            <p className="text-sm text-gray-700 whitespace-pre-wrap">
              {application.motivationLetter}
            </p>
          </CardBody>
        </Card>
      )}

      {/* Instructor Feedback */}
      {application.instructorComment && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-gray-900">Instructor Feedback</h2>
          </CardHeader>
          <CardBody>
            <p className="text-sm text-gray-700 whitespace-pre-wrap">
              {application.instructorComment}
            </p>
            {application.reviewedAt && (
              <p className="text-xs text-gray-500 mt-2">
                Reviewed on: {new Date(application.reviewedAt).toLocaleDateString()}
              </p>
            )}
          </CardBody>
        </Card>
      )}

      {/* Deadlines */}
      {canSubmit && (phase1Deadline || phase2Deadline) && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-gray-900">Submission Deadlines</h2>
          </CardHeader>
          <CardBody>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {phase1Deadline && (
                <div
                  className={`p-4 rounded-lg ${
                    phase1DeadlinePassed
                      ? 'bg-red-50 border border-red-200'
                      : 'bg-green-50 border border-green-200'
                  }`}
                >
                  <div className="flex items-center space-x-2 mb-1">
                    {phase1DeadlinePassed ? (
                      <AlertCircle className="h-4 w-4 text-red-600" strokeWidth={1.5} />
                    ) : (
                      <Clock className="h-4 w-4 text-green-600" strokeWidth={1.5} />
                    )}
                    <span className="text-sm font-medium text-gray-700">Phase 1 Deadline</span>
                  </div>
                  <p className="text-lg font-semibold text-gray-900">
                    {new Date(phase1Deadline).toLocaleDateString()}
                  </p>
                  {phase1DeadlinePassed && (
                    <p className="text-xs text-red-600 mt-1">Deadline has passed</p>
                  )}
                </div>
              )}
              {phase2Deadline && (
                <div
                  className={`p-4 rounded-lg ${
                    phase2DeadlinePassed
                      ? 'bg-red-50 border border-red-200'
                      : 'bg-green-50 border border-green-200'
                  }`}
                >
                  <div className="flex items-center space-x-2 mb-1">
                    {phase2DeadlinePassed ? (
                      <AlertCircle className="h-4 w-4 text-red-600" strokeWidth={1.5} />
                    ) : (
                      <Clock className="h-4 w-4 text-green-600" strokeWidth={1.5} />
                    )}
                    <span className="text-sm font-medium text-gray-700">Phase 2 Deadline</span>
                  </div>
                  <p className="text-lg font-semibold text-gray-900">
                    {new Date(phase2Deadline).toLocaleDateString()}
                  </p>
                  {phase2DeadlinePassed && (
                    <p className="text-xs text-red-600 mt-1">Deadline has passed</p>
                  )}
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {/* Submissions Section */}
      {canSubmit && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Submissions</h2>
              <Button
                onClick={() => setShowUploadForm(!showUploadForm)}
                className="flex items-center space-x-2"
              >
                <Upload className="h-4 w-4" strokeWidth={1.5} />
                <span>New Submission</span>
              </Button>
            </div>
          </CardHeader>
          <CardBody>
            {/* Upload Form */}
            {showUploadForm && (
              <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200 space-y-4">
                <h3 className="font-medium text-gray-900">Upload Submission</h3>

                {/* Phase Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Phase</label>
                  <div className="flex space-x-4">
                    <label className="inline-flex items-center">
                      <input
                        type="radio"
                        name="phase"
                        value={1}
                        checked={uploadPhase === 1}
                        onChange={() => setUploadPhase(1)}
                        disabled={phase1DeadlinePassed}
                        className="h-4 w-4 text-[#7C2946] focus:ring-[#7C2946] border-gray-300"
                      />
                      <span
                        className={`ml-2 text-sm ${phase1DeadlinePassed ? 'text-gray-400' : 'text-gray-700'}`}
                      >
                        Phase 1 (Preliminary)
                      </span>
                    </label>
                    <label className="inline-flex items-center">
                      <input
                        type="radio"
                        name="phase"
                        value={2}
                        checked={uploadPhase === 2}
                        onChange={() => setUploadPhase(2)}
                        disabled={phase2DeadlinePassed}
                        className="h-4 w-4 text-[#7C2946] focus:ring-[#7C2946] border-gray-300"
                      />
                      <span
                        className={`ml-2 text-sm ${phase2DeadlinePassed ? 'text-gray-400' : 'text-gray-700'}`}
                      >
                        Phase 2 (Final)
                      </span>
                    </label>
                  </div>
                </div>

                {/* Submission Type */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Type</label>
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
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      File <span className="text-red-500">*</span>
                    </label>
                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-[#7C2946] transition-colors">
                      <input
                        type="file"
                        accept=".pdf,.docx,.doc"
                        onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                        className="hidden"
                        id="file-upload"
                      />
                      <label htmlFor="file-upload" className="cursor-pointer">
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
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Repository URL <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="url"
                        value={repositoryUrl}
                        onChange={(e) => setRepositoryUrl(e.target.value)}
                        placeholder="https://github.com/username/repository"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Repository Name
                      </label>
                      <input
                        type="text"
                        value={repositoryName}
                        onChange={(e) => setRepositoryName(e.target.value)}
                        placeholder="My Pre-Thesis Project"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                      />
                    </div>
                  </div>
                )}

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description (optional)
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={2}
                    placeholder="Brief description of this submission..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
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
            <div className="space-y-6">
              {/* Phase 1 Submissions */}
              <div>
                <h3 className="text-sm font-medium text-gray-700 mb-3 flex items-center space-x-2">
                  <span>Phase 1 Submissions</span>
                  {phase1Submissions.length > 0 && (
                    <CheckCircle className="h-4 w-4 text-green-600" strokeWidth={1.5} />
                  )}
                </h3>
                {phase1Submissions.length === 0 ? (
                  <p className="text-sm text-gray-500 italic">No Phase 1 submissions yet</p>
                ) : (
                  <div className="space-y-2">
                    {phase1Submissions.map((submission) => (
                      <SubmissionItem
                        key={submission.id}
                        submission={submission}
                        onDownload={handleDownload}
                        onDelete={(id) => deleteMutation.mutate(id)}
                        isDeleting={deleteMutation.isPending}
                        canDelete={!phase1DeadlinePassed}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Phase 2 Submissions */}
              <div>
                <h3 className="text-sm font-medium text-gray-700 mb-3 flex items-center space-x-2">
                  <span>Phase 2 Submissions</span>
                  {phase2Submissions.length > 0 && (
                    <CheckCircle className="h-4 w-4 text-green-600" strokeWidth={1.5} />
                  )}
                </h3>
                {phase2Submissions.length === 0 ? (
                  <p className="text-sm text-gray-500 italic">No Phase 2 submissions yet</p>
                ) : (
                  <div className="space-y-2">
                    {phase2Submissions.map((submission) => (
                      <SubmissionItem
                        key={submission.id}
                        submission={submission}
                        onDownload={handleDownload}
                        onDelete={(id) => deleteMutation.mutate(id)}
                        isDeleting={deleteMutation.isPending}
                        canDelete={!phase2DeadlinePassed}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Not Allowed to Submit Message */}
      {!canSubmit && (
        <Card>
          <CardBody>
            <div className="text-center py-8">
              <AlertCircle className="h-12 w-12 text-gray-300 mx-auto mb-4" strokeWidth={1.5} />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Submissions Not Available</h3>
              <p className="text-sm text-gray-600">
                Submissions are only available after your application has been accepted by the
                instructor.
              </p>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}

// Submission Item Component
function SubmissionItem({
  submission,
  onDownload,
  onDelete,
  isDeleting,
  canDelete,
}: {
  submission: PreThesisSubmission;
  onDownload: (submission: PreThesisSubmission) => void;
  onDelete: (id: string) => void;
  isDeleting: boolean;
  canDelete: boolean;
}) {
  const isReport = submission.type === 'REPORT';

  return (
    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
      <div className="flex items-center space-x-3">
        {isReport ? (
          <FileText className="h-5 w-5 text-[#7C2946]" strokeWidth={1.5} />
        ) : (
          <Github className="h-5 w-5 text-gray-700" strokeWidth={1.5} />
        )}
        <div>
          <p className="text-sm font-medium text-gray-900">
            {isReport
              ? submission.fileName
              : submission.repositoryName || 'Repository'}
          </p>
          <p className="text-xs text-gray-500">
            {new Date(submission.submittedAt).toLocaleString()}
            {submission.fileSize && ` • ${(submission.fileSize / 1024 / 1024).toFixed(2)} MB`}
          </p>
          {submission.description && (
            <p className="text-xs text-gray-600 mt-1">{submission.description}</p>
          )}
        </div>
      </div>
      <div className="flex items-center space-x-2">
        {isReport ? (
          <button
            onClick={() => onDownload(submission)}
            className="p-2 text-gray-600 hover:text-[#7C2946] hover:bg-gray-100 rounded-lg transition-colors"
            title="Download"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} />
          </button>
        ) : (
          <a
            href={submission.repositoryUrl || '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 text-gray-600 hover:text-[#7C2946] hover:bg-gray-100 rounded-lg transition-colors"
            title="Open Repository"
          >
            <ExternalLink className="h-4 w-4" strokeWidth={1.5} />
          </a>
        )}
        {canDelete && (
          <button
            onClick={() => onDelete(submission.id)}
            disabled={isDeleting}
            className="p-2 text-gray-600 hover:text-[#7C2946] hover:bg-[#7C2946]/10 rounded-lg transition-colors disabled:opacity-50"
            title="Delete"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}
      </div>
    </div>
  );
}
