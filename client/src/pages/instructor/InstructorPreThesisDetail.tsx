import { useParams } from 'react-router-dom';
import { usePeriod } from '../../contexts/PeriodContext';
import { usePreThesisById } from '../../hooks/usePreThesis';
import { preThesisService } from '../../services/api';
import { FileText, ExternalLink, Download, CheckCircle, XCircle, Mail } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

export default function InstructorPreThesisDetail() {
  const { id } = useParams<{ id: string }>();
  const { currentPeriod } = usePeriod();
  const { data: preThesis, isLoading } = usePreThesisById(id || '');

  const submissions = preThesis?.submissions || [];
  const submissionDeadline = currentPeriod?.submissionDeadline;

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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
      </div>
    );
  }

  if (!preThesis) {
    return (
      <div className="bg-white rounded-lg shadow-sm p-8 text-center">
        <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
        <p className="text-sm text-gray-600">Pre-thesis not found.</p>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Student Pre-Theses"
        badge={<span className="px-2.5 py-0.5 text-xs rounded-full font-medium bg-yellow-100 text-yellow-800">In Progress</span>}
      />
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Student info + metadata — compact stat grid */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-gray-100 rounded-lg overflow-hidden">
          <div className="bg-white px-4 py-3">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Student</p>
            <p className="text-[13px] font-medium text-gray-900">{preThesis.student?.fullName}</p>
            <p className="text-xs text-gray-400">{preThesis.student?.userId}</p>
          </div>
          <div className="bg-white px-4 py-3">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Contact</p>
            {preThesis.student?.email ? (
              <a href={`mailto:${preThesis.student.email}`} className="text-xs text-[#7C2946] hover:text-[#631d38] hover:underline flex items-center gap-1">
                <Mail className="h-3 w-3" strokeWidth={1.5} />
                {preThesis.student.email}
              </a>
            ) : (
              <p className="text-xs text-gray-400">No email</p>
            )}
          </div>
          <div className="bg-white px-4 py-3">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Program</p>
            <p className="text-[13px] font-medium text-gray-900">
              {[preThesis.student?.major, preThesis.student?.program].filter(Boolean).join(' · ') || '—'}
            </p>
          </div>
          <div className="bg-white px-4 py-3">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">
              {submissionDeadline ? 'Deadline' : 'Created'}
            </p>
            <p className="text-[13px] font-medium text-gray-900">
              {submissionDeadline
                ? format(new Date(submissionDeadline), 'PP')
                : format(new Date(preThesis.createdAt), 'PP')}
            </p>
          </div>
        </div>
      </div>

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
        <div className="bg-white rounded-lg shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-2">Topic Description</h3>
          <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
            {preThesis.topic.description}
          </p>
        </div>
      )}
    </div>
    </>
  );
}
