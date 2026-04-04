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

  const [filterTab, setFilterTab] = useState<FilterTab>('all');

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
      {/* Statistics Cards */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => setFilterTab('all')}
          className={`min-w-[10rem] rounded-lg shadow-sm p-4 text-left transition-all hover:shadow-md bg-white border-2 ${
            filterTab === 'all' ? 'border-[#7C2946]/30 shadow-md' : 'border-transparent hover:bg-gray-50'
          }`}
        >
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-gray-100 text-gray-700">Total Students</span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{stats.total}</div>
        </button>
        <button
          onClick={() => setFilterTab('has-submissions')}
          className={`min-w-[10rem] rounded-lg shadow-sm p-4 text-left transition-all hover:shadow-md bg-white border-2 ${
            filterTab === 'has-submissions' ? 'border-[#7C2946]/30 shadow-md' : 'border-transparent hover:bg-gray-50'
          }`}
        >
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-sky-100 text-sky-700">Has Submissions</span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{stats.hasSubmissions}</div>
        </button>
      </div>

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
