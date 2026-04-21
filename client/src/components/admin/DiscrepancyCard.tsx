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
        <div className="flex items-center gap-4">
          {/* Student info */}
          <div className="w-[160px] shrink-0">
            <p className="text-sm font-medium text-gray-900">{discrepancy.studentId}</p>
            <p className="text-xs text-gray-500 mt-0.5 truncate">{discrepancy.studentName}</p>
          </div>

          {/* Badges */}
          <div className="flex items-center gap-2 shrink-0">
            {getDiscrepancyTypeBadge(discrepancy.discrepancyType)}
            {!isPending && getDiscrepancyStatusBadge(discrepancy.status)}
          </div>

          {/* Resolution note */}
          {discrepancy.status === 'RESOLVED' && discrepancy.resolution && (
            <p className="text-xs text-gray-500 truncate flex-1 min-w-0" title={discrepancy.resolution}>
              {discrepancy.resolution}
            </p>
          )}
          {!(discrepancy.status === 'RESOLVED' && discrepancy.resolution) && (
            <div className="flex-1" />
          )}

          {/* Date */}
          <span className="text-xs text-gray-400 tabular-nums shrink-0 hidden md:block">
            {new Date(discrepancy.createdAt).toLocaleDateString('en-GB', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            })}
          </span>

          {/* Actions */}
          {isPending ? (
            <div className="flex items-center gap-2 shrink-0">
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
          ) : discrepancy.status === 'RESOLVED' && discrepancy.resolvedBy ? (
            <span className="text-xs text-gray-400 shrink-0">by {discrepancy.resolvedBy}</span>
          ) : null}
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
