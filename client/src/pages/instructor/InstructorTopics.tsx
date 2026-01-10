import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useSemester, getSemesterStatusLabel } from '../../contexts/SemesterContext';
import { topicService } from '../../services/api';
import { ThesisTopic } from '../../types';
import Button from '../../components/common/Button';
import SemesterSelector from '../../components/common/SemesterSelector';
import TopicFormModal from '../../components/instructor/TopicFormModal';
import {
  FileText,
  Users,
  Tag,
  Building2,
  Plus,
  Pencil,
  Trash2,
  MoreVertical,
  RefreshCw,
  Calendar,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function InstructorTopics() {
  useAuth();
  const { currentSemester } = useSemester();

  const [topics, setTopics] = useState<ThesisTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [isTopicModalOpen, setIsTopicModalOpen] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<ThesisTopic | null>(null);
  const [deleteConfirmTopic, setDeleteConfirmTopic] = useState<ThesisTopic | null>(null);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const data = await topicService.getByInstructor(currentSemester?.id);
      setTopics(data);
    } catch (error) {
      console.error('Failed to fetch topics:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentSemester?.id]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = () => setOpenDropdownId(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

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
      toast.success('Topic deleted successfully');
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

  const canManageTopics = currentSemester?.status === 'PLANNING';

  const activeTopics = topics.filter(t => t.status === 'ACTIVE');
  const fullTopics = topics.filter(t => t.status === 'FULL');

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <h1 className="text-2xl font-bold text-gray-900">Topics</h1>
          <SemesterSelector />
        </div>
        <div className="flex items-center space-x-3">
          <Button
            variant="outline"
            onClick={fetchData}
            className="flex items-center space-x-2"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Refresh</span>
          </Button>
          <Button
            onClick={handleCreateTopic}
            className="flex items-center space-x-2"
            disabled={!canManageTopics}
            title={!canManageTopics ? 'Topics can only be created during PLANNING phase' : ''}
          >
            <Plus className="h-4 w-4" />
            <span>Add Topic</span>
          </Button>
        </div>
      </div>

      {/* Semester Status Banner */}
      {currentSemester && (
        <div className={`rounded-lg px-4 py-3 flex items-center justify-between ${
          currentSemester.status === 'PLANNING' ? 'bg-blue-50 border border-blue-200' :
          currentSemester.status === 'REGISTRATION' ? 'bg-green-50 border border-green-200' :
          currentSemester.status === 'REVIEW' ? 'bg-yellow-50 border border-yellow-200' :
          'bg-gray-50 border border-gray-200'
        }`}>
          <div className="flex items-center space-x-3">
            <Calendar className={`h-5 w-5 ${
              currentSemester.status === 'PLANNING' ? 'text-blue-500' :
              currentSemester.status === 'REGISTRATION' ? 'text-green-500' :
              currentSemester.status === 'REVIEW' ? 'text-yellow-600' :
              'text-gray-500'
            }`} />
            <div>
              <span className="font-medium text-gray-900">
                {currentSemester.code} - {currentSemester.name}
              </span>
              <span className={`ml-3 px-2 py-0.5 text-xs rounded-full font-medium ${
                currentSemester.status === 'PLANNING' ? 'bg-blue-100 text-blue-800' :
                currentSemester.status === 'REGISTRATION' ? 'bg-green-100 text-green-800' :
                currentSemester.status === 'REVIEW' ? 'bg-yellow-100 text-yellow-800' :
                currentSemester.status === 'VERIFICATION' ? 'bg-purple-100 text-purple-800' :
                'bg-gray-100 text-gray-800'
              }`}>
                {getSemesterStatusLabel(currentSemester.status)}
              </span>
            </div>
          </div>
          <div className="text-sm text-gray-600">
            {currentSemester.status === 'PLANNING' && (
              <span className="flex items-center text-blue-700">
                <AlertCircle className="h-4 w-4 mr-1" />
                You can create and edit topics
              </span>
            )}
            {currentSemester.status !== 'PLANNING' && (
              <span className="text-gray-500">
                Topics are locked for this semester
              </span>
            )}
          </div>
        </div>
      )}

      {/* Stats Bar */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 px-6 py-3">
        <div className="flex items-center space-x-6 text-sm">
          <span className="text-gray-500">
            Total Topics: <span className="font-semibold text-gray-900 tabular-nums">{topics.length}</span>
          </span>
          <span className="text-gray-300">|</span>
          <span className="text-gray-500">
            Active: <span className="font-semibold text-green-600 tabular-nums">{activeTopics.length}</span>
          </span>
          <span className="text-gray-300">|</span>
          <span className="text-gray-500">
            Full: <span className="font-semibold text-red-600 tabular-nums">{fullTopics.length}</span>
          </span>
        </div>
      </div>

      {/* Topics List */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="p-4">
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946] mx-auto"></div>
            </div>
          ) : topics.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-600 mb-4">
                You haven't created any topics for this semester yet.
              </p>
              {canManageTopics && (
                <Button onClick={handleCreateTopic} className="flex items-center space-x-2 mx-auto">
                  <Plus className="h-4 w-4" />
                  <span>Create Your First Topic</span>
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {topics.map((topic) => (
                <div
                  key={topic.id}
                  className="border border-gray-200 rounded-lg p-4 hover:border-[#7C2946]/30 transition-colors"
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
                      <div className="flex items-center space-x-2">
                        <Users className="h-4 w-4 text-gray-500" />
                        <span className="text-sm font-medium">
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
                          <div className="absolute right-0 top-full mt-1 w-40 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50">
                            <button
                              onClick={() => handleEditTopic(topic)}
                              className="w-full flex items-center space-x-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                            >
                              <Pencil className="h-4 w-4" />
                              <span>Edit</span>
                            </button>
                            <button
                              onClick={() => handleDeleteClick(topic)}
                              className="w-full flex items-center space-x-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                              disabled={topic.currentStudents > 0}
                            >
                              <Trash2 className="h-4 w-4" />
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
                    <div className="flex items-center space-x-1">
                      <Tag className="h-4 w-4 text-gray-400" />
                      <span className="text-xs bg-purple-50 text-purple-700 px-2 py-1 rounded">
                        {topic.department}
                      </span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <Building2 className="h-4 w-4 text-gray-400" />
                      <span className="text-xs text-gray-600">
                        {topic.instructor?.department || topic.department}
                      </span>
                    </div>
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
      </div>

      {/* Topic Form Modal */}
      <TopicFormModal
        isOpen={isTopicModalOpen}
        onClose={handleTopicModalClose}
        topic={selectedTopic}
        onSuccess={handleTopicSuccess}
      />

      {/* Delete Confirmation Modal */}
      {deleteConfirmTopic && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Delete Topic
            </h3>
            <p className="text-gray-600 mb-4">
              Are you sure you want to delete the topic "{deleteConfirmTopic.titleVn}"?
              This action cannot be undone.
            </p>
            {deleteConfirmTopic.currentStudents > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
                <p className="text-sm text-yellow-800">
                  This topic has {deleteConfirmTopic.currentStudents} student(s) registered.
                  You cannot delete it while students are enrolled.
                </p>
              </div>
            )}
            <div className="flex justify-end space-x-3">
              <Button
                variant="outline"
                onClick={() => setDeleteConfirmTopic(null)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleConfirmDelete}
                className="bg-red-600 hover:bg-red-700"
                disabled={deleteConfirmTopic.currentStudents > 0}
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
