import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { useInstructorPreTheses } from '../../hooks/usePreThesis';
import { PreThesis } from '../../types';
import InstructorPreThesisCard from '../../components/instructor/InstructorPreThesisCard';
import { FileText } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';

type FilterTab = 'all' | 'has-submissions';

export default function InstructorPreThesisStudents() {
  useAuth();
  const navigate = useNavigate();
  const { currentPeriod } = usePeriod();

  const { data: preTheses = [], isLoading: loading } = useInstructorPreTheses(currentPeriod?.id);

  const [filterTab] = useState<FilterTab>('all');

  const hasSubmissions = (pt: PreThesis) => (pt.submissions?.length || 0) > 0;

  const filteredPreTheses = preTheses.filter(pt => {
    if (filterTab === 'has-submissions') return hasSubmissions(pt);
    return true;
  });

  const stats = {
    total: preTheses.length,
    hasSubmissions: preTheses.filter(pt => hasSubmissions(pt)).length,
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Student Pre-Theses" />
      {/* Content Card */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="p-4">
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946] mx-auto"></div>
            </div>
          ) : filteredPreTheses.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-sm text-gray-600">
                {filterTab === 'all'
                  ? 'No pre-thesis students found for this semester.'
                  : 'No students with submissions yet.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPreTheses.map((preThesis) => (
                <InstructorPreThesisCard
                  key={preThesis.id}
                  preThesis={preThesis}
                  submissionDeadline={currentPeriod?.submissionDeadline}
                  onClick={() => navigate(`/instructor/pre-thesis/${preThesis.id}`)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
