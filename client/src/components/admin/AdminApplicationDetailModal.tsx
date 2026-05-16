import { useState } from 'react';
import { ThesisApplication } from '../../types';
import Modal from '../common/Modal';
import Button from '../common/Button';
import StatusBadge from '../common/StatusBadge';
import { useAdminUpdateApplication } from '../../hooks/useAdminApplications';
import { Mail, XCircle, Trash2, MessageSquare, Check, X } from 'lucide-react';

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
  const [isEditingComment, setIsEditingComment] = useState(false);
  const [commentDraft, setCommentDraft] = useState(application.adminComment || '');
  const updateMutation = useAdminUpdateApplication();

  const canRevoke =
    application.status === 'INSTRUCTOR_ACCEPTED' ||
    application.status === 'VERIFIED' ||
    application.status === 'INVALID_CREDITS' ||
    application.status === 'NOT_ENROLLED_EDUSOFT';

  const handleSaveComment = () => {
    const trimmed = commentDraft.trim();
    if (!trimmed) return;
    updateMutation.mutate(
      { id: application.id, data: { adminComment: trimmed } },
      {
        onSuccess: () => {
          setIsEditingComment(false);
        },
      },
    );
  };

  const handleCancelComment = () => {
    setCommentDraft(application.adminComment || '');
    setIsEditingComment(false);
  };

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

        {/* Admin Comment — inline editable */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-xs text-gray-500">Admin Comment</p>
            {!isEditingComment && (
              <button
                onClick={() => {
                  setCommentDraft(application.adminComment || '');
                  setIsEditingComment(true);
                }}
                className="flex items-center gap-1 text-xs text-[#7C2946] hover:text-[#631d38] font-medium transition-colors"
              >
                <MessageSquare className="h-3 w-3" strokeWidth={1.5} />
                {application.adminComment ? 'Edit' : 'Add Comment'}
              </button>
            )}
          </div>
          {isEditingComment ? (
            <div className="space-y-2">
              <textarea
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder="Add a comment about this application..."
                rows={3}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] resize-none"
                autoFocus
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={handleCancelComment}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
                >
                  <X className="h-3 w-3" strokeWidth={1.5} />
                  Cancel
                </button>
                <button
                  onClick={handleSaveComment}
                  disabled={!commentDraft.trim() || updateMutation.isPending}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-white bg-[#7C2946] hover:bg-[#631d38] rounded-md transition-colors disabled:opacity-50"
                >
                  <Check className="h-3 w-3" strokeWidth={1.5} />
                  {updateMutation.isPending ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          ) : application.adminComment ? (
            <div className="bg-gray-50 rounded-lg px-4 py-3">
              <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                {application.adminComment}
              </p>
            </div>
          ) : (
            <p className="text-sm text-gray-400 italic">No comment yet</p>
          )}
        </div>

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
    </Modal>
  );
}
