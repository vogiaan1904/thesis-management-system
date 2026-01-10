import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useSemester, getSemesterStatusLabel } from '../../contexts/SemesterContext';
import { applicationService } from '../../services/api';
import { ThesisApplication } from '../../types';
import { Card, CardHeader, CardBody } from '../../components/common/Card';
import StatusBadge from '../../components/common/StatusBadge';
import SemesterSelector from '../../components/common/SemesterSelector';
import { FileText, Search, Clock } from 'lucide-react';

export default function StudentDashboard() {
  useAuth();
  const { currentSemester, isRegistrationOpen } = useSemester();
  const [applications, setApplications] = useState<ThesisApplication[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchApplications = async () => {
      try {
        setLoading(true);
        const data = await applicationService.getByStudent(currentSemester?.id);
        setApplications(data);
      } catch (error) {
        console.error('Failed to fetch applications:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchApplications();
  }, [currentSemester?.id]);

  const pendingCount = applications.filter(
    (a) => a.status === 'PENDING_INSTRUCTOR_REVIEW'
  ).length;
  const acceptedCount = applications.filter(
    (a) =>
      a.status === 'INSTRUCTOR_ACCEPTED' ||
      a.status === 'VERIFIED'
  ).length;

  // Get max applications allowed
  const maxApplications = currentSemester?.maxApplicationsPerStudent ?? 3;
  const activeApplicationsCount = applications.filter(
    (a) => a.status !== 'INSTRUCTOR_DENIED' && a.status !== 'DEPARTMENT_REVOKED'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <h1 className="text-2xl font-bold text-gray-900">My Applications</h1>
          <SemesterSelector />
        </div>
        <Link
          to="/student/topics"
          className={`px-4 py-2 rounded-md transition-colors flex items-center space-x-2 ${
            isRegistrationOpen
              ? 'bg-[#7C2946] text-white hover:bg-[#5a1f33]'
              : 'bg-gray-300 text-gray-600 cursor-not-allowed'
          }`}
          onClick={(e) => !isRegistrationOpen && e.preventDefault()}
        >
          <Search className="h-5 w-5" />
          <span>Browse Topics</span>
        </Link>
      </div>

      {/* Combined Semester Info & Stats Bar */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 px-6 py-3">
        <div className="flex items-center justify-between">
          {/* Left: Semester status + Application count */}
          <div className="flex items-center space-x-4 text-sm">
            {currentSemester && (
              <>
                <div className="flex items-center space-x-2">
                  <Clock className="h-4 w-4 text-gray-400" />
                  <span className="font-medium text-gray-700">{currentSemester.code}</span>
                  <span className="text-gray-500">-</span>
                  <span className="text-gray-600">{getSemesterStatusLabel(currentSemester.status)}</span>
                </div>
                <span className="text-gray-300">|</span>
                <div className="flex items-center space-x-2">
                  <span className="text-gray-600">Applications:</span>
                  <span className={`font-semibold tabular-nums ${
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
              </>
            )}
          </div>

          {/* Right: Stats */}
          <div className="flex items-center space-x-4 text-sm">
            <span className="text-gray-500">
              Total: <span className="font-semibold text-gray-900 tabular-nums inline-block min-w-[1.5rem] text-right">{applications.length}</span>
            </span>
            <span className="text-gray-300">|</span>
            <span className="text-gray-500">
              Pending: <span className="font-semibold text-yellow-600 tabular-nums inline-block min-w-[1.5rem] text-right">{pendingCount}</span>
            </span>
            <span className="text-gray-300">|</span>
            <span className="text-gray-500">
              Accepted: <span className="font-semibold text-green-600 tabular-nums inline-block min-w-[1.5rem] text-right">{acceptedCount}</span>
            </span>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader>
          <h2 className="text-xl font-semibold text-gray-900">
            My Applications
          </h2>
        </CardHeader>
        <CardBody>
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-2 text-gray-600">Loading applications...</p>
            </div>
          ) : applications.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">
                You haven't submitted any applications yet.
              </p>
              <Link
                to="/student/topics"
                className="text-blue-600 hover:underline mt-2 inline-block"
              >
                Browse available topics
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-semibold text-gray-900">
                        {app.topic?.titleVn}
                      </h3>
                      <p className="text-sm text-gray-600">
                        Instructor: {app.topic?.instructor?.fullName}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        Applied: {new Date(app.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <StatusBadge status={app.status} />
                  </div>
                  {app.instructorComment && (
                    <div className="mt-3 p-3 bg-gray-50 rounded text-sm">
                      <p className="font-medium text-gray-700">
                        Instructor Notes:
                      </p>
                      <p className="text-gray-600">{app.instructorComment}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
