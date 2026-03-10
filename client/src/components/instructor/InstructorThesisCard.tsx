import { Thesis } from '../../types';
import { User, Users, FileText, CheckCircle, Clock, AlertCircle, Download, Edit, Target } from 'lucide-react';
import Button from '../common/Button';
import { formatDistanceToNow } from 'date-fns';

interface InstructorThesisCardProps {
  thesis: Thesis;
  signatureStatus?: {
    student1Signed: boolean;
    student2Signed: boolean;
    instructorSigned: boolean;
    student1SignedAt?: Date | string | null;
    student2SignedAt?: Date | string | null;
    instructorSignedAt?: Date | string | null;
    hasSecondStudent: boolean;
    allSigned: boolean;
  };
  phase1Deadline?: Date | string | null;
  phase2Deadline?: Date | string | null;
  onViewDetails: (thesis: Thesis) => void;
  onEditInfo: (thesis: Thesis) => void;
  onSignForm: (thesis: Thesis) => void;
  onDownloadForm: (thesisId: string) => void;
}

export default function InstructorThesisCard({
  thesis,
  signatureStatus,
  phase1Deadline,
  phase2Deadline,
  onViewDetails,
  onEditInfo,
  onSignForm,
  onDownloadForm,
}: InstructorThesisCardProps) {
  // Calculate submission status
  const phase1Submissions = thesis.submissions?.filter(s => s.phase === 1 && s.type === 'REPORT') || [];
  const phase2Submissions = thesis.submissions?.filter(s => s.phase === 2 && s.type === 'REPORT') || [];

  const hasPhase1 = phase1Submissions.length > 0;
  const hasPhase2 = phase2Submissions.length > 0;

  // Get deadline status
  const getDeadlineStatus = (deadline?: Date | string | null, hasSubmitted?: boolean) => {
    if (!deadline) return null;
    if (hasSubmitted) return 'submitted';
    const now = new Date();
    const deadlineDate = new Date(deadline);
    if (now > deadlineDate) return 'overdue';
    const daysLeft = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (daysLeft <= 3) return 'urgent';
    return 'pending';
  };

  const phase1Status = getDeadlineStatus(phase1Deadline, hasPhase1);
  const phase2Status = getDeadlineStatus(phase2Deadline, hasPhase2);

  return (
    <div className="bg-white rounded-lg shadow-sm hover:shadow-md transition-all duration-200">
      <div className="p-5">
        {/* Header: Thesis Title & Status */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1 min-w-0 pr-3">
            <div className="flex items-start gap-2">
              <FileText className="h-5 w-5 text-[#7C2946] flex-shrink-0 mt-0.5" strokeWidth={1.5} />
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-semibold text-gray-900 line-clamp-2 mb-1">
                  {thesis.thesisTitle || thesis.registration?.topic?.title || 'Untitled'}
                </h3>
                {/* Goals preview - truncated */}
                {thesis.goals && (
                  <p className="text-xs text-gray-600 line-clamp-2" title={thesis.goals}>
                    <Target className="h-3 w-3 inline-block mr-1 text-gray-400" strokeWidth={1.5} />
                    {thesis.goals}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Status Badge */}
          <span className={`px-2.5 py-1 text-xs rounded-full font-medium whitespace-nowrap flex-shrink-0 ${
            thesis.status === 'COMPLETED' ? 'bg-green-100 text-green-700' :
            thesis.status === 'PHASE2_SUBMITTED' ? 'bg-blue-100 text-blue-700' :
            thesis.status === 'PHASE1_SUBMITTED' ? 'bg-amber-100 text-amber-700' :
            'bg-gray-100 text-gray-700'
          }`}>
            {thesis.status.replace(/_/g, ' ')}
          </span>
        </div>

        {/* Student Info */}
        <div className="mb-4 p-3 bg-gray-50 rounded-lg">
          <div className="space-y-2">
            {/* Student 1 */}
            <div className="flex items-start gap-2">
              <div className="h-6 w-6 rounded-full bg-[#7C2946]/10 flex items-center justify-center flex-shrink-0">
                <User className="h-3.5 w-3.5 text-[#7C2946]" strokeWidth={1.5} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900">
                  {thesis.student1Name}
                </p>
                <p className="text-xs text-gray-600">
                  {thesis.student1UserId}
                </p>
              </div>
            </div>

            {/* Student 2 (if exists) */}
            {thesis.student2Id && (
              <div className="flex items-start gap-2 pt-2 border-t border-gray-200">
                <div className="h-6 w-6 rounded-full bg-[#7C2946]/10 flex items-center justify-center flex-shrink-0">
                  <Users className="h-3.5 w-3.5 text-[#7C2946]" strokeWidth={1.5} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900">
                    {thesis.student2Name}
                  </p>
                  <p className="text-xs text-gray-600">
                    {thesis.student2UserId}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Deadlines & Signatures Row */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          {/* Phase Deadlines */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-gray-500 uppercase">Deadlines</p>

            {/* Phase 1 */}
            <div className="flex items-center gap-2">
              {phase1Status === 'submitted' ? (
                <CheckCircle className="h-4 w-4 text-green-600" strokeWidth={1.5} />
              ) : phase1Status === 'overdue' ? (
                <AlertCircle className="h-4 w-4 text-red-600" strokeWidth={1.5} />
              ) : phase1Status === 'urgent' ? (
                <Clock className="h-4 w-4 text-amber-600" strokeWidth={1.5} />
              ) : (
                <Clock className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
              )}
              <span className={`text-xs ${
                phase1Status === 'submitted' ? 'text-green-700' :
                phase1Status === 'overdue' ? 'text-red-700' :
                phase1Status === 'urgent' ? 'text-amber-700' :
                'text-gray-600'
              }`}>
                Phase 1: {hasPhase1 ? 'Submitted ✓' : phase1Deadline ? formatDistanceToNow(new Date(phase1Deadline), { addSuffix: true }) : 'No deadline'}
              </span>
            </div>

            {/* Phase 2 */}
            <div className="flex items-center gap-2">
              {phase2Status === 'submitted' ? (
                <CheckCircle className="h-4 w-4 text-green-600" strokeWidth={1.5} />
              ) : phase2Status === 'overdue' ? (
                <AlertCircle className="h-4 w-4 text-red-600" strokeWidth={1.5} />
              ) : phase2Status === 'urgent' ? (
                <Clock className="h-4 w-4 text-amber-600" strokeWidth={1.5} />
              ) : (
                <Clock className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
              )}
              <span className={`text-xs ${
                phase2Status === 'submitted' ? 'text-green-700' :
                phase2Status === 'overdue' ? 'text-red-700' :
                phase2Status === 'urgent' ? 'text-amber-700' :
                'text-gray-600'
              }`}>
                Phase 2: {hasPhase2 ? 'Submitted ✓' : phase2Deadline ? formatDistanceToNow(new Date(phase2Deadline), { addSuffix: true }) : 'No deadline'}
              </span>
            </div>
          </div>

          {/* Signature Status */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-gray-500 uppercase">Signatures</p>
            <div className="flex items-center gap-2">
              {signatureStatus?.student1Signed ? (
                <CheckCircle className="h-4 w-4 text-green-600" strokeWidth={1.5} />
              ) : (
                <AlertCircle className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
              )}
              <span className={`text-xs ${signatureStatus?.student1Signed ? 'text-green-700' : 'text-gray-600'}`}>
                Student{signatureStatus?.hasSecondStudent ? 's' : ''}: {signatureStatus?.student1Signed ? 'Signed ✓' : 'Not signed'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {signatureStatus?.instructorSigned ? (
                <CheckCircle className="h-4 w-4 text-green-600" strokeWidth={1.5} />
              ) : (
                <AlertCircle className="h-4 w-4 text-amber-600" strokeWidth={1.5} />
              )}
              <span className={`text-xs ${signatureStatus?.instructorSigned ? 'text-green-700' : 'text-amber-700'}`}>
                Instructor: {signatureStatus?.instructorSigned ? 'Signed ✓' : 'Needs signature'}
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
          <Button
            size="sm"
            variant="outline"
            onClick={() => onViewDetails(thesis)}
            className="flex-1"
          >
            View Details
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onEditInfo(thesis)}
            className="flex-1 flex items-center justify-center gap-1.5"
          >
            <Edit className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Edit Info</span>
          </Button>
          {!signatureStatus?.instructorSigned && (
            <Button
              size="sm"
              onClick={() => onSignForm(thesis)}
              className="flex-1"
            >
              Sign Form
            </Button>
          )}
          {signatureStatus?.allSigned && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onDownloadForm(thesis.id)}
              className="flex-1 flex items-center justify-center gap-1.5"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Download</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
