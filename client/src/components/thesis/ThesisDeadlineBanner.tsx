import { AlertTriangle, Clock, CheckCircle } from 'lucide-react';
import { ThesisStatus } from '../../types';

interface ThesisDeadlineBannerProps {
  submissionDeadline?: string | Date | null;
  currentStatus: ThesisStatus;
}

function getDaysRemaining(deadline: Date): number {
  const now = new Date();
  const diff = deadline.getTime() - now.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function formatDeadline(deadline: Date): string {
  return deadline.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export default function ThesisDeadlineBanner({
  submissionDeadline,
  currentStatus,
}: ThesisDeadlineBannerProps) {
  // Show completed banner
  if (currentStatus === 'COMPLETED') {
    return (
      <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-3 flex items-center space-x-3">
        <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0" />
        <div>
          <p className="text-green-800 font-medium">Thesis Completed</p>
          <p className="text-green-600 text-sm">
            Congratulations! Your thesis has been marked as completed.
          </p>
        </div>
      </div>
    );
  }

  // No deadline set or thesis not in progress
  if (!submissionDeadline) return null;

  const deadline = new Date(submissionDeadline);
  const daysRemaining = getDaysRemaining(deadline);
  const isPastDue = daysRemaining < 0;
  const isUrgent = daysRemaining <= 7 && daysRemaining > 0;

  // Banner styling based on urgency
  let bannerClass = 'bg-blue-50 border-blue-200';
  let iconClass = 'text-blue-600';
  let textClass = 'text-blue-800';
  let subTextClass = 'text-blue-600';
  let Icon = Clock;

  if (isPastDue) {
    bannerClass = 'bg-red-50 border-red-200';
    iconClass = 'text-red-600';
    textClass = 'text-red-800';
    subTextClass = 'text-red-600';
    Icon = AlertTriangle;
  } else if (isUrgent) {
    bannerClass = 'bg-yellow-50 border-yellow-200';
    iconClass = 'text-yellow-600';
    textClass = 'text-yellow-800';
    subTextClass = 'text-yellow-600';
    Icon = AlertTriangle;
  }

  return (
    <div className={`${bannerClass} border rounded-lg px-4 py-3 flex items-center space-x-3`}>
      <Icon className={`h-5 w-5 ${iconClass} flex-shrink-0`} />
      <div className="flex-1">
        <p className={`${textClass} font-medium`}>
          {isPastDue
            ? 'Submission deadline has passed!'
            : `Submission deadline: ${formatDeadline(deadline)}`}
        </p>
        <p className={`${subTextClass} text-sm`}>
          {isPastDue
            ? `The deadline was ${Math.abs(daysRemaining)} day(s) ago. Please contact your instructor.`
            : daysRemaining === 0
            ? 'Deadline is today!'
            : daysRemaining === 1
            ? '1 day remaining'
            : `${daysRemaining} days remaining`}
        </p>
      </div>
    </div>
  );
}
