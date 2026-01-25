import { useState } from 'react';
import { applicationService } from '../../services/api';
import { ThesisApplication } from '../../types';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { AlertCircle, FileText, Mail } from 'lucide-react';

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
              success === 'accepted' ? 'bg-green-100' : 'bg-red-100'
            } rounded-full flex items-center justify-center mx-auto mb-4`}
          >
            {success === 'accepted' ? (
              <svg
                className="w-10 h-10 text-green-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            ) : (
              <svg
                className="w-10 h-10 text-red-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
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
      title="Review Application"
      size="4xl"
    >
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left Column - Primary Information */}
        <div className="flex-1 space-y-5">
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start space-x-3">
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}

          {/* Student Information */}
          <div>
            <h4 className="text-base font-semibold text-gray-900 mb-3">
              Student Information
            </h4>
            <div className="grid grid-cols-2 gap-4 bg-gray-50 rounded-lg p-4">
              <div>
                <p className="text-sm text-gray-600 mb-1">Name</p>
                <p className="font-medium text-gray-900">{application.student?.fullName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Student ID</p>
                <p className="font-medium text-gray-900">{application.student?.userId}</p>
              </div>
              <div className="col-span-2">
                <p className="text-sm text-gray-600 mb-1">Email</p>
                <a
                  href={`mailto:${application.student?.email}`}
                  className="font-medium text-[#7C2946] hover:text-[#631d38] hover:underline inline-flex items-center space-x-1.5"
                >
                  <Mail className="h-4 w-4" strokeWidth={1.5} />
                  <span>{application.student?.email}</span>
                </a>
              </div>
            </div>
          </div>

          {/* Topic */}
          <div>
            <h4 className="text-base font-semibold text-gray-900 mb-3">Topic</h4>
            <div className="bg-[#7C2946]/5 border border-[#7C2946]/10 rounded-lg p-4">
              <p className="font-medium text-gray-900">{application.topic?.titleVn}</p>
              {application.topic?.titleEn && (
                <p className="text-sm text-gray-600 mt-1 italic">{application.topic.titleEn}</p>
              )}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="notes"
              className="block text-base font-semibold text-gray-900 mb-3"
            >
              Notes for Student (Optional)
            </label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] transition-shadow text-sm resize-none"
              placeholder="Add any notes or feedback for the student..."
            />
            <p className="text-xs text-gray-500 mt-2">
              These notes will be visible to the student.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => handleDecision('deny')}
              isLoading={loading}
              disabled={loading}
            >
              Deny Application
            </Button>
            <Button
              variant="success"
              onClick={() => handleDecision('accept')}
              isLoading={loading}
              disabled={loading}
            >
              Accept Application
            </Button>
          </div>
        </div>

        {/* Right Column - Detailed Information (Long Text) */}
        <div className="flex-1 space-y-5">
          {/* Thesis Project Details */}
          {(application.thesisTitle || application.thesisGoals) && (
            <div>
              <h4 className="text-base font-semibold text-gray-900 mb-3">
                Thesis Project Details
              </h4>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="space-y-4 max-h-96 overflow-y-auto pr-2">
                  {application.thesisTitle && (
                    <div>
                      <p className="text-sm font-medium text-gray-700 mb-1">Project Title</p>
                      <p className="text-gray-900">{application.thesisTitle}</p>
                    </div>
                  )}
                  {application.thesisGoals && (
                    <div>
                      <p className="text-sm font-medium text-gray-700 mb-1">Goals & Objectives</p>
                      <div className="bg-white p-3 rounded border border-gray-200">
                        <p className="text-gray-700 text-sm whitespace-pre-wrap leading-relaxed">
                          {application.thesisGoals}
                        </p>
                      </div>
                    </div>
                  )}
                  {application.thesisRequirements && (
                    <div>
                      <p className="text-sm font-medium text-gray-700 mb-1">Requirements</p>
                      <div className="bg-white p-3 rounded border border-gray-200">
                        <p className="text-gray-700 text-sm whitespace-pre-wrap leading-relaxed">
                          {application.thesisRequirements}
                        </p>
                      </div>
                    </div>
                  )}
                  {(application.teamMember2Id || application.teamMember2Name) && (
                    <div>
                      <p className="text-sm font-medium text-gray-700 mb-1">Team Member</p>
                      <p className="text-gray-900">
                        {application.teamMember2Name}
                        {application.teamMember2Id && ` (${application.teamMember2Id})`}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Motivation Letter */}
          {application.motivationLetter && (
            <div>
              <h4 className="text-base font-semibold text-gray-900 mb-3">
                Motivation Letter
              </h4>
              <div className="bg-white border border-gray-200 rounded-lg p-4 max-h-64 overflow-y-auto">
                <p className="text-gray-700 text-sm whitespace-pre-wrap leading-relaxed">
                  {application.motivationLetter}
                </p>
              </div>
            </div>
          )}

          {/* Transcript */}
          {application.transcriptUrl && (
            <div>
              <h4 className="text-base font-semibold text-gray-900 mb-3">
                Transcript Document
              </h4>
              <div className="flex items-center justify-between p-4 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center border border-gray-200">
                    <FileText className="h-5 w-5 text-gray-600" strokeWidth={1.5} />
                  </div>
                  <span className="text-sm font-medium text-gray-900">Transcript.pdf</span>
                </div>
                <a
                  href={application.transcriptUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-[#7C2946] hover:text-[#631d38] hover:underline"
                >
                  View Document
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
