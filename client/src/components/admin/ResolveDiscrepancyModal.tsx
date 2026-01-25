import React, { useState } from 'react';
import { X, CheckCircle } from 'lucide-react';
import type { VerificationDiscrepancy } from '../../types/enrollment';
import { getDiscrepancyTypeBadge, getCourseTypeBadge } from '../../utils/badges';
import Button from '../common/Button';

interface ResolveDiscrepancyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onResolve: (resolution: string) => void;
  discrepancy: VerificationDiscrepancy;
  isLoading?: boolean;
}

/**
 * Resolve Discrepancy Modal Component
 * Modal for entering resolution notes when resolving a discrepancy
 */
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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-screen items-center justify-center p-4">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-black bg-opacity-30 transition-opacity"
          onClick={handleClose}
        />

        {/* Modal */}
        <div className="relative bg-white rounded-lg shadow-xl max-w-2xl w-full p-6">
          {/* Header */}
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-5 w-5 text-green-600" strokeWidth={1.5} />
              <h3 className="text-lg font-semibold text-gray-900">Resolve Discrepancy</h3>
            </div>
            <button
              onClick={handleClose}
              disabled={isLoading}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="h-5 w-5" strokeWidth={1.5} />
            </button>
          </div>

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
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent"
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
            <div className="flex justify-end space-x-3">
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
        </div>
      </div>
    </div>
  );
}
