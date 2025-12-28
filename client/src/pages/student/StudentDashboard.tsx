import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useSemester } from '../../contexts/SemesterContext';
import { applicationService } from '../../services/api';
import { ThesisApplication } from '../../types';
import { Card, CardHeader, CardBody } from '../../components/common/Card';
import StatusBadge from '../../components/common/StatusBadge';
import SemesterSelector from '../../components/common/SemesterSelector';
import RegistrationPeriodBanner from '../../components/common/RegistrationPeriodBanner';
import { FileText, Search, Clock, CheckCircle, Calendar } from 'lucide-react';

export default function StudentDashboard() {
  useAuth();
  const { currentSemester, isRegistrationOpen } = useSemester();
  const [applications, setApplications] = useState<ThesisApplication[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchApplications = async () => {
      try {
        const data = await applicationService.getByStudent();
        setApplications(data);
      } catch (error) {
        console.error('Failed to fetch applications:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchApplications();
  }, []);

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
          <h1 className="text-3xl font-bold text-gray-900">Student Dashboard</h1>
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

      {/* Registration Period Banner */}
      <RegistrationPeriodBanner />

      {/* Application Limit Info */}
      {currentSemester && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Calendar className="h-4 w-4 text-gray-500" />
              <span className="text-sm text-gray-700">
                Applications for <span className="font-semibold">{currentSemester.code}</span>:
              </span>
              <span className={`text-sm font-medium ${
                activeApplicationsCount >= maxApplications ? 'text-red-600' : 'text-green-600'
              }`}>
                {activeApplicationsCount} / {maxApplications}
              </span>
            </div>
            {activeApplicationsCount >= maxApplications && (
              <span className="text-xs text-red-600 bg-red-50 px-2 py-1 rounded">
                Maximum applications reached
              </span>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardBody className="flex items-center space-x-4">
            <div className="p-3 bg-blue-100 rounded-full">
              <FileText className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Total Applications</p>
              <p className="text-2xl font-bold text-gray-900">
                {applications.length}
              </p>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="flex items-center space-x-4">
            <div className="p-3 bg-yellow-100 rounded-full">
              <Clock className="h-6 w-6 text-yellow-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Pending Review</p>
              <p className="text-2xl font-bold text-gray-900">{pendingCount}</p>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="flex items-center space-x-4">
            <div className="p-3 bg-green-100 rounded-full">
              <CheckCircle className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Accepted</p>
              <p className="text-2xl font-bold text-gray-900">
                {acceptedCount}
              </p>
            </div>
          </CardBody>
        </Card>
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
