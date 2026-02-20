import { ThesisApplication } from '../../types';
import Modal from '../common/Modal';
import Button from '../common/Button';
import StatusBadge from '../common/StatusBadge';
import { Mail, User, BookOpen, FileText, XCircle, Trash2 } from 'lucide-react';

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
  const canRevoke =
    application.status === 'INSTRUCTOR_ACCEPTED' ||
    application.status === 'VERIFIED' ||
    application.status === 'INVALID_CREDITS' ||
    application.status === 'NOT_ENROLLED_EDUSOFT';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Application Details" size="4xl">
      <div className="space-y-6">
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

            {/* Instructor */}
            <div>
              <h4 className="text-base font-semibold text-gray-900 mb-3">Instructor</h4>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="font-medium text-gray-900">{application.topic?.instructor?.fullName}</p>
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

          {/* Right Column - Status & Comments */}
          <div className="space-y-5">
            {/* Status */}
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Status</h4>
              <StatusBadge status={application.status} />
            </div>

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

            {/* Instructor Comment */}
            {application.instructorComment && (
              <div>
                <h4 className="text-base font-semibold text-gray-900 mb-3">Instructor Feedback</h4>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <p className="text-gray-700 text-sm whitespace-pre-wrap leading-relaxed">
                    {application.instructorComment}
                  </p>
                </div>
              </div>
            )}

            {/* Admin Comment */}
            {application.adminComment && (
              <div>
                <h4 className="text-base font-semibold text-gray-900 mb-3">Admin Comment</h4>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <p className="text-gray-700 text-sm whitespace-pre-wrap leading-relaxed">
                    {application.adminComment}
                  </p>
                </div>
              </div>
            )}

            {/* Timestamps */}
            <div className="pt-4 border-t border-gray-200">
              <div className="grid grid-cols-2 gap-4 text-sm text-gray-500">
                <div>
                  <p className="text-xs text-gray-600 mb-1">Created</p>
                  <p>{new Date(application.createdAt).toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-600 mb-1">Updated</p>
                  <p>{new Date(application.updatedAt).toLocaleString()}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end space-x-3 pt-6 border-t border-gray-200">
          <Button
            variant="secondary"
            onClick={() => onEmail(application)}
          >
            <Mail className="h-4 w-4 mr-2" strokeWidth={1.5} />
            Email
          </Button>
          {canRevoke && (
            <Button
              variant="danger"
              onClick={() => {
                onClose();
                onRevoke(application);
              }}
            >
              <XCircle className="h-4 w-4 mr-2" strokeWidth={1.5} />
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
            <Trash2 className="h-4 w-4 mr-2" strokeWidth={1.5} />
            Delete
          </Button>
        </div>
      </div>
    </Modal>
  );
}
