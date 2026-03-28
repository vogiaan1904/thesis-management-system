import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { thesisService, registrationFormService } from '../../services/api';
import { Thesis, RegistrationFormSignatureStatus } from '../../types';
import InstructorThesisCard from '../../components/instructor/InstructorThesisCard';
import { GraduationCap } from 'lucide-react';

type FilterTab = 'all' | 'needs-signature' | 'in-progress' | 'completed';

export default function InstructorStudentTheses() {
  useAuth();
  const navigate = useNavigate();
  const { currentPeriod } = usePeriod();

  const [theses, setTheses] = useState<Thesis[]>([]);
  const [signatureStatuses, setSignatureStatuses] = useState<Record<string, RegistrationFormSignatureStatus>>({});
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<FilterTab>('all');

  const fetchData = async () => {
    try {
      setLoading(true);
      const thesesData = await thesisService.getInstructorStudents(currentPeriod?.id);
      setTheses(thesesData);

      const statusPromises = thesesData.map(thesis =>
        registrationFormService.getSignatureStatus(thesis.id)
          .then(status => ({ thesisId: thesis.id, status }))
          .catch(() => ({ thesisId: thesis.id, status: null }))
      );

      const statuses = await Promise.all(statusPromises);
      const statusMap: Record<string, RegistrationFormSignatureStatus> = {};
      statuses.forEach(({ thesisId, status }) => {
        if (status) {
          statusMap[thesisId] = status;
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

  const filteredTheses = theses.filter(thesis => {
    const sigStatus = signatureStatuses[thesis.id];
    switch (filterTab) {
      case 'needs-signature':
        return sigStatus && !sigStatus.instructorSigned;
      case 'in-progress':
        return thesis.status === 'IN_PROGRESS';
      case 'completed':
        return thesis.status === 'COMPLETED';
      default:
        return true;
    }
  });

  const stats = {
    total: theses.length,
    needsSignature: theses.filter(t => {
      const status = signatureStatuses[t.id];
      return status && !status.instructorSigned;
    }).length,
    inProgress: theses.filter(t => t.status === 'IN_PROGRESS').length,
    completed: theses.filter(t => t.status === 'COMPLETED').length,
  };

  const getFilterLabel = (tab: FilterTab): string => {
    const labels: Record<FilterTab, string> = {
      'all': 'this semester',
      'needs-signature': 'Needs Signature',
      'in-progress': 'In Progress',
      'completed': 'Completed'
    };
    return labels[tab];
  };

  return (
    <div className="space-y-4">
      {/* Statistics Cards */}
      <div className="grid grid-cols-4 gap-4">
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
          onClick={() => setFilterTab('needs-signature')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            filterTab === 'needs-signature'
              ? 'bg-amber-100'
              : 'bg-white hover:bg-amber-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats.needsSignature}</div>
          <div className="text-xs text-amber-600 mt-1">Needs Signature</div>
        </button>
        <button
          onClick={() => setFilterTab('in-progress')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            filterTab === 'in-progress'
              ? 'bg-yellow-100'
              : 'bg-white hover:bg-yellow-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats.inProgress}</div>
          <div className="text-xs text-yellow-600 mt-1">In Progress</div>
        </button>
        <button
          onClick={() => setFilterTab('completed')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            filterTab === 'completed'
              ? 'bg-green-100'
              : 'bg-white hover:bg-green-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{stats.completed}</div>
          <div className="text-xs text-green-600 mt-1">Completed</div>
        </button>
      </div>

      {/* Content Card */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="p-4">
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946] mx-auto"></div>
            </div>
          ) : filteredTheses.length === 0 ? (
            <div className="text-center py-8">
              <GraduationCap className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-sm text-gray-600">
                {filterTab === 'all'
                  ? 'No student theses found for this semester.'
                  : `No theses in ${getFilterLabel(filterTab)} status.`}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTheses.map((thesis) => (
                <InstructorThesisCard
                  key={thesis.id}
                  thesis={thesis}
                  signatureStatus={signatureStatuses[thesis.id]}
                  submissionDeadline={currentPeriod?.submissionDeadline}
                  onClick={() => navigate(`/instructor/thesis/${thesis.id}`)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
