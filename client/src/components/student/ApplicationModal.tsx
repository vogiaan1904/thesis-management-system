import React, { useState } from 'react';
import { applicationService } from '../../services/api';
import { usePeriod } from '../../contexts/PeriodContext';
import { ThesisTopic } from '../../types';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { AlertCircle, Calendar, Clock } from 'lucide-react';

interface ApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  topic: ThesisTopic;
}

export default function ApplicationModal({
  isOpen,
  onClose,
  topic,
}: ApplicationModalProps) {
  const { currentPeriod, isRegistrationOpen } = usePeriod();
  const [thesisTitle, setThesisTitle] = useState('');
  const [thesisGoals, setThesisGoals] = useState('');
  const [thesisRequirements, setThesisRequirements] = useState('');
  const [teamMember2Id, setTeamMember2Id] = useState('');
  const [teamMember2Name, setTeamMember2Name] = useState('');
  const [motivation, setMotivation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Client-side validation
    if (!isRegistrationOpen) {
      setError('Registration period is not open. Cannot submit application.');
      return;
    }

    setLoading(true);

    try {
      // Validate thesis project fields
      if (!thesisTitle.trim()) {
        throw new Error('Please enter the thesis project title');
      }
      if (!thesisGoals.trim()) {
        throw new Error('Please enter the thesis goals and objectives');
      }

      await applicationService.create({
        topicId: topic.id,
        thesisTitle: thesisTitle.trim(),
        thesisGoals: thesisGoals.trim(),
        thesisRequirements: thesisRequirements.trim() || undefined,
        teamMember2Id: teamMember2Id.trim() || undefined,
        teamMember2Name: teamMember2Name.trim() || undefined,
        motivationLetter: motivation || undefined,
      });

      setSuccess(true);
      setTimeout(() => {
        onClose();
        window.location.reload();
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit application');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} title="Application Submitted">
        <div className="text-center py-6">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-green-600"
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
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            Application Submitted Successfully!
          </h3>
          <p className="text-gray-600">
            Your application has been sent to {topic.instructor.fullName} for review.
            You will be notified of their decision.
          </p>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Apply for: ${topic.titleVn}`}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Registration Status Warning */}
        {!isRegistrationOpen && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4 flex items-start space-x-3">
            <Clock className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-yellow-800 text-sm font-medium">Registration is not open</p>
              <p className="text-yellow-700 text-xs mt-1">
                You cannot submit an application at this time. Please check the registration period.
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-md p-4 flex items-start space-x-3">
            <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
            <p className="text-red-800 text-sm">{error}</p>
          </div>
        )}

        {/* Semester Info */}
        {currentPeriod && (
          <div className="bg-gray-50 border border-gray-200 rounded-md p-3 flex items-center space-x-3">
            <Calendar className="h-4 w-4 text-gray-500 flex-shrink-0" />
            <div className="text-sm">
              <span className="text-gray-600">Applying for semester:</span>{' '}
              <span className="font-medium text-gray-900">{currentPeriod.code}</span>
              <span className="text-gray-400 mx-2">•</span>
              <span className="text-gray-600">{currentPeriod.name}</span>
            </div>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Instructor
          </label>
          <p className="text-gray-900">{topic.instructor.fullName}</p>
          <a
            href={`mailto:${topic.instructor.email}`}
            className="text-sm text-[#7C2946] hover:text-[#5a1d33] hover:underline"
          >
            {topic.instructor.email}
          </a>
        </div>

        {/* Thesis Project Details Section */}
        <div className="bg-amber-50 border border-amber-200 rounded-md p-4">
          <h3 className="text-sm font-semibold text-amber-900 mb-3">
            Thesis Project Details (Discussed with Instructor)
          </h3>
          <p className="text-xs text-amber-700 mb-4">
            Please fill in the specific thesis project details that you have discussed and agreed upon with the instructor.
          </p>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="thesisTitle"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Thesis Project Title *
              </label>
              <input
                type="text"
                id="thesisTitle"
                value={thesisTitle}
                onChange={(e) => setThesisTitle(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                placeholder="e.g., Smart Agriculture IoT Monitoring System"
              />
              <p className="text-xs text-gray-500 mt-1">
                The specific thesis project title (not the broad topic name)
              </p>
            </div>

            <div>
              <label
                htmlFor="thesisGoals"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Thesis Goals & Objectives *
              </label>
              <textarea
                id="thesisGoals"
                value={thesisGoals}
                onChange={(e) => setThesisGoals(e.target.value)}
                required
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                placeholder="Describe what you aim to achieve with this thesis project..."
              />
            </div>

            <div>
              <label
                htmlFor="thesisRequirements"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Requirements & Deliverables (Optional)
              </label>
              <textarea
                id="thesisRequirements"
                value={thesisRequirements}
                onChange={(e) => setThesisRequirements(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                placeholder="Phase 1: ...\nPhase 2: ..."
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="teamMember2Id"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Team Member ID (Optional)
                </label>
                <input
                  type="text"
                  id="teamMember2Id"
                  value={teamMember2Id}
                  onChange={(e) => setTeamMember2Id(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  placeholder="e.g., 2052001"
                />
              </div>
              <div>
                <label
                  htmlFor="teamMember2Name"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Team Member Name (Optional)
                </label>
                <input
                  type="text"
                  id="teamMember2Name"
                  value={teamMember2Name}
                  onChange={(e) => setTeamMember2Name(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  placeholder="e.g., Nguyen Van B"
                />
              </div>
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="motivation"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Motivation Letter (Optional)
          </label>
          <textarea
            id="motivation"
            value={motivation}
            onChange={(e) => setMotivation(e.target.value)}
            rows={5}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
            placeholder="Describe your interest in this topic and relevant experience..."
          />
        </div>

        <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button 
            type="submit" 
            isLoading={loading}
            disabled={!isRegistrationOpen}
          >
            Submit Application
          </Button>
        </div>
      </form>
    </Modal>
  );
}
