import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useSemester } from '../../contexts/SemesterContext';
import { applicationService } from '../../services/api';
import { ThesisApplication } from '../../types';
import StatusBadge from '../../components/common/StatusBadge';
import Button from '../../components/common/Button';
import SemesterSelector from '../../components/common/SemesterSelector';
import ApplicationReviewModal from '../../components/instructor/ApplicationReviewModal';
import {
  RefreshCw,
  ClipboardList,
  CheckCircle,
  XCircle,
  Clock,
} from 'lucide-react';

type FilterTab = 'pending' | 'all';

export default function InstructorApplications() {
  useAuth();
  const { currentSemester } = useSemester();

  const [pendingApplications, setPendingApplications] = useState<ThesisApplication[]>([]);
  const [allApplications, setAllApplications] = useState<ThesisApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<FilterTab>('pending');
  const [selectedApplication, setSelectedApplication] = useState<ThesisApplication | null>(null);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      // Fetch both pending reviews and all applications in parallel
      const [pendingData, allData] = await Promise.all([
        applicationService.getPendingReviews(),
        applicationService.getMyStudents(),
      ]);
      setPendingApplications(pendingData);
      setAllApplications(allData);
    } catch (error) {
      console.error('Failed to fetch applications:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentSemester?.id]);

  const acceptedApplications = allApplications.filter(
    (a) => a.status === 'INSTRUCTOR_ACCEPTED' || a.status === 'VERIFIED'
  );
  const deniedApplications = allApplications.filter(
    (a) => a.status === 'INSTRUCTOR_DENIED'
  );

  const handleReviewClick = (app: ThesisApplication) => {
    setSelectedApplication(app);
    setIsReviewModalOpen(true);
  };

  const handleReviewModalClose = () => {
    setIsReviewModalOpen(false);
    setSelectedApplication(null);
    fetchData();
  };

  const displayedApplications = filterTab === 'pending' ? pendingApplications : allApplications;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <h1 className="text-2xl font-bold text-gray-900">Applications</h1>
          <SemesterSelector />
        </div>
        <Button
          variant="outline"
          onClick={fetchData}
          className="flex items-center space-x-2"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Stats Bar */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 px-6 py-3">
        <div className="flex items-center space-x-6 text-sm">
          <div className="flex items-center space-x-2">
            <Clock className="h-4 w-4 text-yellow-500" />
            <span className="text-gray-500">
              Pending: <span className="font-semibold text-yellow-600 tabular-nums">{pendingApplications.length}</span>
            </span>
          </div>
          <span className="text-gray-300">|</span>
          <div className="flex items-center space-x-2">
            <CheckCircle className="h-4 w-4 text-green-500" />
            <span className="text-gray-500">
              Accepted: <span className="font-semibold text-green-600 tabular-nums">{acceptedApplications.length}</span>
            </span>
          </div>
          <span className="text-gray-300">|</span>
          <div className="flex items-center space-x-2">
            <XCircle className="h-4 w-4 text-red-500" />
            <span className="text-gray-500">
              Denied: <span className="font-semibold text-red-600 tabular-nums">{deniedApplications.length}</span>
            </span>
          </div>
          <span className="text-gray-300">|</span>
          <span className="text-gray-500">
            Total: <span className="font-semibold text-gray-900 tabular-nums">{allApplications.length}</span>
          </span>
        </div>
      </div>

      {/* Content Card */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {/* Filter Tabs */}
        <div className="border-b border-gray-200 px-4">
          <nav className="flex space-x-4">
            <button
              onClick={() => setFilterTab('pending')}
              className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
                filterTab === 'pending'
                  ? 'border-[#7C2946] text-[#7C2946]'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Pending Review
              {pendingApplications.length > 0 && (
                <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-yellow-100 text-yellow-800 font-semibold">
                  {pendingApplications.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setFilterTab('all')}
              className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
                filterTab === 'all'
                  ? 'border-[#7C2946] text-[#7C2946]'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              All Applications
              <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600">
                {allApplications.length}
              </span>
            </button>
          </nav>
        </div>

        {/* Content */}
        <div className="p-4">
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946] mx-auto"></div>
            </div>
          ) : displayedApplications.length === 0 ? (
            <div className="text-center py-12">
              <ClipboardList className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-600">
                {filterTab === 'pending'
                  ? 'No pending applications to review.'
                  : 'No applications received yet.'}
              </p>
            </div>
          ) : filterTab === 'pending' ? (
            <div className="space-y-3">
              {pendingApplications.map((app) => (
                <div
                  key={app.id}
                  className="border border-yellow-200 bg-yellow-50 rounded-lg p-4"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-semibold text-gray-900">
                        {app.student?.fullName}
                      </h3>
                      <p className="text-sm text-gray-600">
                        Student ID: {app.student?.userId}
                      </p>
                      <p className="text-sm text-gray-600">
                        Topic: {app.topic?.titleVn}
                      </p>
                      <p className="text-sm text-gray-600">
                        Credits claimed: {app.creditsClaimed}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        Applied: {new Date(app.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Button onClick={() => handleReviewClick(app)} size="sm">
                      Review
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Student
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Topic
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Credits
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {allApplications.map((app) => (
                    <tr key={app.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {app.student?.fullName}
                          </div>
                          <div className="text-sm text-gray-500">
                            {app.student?.userId}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm text-gray-900 max-w-xs truncate">
                          {app.topic?.titleVn}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                        {app.creditsClaimed}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={app.status} size="sm" />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                        {new Date(app.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {app.status === 'PENDING_INSTRUCTOR_REVIEW' && (
                          <Button
                            onClick={() => handleReviewClick(app)}
                            size="sm"
                          >
                            Review
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Application Review Modal */}
      {selectedApplication && (
        <ApplicationReviewModal
          isOpen={isReviewModalOpen}
          onClose={handleReviewModalClose}
          application={selectedApplication}
        />
      )}
    </div>
  );
}
