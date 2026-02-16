import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod, getPeriodStatusLabel } from '../../contexts/PeriodContext';
import { useMyApplications, useMyThesis } from '../../hooks';
import { Card, CardHeader, CardBody } from '../../components/common/Card';
import StatusBadge from '../../components/common/StatusBadge';
import SemesterSelector from '../../components/common/SemesterSelector';
import ThesisStatusBadge from '../../components/thesis/ThesisStatusBadge';
import { FileText, Clock, ArrowRight, GraduationCap, ChevronRight } from 'lucide-react';

type StatusFilter = 'all' | 'pending' | 'denied';

export default function MyPreThesis() {
  useAuth();
  const navigate = useNavigate();
  const { currentPeriod } = usePeriod();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  // Use React Query hook for applications - automatically caches and deduplicates
  const { data: applications = [], isLoading: loading } = useMyApplications(currentPeriod?.id);

  // Get current thesis
  const { data: thesis } = useMyThesis(currentPeriod?.id);

  // Get the active pre-thesis (first accepted/verified application for current period)
  const activePreThesis = applications.find(
    (a) => a.status === 'INSTRUCTOR_ACCEPTED' || a.status === 'VERIFIED'
  );

  // Filter out active pre-thesis from applications list to avoid duplication
  const otherApplications = applications.filter(
    (a) => !activePreThesis || a.id !== activePreThesis.id
  );

  const pendingApplications = otherApplications.filter(
    (a) => a.status === 'PENDING_INSTRUCTOR_REVIEW'
  );
  const pendingCount = pendingApplications.length;
  const deniedApplications = otherApplications.filter(
    (a) => a.status === 'INSTRUCTOR_DENIED' || a.status === 'ADMIN_REVOKED' ||
         a.status === 'INVALID_CREDITS' || a.status === 'NOT_ENROLLED_EDUSOFT'
  );
  const deniedCount = deniedApplications.length;

  // Filter applications based on selected filter
  const filteredApplications = statusFilter === 'all'
    ? otherApplications
    : statusFilter === 'pending'
      ? pendingApplications
      : deniedApplications;

  // Get max applications allowed
  const maxApplications = currentPeriod?.maxApplicationsPerStudent ?? 3;
  const activeApplicationsCount = applications.filter(
    (a) => a.status !== 'INSTRUCTOR_DENIED' && a.status !== 'ADMIN_REVOKED'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <SemesterSelector />
      </div>

      {/* Semester Info Bar */}
      {currentPeriod && (
        <div className="bg-white rounded-lg shadow-sm px-6 py-3">
          <div className="flex items-center space-x-4 text-sm">
            <div className="flex items-center space-x-1.5">
              <Clock className="h-4 w-4 text-gray-500" strokeWidth={1.5} />
              <span className="text-gray-700">{currentPeriod.code}</span>
              <span className="text-gray-500">-</span>
              <span className="text-gray-600">{getPeriodStatusLabel(currentPeriod.status)}</span>
            </div>
            <span className="text-gray-300">|</span>
            <div className="flex items-center space-x-1.5">
              <span className="text-gray-600">Applications:</span>
              <span className={`tabular-nums ${
                activeApplicationsCount >= maxApplications ? 'text-red-600' : 'text-green-600'
              }`}>
                {activeApplicationsCount}/{maxApplications}
              </span>
              {activeApplicationsCount >= maxApplications && (
                <span className="text-xs text-red-600 bg-red-50 px-2 py-0.5 rounded">
                  Max reached
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Active Pre-Thesis Card - Only shows if student has accepted/verified application */}
      {activePreThesis && (
        <div className="bg-white rounded-lg shadow-sm border-l-4 border-l-[#7C2946] p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <GraduationCap className="h-5 w-5 text-[#7C2946]" strokeWidth={1.5} />
              <h2 className="text-lg font-semibold text-gray-900">Your Active Pre-Thesis</h2>
            </div>
            <StatusBadge status={activePreThesis.status} />
          </div>

          {/* Topic info */}
          <div className="mb-4">
            <p className="text-xs text-gray-500">{activePreThesis.topic?.topicCode}</p>
            <h3 className="font-medium text-gray-900 mt-1">{activePreThesis.topic?.title}</h3>
            <p className="text-sm text-gray-600 mt-1">
              Instructor: {activePreThesis.topic?.instructor?.fullName}
            </p>
          </div>

          {/* Deadline info - if available from period */}
          {currentPeriod && (currentPeriod.phase1Deadline || currentPeriod.phase2Deadline) && (
            <div className="flex items-center space-x-4 text-sm mb-4">
              {currentPeriod.phase1Deadline && (
                <div className="flex items-center space-x-1.5">
                  <Clock className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
                  <span className="text-gray-600">
                    Phase 1: {new Date(currentPeriod.phase1Deadline).toLocaleDateString()}
                  </span>
                </div>
              )}
              {currentPeriod.phase2Deadline && (
                <div className="flex items-center space-x-1.5">
                  <Clock className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
                  <span className="text-gray-600">
                    Phase 2: {new Date(currentPeriod.phase2Deadline).toLocaleDateString()}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* CTA Button */}
          <button
            onClick={() => navigate(`/student/pre-thesis/${activePreThesis.id}`)}
            className="flex items-center text-[#7C2946] hover:underline text-sm font-medium"
          >
            View Details & Submit Deliverables
            <ArrowRight className="w-4 h-4 ml-1" />
          </button>
        </div>
      )}

      {/* My Applications Section */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-900 flex items-center space-x-2">
          <FileText className="h-5 w-5 text-gray-500" strokeWidth={1.5} />
          <span>My Applications</span>
        </h2>

        {/* Statistics Cards - CLICKABLE */}
        <div className="grid grid-cols-3 gap-4">
          <button
            onClick={() => setStatusFilter('all')}
            className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
              statusFilter === 'all'
                ? 'bg-gray-200'
                : 'bg-white hover:bg-gray-50'
            }`}
          >
            <div className="text-2xl font-semibold text-gray-900 tabular-nums">{otherApplications.length}</div>
            <div className="text-xs text-gray-600 mt-1">Total</div>
          </button>
          <button
            onClick={() => setStatusFilter('pending')}
            className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
              statusFilter === 'pending'
                ? 'bg-yellow-100'
                : 'bg-white hover:bg-yellow-50/50'
            }`}
          >
            <div className="text-2xl font-semibold text-gray-900 tabular-nums">{pendingCount}</div>
            <div className="text-xs text-yellow-600 mt-1">Pending</div>
          </button>
          <button
            onClick={() => setStatusFilter('denied')}
            className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
              statusFilter === 'denied'
                ? 'bg-red-100'
                : 'bg-white hover:bg-red-50/50'
            }`}
          >
            <div className="text-2xl font-semibold text-gray-900 tabular-nums">{deniedCount}</div>
            <div className="text-xs text-red-600 mt-1">Denied</div>
          </button>
        </div>
      </div>

      {/* Active Thesis Card */}
      {thesis && (
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <div className="flex items-center space-x-2">
                <GraduationCap className="h-5 w-5 text-[#7C2946]" />
                <h2 className="text-xl font-semibold text-gray-900">My Thesis</h2>
              </div>
              <Link
                to="/student/my-thesis"
                className="text-[#7C2946] hover:underline text-sm flex items-center"
              >
                View Details
                <ArrowRight className="w-4 h-4 ml-1" />
              </Link>
            </div>
          </CardHeader>
          <CardBody>
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h3 className="font-medium text-gray-900">
                  {thesis.customTitle || thesis.registration?.topic?.title}
                </h3>
                <p className="text-sm text-gray-600 mt-1">
                  {thesis.registration?.topic?.topicCode} • {thesis.registration?.topic?.periodRef?.code}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  Instructor: {thesis.registration?.topic?.instructor?.fullName}
                </p>
                {thesis.registration?.topic?.periodRef?.phase1Deadline && thesis.status === 'IN_PROGRESS' && (
                  <p className="text-sm text-yellow-600 mt-2">
                    📅 Phase 1 deadline: {new Date(thesis.registration.topic.periodRef.phase1Deadline).toLocaleDateString()}
                  </p>
                )}
                {thesis.registration?.topic?.periodRef?.phase2Deadline && thesis.status === 'PHASE1_SUBMITTED' && (
                  <p className="text-sm text-yellow-600 mt-2">
                    📅 Phase 2 deadline: {new Date(thesis.registration.topic.periodRef.phase2Deadline).toLocaleDateString()}
                  </p>
                )}
              </div>
              <ThesisStatusBadge status={thesis.status} />
            </div>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardBody>
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946] mx-auto"></div>
              <p className="mt-2 text-gray-600">Loading applications...</p>
            </div>
          ) : otherApplications.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" strokeWidth={1.5} />
              <p className="text-gray-600">
                {activePreThesis
                  ? 'No other applications. Your active pre-thesis is shown above.'
                  : 'You haven\'t submitted any applications yet.'}
              </p>
              {!activePreThesis && (
                <Link
                  to="/student/topics"
                  className="text-[#7C2946] hover:underline mt-2 inline-block"
                >
                  Browse available topics
                </Link>
              )}
            </div>
          ) : filteredApplications.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" strokeWidth={1.5} />
              <p className="text-gray-600">
                No {statusFilter === 'pending' ? 'pending' : statusFilter === 'denied' ? 'denied' : ''} applications.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredApplications.map((app) => (
                <button
                  key={app.id}
                  onClick={() => navigate(`/student/pre-thesis/${app.id}`)}
                  className="w-full text-left bg-white shadow-sm rounded-lg p-4 hover:shadow-md transition-shadow cursor-pointer group"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-gray-500 mb-1">
                        {app.topic?.topicCode}
                      </p>
                      <h3 className="font-semibold text-gray-900 group-hover:text-[#7C2946] transition-colors">
                        {app.topic?.title}
                      </h3>
                      <p className="text-sm text-gray-600 mt-2">
                        Instructor: {app.topic?.instructor?.fullName}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        Applied: {new Date(app.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center space-x-3">
                      <StatusBadge status={app.status} />
                      <ChevronRight className="h-5 w-5 text-gray-400 group-hover:text-[#7C2946] transition-colors" strokeWidth={1.5} />
                    </div>
                  </div>
                  {app.instructorComment && (
                    <div className="mt-3 p-3 bg-gray-50 rounded text-sm">
                      <p className="font-medium text-gray-700">
                        Instructor Notes:
                      </p>
                      <p className="text-gray-600">{app.instructorComment}</p>
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
