import { useState } from 'react';
import { applicationService } from '../../services/api';
import { ThesisApplication } from '../../types';
import Modal from '../common/Modal';
import Button from '../common/Button';
import StatusBadge from '../common/StatusBadge';
import { AlertCircle, Mail, CheckCircle, XCircle, User, BookOpen, FileText } from 'lucide-react';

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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<'accepted' | 'denied' | null>(null);

  const handleDecision = async (decision: 'accept' | 'deny') => {
    setError('');
    setLoading(true);

    try {
      const status =
        decision === 'accept' ? 'INSTRUCTOR_ACCEPTED' : 'INSTRUCTOR_DENIED';
      await applicationService.updateStatus(application.id, status, notes);
      setSuccess(decision === 'accept' ? 'accepted' : 'denied');
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to process decision'
      );
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} title="Decision Recorded">
        <div className="text-center py-8 px-4">
          <div
            className={`w-20 h-20 ${
              success === 'accepted' ? 'bg-[#7C2946]/10' : 'bg-gray-100'
            } rounded-full flex items-center justify-center mx-auto mb-4`}
          >
            {success === 'accepted' ? (
              <CheckCircle className="w-10 h-10 text-[#7C2946]" strokeWidth={1.5} />
            ) : (
              <XCircle className="w-10 h-10 text-gray-600" strokeWidth={1.5} />
            )}
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-3">
            Application {success === 'accepted' ? 'Accepted' : 'Denied'}
          </h3>
          <p className="text-gray-600 max-w-md mx-auto">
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
      <div className="space-y-6">
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start space-x-3">
            <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" strokeWidth={1.5} />
            <p className="text-red-800 text-sm">{error}</p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column - Student & Topic Information */}
          <div className="space-y-5">
            {/* Student Information */}
            <div>
              <div className="flex items-center space-x-2 mb-3">
                <User className="h-4 w-4 text-[#7C2946]" strokeWidth={1.5} />
                <h4 className="text-base font-semibold text-gray-900">
                  Student Information
                </h4>
              </div>
              <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                <div>
                  <p className="text-xs text-gray-600 mb-1">Full Name</p>
                  <p className="font-medium text-gray-900">{application.student?.fullName}</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Student ID</p>
                    <p className="text-sm font-medium text-gray-900">{application.student?.userId}</p>
                  </div>
                  {application.student?.program && (
                    <div>
                      <p className="text-xs text-gray-600 mb-1">Program</p>
                      <p className="text-sm font-medium text-gray-900">{application.student.program}</p>
                    </div>
                  )}
                </div>
                <div className="pt-2 border-t border-gray-200">
                  <p className="text-xs text-gray-600 mb-1.5">Email</p>
                  <a
                    href={`mailto:${application.student?.email}`}
                    className="text-sm font-medium text-[#7C2946] hover:text-[#631d38] hover:underline inline-flex items-center space-x-1.5"
                  >
                    <Mail className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>{application.student?.email}</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Topic Information */}
            <div>
              <div className="flex items-center space-x-2 mb-3">
                <BookOpen className="h-4 w-4 text-[#7C2946]" strokeWidth={1.5} />
                <h4 className="text-base font-semibold text-gray-900">Topic</h4>
              </div>
              <div className="bg-[#7C2946]/5 border border-[#7C2946]/10 rounded-lg p-4">
                <p className="font-medium text-gray-900 leading-snug">{application.topic?.title}</p>
                {application.topic?.topicCode && (
                  <p className="text-xs text-gray-600 mt-2">{application.topic.topicCode}</p>
                )}
              </div>
            </div>

            {/* Credit Information */}
            {(application.creditsClaimed || application.creditsVerified) && (
              <div>
                <h4 className="text-base font-semibold text-gray-900 mb-3">
                  Credit Information
                </h4>
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="grid grid-cols-2 gap-4">
                    {application.creditsClaimed && (
                      <div>
                        <p className="text-xs text-gray-600 mb-1">Credits Claimed</p>
                        <p className="text-lg font-semibold text-gray-900">{application.creditsClaimed}</p>
                      </div>
                    )}
                    {application.creditsVerified && (
                      <div>
                        <p className="text-xs text-gray-600 mb-1">Credits Verified</p>
                        <p className="text-lg font-semibold text-gray-900">{application.creditsVerified}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column - Motivation Letter & Status */}
          <div className="space-y-5">
            {/* Status Badge (non-pending only) */}
            {!isPending && (
              <div>
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Status</h4>
                <StatusBadge status={application.status} />
              </div>
            )}

            {/* Motivation Letter */}
            {application.motivationLetter ? (
              <div>
                <div className="flex items-center space-x-2 mb-3">
                  <FileText className="h-4 w-4 text-[#7C2946]" strokeWidth={1.5} />
                  <h4 className="text-base font-semibold text-gray-900">
                    Motivation Letter
                  </h4>
                </div>
                <div className="bg-white border border-gray-200 rounded-lg p-4 max-h-96 overflow-y-auto">
                  <p className="text-gray-700 text-sm whitespace-pre-wrap leading-relaxed">
                    {application.motivationLetter}
                  </p>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center space-x-2 mb-3">
                  <FileText className="h-4 w-4 text-[#7C2946]" strokeWidth={1.5} />
                  <h4 className="text-base font-semibold text-gray-900">
                    Motivation Letter
                  </h4>
                </div>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
                  <p className="text-sm text-gray-500 italic">No motivation letter provided</p>
                </div>
              </div>
            )}

            {/* Existing Instructor Comment (non-pending only) */}
            {!isPending && application.instructorComment && (
              <div>
                <h4 className="text-base font-semibold text-gray-900 mb-3">Instructor Feedback</h4>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <p className="text-gray-700 text-sm whitespace-pre-wrap leading-relaxed">
                    {application.instructorComment}
                  </p>
                </div>
              </div>
            )}

            {/* Existing Admin Comment (non-pending only) */}
            {!isPending && application.adminComment && (
              <div>
                <h4 className="text-base font-semibold text-gray-900 mb-3">Admin Comment</h4>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <p className="text-gray-700 text-sm whitespace-pre-wrap leading-relaxed">
                    {application.adminComment}
                  </p>
                </div>
              </div>
            )}

            {/* Feedback textarea (pending only) */}
            {isPending && (
              <div>
                <label
                  htmlFor="notes"
                  className="block text-base font-semibold text-gray-900 mb-3"
                >
                  Feedback for Student
                </label>
                <textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={6}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] transition-shadow text-sm resize-none"
                  placeholder="Provide feedback or comments for the student (optional)..."
                />
                <p className="text-xs text-gray-500 mt-2">
                  This feedback will be visible to the student along with your decision.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons - Fixed at bottom (only shown when pending) */}
        {isPending && (
          <div className="flex items-center justify-end space-x-3 pt-6 border-t border-gray-200">
            <Button
              variant="outline"
              onClick={() => handleDecision('deny')}
              isLoading={loading && success === null}
              disabled={loading}
              className="border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-gray-400"
            >
              <XCircle className="h-4 w-4 mr-2" strokeWidth={1.5} />
              Deny Application
            </Button>
            <Button
              variant="primary"
              onClick={() => handleDecision('accept')}
              isLoading={loading && success === null}
              disabled={loading}
            >
              <CheckCircle className="h-4 w-4 mr-2" strokeWidth={1.5} />
              Accept Application
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
