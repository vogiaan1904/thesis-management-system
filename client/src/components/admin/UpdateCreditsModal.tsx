import React, { useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { useUpdateEnrollmentCredits } from '../../hooks/useCourseEnrollments';
import type { CourseEnrollment } from '../../types/enrollment';

interface UpdateCreditsModalProps {
  enrollment: CourseEnrollment;
  isOpen: boolean;
  onClose: () => void;
}

export default function UpdateCreditsModal({
  enrollment,
  isOpen,
  onClose,
}: UpdateCreditsModalProps) {
  const [credits, setCredits] = useState<string>(
    enrollment.credits !== null ? String(enrollment.credits) : '',
  );
  const { mutate: updateCredits, isPending } = useUpdateEnrollmentCredits();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseInt(credits, 10);
    if (isNaN(value) || value < 0) return;

    updateCredits(
      { enrollmentId: enrollment.id, credits: value },
      { onSuccess: onClose },
    );
  };

  const isValid = credits !== '' && !isNaN(parseInt(credits, 10)) && parseInt(credits, 10) >= 0;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Update Credits" size="sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="bg-gray-50 rounded-md px-4 py-3 space-y-1">
          <p className="text-sm font-medium text-gray-900">{enrollment.studentId}</p>
          <p className="text-sm text-gray-600">{enrollment.studentName || '—'}</p>
        </div>

        <p className="text-sm text-gray-600">
          Enter the verified credit count from EDUSoft. The system will re-run credit
          validation and update the linked application or enrollment status automatically.
        </p>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Credits
          </label>
          <input
            type="number"
            min="0"
            value={credits}
            onChange={(e) => setCredits(e.target.value)}
            placeholder="e.g. 105"
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
            autoFocus
          />
        </div>

        <div className="flex justify-end space-x-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={isPending}
            disabled={!isValid || isPending}
          >
            Save & Re-verify
          </Button>
        </div>
      </form>
    </Modal>
  );
}
