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
  COMPLETED: {
    label: 'Completed',
    className: 'bg-green-100 text-green-800',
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

  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm';

  return (
    <span className={`inline-flex items-center rounded-full font-medium ${config.className} ${sizeClasses}`}>
      {config.label}
    </span>
  );
}

