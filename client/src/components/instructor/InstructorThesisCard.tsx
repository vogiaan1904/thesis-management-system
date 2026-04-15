import { Thesis } from '../../types';
import { CheckCircle, Clock, AlertCircle, ChevronRight } from 'lucide-react';
import ThesisStatusBadge from '../thesis/ThesisStatusBadge';
import { formatDistanceToNow } from 'date-fns';

interface InstructorThesisCardProps {
  thesis: Thesis;
  signatureStatus?: {
    studentSigned: boolean;
    instructorSigned: boolean;
    studentSignedAt?: Date | string | null;
    instructorSignedAt?: Date | string | null;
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

  const deadlineIcon = deadlineStatus === 'submitted' ? (
    <CheckCircle className="h-3 w-3 text-[#7C2946]" strokeWidth={1.5} />
  ) : deadlineStatus === 'overdue' ? (
    <AlertCircle className="h-3 w-3 text-red-600" strokeWidth={1.5} />
  ) : deadlineStatus === 'urgent' ? (
    <Clock className="h-3 w-3 text-amber-600" strokeWidth={1.5} />
  ) : (
    <Clock className="h-3 w-3 text-gray-400" strokeWidth={1.5} />
  );

  const deadlineColor =
    deadlineStatus === 'submitted' ? 'text-green-700' :
    deadlineStatus === 'overdue' ? 'text-red-700' :
    deadlineStatus === 'urgent' ? 'text-amber-700' :
    'text-gray-500';

  const deadlineText = hasSubmissions
    ? `${reportSubmissions.length} submitted`
    : submissionDeadline
      ? formatDistanceToNow(new Date(submissionDeadline), { addSuffix: true })
      : 'No deadline';

  const signatureIcon = signatureStatus?.allSigned ? (
    <CheckCircle className="h-3 w-3 text-[#7C2946]" strokeWidth={1.5} />
  ) : !signatureStatus?.instructorSigned ? (
    <AlertCircle className="h-3 w-3 text-amber-600" strokeWidth={1.5} />
  ) : (
    <Clock className="h-3 w-3 text-gray-400" strokeWidth={1.5} />
  );

  const signatureColor = signatureStatus?.allSigned ? 'text-green-700' : !signatureStatus?.instructorSigned ? 'text-amber-700' : 'text-gray-500';
  const signatureText = signatureStatus?.allSigned ? 'All signed' : !signatureStatus?.instructorSigned ? 'Needs signature' : 'Awaiting students';

  return (
    <div
      onClick={onClick}
      className="px-4 py-2.5 hover:bg-gray-50 transition-colors cursor-pointer flex items-center gap-4"
    >
      <div className="flex-1 min-w-0">
        <h3 className="text-sm font-semibold text-gray-900 truncate">
          {thesis.thesisTitle || thesis.registration?.topic?.title || 'Untitled'}
        </h3>

        <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500">
          <span className="font-medium text-gray-600">{thesis.studentUserId}</span>
          <span className="text-gray-300">·</span>
          <span className="truncate">{thesis.studentName}</span>
          <span className="text-gray-300">·</span>
          <span className="flex items-center gap-1 flex-shrink-0">
            {deadlineIcon}
            <span className={deadlineColor}>{deadlineText}</span>
          </span>
          <span className="text-gray-300">·</span>
          <span className="flex items-center gap-1 flex-shrink-0">
            {signatureIcon}
            <span className={signatureColor}>{signatureText}</span>
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-shrink-0">
        <ThesisStatusBadge status={thesis.status} size="sm" />
        <ChevronRight className="h-4 w-4 text-gray-300" strokeWidth={1.5} />
      </div>
    </div>
  );
}
