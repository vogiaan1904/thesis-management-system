import { useState } from 'react';
import type { VerificationDiscrepancy } from '../../types/enrollment';
import { getDiscrepancyTypeBadge, getDiscrepancyStatusBadge } from '../../utils/badges';
import Button from '../common/Button';
import ResolveDiscrepancyModal from './ResolveDiscrepancyModal';

interface DiscrepancyCardProps {
  discrepancy: VerificationDiscrepancy;
  onResolve: (id: string, resolution: string) => void;
  onIgnore: (id: string) => void;
  isResolving?: boolean;
  isIgnoring?: boolean;
}

export default function DiscrepancyCard({
  discrepancy,
  onResolve,
  onIgnore,
  isResolving = false,
  isIgnoring = false,
}: DiscrepancyCardProps) {
  const [isResolveModalOpen, setIsResolveModalOpen] = useState(false);

  const isPending = discrepancy.status === 'PENDING';

  return (
    <>
      <div className="bg-white rounded-lg shadow-sm px-4 py-3 hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between gap-4">
          {/* Student info + badges */}
          <div className="flex items-center gap-4 min-w-0 flex-1">
            <div className="min-w-[120px]">
              <p className="text-sm font-medium text-gray-900">{discrepancy.studentId}</p>
              <p className="text-xs text-gray-500 mt-0.5 truncate">{discrepancy.studentName}</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {getDiscrepancyTypeBadge(discrepancy.discrepancyType)}
              {!isPending && getDiscrepancyStatusBadge(discrepancy.status)}
            </div>
            {discrepancy.status === 'RESOLVED' && discrepancy.resolution && (
              <p className="text-xs text-gray-500 truncate hidden lg:block max-w-[280px]" title={discrepancy.resolution}>
                {discrepancy.resolution}
              </p>
            )}
          </div>

          {/* Date + actions */}
          <div className="flex items-center gap-3 flex-shrink-0">
            <span className="text-xs text-gray-400 tabular-nums hidden md:block">
              {new Date(discrepancy.createdAt).toLocaleDateString('en-GB', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
              })}
            </span>
            {isPending && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsResolveModalOpen(true)}
                  disabled={isResolving}
                >
                  Resolve
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onIgnore(discrepancy.id)}
                  disabled={isIgnoring}
                >
                  Ignore
                </Button>
              </div>
            )}
            {discrepancy.status === 'RESOLVED' && discrepancy.resolvedBy && (
              <span className="text-xs text-gray-400">by {discrepancy.resolvedBy}</span>
            )}
          </div>
        </div>
      </div>

      <ResolveDiscrepancyModal
        isOpen={isResolveModalOpen}
        onClose={() => setIsResolveModalOpen(false)}
        onResolve={(resolution) => {
          onResolve(discrepancy.id, resolution);
          setIsResolveModalOpen(false);
        }}
        discrepancy={discrepancy}
        isLoading={isResolving}
      />
    </>
  );
}
