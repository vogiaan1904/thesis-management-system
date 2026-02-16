import { PreThesisApplication } from '../../types';
import { User, FileText, CheckCircle, Clock, AlertCircle, Download, BookOpen } from 'lucide-react';
import Button from '../common/Button';
import { formatDistanceToNow } from 'date-fns';

interface InstructorPreThesisCardProps {
  application: PreThesisApplication;
  phase1Deadline?: Date | string | null;
  phase2Deadline?: Date | string | null;
  onViewDetails: (application: PreThesisApplication) => void;
  onDownloadFile: (submissionId: string, fileName: string) => void;
}

export default function InstructorPreThesisCard({
  application,
  phase1Deadline,
  phase2Deadline,
  onViewDetails,
  onDownloadFile,
}: InstructorPreThesisCardProps) {
  // Calculate submission status
  const phase1Submissions = application.submissions?.filter(s => s.phase === 1 && s.type === 'REPORT') || [];
  const phase2Submissions = application.submissions?.filter(s => s.phase === 2 && s.type === 'REPORT') || [];

  const hasPhase1 = phase1Submissions.length > 0;
  const hasPhase2 = phase2Submissions.length > 0;

  // Get latest submissions for quick download
  const latestPhase1 = phase1Submissions[0];
  const latestPhase2 = phase2Submissions[0];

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

  // Get status badge color
  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'VERIFIED':
        return 'bg-green-100 text-green-700';
      case 'INSTRUCTOR_ACCEPTED':
        return 'bg-amber-100 text-amber-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm hover:shadow-md transition-all duration-200">
      <div className="p-5">
        {/* Header: Topic Title & Status */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1 min-w-0 pr-3">
            <div className="flex items-start gap-2">
              <BookOpen className="h-5 w-5 text-[#7C2946] flex-shrink-0 mt-0.5" strokeWidth={1.5} />
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-semibold text-gray-900 line-clamp-2 mb-1">
                  {application.topic?.title || 'Untitled Topic'}
                </h3>
                {application.topic?.topicCode && (
                  <p className="text-xs text-gray-500">{application.topic.topicCode}</p>
                )}
              </div>
            </div>
          </div>

          {/* Status Badge */}
          <span className={`px-2.5 py-1 text-xs rounded-full font-medium whitespace-nowrap flex-shrink-0 ${getStatusBadgeColor(application.status)}`}>
            {application.status.replace(/_/g, ' ')}
          </span>
        </div>

        {/* Student Info */}
        <div className="mb-4 p-3 bg-gray-50 rounded-lg">
          <div className="flex items-start gap-2">
            <div className="h-6 w-6 rounded-full bg-[#7C2946]/10 flex items-center justify-center flex-shrink-0">
              <User className="h-3.5 w-3.5 text-[#7C2946]" strokeWidth={1.5} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900">
                {application.student?.fullName || 'Unknown Student'}
              </p>
              <p className="text-xs text-gray-600">
                {application.student?.userId}
                {application.student?.major && ` • ${application.student.major}`}
              </p>
            </div>
          </div>
        </div>

        {/* Deadlines & Submissions Row */}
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
                Phase 1: {hasPhase1 ? 'Submitted' : phase1Deadline ? formatDistanceToNow(new Date(phase1Deadline), { addSuffix: true }) : 'No deadline'}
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
                Phase 2: {hasPhase2 ? 'Submitted' : phase2Deadline ? formatDistanceToNow(new Date(phase2Deadline), { addSuffix: true }) : 'No deadline'}
              </span>
            </div>
          </div>

          {/* Submissions Quick Access */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-gray-500 uppercase">Submissions</p>
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
              <span className="text-xs text-gray-600">
                {(application.submissions?.length || 0)} total submission(s)
              </span>
            </div>
            {(hasPhase1 || hasPhase2) && (
              <div className="flex flex-wrap gap-1">
                {latestPhase1 && (
                  <button
                    onClick={() => onDownloadFile(latestPhase1.id, latestPhase1.fileName || 'phase1-report.pdf')}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-blue-50 text-blue-700 rounded hover:bg-blue-100 transition-colors"
                  >
                    <Download className="h-3 w-3" strokeWidth={1.5} />
                    P1
                  </button>
                )}
                {latestPhase2 && (
                  <button
                    onClick={() => onDownloadFile(latestPhase2.id, latestPhase2.fileName || 'phase2-report.pdf')}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-purple-50 text-purple-700 rounded hover:bg-purple-100 transition-colors"
                  >
                    <Download className="h-3 w-3" strokeWidth={1.5} />
                    P2
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
          <Button
            size="sm"
            variant="outline"
            onClick={() => onViewDetails(application)}
            className="flex-1"
          >
            View Details
          </Button>
        </div>
      </div>
    </div>
  );
}
