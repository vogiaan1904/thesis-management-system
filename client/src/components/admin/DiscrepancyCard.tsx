import React, { useState } from 'react';
import { AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import type { VerificationDiscrepancy } from '../../types/enrollment';
import { getCourseTypeBadge, getDiscrepancyTypeBadge } from '../../utils/badges';
import Button from '../common/Button';
import ResolveDiscrepancyModal from './ResolveDiscrepancyModal';

interface DiscrepancyCardProps {
  discrepancy: VerificationDiscrepancy;
  onResolve: (id: string, resolution: string) => void;
  onIgnore: (id: string) => void;
  isResolving?: boolean;
  isIgnoring?: boolean;
}

/**
 * Discrepancy Card Component
 * Display verification discrepancy with actions to resolve or ignore
 */
export default function DiscrepancyCard({
  discrepancy,
  onResolve,
  onIgnore,
  isResolving = false,
  isIgnoring = false,
}: DiscrepancyCardProps) {
  const [isResolveModalOpen, setIsResolveModalOpen] = useState(false);

  const getExplanationText = () => {
    if (discrepancy.discrepancyType === 'STUDENT_IN_EDUSOFT_NOT_TMS') {
      return 'This student is enrolled in EDUSoft but has no registration in the Thesis Management System.';
    }
    return 'This student has a registration in the Thesis Management System but is not enrolled in EDUSoft.';
  };

  const getIcon = () => {
    if (discrepancy.status === 'RESOLVED') {
      return <CheckCircle className="h-5 w-5 text-green-600" strokeWidth={1.5} />;
    }
    if (discrepancy.status === 'IGNORED') {
      return <XCircle className="h-5 w-5 text-gray-600" strokeWidth={1.5} />;
    }
    return <AlertTriangle className="h-5 w-5 text-amber-600" strokeWidth={1.5} />;
  };

  const isPending = discrepancy.status === 'PENDING';

  return (
    <>
      <div className="bg-white rounded-lg border border-gray-200 border-l-4 border-l-[#7C2946] p-6 hover:shadow-md transition-shadow">
        <div className="flex items-start justify-between">
          <div className="flex items-start space-x-3">
            {getIcon()}
            <div className="flex-1">
              <div className="flex items-center space-x-2 mb-2">
                {getDiscrepancyTypeBadge(discrepancy.discrepancyType)}
                {getCourseTypeBadge(discrepancy.courseType)}
              </div>

              <div className="space-y-1 mb-3">
                <div className="text-sm text-gray-900">
                  <span className="font-medium">Student ID:</span> {discrepancy.studentId}
                </div>
                <div className="text-sm text-gray-900">
                  <span className="font-medium">Name:</span> {discrepancy.studentName}
                </div>
              </div>

              <p className="text-sm text-gray-600 mb-3">{getExplanationText()}</p>

              {discrepancy.status === 'RESOLVED' && discrepancy.resolution && (
                <div className="bg-green-50 border border-green-200 rounded-md p-3 mt-3">
                  <div className="text-xs font-medium text-green-800 mb-1">Resolution</div>
                  <div className="text-sm text-green-700">{discrepancy.resolution}</div>
                  {discrepancy.resolvedBy && (
                    <div className="text-xs text-green-600 mt-1">
                      Resolved by {discrepancy.resolvedBy}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {isPending && (
            <div className="flex items-center space-x-2 ml-4">
              <Button
                variant="outline"
                onClick={() => setIsResolveModalOpen(true)}
                disabled={isResolving}
              >
                Resolve
              </Button>
              <Button
                variant="outline"
                onClick={() => onIgnore(discrepancy.id)}
                disabled={isIgnoring}
              >
                Ignore
              </Button>
            </div>
          )}
        </div>

        <div className="mt-3 pt-3 border-t border-gray-100">
          <div className="text-xs text-gray-500">
            Created {new Date(discrepancy.createdAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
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
