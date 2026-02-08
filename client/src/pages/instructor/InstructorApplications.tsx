import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { applicationService } from '../../services/api';
import { ThesisApplication } from '../../types';
import StatusBadge from '../../components/common/StatusBadge';
import Button from '../../components/common/Button';
import SemesterSelector from '../../components/common/SemesterSelector';
import ApplicationReviewModal from '../../components/instructor/ApplicationReviewModal';
import {
  RefreshCw,
  ClipboardList,
} from 'lucide-react';

type FilterTab = 'all' | 'pending' | 'accepted' | 'denied' | 'verified';

export default function InstructorApplications() {
  useAuth();
  const { currentPeriod } = usePeriod();

  const [pendingApplications, setPendingApplications] = useState<ThesisApplication[]>([]);
  const [allApplications, setAllApplications] = useState<ThesisApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<FilterTab>('pending');
  const [selectedApplication, setSelectedApplication] = useState<ThesisApplication | null>(null);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const periodId = currentPeriod?.id;
      // Fetch both pending reviews and all applications in parallel
      const [pendingData, allData] = await Promise.all([
        applicationService.getPendingReviews(periodId),
        applicationService.getMyStudents(periodId),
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
  }, [currentPeriod?.id]);

  const acceptedApplications = allApplications.filter(
    (a) => a.status === 'INSTRUCTOR_ACCEPTED'
  );
  const verifiedApplications = allApplications.filter(
    (a) => a.status === 'VERIFIED'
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

  // Filter applications based on selected tab
  const displayedApplications =
    filterTab === 'all'
      ? allApplications
      : filterTab === 'pending'
      ? pendingApplications
      : filterTab === 'accepted'
      ? acceptedApplications
      : filterTab === 'denied'
      ? deniedApplications
      : verifiedApplications;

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
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{allApplications.length}</div>
          <div className="text-xs text-gray-600 mt-1">Total</div>
        </button>
        <button
          onClick={() => setFilterTab('pending')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            filterTab === 'pending'
              ? 'bg-yellow-100'
              : 'bg-white hover:bg-yellow-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{pendingApplications.length}</div>
          <div className="text-xs text-yellow-600 mt-1">Pending</div>
        </button>
        <button
          onClick={() => setFilterTab('accepted')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            filterTab === 'accepted'
              ? 'bg-blue-100'
              : 'bg-white hover:bg-blue-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{acceptedApplications.length}</div>
          <div className="text-xs text-blue-600 mt-1">Accepted</div>
        </button>
        <button
          onClick={() => setFilterTab('verified')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            filterTab === 'verified'
              ? 'bg-green-100'
              : 'bg-white hover:bg-green-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{verifiedApplications.length}</div>
          <div className="text-xs text-green-600 mt-1">Verified</div>
        </button>
        <button
          onClick={() => setFilterTab('denied')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            filterTab === 'denied'
              ? 'bg-red-100'
              : 'bg-white hover:bg-red-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{deniedApplications.length}</div>
          <div className="text-xs text-red-600 mt-1">Denied</div>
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
          ) : displayedApplications.length === 0 ? (
            <div className="text-center py-12">
              <ClipboardList className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-gray-600">
                {filterTab === 'pending'
                  ? 'No pending applications to review.'
                  : filterTab === 'accepted'
                  ? 'No accepted applications yet.'
                  : filterTab === 'verified'
                  ? 'No verified applications yet.'
                  : filterTab === 'denied'
                  ? 'No denied applications yet.'
                  : 'No applications received yet.'}
              </p>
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
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                    {filterTab === 'pending' && (
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {displayedApplications.map((app) => (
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
                          {app.topic?.title}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={app.status} size="sm" />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                        {new Date(app.createdAt).toLocaleDateString()}
                      </td>
                      {filterTab === 'pending' && (
                        <td className="px-4 py-3 whitespace-nowrap text-right">
                          <Button onClick={() => handleReviewClick(app)} size="sm">
                            Review
                          </Button>
                        </td>
                      )}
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
