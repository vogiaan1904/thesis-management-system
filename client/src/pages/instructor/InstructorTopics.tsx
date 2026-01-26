import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { useInstructorTopics, useDeleteTopic } from '../../hooks';
import { ThesisTopic } from '../../types';
import Button from '../../components/common/Button';
import SemesterSelector from '../../components/common/SemesterSelector';
import ConfirmModal from '../../components/common/ConfirmModal';
import TopicFormModal from '../../components/instructor/TopicFormModal';
import {
  FileText,
  Users,
  Tag,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  CheckCircle,
  XCircle,
  Lock,
} from 'lucide-react';

type StatusFilter = 'all' | 'active' | 'full';

export default function InstructorTopics() {
  useAuth();
  const { currentPeriod } = usePeriod();

  // Use React Query hook for instructor topics - automatically caches and deduplicates
  const { data: topics = [], isLoading: loading, refetch: fetchData } = useInstructorTopics(currentPeriod?.id);
  const deleteTopic = useDeleteTopic();

  const [isTopicModalOpen, setIsTopicModalOpen] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<ThesisTopic | null>(null);
  const [deleteConfirmTopic, setDeleteConfirmTopic] = useState<ThesisTopic | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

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
      {/* Header */}
      <div className="flex justify-between items-center">
        <SemesterSelector />
        <div className="flex items-center space-x-3">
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
        </div>
      </div>

      {/* Statistics Cards - CLICKABLE */}
      <div className="grid grid-cols-3 gap-4">
        <button
          onClick={() => setStatusFilter('all')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'all'
              ? 'bg-gray-100'
              : 'bg-white hover:bg-gray-50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{topics.length}</div>
          <div className="text-xs text-gray-600 mt-1">Total Topics</div>
        </button>
        <button
          onClick={() => setStatusFilter('active')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'active'
              ? 'bg-green-50'
              : 'bg-white hover:bg-green-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{activeTopics.length}</div>
          <div className="text-xs text-green-600 mt-1">Active Topics</div>
        </button>
        <button
          onClick={() => setStatusFilter('full')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'full'
              ? 'bg-red-50'
              : 'bg-white hover:bg-red-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{fullTopics.length}</div>
          <div className="text-xs text-red-600 mt-1">Full Topics</div>
        </button>
      </div>

      {/* Topics List */}
      {loading ? (
        <div className="text-center py-12">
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
        <div className="space-y-3">
          {filteredTopics.map((topic) => {
            const registrationProgress = topic.maxStudents > 0 
              ? (topic.currentStudents / topic.maxStudents) * 100 
              : 0;
            
            // Determine effective status considering semester status
            const isExecutionSemester = currentPeriod?.status === 'EXECUTION';
            const effectiveStatus = isExecutionSemester ? 'CLOSED' : topic.status;

            // Status color mapping
            const statusConfig = {
              CLOSED: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200', icon: Lock, label: 'Closed' },
              ACTIVE: { bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-200', icon: CheckCircle, label: 'Active' },
              FULL: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200', icon: XCircle, label: 'Full' },
              INACTIVE: { bg: 'bg-gray-50', text: 'text-gray-600', border: 'border-gray-200', icon: XCircle, label: 'Inactive' },
            };
            const status = statusConfig[effectiveStatus as keyof typeof statusConfig] || statusConfig.INACTIVE;
            const StatusIcon = status.icon;

            return (
              <div 
                key={topic.id} 
                className="bg-white rounded-lg shadow-sm hover:shadow-md transition-all duration-200"
              >
                <div className="p-5">
                  {/* Top Row: Code, Type, Status, Actions */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-1 bg-[#7C2946] text-white text-xs font-mono rounded-md font-medium">
                        {topic.topicCode}
                      </span>
                      <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded border border-gray-200">
                        {topic.topicType}
                      </span>
                      <span className={`flex items-center gap-1 px-2 py-0.5 ${status.bg} ${status.text} text-xs rounded border ${status.border}`}>
                        <StatusIcon className="h-3 w-3" strokeWidth={1.5} />
                        <span>{status.label}</span>
                      </span>
                    </div>
                    
                    {/* Compact Action Buttons */}
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleEditTopic(topic)}
                        disabled={!canManageTopics}
                        className="p-2 text-gray-500 hover:text-[#7C2946] hover:bg-gray-100 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        title={!canManageTopics ? 'Can only edit during PLANNING phase' : 'Edit topic'}
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                      <button
                        onClick={() => handleDeleteClick(topic)}
                        disabled={!canManageTopics || topic.currentStudents > 0}
                        className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        title={
                          !canManageTopics 
                            ? 'Can only delete during PLANNING phase' 
                            : topic.currentStudents > 0 
                            ? 'Cannot delete topic with students' 
                            : 'Delete topic'
                        }
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>

                  {/* Title */}
                  <h3 className="text-base font-medium text-gray-900 mb-1 line-clamp-2 leading-snug">
                    {topic.titleVn}
                  </h3>
                  {topic.titleEn && (
                    <p className="text-sm text-gray-500 italic mb-3 line-clamp-1">
                      {topic.titleEn}
                    </p>
                  )}

                  {/* Description Preview */}
                  {topic.description && (
                    <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-100">
                      <div className="flex items-start gap-2">
                        <FileText className="h-4 w-4 text-gray-400 flex-shrink-0 mt-0.5" strokeWidth={1.5} />
                        <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">
                          {topic.description}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Bottom Row: Meta Info & Registration Progress */}
                  <div className="flex items-end justify-between gap-4">
                    {/* Left: Meta Info */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                      {/* Program Types */}
                      {topic.programTypes && topic.programTypes.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <Tag className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                          <div className="flex gap-1">
                            {topic.programTypes.map((type) => (
                              <span
                                key={type}
                                className="px-1.5 py-0.5 bg-[#7C2946]/10 text-[#7C2946] text-xs rounded font-medium"
                              >
                                {type}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right: Registration Progress */}
                    <div className="flex-shrink-0 w-40">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-gray-500 flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" strokeWidth={1.5} />
                          Students
                        </span>
                        <span className="text-sm font-medium text-gray-900 tabular-nums">
                          {topic.currentStudents}/{topic.maxStudents}
                        </span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all duration-300 ${
                            registrationProgress >= 100 ? 'bg-red-500' : 
                            registrationProgress >= 50 ? 'bg-amber-500' : 
                            'bg-green-500'
                          }`}
                          style={{ width: `${Math.min(registrationProgress, 100)}%` }}
                        />
                      </div>
                    </div>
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
        isLoading={deleteTopic.isPending}
      />
    </div>
  );
}
