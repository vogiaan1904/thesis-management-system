import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useSemester } from '../../contexts/SemesterContext';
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
  RefreshCw,
  CheckCircle,
  XCircle,
  Lock,
  GraduationCap,
  Mail,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, CardBody } from '../../components/common/Card';

export default function InstructorTopics() {
  useAuth();
  const { currentSemester } = useSemester();

  const [topics, setTopics] = useState<ThesisTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [isTopicModalOpen, setIsTopicModalOpen] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<ThesisTopic | null>(null);
  const [deleteConfirmTopic, setDeleteConfirmTopic] = useState<ThesisTopic | null>(null);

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

  const handleCreateTopic = () => {
    setSelectedTopic(null);
    setIsTopicModalOpen(true);
  };

  const handleEditTopic = (topic: ThesisTopic) => {
    setSelectedTopic(topic);
    setIsTopicModalOpen(true);
  };

  const handleDeleteClick = (topic: ThesisTopic) => {
    setDeleteConfirmTopic(topic);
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

  const canManageTopics = currentSemester?.status === 'PLANNING';

  const activeTopics = topics.filter(t => t.status === 'ACTIVE');
  const fullTopics = topics.filter(t => t.status === 'FULL');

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
          <Button
            onClick={handleCreateTopic}
            className="flex items-center space-x-1"
            disabled={!canManageTopics}
            title={!canManageTopics ? 'Topics can only be created during PLANNING phase' : ''}
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Add Topic</span>
          </Button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
          <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">{topics.length}</div>
          <div className="text-sm text-gray-600">Total Topics</div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
          <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">{activeTopics.length}</div>
          <div className="text-sm text-green-600">Active Topics</div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
          <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">{fullTopics.length}</div>
          <div className="text-sm text-red-600">Full Topics</div>
        </div>
      </div>

      {/* Topics List */}
      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946] mx-auto"></div>
        </div>
      ) : topics.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12">
          <div className="text-center">
            <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-gray-600 mb-4">
              You haven't created any topics for this semester yet.
            </p>
            {canManageTopics && (
              <Button onClick={handleCreateTopic} className="flex items-center space-x-2 mx-auto">
                <Plus className="h-4 w-4" strokeWidth={1.5} />
                <span>Create Your First Topic</span>
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {topics.map((topic) => {
            const availableSlots = Math.max(0, topic.maxStudents - topic.currentStudents);
            
            // Determine effective status considering semester status
            const isCompletedSemester = currentSemester?.status === 'COMPLETED';
            const effectiveStatus = isCompletedSemester ? 'CLOSED' : topic.status;

            return (
              <Card key={topic.id} className="hover:shadow-lg transition-all duration-200 border-l-4 border-l-[#7C2946]">
                <CardBody className="p-6">
                  <div className="flex flex-col lg:flex-row lg:items-start gap-6">
                    {/* Left Section: Main Info */}
                    <div className="flex-1 min-w-0">
                      {/* Header with Code, Type, Status */}
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="px-3 py-1.5 bg-[#7C2946] text-white text-sm font-mono rounded-lg shadow-sm">
                            {topic.topicCode}
                          </span>
                          <span className="px-2.5 py-1 bg-gray-100 text-gray-700 text-xs rounded-md border border-gray-200">
                            {topic.topicType}
                          </span>
                          {/* Status badge - considers semester status */}
                          {effectiveStatus === 'CLOSED' && (
                            <span className="flex items-center space-x-1 px-2.5 py-1 bg-orange-50 text-orange-700 text-xs rounded-md border border-orange-200">
                              <Lock className="h-3 w-3" strokeWidth={1.5} />
                              <span>Closed</span>
                            </span>
                          )}
                          {effectiveStatus === 'ACTIVE' && (
                            <span className="flex items-center space-x-1 px-2.5 py-1 bg-green-50 text-green-700 text-xs rounded-md border border-green-200">
                              <CheckCircle className="h-3 w-3" strokeWidth={1.5} />
                              <span>Active</span>
                            </span>
                          )}
                          {effectiveStatus === 'FULL' && (
                            <span className="flex items-center space-x-1 px-2.5 py-1 bg-red-50 text-red-700 text-xs rounded-md border border-red-200">
                              <XCircle className="h-3 w-3" strokeWidth={1.5} />
                              <span>Full</span>
                            </span>
                          )}
                          {effectiveStatus === 'INACTIVE' && (
                            <span className="flex items-center space-x-1 px-2.5 py-1 bg-gray-50 text-gray-700 text-xs rounded-md border border-gray-200">
                              <XCircle className="h-3 w-3" strokeWidth={1.5} />
                              <span>Inactive</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Title */}
                      <h3 className="text-lg text-gray-900 mb-2 line-clamp-2 leading-snug">
                        {topic.titleVn}
                      </h3>
                      {topic.titleEn && (
                        <p className="text-sm text-gray-500 italic mb-4 line-clamp-1">
                          {topic.titleEn}
                        </p>
                      )}

                      {/* Meta Information Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Instructor */}
                        {topic.instructor && (
                          <div className="flex items-start space-x-2">
                            <GraduationCap className="h-4 w-4 text-[#7C2946] flex-shrink-0 mt-0.5" strokeWidth={1.5} />
                            <div className="min-w-0">
                              <p className="text-xs text-gray-500 mb-0.5">Instructor</p>
                              <p className="text-sm text-gray-900 truncate">
                                {topic.instructor.fullName}
                              </p>
                              {topic.instructor.email && (
                                <a
                                  href={`mailto:${topic.instructor.email}`}
                                  className="text-xs text-[#7C2946] hover:underline flex items-center space-x-1 mt-0.5"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <Mail className="h-3 w-3" strokeWidth={1.5} />
                                  <span className="truncate">{topic.instructor.email}</span>
                                </a>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Department */}
                        <div className="flex items-start space-x-2">
                          <Building2 className="h-4 w-4 text-[#7C2946] flex-shrink-0 mt-0.5" strokeWidth={1.5} />
                          <div className="min-w-0">
                            <p className="text-xs text-gray-500 mb-0.5">Department</p>
                            <p className="text-sm text-gray-900 truncate">
                              {topic.department}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Program Types */}
                      {topic.programTypes && topic.programTypes.length > 0 && (
                        <div className="flex items-start space-x-2 mt-3">
                          <Tag className="h-4 w-4 text-[#7C2946] flex-shrink-0 mt-0.5" strokeWidth={1.5} />
                          <div className="min-w-0">
                            <p className="text-xs text-gray-500 mb-1">Eligible Programs</p>
                            <div className="flex flex-wrap gap-1.5">
                              {topic.programTypes.map((type) => (
                                <span
                                  key={type}
                                  className="px-2 py-0.5 bg-[#7C2946]/10 text-[#7C2946] text-xs rounded-md font-medium border border-[#7C2946]/20"
                                >
                                  {type}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right Section: Slots & Actions */}
                    <div className="flex lg:flex-col items-center lg:items-center justify-between lg:justify-start gap-4 lg:gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 lg:border-l lg:pl-6 border-gray-100">
                      {/* Slots Display */}
                      <div className="text-center lg:mb-2">
                        <div className="flex items-center justify-center space-x-2 mb-1.5">
                          <Users className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
                          <span className="text-xs text-gray-500 uppercase tracking-wide">Slots</span>
                        </div>
                        <div className="text-3xl font-bold text-[#7C2946] tabular-nums">
                          {availableSlots}
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">
                          of {topic.maxStudents} available
                        </p>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex lg:flex-col gap-2 lg:w-full">
                        <Button
                          onClick={() => handleEditTopic(topic)}
                          disabled={!canManageTopics}
                          variant="secondary"
                          className="lg:w-full whitespace-nowrap flex items-center space-x-1.5"
                          title={!canManageTopics ? 'Can only edit during PLANNING phase' : 'Edit topic'}
                        >
                          <Pencil className="h-4 w-4" strokeWidth={1.5} />
                          <span>Edit</span>
                        </Button>
                        <button
                          onClick={() => handleDeleteClick(topic)}
                          disabled={!canManageTopics || topic.currentStudents > 0}
                          className="px-4 py-2 text-sm font-normal text-red-600 hover:bg-red-50 border border-red-300 rounded-md transition-colors lg:w-full whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-1.5"
                          title={
                            !canManageTopics 
                              ? 'Can only delete during PLANNING phase' 
                              : topic.currentStudents > 0 
                              ? 'Cannot delete topic with students' 
                              : 'Delete topic'
                          }
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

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
