import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { applicationService } from '../../services/api';
import { PreThesisApplication } from '../../types';
import Button from '../../components/common/Button';
import SemesterSelector from '../../components/common/SemesterSelector';
import InstructorPreThesisCard from '../../components/instructor/InstructorPreThesisCard';
import PreThesisDetailModal from '../../components/instructor/PreThesisDetailModal';
import { RefreshCw, FileText } from 'lucide-react';

type FilterTab = 'all' | 'accepted' | 'verified' | 'phase1-submitted' | 'phase2-submitted';

export default function InstructorPreThesisStudents() {
  useAuth();
  const { currentPeriod } = usePeriod();

  const [applications, setApplications] = useState<PreThesisApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<FilterTab>('all');

  const [selectedApplication, setSelectedApplication] = useState<PreThesisApplication | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const data = await applicationService.getInstructorPreThesisStudents(currentPeriod?.id);
      setApplications(data);
    } catch (error) {
      console.error('Failed to fetch pre-thesis students:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentPeriod?.id]);

  // Helper to check submission status
  const hasPhase1Submission = (app: PreThesisApplication) => {
    return app.submissions?.some(s => s.phase === 1 && s.type === 'REPORT') || false;
  };

  const hasPhase2Submission = (app: PreThesisApplication) => {
    return app.submissions?.some(s => s.phase === 2 && s.type === 'REPORT') || false;
  };

  // Filter applications based on tab
  const filteredApplications = applications.filter(app => {
    switch (filterTab) {
      case 'accepted':
        return app.status === 'INSTRUCTOR_ACCEPTED';
      case 'verified':
        return app.status === 'VERIFIED';
      case 'phase1-submitted':
        return hasPhase1Submission(app);
      case 'phase2-submitted':
        return hasPhase2Submission(app);
      default:
        return true;
    }
  });

  // Calculate statistics
  const stats = {
    total: applications.length,
    accepted: applications.filter(a => a.status === 'INSTRUCTOR_ACCEPTED').length,
    verified: applications.filter(a => a.status === 'VERIFIED').length,
    phase1Submitted: applications.filter(a => hasPhase1Submission(a)).length,
    phase2Submitted: applications.filter(a => hasPhase2Submission(a)).length,
  };

  // User-friendly labels for filter tabs
  const getFilterLabel = (tab: FilterTab): string => {
    const labels: Record<FilterTab, string> = {
      'all': 'this semester',
      'accepted': 'Accepted',
      'verified': 'Verified',
      'phase1-submitted': 'Phase 1 Done',
      'phase2-submitted': 'Phase 2 Done',
    };
    return labels[tab];
  };

  const handleViewDetails = (application: PreThesisApplication) => {
    setSelectedApplication(application);
    setIsDetailModalOpen(true);
  };

  const handleDownloadFile = async (submissionId: string, fileName: string) => {
    try {
      const blob = await applicationService.downloadSubmissionFile(submissionId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Failed to download file:', error);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex justify-between items-center">
        <SemesterSelector />
        <div className="flex items-center space-x-3">
          <Button
            variant="secondary"
            onClick={fetchData}
            className="flex items-center space-x-1"
          >
            <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Statistics Cards - CLICKABLE */}
      <div className="grid grid-cols-5 gap-4">
        <button
          onClick={() => setFilterTab('all')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            filterTab === 'all'
              ? 'bg-gray-200'
              : 'bg-white hover:bg-gray-50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats.total}</div>
          <div className="text-xs text-gray-600 mt-1">Total Students</div>
        </button>
        <button
          onClick={() => setFilterTab('accepted')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            filterTab === 'accepted'
              ? 'bg-amber-100'
              : 'bg-white hover:bg-amber-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats.accepted}</div>
          <div className="text-xs text-amber-600 mt-1">Accepted</div>
        </button>
        <button
          onClick={() => setFilterTab('verified')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            filterTab === 'verified'
              ? 'bg-green-100'
              : 'bg-white hover:bg-green-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats.verified}</div>
          <div className="text-xs text-green-600 mt-1">Verified</div>
        </button>
        <button
          onClick={() => setFilterTab('phase1-submitted')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            filterTab === 'phase1-submitted'
              ? 'bg-blue-100'
              : 'bg-white hover:bg-blue-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats.phase1Submitted}</div>
          <div className="text-xs text-blue-600 mt-1">Phase 1 Done</div>
        </button>
        <button
          onClick={() => setFilterTab('phase2-submitted')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            filterTab === 'phase2-submitted'
              ? 'bg-purple-100'
              : 'bg-white hover:bg-purple-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats.phase2Submitted}</div>
          <div className="text-xs text-purple-600 mt-1">Phase 2 Done</div>
        </button>
      </div>

      {/* Content Card */}
      <div className="bg-white rounded-lg shadow-sm">
        {/* Content */}
        <div className="p-4">
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946] mx-auto"></div>
            </div>
          ) : filteredApplications.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-gray-600">
                {filterTab === 'all'
                  ? 'No pre-thesis students found for this semester.'
                  : `No students in ${getFilterLabel(filterTab)} status.`}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredApplications.map((application) => (
                <InstructorPreThesisCard
                  key={application.id}
                  application={application}
                  phase1Deadline={currentPeriod?.phase1Deadline}
                  phase2Deadline={currentPeriod?.phase2Deadline}
                  onViewDetails={handleViewDetails}
                  onDownloadFile={handleDownloadFile}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Detail Modal */}
      {selectedApplication && (
        <PreThesisDetailModal
          isOpen={isDetailModalOpen}
          onClose={() => {
            setIsDetailModalOpen(false);
            setSelectedApplication(null);
          }}
          application={selectedApplication}
          phase1Deadline={currentPeriod?.phase1Deadline}
          phase2Deadline={currentPeriod?.phase2Deadline}
          onDownloadFile={handleDownloadFile}
        />
      )}
    </div>
  );
}
