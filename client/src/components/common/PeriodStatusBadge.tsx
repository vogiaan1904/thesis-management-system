import { PeriodStatus } from '../../types';
import { getPeriodStatusLabel, getPeriodStatusDot } from '../../contexts/PeriodContext';

interface PeriodStatusBadgeProps {
  status: PeriodStatus;
  /** sm = text-xs (default, list/navbar); md = text-sm (transition modal) */
  size?: 'sm' | 'md';
  className?: string;
}

export default function PeriodStatusBadge({
  status,
  size = 'sm',
  className = '',
}: PeriodStatusBadgeProps) {
  const sizeClasses = size === 'md' ? 'text-sm px-4 py-1.5' : 'text-xs px-2 py-0.5';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md font-medium bg-gray-100 text-gray-700 ${sizeClasses} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${getPeriodStatusDot(status)}`} />
      {getPeriodStatusLabel(status)}
    </span>
  );
}
