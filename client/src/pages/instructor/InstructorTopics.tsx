import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { useInstructorTopics, useDeleteTopic } from '../../hooks';
import { PreThesisTopic } from '../../types';
import Button from '../../components/common/Button';
import PageHeader from '../../components/common/PageHeader';

import ConfirmModal from '../../components/common/ConfirmModal';
import TopicFormModal from '../../components/instructor/TopicFormModal';
import {
  FileText,
  Users,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
} from 'lucide-react';

type StatusFilter = 'all' | 'active' | 'full';

export default function InstructorTopics() {
  useAuth();
  const navigate = useNavigate();
  const { currentPeriod } = usePeriod();

  // Use React Query hook for instructor topics - automatically caches and deduplicates
  const { data: topics = [], isLoading: loading, refetch: fetchData } = useInstructorTopics(currentPeriod?.id);
  const deleteTopic = useDeleteTopic();

  const [isTopicModalOpen, setIsTopicModalOpen] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<PreThesisTopic | null>(null);
  const [deleteConfirmTopic, setDeleteConfirmTopic] = useState<PreThesisTopic | null>(null);
  const [statusFilter] = useState<StatusFilter>('all');

  const handleCreateTopic = () => {
    navigate('/instructor/topics/create');
  };

  const handleEditTopic = (topic: PreThesisTopic) => {
    setSelectedTopic(topic);
    setIsTopicModalOpen(true);
  };

  const handleDeleteClick = (topic: PreThesisTopic) => {
    setDeleteConfirmTopic(topic);
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmTopic) return;

    try {
      await deleteTopic.mutateAsync(deleteConfirmTopic.id);
      setDeleteConfirmTopic(null);
      // React Query will automatically refetch after successful delete
    } catch (error) {
      console.error('Failed to delete topic:', error);
      // Error toast is already shown by the API service
    }
  };

  const handleTopicModalClose = () => {
    setIsTopicModalOpen(false);
    setSelectedTopic(null);
  };

  const handleTopicSuccess = () => {
    // React Query will automatically refetch after mutations
    // But we can also manually trigger if needed
    fetchData();
  };

  const canManageTopics = currentPeriod?.status === 'PLANNING';

  const activeTopics = topics.filter(t => t.status === 'ACTIVE');
  const fullTopics = topics.filter(t => t.status === 'FULL');

  // Filter topics based on selected status
  const filteredTopics = statusFilter === 'all'
    ? topics
    : statusFilter === 'active'
      ? activeTopics
      : fullTopics;

  return (
    <div className="space-y-4">
      <PageHeader title="My Semester Topics">
        <Button
          variant="secondary"
          onClick={() => fetchData()}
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
      </PageHeader>

      {/* Topics List */}
      {loading ? (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946] mx-auto"></div>
        </div>
      ) : topics.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-12">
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
      ) : filteredTopics.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-12">
          <div className="text-center">
            <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-gray-600">
              No {statusFilter === 'active' ? 'active' : 'full'} topics found.
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm divide-y divide-gray-100">
          {filteredTopics.map((topic) => {
            // Determine effective status considering semester status
            const isExecutionSemester = currentPeriod?.status === 'EXECUTION';
            const effectiveStatus = isExecutionSemester ? 'CLOSED' : topic.status;

            // Status dot color
            const statusDot: Record<string, string> = {
              ACTIVE: 'bg-green-500',
              FULL: 'bg-red-500',
              CLOSED: 'bg-orange-400',
              INACTIVE: 'bg-gray-400',
            };
            const statusLabel: Record<string, string> = {
              ACTIVE: 'Active',
              FULL: 'Full',
              CLOSED: 'Closed',
              INACTIVE: 'Inactive',
            };

            return (
              <div
                key={topic.id}
                className="px-5 py-4 hover:bg-gray-50/50 transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    {/* Title row */}
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-sm font-medium text-gray-900 truncate">
                        {topic.title}
                      </h3>
                      <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded ring-1 ring-inset bg-gray-50 text-gray-600 ring-gray-200/80 font-mono">
                        {topic.topicCode}
                      </span>
                    </div>

                    {/* Description */}
                    {topic.description && (
                      <p className="text-xs text-gray-500 mb-2 truncate">
                        {topic.description}
                      </p>
                    )}

                    {/* Inline metadata */}
                    <div className="flex items-center gap-2.5 text-xs text-gray-500">
                      <span>{topic.topicType}</span>
                      <span className="text-gray-300">·</span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className={`w-1.5 h-1.5 rounded-full ${statusDot[effectiveStatus] || statusDot.INACTIVE}`} />
                        {statusLabel[effectiveStatus] || 'Inactive'}
                      </span>
                      <span className="text-gray-300">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3 text-gray-400" strokeWidth={1.5} />
                        <span className="tabular-nums">
                          <span className="font-medium text-gray-700">{topic.currentStudents}</span>
                          <span className="text-gray-400">/{topic.maxStudents}</span>
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Right side: actions */}
                  <div className="flex items-center gap-0.5 flex-shrink-0">
                    <button
                      onClick={() => handleEditTopic(topic)}
                      disabled={!canManageTopics}
                      className="p-1.5 text-gray-400 hover:text-[#7C2946] rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      title={!canManageTopics ? 'Can only edit during PLANNING phase' : 'Edit topic'}
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                    <button
                      onClick={() => handleDeleteClick(topic)}
                      disabled={!canManageTopics || topic.currentStudents > 0}
                      className="p-1.5 text-gray-400 hover:text-[#7C2946] rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      title={
                        !canManageTopics
                          ? 'Can only delete during PLANNING phase'
                          : topic.currentStudents > 0
                          ? 'Cannot delete topic with students'
                          : 'Delete topic'
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              </div>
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
      <ConfirmModal
        isOpen={!!deleteConfirmTopic}
        onClose={() => setDeleteConfirmTopic(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Topic"
        message={
          deleteConfirmTopic ? (
            <>
              Are you sure you want to delete the topic "{deleteConfirmTopic.title}"?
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
        isLoading={deleteTopic.isPending}
      />
    </div>
  );
}
