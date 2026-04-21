import { Thesis } from '../../types';
import { CheckCircle, Clock, AlertCircle, ChevronRight } from 'lucide-react';
import ThesisStatusBadge from '../thesis/ThesisStatusBadge';
import { formatDistanceToNow } from 'date-fns';

interface InstructorThesisCardProps {
  thesis: Thesis;
  signatureStatus?: {
    student1Signed: boolean;
    student2Signed: boolean;
    instructorSigned: boolean;
    student1SignedAt?: Date | string | null;
    student2SignedAt?: Date | string | null;
    instructorSignedAt?: Date | string | null;
    hasSecondStudent: boolean;
    allSigned: boolean;
  };
  submissionDeadline?: Date | string | null;
  onClick: () => void;
}

export default function InstructorThesisCard({
  thesis,
  signatureStatus,
  submissionDeadline,
  onClick,
}: InstructorThesisCardProps) {
  const submissions = thesis.submissions || [];
  const reportSubmissions = submissions.filter(s => s.type === 'REPORT');
  const hasSubmissions = reportSubmissions.length > 0;

  const getDeadlineStatus = (deadline?: Date | string | null, hasSubmitted?: boolean) => {
    if (!deadline) return null;
    if (hasSubmitted) return 'submitted';
    const now = new Date();
    const deadlineDate = new Date(deadline);
    if (now > deadlineDate) return 'overdue';
    const daysLeft = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (daysLeft <= 3) return 'urgent';
    return 'pending';
  };

  const deadlineStatus = getDeadlineStatus(submissionDeadline, hasSubmissions);

  return (
    <div
      onClick={onClick}
      className="bg-white rounded-lg shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer p-4 flex items-center gap-4"
    >
      <div className="flex-1 min-w-0">
        {/* Title */}
        <h3 className="text-sm font-semibold text-gray-900 truncate">
          {thesis.thesisTitle || thesis.registration?.topic?.title || 'Untitled'}
        </h3>

        {/* Students */}
        <p className="text-xs text-gray-500 mt-1 truncate">
          {thesis.student1UserId}
          <span className="mx-1.5">·</span>
          {thesis.student1Name}
          {thesis.student2Id && (
            <>
              <span className="mx-1.5">·</span>
              {thesis.student2UserId}
              <span className="mx-1">·</span>
              {thesis.student2Name}
            </>
          )}
        </p>

        {/* Deadline + Signatures compact row */}
        <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-500">
          <div className="flex items-center gap-1">
            {deadlineStatus === 'submitted' ? (
              <CheckCircle className="h-3 w-3 text-green-600" strokeWidth={1.5} />
            ) : deadlineStatus === 'overdue' ? (
              <AlertCircle className="h-3 w-3 text-red-600" strokeWidth={1.5} />
            ) : deadlineStatus === 'urgent' ? (
              <Clock className="h-3 w-3 text-amber-600" strokeWidth={1.5} />
            ) : (
              <Clock className="h-3 w-3 text-gray-400" strokeWidth={1.5} />
            )}
            <span className={
              deadlineStatus === 'submitted' ? 'text-green-700' :
              deadlineStatus === 'overdue' ? 'text-red-700' :
              deadlineStatus === 'urgent' ? 'text-amber-700' :
              'text-gray-500'
            }>
              {hasSubmissions ? `${reportSubmissions.length} submitted` : submissionDeadline ? formatDistanceToNow(new Date(submissionDeadline), { addSuffix: true }) : 'No deadline'}
            </span>
          </div>

          <span className="text-gray-300">·</span>

          <div className="flex items-center gap-1">
            {signatureStatus?.allSigned ? (
              <CheckCircle className="h-3 w-3 text-green-600" strokeWidth={1.5} />
            ) : !signatureStatus?.instructorSigned ? (
              <AlertCircle className="h-3 w-3 text-amber-600" strokeWidth={1.5} />
            ) : (
              <Clock className="h-3 w-3 text-gray-400" strokeWidth={1.5} />
            )}
            <span className={signatureStatus?.allSigned ? 'text-green-700' : !signatureStatus?.instructorSigned ? 'text-amber-700' : 'text-gray-500'}>
              {signatureStatus?.allSigned ? 'All signed' : !signatureStatus?.instructorSigned ? 'Needs signature' : 'Awaiting students'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-shrink-0">
        <ThesisStatusBadge status={thesis.status} size="sm" />
        <ChevronRight className="h-4 w-4 text-gray-300" strokeWidth={1.5} />
      </div>
    </div>
  );
}
