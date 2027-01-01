import React, { useState, useEffect } from 'react';
import { AlertTriangle, Shield, Clock, Trash2, CheckCircle } from 'lucide-react';
import type { VerificationDiscrepancy, DiscrepancyAction } from '../../types/enrollment';
import { getDiscrepancyTypeBadge, getCourseTypeBadge } from '../../utils/badges';
import Modal from '../common/Modal';
import Button from '../common/Button';

interface ActionOption {
  value: DiscrepancyAction;
  label: string;
  description: string;
  consequence: string;
  icon: React.ReactNode;
  variant: 'default' | 'warning' | 'info';
}

const TYPE_B_ACTIONS: ActionOption[] = [
  {
    value: 'REMOVE_APPLICATION',
    label: 'Remove Application',
    description: 'Revoke the student\'s application/enrollment.',
    consequence: 'The linked application will be set to ADMIN_REVOKED. For a pre-thesis, the topic slot will be freed. A thesis still in progress will be marked as Dropped, which cannot be undone. Student and instructor will be notified.',
    icon: <Trash2 className="h-4 w-4" strokeWidth={1.5} />,
    variant: 'warning',
  },
  {
    value: 'GRANT_EXEMPTION',
    label: 'Grant Exemption',
    description: 'Allow the student to proceed without EDUSoft enrollment.',
    consequence: 'The application status will revert to INSTRUCTOR_ACCEPTED (pre-thesis) or PENDING_VERIFICATION (thesis). It will be re-verified on next Excel upload.',
    icon: <Shield className="h-4 w-4" strokeWidth={1.5} />,
    variant: 'info',
  },
  {
    value: 'AWAITING_STUDENT',
    label: 'Awaiting Student',
    description: 'You have contacted the student. Waiting for them to register in EDUSoft.',
    consequence: 'The discrepancy will stay PENDING. The application remains NOT_ENROLLED_EDUSOFT. Your note will be saved.',
    icon: <Clock className="h-4 w-4" strokeWidth={1.5} />,
    variant: 'default',
  },
];

const TYPE_A_ACTIONS: ActionOption[] = [
  {
    value: 'RESOLVE',
    label: 'Resolve',
    description: 'Mark this discrepancy as resolved with a note.',
    consequence: 'The discrepancy will be marked as RESOLVED. No other records are affected.',
    icon: <CheckCircle className="h-4 w-4" strokeWidth={1.5} />,
    variant: 'default',
  },
];

interface DiscrepancyActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (action: DiscrepancyAction, resolution: string) => void;
  discrepancy: VerificationDiscrepancy;
  preselectedAction?: DiscrepancyAction;
  isLoading?: boolean;
}

export default function DiscrepancyActionModal({
  isOpen,
  onClose,
  onSubmit,
  discrepancy,
  preselectedAction,
  isLoading = false,
}: DiscrepancyActionModalProps) {
  const isTypeB = discrepancy.discrepancyType === 'STUDENT_IN_TMS_NOT_EDUSOFT';
  const actions = isTypeB ? TYPE_B_ACTIONS : TYPE_A_ACTIONS;

  const [selectedAction, setSelectedAction] = useState<DiscrepancyAction | null>(
    preselectedAction ?? null,
  );
  const [resolution, setResolution] = useState('');

  // Reset when modal opens with new discrepancy
  useEffect(() => {
    setSelectedAction(preselectedAction ?? null);
    setResolution('');
  }, [discrepancy.id, preselectedAction]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedAction && resolution.trim()) {
      onSubmit(selectedAction, resolution.trim());
    }
  };

  const handleClose = () => {
    if (!isLoading) {
      setResolution('');
      setSelectedAction(null);
      onClose();
    }
  };

  const currentAction = actions.find((a) => a.value === selectedAction);

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Take Action on Discrepancy" size="2xl">
      {/* Discrepancy Info */}
      <div className="bg-gray-50 rounded-lg p-4 mb-4">
        <div className="flex items-center space-x-2 mb-3">
          {getDiscrepancyTypeBadge(discrepancy.discrepancyType)}
          {getCourseTypeBadge(discrepancy.courseType)}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="text-sm text-gray-900">
            <span className="font-medium">Student ID:</span> {discrepancy.studentId}
          </div>
          <div className="text-sm text-gray-900">
            <span className="font-medium">Name:</span> {discrepancy.studentName}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Action Selection */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Select Action
          </label>
          <div className="space-y-2">
            {actions.map((action) => {
              const isSelected = selectedAction === action.value;
              return (
                <button
                  key={action.value}
                  type="button"
                  onClick={() => setSelectedAction(action.value)}
                  className={`w-full text-left p-3 rounded-lg border-2 transition-all ${
                    isSelected
                      ? 'border-[#7C2946] bg-[#7C2946]/5'
                      : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className={isSelected ? 'text-[#7C2946]' : 'text-gray-500'}>
                      {action.icon}
                    </span>
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {action.label}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {action.description}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Consequence Warning */}
        {currentAction && (
          <div className={`mb-4 p-3 rounded-lg text-xs ${
            currentAction.variant === 'warning'
              ? 'bg-amber-50 text-amber-800 border border-amber-200'
              : currentAction.variant === 'info'
                ? 'bg-blue-50 text-blue-800 border border-blue-200'
                : 'bg-gray-50 text-gray-700 border border-gray-200'
          }`}>
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" strokeWidth={1.5} />
              <div>
                <span className="font-medium">Consequence: </span>
                {currentAction.consequence}
              </div>
            </div>
          </div>
        )}

        {/* Resolution Notes */}
        {selectedAction && (
          <div className="mb-4">
            <label htmlFor="resolution" className="block text-sm font-medium text-gray-700 mb-2">
              {selectedAction === 'AWAITING_STUDENT' ? 'Note' : 'Resolution Notes'}
              <span className="text-red-500 ml-0.5">*</span>
            </label>
            <textarea
              id="resolution"
              value={resolution}
              onChange={(e) => setResolution(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              placeholder={
                selectedAction === 'REMOVE_APPLICATION'
                  ? 'e.g., Student confirmed they will not take the course...'
                  : selectedAction === 'GRANT_EXEMPTION'
                    ? 'e.g., Late EDUSoft registration, confirmed with registrar...'
                    : selectedAction === 'AWAITING_STUDENT'
                      ? 'e.g., Contacted student via email on 2024-01-15...'
                      : 'Explain how this discrepancy was resolved...'
              }
              required
              disabled={isLoading}
              autoFocus
            />
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={!selectedAction || !resolution.trim() || isLoading}
            isLoading={isLoading}
          >
            {selectedAction === 'REMOVE_APPLICATION'
              ? 'Remove Application'
              : selectedAction === 'GRANT_EXEMPTION'
                ? 'Grant Exemption'
                : selectedAction === 'AWAITING_STUDENT'
                  ? 'Save Note'
                  : 'Mark as Resolved'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
