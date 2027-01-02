import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useUpdateApplicationStatus } from '../../hooks/useApplications';
import { ThesisApplication } from '../../types';
import { sanitizeErrorMessage } from '../../utils/formatNotification';
import Modal from '../common/Modal';
import Button from '../common/Button';
import StatusBadge from '../common/StatusBadge';
import { AlertCircle, CheckCircle, XCircle } from 'lucide-react';

interface ApplicationReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  application: ThesisApplication;
}

export default function ApplicationReviewModal({
  isOpen,
  onClose,
  application,
}: ApplicationReviewModalProps) {
  const isPending = application.status === 'PENDING_INSTRUCTOR_REVIEW';
  const [notes, setNotes] = useState('');
  const updateStatus = useUpdateApplicationStatus();
  const loading = updateStatus.isPending;
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<'accepted' | 'denied' | null>(null);

  const handleDecision = async (decision: 'accept' | 'deny') => {
    setError('');

    try {
      const status =
        decision === 'accept' ? 'INSTRUCTOR_ACCEPTED' : 'INSTRUCTOR_DENIED';
      await updateStatus.mutateAsync({
        applicationId: application.id,
        status,
        comment: notes,
      });
      setSuccess(decision === 'accept' ? 'accepted' : 'denied');
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (err) {
      // The server's reason, not Axios's "Request failed with status code ..."
      const reason = isAxiosError<{ message?: string | string[] }>(err)
        ? err.response?.data?.message
        : undefined;
      setError(
        reason
          ? sanitizeErrorMessage([reason].flat().join(', '))
          : 'Failed to process decision. Please try again.'
      );
    }
  };

  if (success) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} title="Decision Recorded">
        <div className="text-center py-6 px-4">
          <div
            className={`w-14 h-14 ${
              success === 'accepted' ? 'bg-[#7C2946]/10' : 'bg-gray-100'
            } rounded-full flex items-center justify-center mx-auto mb-3`}
          >
            {success === 'accepted' ? (
              <CheckCircle className="w-7 h-7 text-[#7C2946]" strokeWidth={1.5} />
            ) : (
              <XCircle className="w-7 h-7 text-gray-500" strokeWidth={1.5} />
            )}
          </div>
          <h3 className="text-base font-semibold text-gray-900 mb-1.5">
            Application {success === 'accepted' ? 'Accepted' : 'Denied'}
          </h3>
          <p className="text-sm text-gray-500 max-w-sm mx-auto">
            {success === 'accepted'
              ? `${application.student?.fullName} has been accepted for the topic. A slot has been reserved.`
              : `${application.student?.fullName} has been notified of the denial.`}
          </p>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPending ? 'Review Application' : 'Application Details'}
      size="4xl"
    >
      <div className="space-y-5">
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start space-x-2">
            <AlertCircle className="h-4 w-4 text-red-600 flex-shrink-0 mt-0.5" strokeWidth={1.5} />
            <p className="text-red-800 text-sm">{error}</p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column — Student & Topic */}
          <div className="space-y-4">
            {/* Student Info */}
            <div>
              <h4 className="text-xs font-medium text-gray-500 mb-2.5">
                Student Information
              </h4>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-sm font-medium text-gray-900">{application.student?.fullName}</p>
                <div className="mt-2.5 space-y-1.5 text-sm">
                  <div className="flex">
                    <span className="text-gray-500 w-24 flex-shrink-0">Student ID</span>
                    <span className="font-medium text-gray-900">{application.student?.userId}</span>
                  </div>
                  {application.student?.program && (
                    <div className="flex">
                      <span className="text-gray-500 w-24 flex-shrink-0">Program</span>
                      <span className="font-medium text-gray-900">{application.student.program}</span>
                    </div>
                  )}
                  <div className="flex">
                    <span className="text-gray-500 w-24 flex-shrink-0">Email</span>
                    <a
                      href={`mailto:${application.student?.email}`}
                      className="font-medium text-[#7C2946] hover:text-[#631d38] hover:underline"
                    >
                      {application.student?.email}
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Topic */}
            <div>
              <h4 className="text-xs font-medium text-gray-500 mb-2.5">Topic</h4>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-sm font-medium text-gray-900 leading-snug">{application.topic?.title}</p>
                {application.topic?.topicCode && (
                  <p className="text-xs text-gray-500 mt-1.5">{application.topic.topicCode}</p>
                )}
              </div>
            </div>

            {/* Credits */}
            {(application.creditsClaimed != null || application.creditsVerified != null) && (
              <div>
                <h4 className="text-xs font-medium text-gray-500 mb-2.5">
                  Credit Information
                </h4>
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="space-y-1.5 text-sm">
                    {application.creditsClaimed != null && (
                      <div className="flex">
                        <span className="text-gray-500 w-24 flex-shrink-0">Claimed</span>
                        <span className="font-medium text-gray-900">{application.creditsClaimed}</span>
                      </div>
                    )}
                    {application.creditsVerified != null && (
                      <div className="flex">
                        <span className="text-gray-500 w-24 flex-shrink-0">Verified</span>
                        <span className="font-medium text-gray-900">{application.creditsVerified}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column — Status, Motivation, Feedback */}
          <div className="space-y-4">
            {/* Status (non-pending) */}
            {!isPending && (
              <div>
                <h4 className="text-xs font-medium text-gray-500 mb-2">Status</h4>
                <StatusBadge status={application.status} />
              </div>
            )}

            {/* Motivation Letter */}
            <div>
              <h4 className="text-xs font-medium text-gray-500 mb-2.5">
                Motivation Letter
              </h4>
              {application.motivationLetter ? (
                <div className="bg-gray-50 rounded-lg p-4 max-h-72 overflow-y-auto">
                  <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                    {application.motivationLetter}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-gray-400 italic">Not provided</p>
              )}
            </div>

            {/* Instructor Feedback (non-pending) */}
            {!isPending && application.instructorComment && (
              <div>
                <h4 className="text-xs font-medium text-gray-500 mb-2.5">
                  Instructor Feedback
                </h4>
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                    {application.instructorComment}
                  </p>
                </div>
              </div>
            )}

            {/* Admin Comment (non-pending) */}
            {!isPending && application.adminComment && (
              <div>
                <h4 className="text-xs font-medium text-gray-500 mb-2.5">
                  Admin Comment
                </h4>
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                    {application.adminComment}
                  </p>
                </div>
              </div>
            )}

            {/* Feedback textarea (pending) */}
            {isPending && (
              <div>
                <label
                  htmlFor="notes"
                  className="block text-xs font-medium text-gray-500 mb-2.5"
                >
                  Feedback for Student
                </label>
                <textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={5}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] transition-shadow text-sm resize-none"
                  placeholder="Provide feedback or comments for the student (optional)..."
                />
                <p className="text-xs text-gray-400 mt-1.5">
                  This feedback will be visible to the student along with your decision.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons (pending only) */}
        {isPending && (
          <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-100">
            <Button
              variant="outline"
              onClick={() => handleDecision('deny')}
              isLoading={loading && success === null}
              disabled={loading}
              className="border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-gray-400"
            >
              Deny Application
            </Button>
            <Button
              variant="primary"
              onClick={() => handleDecision('accept')}
              isLoading={loading && success === null}
              disabled={loading}
            >
              Accept Application
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
