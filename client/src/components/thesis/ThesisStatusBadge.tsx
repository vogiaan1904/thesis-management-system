import { ThesisStatus } from '../../types';

interface ThesisStatusBadgeProps {
  status: ThesisStatus;
  size?: 'sm' | 'md';
}

const statusConfig: Record<ThesisStatus, { label: string; className: string }> = {
  IN_PROGRESS: {
    label: 'In Progress',
    className: 'bg-yellow-100 text-yellow-800',
  },
  SUBMITTED: {
    label: 'Submitted',
    className: 'bg-blue-100 text-blue-800',
  },
  PHASE1_GRADING: {
    label: 'Phase 1 Grading',
    className: 'bg-purple-100 text-purple-800',
  },
  ELIGIBLE_FOR_DEFENSE: {
    label: 'Eligible for Defense',
    className: 'bg-green-100 text-green-800',
  },
  NOT_ELIGIBLE: {
    label: 'Not Eligible',
    className: 'bg-red-100 text-red-800',
  },
  DEFENSE_SCHEDULED: {
    label: 'Defense Scheduled',
    className: 'bg-indigo-100 text-indigo-800',
  },
  COMPLETED: {
    label: 'Completed',
    className: 'bg-green-100 text-green-800',
  },
  FAILED: {
    label: 'Failed',
    className: 'bg-red-100 text-red-800',
  },
  DROPPED: {
    label: 'Dropped',
    className: 'bg-gray-100 text-gray-800',
  },
};

export function getThesisStatusLabel(status: ThesisStatus): string {
  return statusConfig[status]?.label || status;
}

export function getThesisStatusColor(status: ThesisStatus): string {
  return statusConfig[status]?.className || 'bg-gray-100 text-gray-800';
}

export default function ThesisStatusBadge({ status, size = 'md' }: ThesisStatusBadgeProps) {
  const config = statusConfig[status] || { label: status, className: 'bg-gray-100 text-gray-800' };

  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs';

  return (
    <span className={`inline-flex items-center rounded-md font-medium ${config.className} ${sizeClasses}`}>
      {config.label}
    </span>
  );
}
