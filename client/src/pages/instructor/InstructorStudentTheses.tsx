import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { thesisService, registrationFormService } from '../../services/api';
import { Thesis, RegistrationFormSignatureStatus } from '../../types';
import Button from '../../components/common/Button';
import SemesterSelector from '../../components/common/SemesterSelector';
import InstructorThesisCard from '../../components/instructor/InstructorThesisCard';
import InstructorSignatureModal from '../../components/instructor/InstructorSignatureModal';
import ThesisDetailModal from '../../components/instructor/ThesisDetailModal';
import { RefreshCw, GraduationCap } from 'lucide-react';

type FilterTab = 'all' | 'needs-signature' | 'in-progress' | 'phase1-submitted' | 'phase2-submitted' | 'completed';

export default function InstructorStudentTheses() {
  useAuth();
  const navigate = useNavigate();
  const { currentPeriod } = usePeriod();

  const [theses, setTheses] = useState<Thesis[]>([]);
  const [signatureStatuses, setSignatureStatuses] = useState<Record<string, RegistrationFormSignatureStatus>>({});
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<FilterTab>('all');

  const [selectedThesis, setSelectedThesis] = useState<Thesis | null>(null);
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const thesesData = await thesisService.getInstructorStudents(currentPeriod?.id);
      setTheses(thesesData);

      // Fetch signature statuses for all theses that have registrationId
      const thesesWithRegistration = thesesData.filter(thesis => thesis.registrationId);
      const statusPromises = thesesWithRegistration.map(thesis =>
        registrationFormService.getSignatureStatus(thesis.registrationId!)
          .then(status => ({ registrationId: thesis.registrationId!, status }))
          .catch(() => ({ registrationId: thesis.registrationId!, status: null }))
      );

      const statuses = await Promise.all(statusPromises);
      const statusMap: Record<string, RegistrationFormSignatureStatus> = {};
      statuses.forEach(({ registrationId, status }) => {
        if (status) {
          statusMap[registrationId] = status;
        }
      });
      setSignatureStatuses(statusMap);
    } catch (error) {
      console.error('Failed to fetch student theses:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentPeriod?.id]);

  // Filter theses based on tab
  const filteredTheses = theses.filter(thesis => {
    const signatureStatus = thesis.registrationId ? signatureStatuses[thesis.registrationId] : undefined;

    switch (filterTab) {
      case 'needs-signature':
        return signatureStatus && !signatureStatus.instructorSigned;
      case 'in-progress':
        return thesis.status === 'IN_PROGRESS';
      case 'phase1-submitted':
        return thesis.status === 'PHASE1_SUBMITTED';
      case 'phase2-submitted':
        return thesis.status === 'PHASE2_SUBMITTED';
      case 'completed':
        return thesis.status === 'COMPLETED';
      default:
        return true;
    }
  });

  // Calculate statistics
  const stats = {
    total: theses.length,
    needsSignature: theses.filter(t => {
      if (!t.registrationId) return false;
      const status = signatureStatuses[t.registrationId];
      return status && !status.instructorSigned;
    }).length,
    phase1Submitted: theses.filter(t =>
      t.status === 'PHASE1_SUBMITTED' || t.status === 'PHASE2_SUBMITTED' || t.status === 'COMPLETED'
    ).length,
    phase2Submitted: theses.filter(t =>
      t.status === 'PHASE2_SUBMITTED' || t.status === 'COMPLETED'
    ).length,
    completed: theses.filter(t => t.status === 'COMPLETED').length,
  };

  const handleViewDetails = (thesis: Thesis) => {
    setSelectedThesis(thesis);
    setIsDetailModalOpen(true);
  };

  const handleEditInfo = (thesis: Thesis) => {
    navigate(`/thesis/${thesis.id}/edit`);
  };

  const handleSignForm = (thesis: Thesis) => {
    setSelectedThesis(thesis);
    setIsSignatureModalOpen(true);
  };

  const handleDownloadForm = async (registrationId: string) => {
    try {
      await registrationFormService.downloadFormWithSignatures(registrationId);
    } catch (error) {
      console.error('Failed to download form:', error);
    }
  };

  const handleSignatureSuccess = () => {
    fetchData(); // Refresh data after signature change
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

      {/* Statistics Cards */}
      <div className="grid grid-cols-5 gap-4">
        <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
          <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">{stats.total}</div>
          <div className="text-sm text-gray-600">Total Students</div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
          <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">{stats.needsSignature}</div>
          <div className="text-sm text-amber-600">Needs Signature</div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
          <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">{stats.phase1Submitted}</div>
          <div className="text-sm text-blue-600">Phase 1 Done</div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
          <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">{stats.phase2Submitted}</div>
          <div className="text-sm text-purple-600">Phase 2 Done</div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
          <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">{stats.completed}</div>
          <div className="text-sm text-green-600">Completed</div>
        </div>
      </div>

      {/* Content Card */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {/* Filter Tabs */}
        <div className="border-b border-gray-200 px-4">
          <nav className="flex space-x-4 overflow-x-auto">
            <button
              onClick={() => setFilterTab('all')}
              className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${
                filterTab === 'all'
                  ? 'border-[#7C2946] text-[#7C2946]'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              All Students
              <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600">
                {theses.length}
              </span>
            </button>
            <button
              onClick={() => setFilterTab('needs-signature')}
              className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${
                filterTab === 'needs-signature'
                  ? 'border-[#7C2946] text-[#7C2946]'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Needs Signature
              {stats.needsSignature > 0 && (
                <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-amber-100 text-amber-800 font-semibold">
                  {stats.needsSignature}
                </span>
              )}
            </button>
            <button
              onClick={() => setFilterTab('in-progress')}
              className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${
                filterTab === 'in-progress'
                  ? 'border-[#7C2946] text-[#7C2946]'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              In Progress
            </button>
            <button
              onClick={() => setFilterTab('phase1-submitted')}
              className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${
                filterTab === 'phase1-submitted'
                  ? 'border-[#7C2946] text-[#7C2946]'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Phase 1 Submitted
            </button>
            <button
              onClick={() => setFilterTab('phase2-submitted')}
              className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${
                filterTab === 'phase2-submitted'
                  ? 'border-[#7C2946] text-[#7C2946]'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Phase 2 Submitted
            </button>
            <button
              onClick={() => setFilterTab('completed')}
              className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${
                filterTab === 'completed'
                  ? 'border-[#7C2946] text-[#7C2946]'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Completed
            </button>
          </nav>
        </div>

        {/* Content */}
        <div className="p-4">
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946] mx-auto"></div>
            </div>
          ) : filteredTheses.length === 0 ? (
            <div className="text-center py-12">
              <GraduationCap className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-gray-600">
                {filterTab === 'all'
                  ? 'No student theses found for this semester.'
                  : `No theses in "${filterTab.replace(/-/g, ' ')}" status.`}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTheses.map((thesis) => (
                <InstructorThesisCard
                  key={thesis.id}
                  thesis={thesis}
                  signatureStatus={thesis.registrationId ? signatureStatuses[thesis.registrationId] : undefined}
                  phase1Deadline={currentPeriod?.phase1Deadline}
                  phase2Deadline={currentPeriod?.phase2Deadline}
                  onViewDetails={handleViewDetails}
                  onEditInfo={handleEditInfo}
                  onSignForm={handleSignForm}
                  onDownloadForm={handleDownloadForm}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Signature Modal */}
      {selectedThesis && selectedThesis.registrationId && (
        <InstructorSignatureModal
          isOpen={isSignatureModalOpen}
          onClose={() => {
            setIsSignatureModalOpen(false);
            setSelectedThesis(null);
          }}
          thesis={selectedThesis}
          signatureStatus={signatureStatuses[selectedThesis.registrationId]}
          onSuccess={handleSignatureSuccess}
        />
      )}

      {/* Detail Modal */}
      {selectedThesis && (
        <ThesisDetailModal
          isOpen={isDetailModalOpen}
          onClose={() => {
            setIsDetailModalOpen(false);
            setSelectedThesis(null);
          }}
          thesis={selectedThesis}
          phase1Deadline={currentPeriod?.phase1Deadline}
          phase2Deadline={currentPeriod?.phase2Deadline}
        />
      )}
    </div>
  );
}
