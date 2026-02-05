import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { applicationService, topicService } from '../../services/api';
import { ThesisApplication, ThesisTopic } from '../../types';
import StatusBadge from '../../components/common/StatusBadge';
import Button from '../../components/common/Button';
import SemesterSelector from '../../components/common/SemesterSelector';
import ConfirmModal from '../../components/common/ConfirmModal';
import ApplicationReviewModal from '../../components/instructor/ApplicationReviewModal';
import TopicFormModal from '../../components/instructor/TopicFormModal';
import {
  FileText,
  Users,
  Plus,
  Pencil,
  Trash2,
  MoreVertical,
  RefreshCw,
  ClipboardList,
  BookOpen,
  UserPlus,
} from 'lucide-react';
import toast from 'react-hot-toast';

type MainTab = 'applications' | 'topics';
type ApplicationSubTab = 'pending' | 'all';

export default function InstructorDashboard() {
  useAuth();
  const navigate = useNavigate();
  const { currentPeriod } = usePeriod();

  // Tab state
  const [mainTab, setMainTab] = useState<MainTab>('applications');
  const [applicationSubTab, setApplicationSubTab] = useState<ApplicationSubTab>('pending');

  const [applications, setApplications] = useState<ThesisApplication[]>([]);
  const [topics, setTopics] = useState<ThesisTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedApplication, setSelectedApplication] =
    useState<ThesisApplication | null>(null);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);

  // Topic management state
  const [isTopicModalOpen, setIsTopicModalOpen] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<ThesisTopic | null>(null);
  const [deleteConfirmTopic, setDeleteConfirmTopic] = useState<ThesisTopic | null>(null);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      const periodId = currentPeriod?.id;
      const [appsData, topicsData] = await Promise.all([
        applicationService.getPendingReviews(periodId),
        topicService.getByInstructor(periodId),
      ]);
      setApplications(appsData);
      setTopics(topicsData);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentPeriod?.id]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = () => setOpenDropdownId(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const pendingApplications = applications.filter(
    (a) => a.status === 'PENDING_INSTRUCTOR_REVIEW'
  );
  const acceptedApplications = applications.filter(
    (a) =>
      a.status === 'INSTRUCTOR_ACCEPTED' || a.status === 'VERIFIED'
  );
  const deniedApplications = applications.filter(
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

  // Topic management handlers
  const handleCreateTopic = () => {
    setSelectedTopic(null);
    setIsTopicModalOpen(true);
  };

  const handleEditTopic = (topic: ThesisTopic) => {
    setSelectedTopic(topic);
    setIsTopicModalOpen(true);
    setOpenDropdownId(null);
  };

  const handleDeleteClick = (topic: ThesisTopic) => {
    setDeleteConfirmTopic(topic);
    setOpenDropdownId(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmTopic) return;

    try {
      await topicService.delete(deleteConfirmTopic.id);
      setDeleteConfirmTopic(null);
      fetchData();
    } catch (error) {
      console.error('Failed to delete topic:', error);
      toast.error('Failed to delete topic');
    }
  };

  const handleTopicModalClose = () => {
    setIsTopicModalOpen(false);
    setSelectedTopic(null);
  };

  const handleTopicSuccess = () => {
    fetchData();
  };

  const toggleDropdown = (e: React.MouseEvent, topicId: string) => {
    e.stopPropagation();
    setOpenDropdownId(openDropdownId === topicId ? null : topicId);
  };

  // Check if we can create/edit topics (only in PLANNING phase)
  const canManageTopics = currentPeriod?.status === 'PLANNING';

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
          {mainTab === 'topics' && (
            <>
              <Button
                onClick={handleCreateTopic}
                className="flex items-center space-x-1"
                disabled={!canManageTopics}
                title={!canManageTopics ? 'Topics can only be created during PLANNING phase' : ''}
              >
                <Plus className="h-4 w-4" strokeWidth={1.5} />
                <span>Add Pre-Thesis Topic</span>
              </Button>
              <Button
                onClick={() => navigate('/instructor/create-thesis')}
                variant="outline"
                className="flex items-center space-x-1"
              >
                <UserPlus className="h-4 w-4" strokeWidth={1.5} />
                <span>Create Thesis Project</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Statistics Cards - CLICKABLE */}
      <div className="grid grid-cols-4 gap-4">
        <button
          onClick={() => setMainTab('topics')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            mainTab === 'topics'
              ? 'bg-gray-100'
              : 'bg-white hover:bg-gray-50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{topics.length}</div>
          <div className="text-xs text-gray-600 mt-1">Topics</div>
        </button>
        <button
          onClick={() => {
            setMainTab('applications');
            setApplicationSubTab('pending');
          }}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            mainTab === 'applications' && applicationSubTab === 'pending'
              ? 'bg-yellow-50'
              : 'bg-white hover:bg-yellow-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{pendingApplications.length}</div>
          <div className="text-xs text-yellow-600 mt-1">Pending</div>
        </button>
        <button
          onClick={() => {
            setMainTab('applications');
            setApplicationSubTab('all');
          }}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            mainTab === 'applications' && applicationSubTab === 'all' && acceptedApplications.length > 0
              ? 'bg-green-50'
              : 'bg-white hover:bg-green-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{acceptedApplications.length}</div>
          <div className="text-xs text-green-600 mt-1">Accepted</div>
        </button>
        <button
          onClick={() => {
            setMainTab('applications');
            setApplicationSubTab('all');
          }}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            mainTab === 'applications' && applicationSubTab === 'all' && deniedApplications.length > 0 && acceptedApplications.length === 0
              ? 'bg-red-50'
              : 'bg-white hover:bg-red-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{deniedApplications.length}</div>
          <div className="text-xs text-red-600 mt-1">Denied</div>
        </button>
      </div>

      {/* Main Tabs */}
      <div className="bg-white rounded-lg shadow-sm">
        {/* Tab Headers */}
        <div className="border-b border-gray-100">
          <nav className="flex -mb-px">
            <button
              onClick={() => setMainTab('applications')}
              className={`flex items-center space-x-1.5 px-6 py-3 border-b-2 text-sm transition-colors ${
                mainTab === 'applications'
                  ? 'border-[#7C2946] text-[#7C2946]'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <ClipboardList className="h-4 w-4" />
              <span>Applications</span>
              {pendingApplications.length > 0 && (
                <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-yellow-100 text-yellow-800">
                  {pendingApplications.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setMainTab('topics')}
              className={`flex items-center space-x-1.5 px-6 py-3 border-b-2 text-sm transition-colors ${
                mainTab === 'topics'
                  ? 'border-[#7C2946] text-[#7C2946]'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              <span>My Topics</span>
              <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600">
                {topics.length}
              </span>
            </button>
          </nav>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {/* Applications Tab */}
          {mainTab === 'applications' && (
            <div className="space-y-4">
              {/* Application Sub-tabs */}
              <div className="flex space-x-1 bg-gray-100 rounded-lg p-1 w-fit">
                <button
                  onClick={() => setApplicationSubTab('pending')}
                  className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                    applicationSubTab === 'pending'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Pending
                  {pendingApplications.length > 0 && (
                    <span className={`ml-2 px-1.5 py-0.5 text-xs rounded-full ${
                      applicationSubTab === 'pending'
                        ? 'bg-yellow-100 text-yellow-800'
                        : 'bg-gray-200 text-gray-600'
                    }`}>
                      {pendingApplications.length}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setApplicationSubTab('all')}
                  className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                    applicationSubTab === 'all'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  All Applications
                  <span className={`ml-2 px-1.5 py-0.5 text-xs rounded-full ${
                    applicationSubTab === 'all'
                      ? 'bg-gray-200 text-gray-700'
                      : 'bg-gray-200 text-gray-600'
                  }`}>
                    {applications.length}
                  </span>
                </button>
              </div>

              {/* Pending Applications */}
              {applicationSubTab === 'pending' && (
                <div>
                  {loading ? (
                    <div className="text-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946] mx-auto"></div>
                    </div>
                  ) : pendingApplications.length === 0 ? (
                    <div className="text-center py-12">
                      <ClipboardList className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                      <p className="text-gray-600">No pending applications to review.</p>
                    </div>
                  ) : (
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
                              <p className="text-xs text-gray-500 mt-1">
                                Applied:{' '}
                                {new Date(app.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                            <Button onClick={() => handleReviewClick(app)} size="sm">
                              Review
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* All Applications */}
              {applicationSubTab === 'all' && (
                <div>
                  {loading ? (
                    <div className="text-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946] mx-auto"></div>
                    </div>
                  ) : applications.length === 0 ? (
                    <div className="text-center py-12">
                      <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                      <p className="text-gray-600">No applications received yet.</p>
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
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {applications.map((app) => (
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
              )}
            </div>
          )}

          {/* Topics Tab */}
          {mainTab === 'topics' && (
            <div>
              {loading ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946] mx-auto"></div>
                </div>
              ) : topics.length === 0 ? (
                <div className="text-center py-12">
                  <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-600 mb-4">
                    You haven't created any topics for this semester yet.
                  </p>
                  <Button onClick={handleCreateTopic} className="flex items-center space-x-1 mx-auto">
                    <Plus className="h-4 w-4" />
                    <span>Create Your First Topic</span>
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {topics.map((topic) => (
                    <div
                      key={topic.id}
                      className="bg-white shadow-sm rounded-lg p-4 hover:shadow-md transition-shadow"
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center space-x-2">
                          <span className="px-2 py-1 bg-[#7C2946] text-white text-xs font-mono rounded">
                            {topic.topicCode}
                          </span>
                          <span className="px-2 py-1 bg-gray-200 text-gray-700 text-xs rounded">
                            {topic.topicType}
                          </span>
                          <span
                            className={`px-2 py-1 text-xs rounded-full ${
                              topic.status === 'ACTIVE'
                                ? 'bg-green-100 text-green-800'
                                : topic.status === 'FULL'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-gray-100 text-gray-800'
                            }`}
                          >
                            {topic.status}
                          </span>
                        </div>
                        <div className="flex items-center space-x-4">
                          <div className="flex items-center space-x-1.5">
                            <Users className="h-4 w-4 text-gray-500" />
                            <span className="text-sm">
                              {topic.maxStudents - topic.currentStudents}/{topic.maxStudents} slots
                            </span>
                          </div>
                          {/* Actions Dropdown */}
                          <div className="relative">
                            <button
                              onClick={(e) => toggleDropdown(e, topic.id)}
                              className="p-1 hover:bg-gray-100 rounded-full transition-colors"
                            >
                              <MoreVertical className="h-5 w-5 text-gray-500" />
                            </button>
                            {openDropdownId === topic.id && (
                              <div className="absolute right-0 top-full mt-1 w-40 bg-white rounded-lg shadow-lg py-1 z-50">
                                <button
                                  onClick={() => handleEditTopic(topic)}
                                  className="w-full flex items-center space-x-1.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                                >
                                  <Pencil className="h-4 w-4 text-gray-500" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  onClick={() => handleDeleteClick(topic)}
                                  className="w-full flex items-center space-x-1.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                                  disabled={topic.currentStudents > 0}
                                >
                                  <Trash2 className="h-4 w-4 text-red-600" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900">
                          {topic.titleVn}
                        </h3>
                        {topic.titleEn && (
                          <p className="text-sm text-gray-500 italic">
                            {topic.titleEn}
                          </p>
                        )}
                        <p className="text-sm text-gray-600 mt-2 line-clamp-2">
                          {topic.description}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 mt-3">
                      </div>
                      <div className="mt-3">
                        <p className="text-xs font-medium text-gray-500 mb-1">
                          ELIGIBLE PROGRAMS
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {topic.programTypes.map((type) => (
                            <span
                              key={type}
                              className="px-2 py-0.5 bg-[#7C2946]/10 text-[#7C2946] text-xs rounded font-medium"
                            >
                              {type}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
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

      {/* Topic Form Modal */}
      <TopicFormModal
        isOpen={isTopicModalOpen}
        onClose={handleTopicModalClose}
        topic={selectedTopic}
        onSuccess={handleTopicSuccess}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!deleteConfirmTopic}
        onClose={() => setDeleteConfirmTopic(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Topic"
        message={
          deleteConfirmTopic ? (
            <>
              Are you sure you want to delete the topic "{deleteConfirmTopic.titleVn}"?
              This action cannot be undone.
              {deleteConfirmTopic.currentStudents > 0 && (
                <span className="block mt-2 text-yellow-700 font-medium">
                  Warning: This topic has {deleteConfirmTopic.currentStudents} student(s) registered.
                </span>
              )}
            </>
          ) : ''
        }
        confirmText="Delete"
        variant="danger"
      />
    </div>
  );
}
