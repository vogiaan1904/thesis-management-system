import { useState } from 'react';
import { ThesisApplication } from '../../types';
import Modal from '../common/Modal';
import Button from '../common/Button';
import StatusBadge from '../common/StatusBadge';
import EditApplicationModal from './EditApplicationModal';
import { Mail, XCircle, Trash2, Pencil } from 'lucide-react';

interface AdminApplicationDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  application: ThesisApplication;
  onRevoke: (app: ThesisApplication) => void;
  onDelete: (app: ThesisApplication) => void;
  onEmail: (app: ThesisApplication) => void;
}

export default function AdminApplicationDetailModal({
  isOpen,
  onClose,
  application,
  onRevoke,
  onDelete,
  onEmail,
}: AdminApplicationDetailModalProps) {
  const [showEditModal, setShowEditModal] = useState(false);

  const canRevoke =
    application.status === 'INSTRUCTOR_ACCEPTED' ||
    application.status === 'VERIFIED' ||
    application.status === 'INVALID_CREDITS' ||
    application.status === 'NOT_ENROLLED_EDUSOFT';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Application Details" size="xl">
      <div className="space-y-5">
        {/* Header: Student name + Status */}
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">{application.student?.fullName}</h3>
            <p className="text-sm text-gray-500 mt-0.5">{application.student?.userId}</p>
          </div>
          <StatusBadge status={application.status} />
        </div>

        {/* Student details — clean key:value table */}
        <div className="space-y-2 text-sm">
          {application.student?.program && (
            <div className="flex">
              <span className="text-gray-500 w-32 flex-shrink-0">Program</span>
              <span className="font-medium text-gray-900">{application.student.program}</span>
            </div>
          )}
          <div className="flex">
            <span className="text-gray-500 w-32 flex-shrink-0">Email</span>
            <a
              href={`mailto:${application.student?.email}`}
              className="font-medium text-[#7C2946] hover:text-[#631d38] hover:underline"
            >
              {application.student?.email}
            </a>
          </div>
          <div className="flex">
            <span className="text-gray-500 w-32 flex-shrink-0">Instructor</span>
            <span className="font-medium text-gray-900">{application.topic?.instructor?.fullName}</span>
          </div>
          {application.creditsClaimed != null && (
            <div className="flex">
              <span className="text-gray-500 w-32 flex-shrink-0">Credits Claimed</span>
              <span className="font-medium text-gray-900">{application.creditsClaimed}</span>
            </div>
          )}
          {application.creditsVerified != null && (
            <div className="flex">
              <span className="text-gray-500 w-32 flex-shrink-0">Credits Verified</span>
              <span className="font-medium text-gray-900">{application.creditsVerified}</span>
            </div>
          )}
        </div>

        {/* Topic — grouped block */}
        <div className="bg-gray-50 rounded-lg px-4 py-3">
          <p className="text-sm font-medium text-gray-900">{application.topic?.title}</p>
          {application.topic?.topicCode && (
            <p className="text-xs text-gray-500 mt-1">{application.topic.topicCode}</p>
          )}
        </div>

        {/* Motivation Letter */}
        {application.motivationLetter ? (
          <div>
            <p className="text-xs text-gray-500 mb-1.5">Motivation Letter</p>
            <div className="bg-gray-50 rounded-lg px-4 py-3 max-h-40 overflow-y-auto">
              <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                {application.motivationLetter}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex text-sm">
            <span className="text-gray-500 w-32 flex-shrink-0">Motivation</span>
            <span className="text-gray-400 italic">Not provided</span>
          </div>
        )}

        {/* Instructor Feedback */}
        {application.instructorComment && (
          <div>
            <p className="text-xs text-gray-500 mb-1.5">Instructor Feedback</p>
            <div className="bg-gray-50 rounded-lg px-4 py-3">
              <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                {application.instructorComment}
              </p>
            </div>
          </div>
        )}

        {/* Admin Comment */}
        {application.adminComment && (
          <div>
            <p className="text-xs text-gray-500 mb-1.5">Admin Comment</p>
            <div className="bg-gray-50 rounded-lg px-4 py-3">
              <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                {application.adminComment}
              </p>
            </div>
          </div>
        )}

        {/* Timestamps */}
        <p className="text-xs text-gray-400">
          Created {new Date(application.createdAt).toLocaleDateString()}
          <span className="mx-1.5">·</span>
          Updated {new Date(application.updatedAt).toLocaleDateString()}
        </p>

        {/* Action Buttons */}
        <div className="flex items-center justify-end space-x-3 pt-3 border-t border-gray-100">
          <Button
            variant="secondary"
            onClick={() => onEmail(application)}
          >
            <Mail className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
            Email
          </Button>
          <Button
            variant="secondary"
            onClick={() => setShowEditModal(true)}
          >
            <Pencil className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
            Edit
          </Button>
          {canRevoke && (
            <Button
              variant="danger"
              onClick={() => {
                onClose();
                onRevoke(application);
              }}
            >
              <XCircle className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
              Revoke
            </Button>
          )}
          <Button
            variant="danger"
            onClick={() => {
              onClose();
              onDelete(application);
            }}
          >
            <Trash2 className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
            Delete
          </Button>
        </div>
      </div>

      {showEditModal && (
        <EditApplicationModal
          isOpen={showEditModal}
          onClose={() => setShowEditModal(false)}
          application={application}
        />
      )}
    </Modal>
  );
}
