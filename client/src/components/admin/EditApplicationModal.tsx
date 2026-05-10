import { useState, useEffect } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { useAdminUpdateApplication } from '../../hooks/useAdminApplications';
import type { ThesisApplication } from '../../types';

interface EditApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  application: ThesisApplication;
}

export default function EditApplicationModal({
  isOpen,
  onClose,
  application,
}: EditApplicationModalProps) {
  const updateMutation = useAdminUpdateApplication();

  const [motivationLetter, setMotivationLetter] = useState('');
  const [adminComment, setAdminComment] = useState('');
  const [creditsClaimed, setCreditsClaimed] = useState('');

  useEffect(() => {
    if (isOpen) {
      setMotivationLetter(application.motivationLetter ?? '');
      setAdminComment(application.adminComment ?? '');
      setCreditsClaimed(
        application.creditsClaimed != null ? String(application.creditsClaimed) : ''
      );
    }
  }, [isOpen, application]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const data: {
      motivationLetter?: string;
      adminComment?: string;
      creditsClaimed?: number;
    } = {};

    if (motivationLetter.trim() !== (application.motivationLetter ?? ''))
      data.motivationLetter = motivationLetter.trim();
    if (adminComment.trim() !== (application.adminComment ?? ''))
      data.adminComment = adminComment.trim();
    const creditsNum = creditsClaimed !== '' ? parseInt(creditsClaimed, 10) : undefined;
    if (creditsNum !== application.creditsClaimed)
      data.creditsClaimed = creditsNum;

    if (Object.keys(data).length === 0) {
      onClose();
      return;
    }

    await updateMutation.mutateAsync({ id: application.id, data });
    onClose();
  };

  const textareaClass =
    'w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] resize-none';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Application" size="lg">
      <div className="mb-4 pb-3 border-b border-gray-100">
        <p className="text-sm font-medium text-gray-900">{application.student?.fullName}</p>
        <p className="text-xs text-gray-500">{application.student?.userId}</p>
        {application.topic?.title && (
          <p className="text-xs text-gray-500 mt-0.5 truncate">{application.topic.title}</p>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Motivation Letter
          </label>
          <textarea
            value={motivationLetter}
            onChange={(e) => setMotivationLetter(e.target.value)}
            rows={5}
            className={textareaClass}
            placeholder="Student's motivation letter..."
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Admin Comment
          </label>
          <textarea
            value={adminComment}
            onChange={(e) => setAdminComment(e.target.value)}
            rows={3}
            className={textareaClass}
            placeholder="Internal admin notes..."
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Credits Claimed
          </label>
          <input
            type="number"
            min={0}
            value={creditsClaimed}
            onChange={(e) => setCreditsClaimed(e.target.value)}
            placeholder="e.g., 105"
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" isLoading={updateMutation.isPending}>
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
