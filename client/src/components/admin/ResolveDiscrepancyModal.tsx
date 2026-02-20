import React, { useState } from 'react';
import type { VerificationDiscrepancy } from '../../types/enrollment';
import { getDiscrepancyTypeBadge, getCourseTypeBadge } from '../../utils/badges';
import Modal from '../common/Modal';
import Button from '../common/Button';

interface ResolveDiscrepancyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onResolve: (resolution: string) => void;
  discrepancy: VerificationDiscrepancy;
  isLoading?: boolean;
}

export default function ResolveDiscrepancyModal({
  isOpen,
  onClose,
  onResolve,
  discrepancy,
  isLoading = false,
}: ResolveDiscrepancyModalProps) {
  const [resolution, setResolution] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (resolution.trim()) {
      onResolve(resolution.trim());
      setResolution('');
    }
  };

  const handleClose = () => {
    if (!isLoading) {
      setResolution('');
      onClose();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Resolve Discrepancy" size="2xl">
      {/* Discrepancy Info */}
      <div className="bg-gray-50 rounded-lg p-4 mb-4">
        <div className="flex items-center space-x-2 mb-3">
          {getDiscrepancyTypeBadge(discrepancy.discrepancyType)}
          {getCourseTypeBadge(discrepancy.courseType)}
        </div>
        <div className="space-y-1">
          <div className="text-sm text-gray-900">
            <span className="font-medium">Student ID:</span> {discrepancy.studentId}
          </div>
          <div className="text-sm text-gray-900">
            <span className="font-medium">Name:</span> {discrepancy.studentName}
          </div>
        </div>
      </div>

      {/* Resolution Form */}
      <form onSubmit={handleSubmit}>
        <div className="mb-4">
          <label htmlFor="resolution" className="block text-sm font-medium text-gray-700 mb-2">
            Resolution Notes <span className="text-red-500">*</span>
          </label>
          <textarea
            id="resolution"
            value={resolution}
            onChange={(e) => setResolution(e.target.value)}
            rows={4}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
            placeholder="Explain how this discrepancy was resolved..."
            required
            disabled={isLoading}
          />
          <p className="mt-1 text-xs text-gray-500">
            Describe the action taken to resolve this discrepancy (e.g., "Student was manually
            enrolled in TMS", "Student dropped the course in EDUSoft").
          </p>
        </div>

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
          <Button type="submit" disabled={!resolution.trim() || isLoading}>
            {isLoading ? 'Resolving...' : 'Mark as Resolved'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
