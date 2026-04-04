import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { useMyApplications } from '../../hooks';
import StatusBadge from '../../components/common/StatusBadge';

import { FileText, ChevronRight, ArrowRight, MessageSquare } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';

type StatusFilter = 'all' | 'pending' | 'denied';

export default function MyPreThesis() {
  useAuth();
  const navigate = useNavigate();
  const { currentPeriod } = usePeriod();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const { data: applications = [], isLoading: loading } = useMyApplications(currentPeriod?.id);

  const pendingApplications = applications.filter(
    (a) => a.status === 'PENDING_INSTRUCTOR_REVIEW'
  );
  const pendingCount = pendingApplications.length;
  const deniedApplications = applications.filter(
    (a) => a.status === 'INSTRUCTOR_DENIED' || a.status === 'ADMIN_REVOKED' ||
         a.status === 'INVALID_CREDITS' || a.status === 'NOT_ENROLLED_EDUSOFT'
  );
  const deniedCount = deniedApplications.length;

  const filteredApplications = statusFilter === 'all'
    ? applications
    : statusFilter === 'pending'
      ? pendingApplications
      : deniedApplications;


  return (
    <div className="space-y-5">
      <PageHeader title="Pre-Thesis Applications" />

        {/* Stat Filter Cards */}
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => setStatusFilter('all')}
            className={`min-w-[10rem] rounded-lg shadow-sm p-4 text-left transition-all hover:shadow-md bg-white border-2 ${
              statusFilter === 'all' ? 'border-[#7C2946]/30 shadow-md' : 'border-transparent hover:bg-gray-50'
            }`}
          >
            <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-gray-100 text-gray-700">Total</span>
            <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{applications.length}</div>
          </button>
          <button
            onClick={() => setStatusFilter('pending')}
            className={`min-w-[10rem] rounded-lg shadow-sm p-4 text-left transition-all hover:shadow-md bg-white border-2 ${
              statusFilter === 'pending' ? 'border-[#7C2946]/30 shadow-md' : 'border-transparent hover:bg-gray-50'
            }`}
          >
            <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-amber-100 text-amber-700">Pending</span>
            <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{pendingCount}</div>
          </button>
          <button
            onClick={() => setStatusFilter('denied')}
            className={`min-w-[10rem] rounded-lg shadow-sm p-4 text-left transition-all hover:shadow-md bg-white border-2 ${
              statusFilter === 'denied' ? 'border-[#7C2946]/30 shadow-md' : 'border-transparent hover:bg-gray-50'
            }`}
          >
            <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-rose-100 text-rose-700">Denied</span>
            <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{deniedCount}</div>
          </button>
        </div>

        {/* Application List */}
        {loading ? (
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946] mx-auto"></div>
            <p className="mt-3 text-sm text-gray-500">Loading applications...</p>
          </div>
        ) : applications.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-sm text-gray-600">
              You haven't submitted any applications yet.
            </p>
            <Link
              to="/student/topics"
              className="text-xs font-medium text-[#7C2946] hover:text-[#631d38] mt-2 inline-block transition-colors"
            >
              Browse available topics
            </Link>
          </div>
        ) : filteredApplications.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-sm text-gray-600">
              No {statusFilter === 'pending' ? 'pending' : 'denied'} applications.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredApplications.map((app) => (
              <div
                key={app.id}
                className="bg-white rounded-lg shadow-sm hover:shadow-md transition-all duration-150"
              >
                <button
                  onClick={() => navigate(`/student/pre-thesis/${app.id}`)}
                  className="w-full text-left group"
                >
                  <div className="px-5 pt-4 pb-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[15px] font-bold text-gray-900 group-hover:text-[#7C2946] transition-colors leading-tight">
                          {app.topic?.title}
                        </h3>
                        <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-400">
                          <span>{app.topic?.topicCode}</span>
                          <span>·</span>
                          <span>
                            Instructor <span className="text-gray-600 font-medium">{app.topic?.instructor?.fullName}</span>
                          </span>
                          <span>·</span>
                          <span>{new Date(app.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {app.instructorComment && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium text-gray-500 bg-gray-100 rounded-md" title="Has instructor notes">
                            <MessageSquare className="h-3 w-3" strokeWidth={1.5} />
                            Note
                          </span>
                        )}
                        <StatusBadge status={app.status} size="sm" />
                        <ChevronRight className="h-4 w-4 text-gray-300 group-hover:text-[#7C2946] transition-colors" strokeWidth={1.5} />
                      </div>
                    </div>
                  </div>
                </button>

                {/* Go to Pre-Thesis button for verified applications */}
                {app.status === 'VERIFIED' && app.preThesis?.id && (
                  <div className="px-5 py-2.5 border-t border-gray-100 flex items-center justify-end">
                    <Link
                      to="/student/my-pre-thesis"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7C2946] hover:text-[#631d38] transition-colors"
                    >
                      Go to Pre-Thesis
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </Link>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
    </div>
  );
}
