import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { applicationService } from '../../services/api';
import StatusBadge from '../../components/common/StatusBadge';
import { usePeriodChangeRedirect } from '../../hooks/usePeriodChangeRedirect';

export default function PreThesisDetail() {
  const { id } = useParams<{ id: string }>();
  usePeriodChangeRedirect('/student');

  const {
    data: application,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['pre-thesis-application-detail', id],
    queryFn: () => applicationService.getDetail(id!),
    enabled: !!id,
  });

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
        <AlertCircle className="w-16 h-16 text-gray-300 mx-auto mb-4" strokeWidth={1.5} />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Application Not Found</h2>
        <p className="text-gray-600 mb-6">
          The application you're looking for doesn't exist or you don't have permission to view it.
        </p>
        <Link
          to="/student"
          className="inline-flex items-center px-4 py-2 bg-[#7C2946] text-white rounded-lg hover:bg-[#631d38] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" strokeWidth={1.5} />
          Back to Applications
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Back link */}
      <Link
        to="/student"
        className="inline-flex items-center text-sm text-gray-500 hover:text-gray-900 transition-colors"
      >
        <ArrowLeft className="w-4 h-4 mr-1" strokeWidth={1.5} />
        Back to Applications
      </Link>

      {/* Header Card: Topic + Status + Metadata */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              {application.topic?.topicCode && (
                <p className="text-xs text-gray-400 font-medium mb-1">{application.topic.topicCode}</p>
              )}
              <h1 className="text-xl font-bold text-gray-900 leading-tight">
                {application.topic?.title || 'Untitled Topic'}
              </h1>
              <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                <span>
                  Applied <span className="text-gray-600 font-medium">{new Date(application.createdAt).toLocaleDateString()}</span>
                </span>
                <span>·</span>
                <StatusBadge status={application.status} size="sm" />
              </div>
            </div>
          </div>
        </div>

        {/* Stat Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-px bg-gray-100 border-t border-gray-100">
          <div className="bg-white px-4 py-3">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Instructor</p>
            <p className="text-[13px] text-gray-900 font-medium truncate">
              {application.topic?.instructor?.fullName || '—'}
            </p>
            <p className="text-[11px] text-gray-400 truncate">
              {application.topic?.instructor?.email || ''}
            </p>
          </div>
          <div className="bg-white px-4 py-3">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Semester</p>
            <p className="text-[13px] text-gray-900 font-medium">{application.period?.code || '—'}</p>
            <p className="text-[11px] text-gray-400">{application.period?.name || ''}</p>
          </div>
          <div className="bg-white px-4 py-3">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Credits</p>
            <p className="text-[13px] text-gray-900 font-medium tabular-nums">
              {application.creditsVerified ?? application.creditsClaimed ?? '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Go to Pre-Thesis CTA for verified applications */}
      {application.status === 'VERIFIED' && application.preThesis?.id && (
        <div className="bg-white rounded-lg shadow-sm border-l-4 border-l-[#7C2946]">
          <div className="px-6 py-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900">Your pre-thesis workspace is ready</p>
              <p className="text-xs text-gray-500 mt-0.5">Submit deliverables and track your progress</p>
            </div>
            <Link
              to="/student/my-pre-thesis"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#7C2946] text-white text-sm font-medium rounded-lg hover:bg-[#631d38] transition-colors"
            >
              Go to Pre-Thesis
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      )}

      {/* Topic Description */}
      {application.topic?.description && (
        <div className="bg-white rounded-lg shadow-sm">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Topic Description</h2>
          </div>
          <div className="px-6 py-4">
            <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
              {application.topic.description}
            </p>
          </div>
        </div>
      )}

      {/* Motivation Letter */}
      {application.motivationLetter && (
        <div className="bg-white rounded-lg shadow-sm">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Your Motivation Letter</h2>
          </div>
          <div className="px-6 py-4">
            <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
              {application.motivationLetter}
            </p>
          </div>
        </div>
      )}

      {/* Instructor Feedback */}
      {application.instructorComment && (
        <div className="bg-white rounded-lg shadow-sm">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Instructor Feedback</h2>
          </div>
          <div className="px-6 py-4">
            <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
              {application.instructorComment}
            </p>
            {application.reviewedAt && (
              <p className="text-xs text-gray-400 mt-3">
                Reviewed on {new Date(application.reviewedAt).toLocaleDateString()}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Admin Comment */}
      {application.adminComment && (
        <div className="bg-white rounded-lg shadow-sm">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Admin Notes</h2>
          </div>
          <div className="px-6 py-4">
            <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
              {application.adminComment}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
