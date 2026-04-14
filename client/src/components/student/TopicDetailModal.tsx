import Modal from '../common/Modal';
import Button from '../common/Button';
import { PreThesisTopic } from '../../types';
import { usePeriod } from '../../contexts/PeriodContext';
import { getTopicAvailability } from '../../utils/topicAvailability';
import { Mail, Globe } from 'lucide-react';

interface TopicDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  topic: PreThesisTopic;
  onApply: () => void;
}

export default function TopicDetailModal({
  isOpen,
  onClose,
  topic,
  onApply,
}: TopicDetailModalProps) {
  const { currentPeriod, isRegistrationOpen } = usePeriod();
  const availability = getTopicAvailability(topic, currentPeriod, isRegistrationOpen);

  const formatDate = (date: string | Date) => {
    return date instanceof Date ? date.toLocaleDateString() : new Date(date).toLocaleDateString();
  };

  const availableSlots = topic.maxStudents - topic.currentStudents;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Topic Details" size="4xl">
      <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-2">
        {/* Header Section */}
        <div className="border-b pb-4">
          <div className="flex items-center flex-wrap gap-2 mb-3">
            <span className="px-2.5 py-0.5 bg-[#7C2946] text-white text-xs font-medium rounded-full">
              {topic.topicCode}
            </span>
            <span className="px-2.5 py-0.5 bg-[#7C2946]/10 text-[#7C2946] text-xs font-medium rounded-full">
              {topic.topicType}
            </span>
            {topic.semester && (
              <span className="px-2.5 py-0.5 bg-gray-100 text-gray-700 text-xs font-medium rounded-full">
                {topic.semester}
              </span>
            )}
            <span className="px-2.5 py-0.5 bg-gray-100 text-gray-700 text-xs font-medium rounded-full">
              {availableSlots}/{topic.maxStudents} slots
            </span>
            {availability.effectiveStatus === 'AVAILABLE' && (
              <span className="px-2.5 py-0.5 bg-green-100 text-green-800 text-xs font-medium rounded-full">
                Available
              </span>
            )}
            {availability.effectiveStatus === 'FULL' && (
              <span className="px-2.5 py-0.5 bg-red-100 text-red-800 text-xs font-medium rounded-full">
                Full
              </span>
            )}
            {availability.effectiveStatus === 'SEMESTER_CLOSED' && (
              <span className="px-2.5 py-0.5 bg-orange-100 text-orange-800 text-xs font-medium rounded-full">
                Closed
              </span>
            )}
            {availability.effectiveStatus === 'INACTIVE' && (
              <span className="px-2.5 py-0.5 bg-gray-100 text-gray-600 text-xs font-medium rounded-full">
                Inactive
              </span>
            )}
          </div>
          <h2 className="text-xl font-bold text-gray-900">{topic.title}</h2>
        </div>

        {/* Instructor Information */}
        <div className="bg-gray-50 p-4 rounded-lg">
          <h3 className="text-xs text-gray-600 uppercase tracking-wide mb-3">
            Instructor Information
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-gray-500 mb-0.5">Name</p>
              <p className="text-sm text-gray-900">{topic.instructor.fullName}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-0.5">Employee ID</p>
              <p className="text-sm text-gray-900">{topic.instructor.userId}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-0.5">Department</p>
              <p className="text-sm text-gray-900">CSE</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-0.5">Email</p>
              <a
                href={`mailto:${topic.instructor.email}`}
                className="text-sm text-[#7C2946] hover:underline flex items-center space-x-1"
              >
                <Mail className="h-3 w-3 text-[#7C2946]" strokeWidth={1.5} />
                <span>{topic.instructor.email}</span>
              </a>
            </div>
          </div>
        </div>

        {/* Extra Instructors */}
        {topic.extraInstructors && topic.extraInstructors.length > 0 && (
          <div className="bg-gray-50 p-4 rounded-lg">
            <h3 className="text-xs text-gray-600 uppercase tracking-wide mb-3">
              Co-Advisors / Extra Instructors
            </h3>
            <div className="space-y-4">
              {topic.extraInstructors.map((instructor, index) => {
                const type = instructor.company
                  ? 'Industry Advisor'
                  : instructor.university
                  ? 'External University Advisor'
                  : 'Internal Co-Advisor';

                return (
                  <div
                    key={index}
                    className="bg-white p-3 rounded border border-gray-200"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-gray-500 uppercase tracking-wide">
                        {type}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-gray-500 mb-0.5">Name</p>
                        <p className="text-sm text-gray-900">
                          {instructor.title ? `${instructor.title} ${instructor.name}` : instructor.name}
                        </p>
                      </div>
                      {instructor.email && (
                        <div>
                          <p className="text-xs text-gray-500 mb-0.5">Email</p>
                          <a
                            href={`mailto:${instructor.email}`}
                            className="text-sm text-[#7C2946] hover:underline flex items-center space-x-1"
                          >
                            <Mail className="h-3 w-3 text-[#7C2946]" strokeWidth={1.5} />
                            <span>{instructor.email}</span>
                          </a>
                        </div>
                      )}
                      {instructor.phone && (
                        <div>
                          <p className="text-xs text-gray-500 mb-0.5">Phone</p>
                          <p className="text-sm text-gray-900">{instructor.phone}</p>
                        </div>
                      )}
                      {instructor.company && (
                        <div>
                          <p className="text-xs text-gray-500 mb-0.5">Company</p>
                          <p className="text-sm text-gray-900">{instructor.company}</p>
                        </div>
                      )}
                      {instructor.position && (
                        <div>
                          <p className="text-xs text-gray-500 mb-0.5">Position</p>
                          <p className="text-sm text-gray-900">{instructor.position}</p>
                        </div>
                      )}
                      {instructor.university && (
                        <div>
                          <p className="text-xs text-gray-500 mb-0.5">University</p>
                          <p className="text-sm text-gray-900">{instructor.university}</p>
                        </div>
                      )}
                      {instructor.department && (
                        <div>
                          <p className="text-xs text-gray-500 mb-0.5">Department</p>
                          <p className="text-sm text-gray-900">{instructor.department}</p>
                        </div>
                      )}
                      {instructor.specialization && (
                        <div className="md:col-span-2">
                          <p className="text-xs text-gray-500 mb-0.5">Specialization</p>
                          <p className="text-sm text-gray-900">{instructor.specialization}</p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Research Domains */}
        {topic.domains && topic.domains.length > 0 && (
          <div>
            <h3 className="text-xs text-gray-600 uppercase tracking-wide mb-2">
              Research Domains
            </h3>
            <div className="flex items-center gap-1.5 flex-wrap">
              <Globe className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
              {topic.domains.map((d) => (
                <span key={d.id} className="inline-block px-2 py-0.5 text-xs font-medium rounded bg-gray-100 text-gray-700">
                  {d.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Description */}
        <div>
          <h3 className="text-xs text-gray-600 uppercase tracking-wide mb-2">
            Description
          </h3>
          <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
            {topic.description}
          </p>
        </div>

        {/* Requirements */}
        {(topic.phase1Requirements || topic.phase2Requirements) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {topic.phase1Requirements && (
              <div className="bg-[#7C2946]/5 p-4 rounded-lg border border-[#7C2946]/10">
                <h3 className="text-xs text-[#7C2946] uppercase tracking-wide mb-2">
                  Phase 1 Requirements
                </h3>
                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                  {topic.phase1Requirements}
                </p>
              </div>
            )}
            {topic.phase2Requirements && (
              <div className="bg-[#7C2946]/5 p-4 rounded-lg border border-[#7C2946]/10">
                <h3 className="text-xs text-[#7C2946] uppercase tracking-wide mb-2">
                  Phase 2 Requirements
                </h3>
                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                  {topic.phase2Requirements}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Prerequisites */}
        {topic.prerequisites && (
          <div>
            <h3 className="text-xs text-gray-600 uppercase tracking-wide mb-2">Prerequisites</h3>
            <div className="bg-gray-50 p-3 rounded border border-gray-200">
              <p className="text-sm text-gray-700 whitespace-pre-line">{topic.prerequisites}</p>
            </div>
          </div>
        )}

        {/* References */}
        {topic.references && topic.references.length > 0 && (
          <div>
            <h3 className="text-xs text-gray-600 uppercase tracking-wide mb-2">
              References
            </h3>
            <div className="space-y-2">
              {topic.references.map((ref, index) => (
                <div
                  key={index}
                  className="bg-gray-50 p-3 rounded border-l-4 border-[#7C2946] text-sm text-gray-700"
                >
                  {ref.url ? (
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#7C2946] hover:underline"
                    >
                      {ref.text}
                    </a>
                  ) : (
                    ref.text
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Timestamps */}
        <div className="flex items-center justify-between text-xs text-gray-500 border-t pt-3">
          <span>Created: {formatDate(topic.createdAt)}</span>
          <span>Updated: {formatDate(topic.updatedAt)}</span>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end space-x-3 pt-2">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            onClick={onApply}
            disabled={!availability.canApply}
            title={availability.unavailabilityReason}
          >
            {availability.canApply ? 'Apply for this Topic' : 
             availability.effectiveStatus === 'FULL' ? 'Topic Full' : 'Not Available'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
