import { useState, useEffect } from 'react';
import { templateService } from '../../services/api';
import { TopicTemplate, TopicType } from '../../types';
import Button from '../../components/common/Button';
import PageHeader from '../../components/common/PageHeader';
import ConfirmModal from '../../components/common/ConfirmModal';
import {
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  BookTemplate,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import TemplateFormModal from '../../components/instructor/TemplateFormModal';

type StatusFilter = 'all' | 'active';

export default function MyTopics() {
  const [templates, setTemplates] = useState<TopicTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<TopicTemplate | null>(null);
  const [deleteConfirmTemplate, setDeleteConfirmTemplate] = useState<TopicTemplate | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      const data = await templateService.getAll();
      setTemplates(data);
    } catch (error) {
      console.error('Failed to fetch templates:', error);
      toast.error('Failed to load topic templates');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  const handleCreateTemplate = () => {
    setSelectedTemplate(null);
    setIsFormModalOpen(true);
  };

  const handleEditTemplate = (template: TopicTemplate) => {
    setSelectedTemplate(template);
    setIsFormModalOpen(true);
  };

  const handleDeleteClick = (template: TopicTemplate) => {
    setDeleteConfirmTemplate(template);
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmTemplate) return;

    try {
      await templateService.delete(deleteConfirmTemplate.id);
      setDeleteConfirmTemplate(null);
      fetchTemplates();
    } catch (error) {
      console.error('Failed to delete template:', error);
      toast.error('Failed to delete template');
    }
  };

  const handleFormClose = () => {
    setIsFormModalOpen(false);
    setSelectedTemplate(null);
  };

  const handleFormSuccess = () => {
    fetchTemplates();
  };

  const getTopicTypeLabel = (type: TopicType): string => {
    const labels: Record<TopicType, string> = {
      THESIS: 'Graduation Thesis',
      CAPSTONE: 'Capstone Project',
    };
    return labels[type] || type;
  };

  // Calculate stats
  const activeTemplates = templates.filter((t) => t.isActive);

  // Filter templates based on selected filter
  const filteredTemplates = statusFilter === 'all'
    ? templates
    : activeTemplates;

  return (
    <div className="space-y-4">
      <PageHeader title="My Topic Templates">
        <Button variant="secondary" onClick={fetchTemplates} className="flex items-center space-x-1">
          <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
          <span>Refresh</span>
        </Button>
        <Button onClick={handleCreateTemplate} className="flex items-center space-x-1">
          <Plus className="h-4 w-4" strokeWidth={1.5} />
          <span>Create Template</span>
        </Button>
      </PageHeader>

      {/* Statistics Cards - CLICKABLE */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => setStatusFilter('all')}
          className={`min-w-[10rem] rounded-lg shadow-sm p-4 text-left transition-all hover:shadow-md bg-white border-2 ${
            statusFilter === 'all' ? 'border-[#7C2946]/30 shadow-md' : 'border-transparent hover:bg-gray-50'
          }`}
        >
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-gray-100 text-gray-700">Total</span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{templates.length}</div>
        </button>
        <button
          onClick={() => setStatusFilter('active')}
          className={`min-w-[10rem] rounded-lg shadow-sm p-4 text-left transition-all hover:shadow-md bg-white border-2 ${
            statusFilter === 'active' ? 'border-[#7C2946]/30 shadow-md' : 'border-transparent hover:bg-gray-50'
          }`}
        >
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-emerald-100 text-emerald-700">Active</span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{activeTemplates.length}</div>
        </button>
      </div>

      {/* Templates List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946]"></div>
        </div>
      ) : templates.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-12">
          <div className="text-center">
            <BookTemplate className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
            <h3 className="text-base font-medium text-gray-900 mb-2">No Templates Yet</h3>
            <p className="text-sm text-gray-500 mb-4">
              Create your first topic template to reuse across multiple semesters.
            </p>
            <Button onClick={handleCreateTemplate} className="flex items-center space-x-1 mx-auto">
              <Plus className="h-4 w-4" strokeWidth={1.5} />
              <span>Create First Template</span>
            </Button>
          </div>
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-12">
          <div className="text-center">
            <BookTemplate className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-gray-600">
              No {statusFilter === 'active' ? 'active' : ''} templates found.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredTemplates.map((template) => {
            const usageCount = template._count?.derivedTopics || 0;

            return (
              <div
                key={template.id}
                className="bg-white rounded-lg shadow-sm hover:shadow-md transition-all duration-200 px-5 py-3.5"
              >
                {/* Single header line: title + actions */}
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-[15px] font-bold text-gray-900 truncate">
                        {template.title}
                      </h3>
                    </div>
                    {/* Inline metadata */}
                    <div className="flex items-center gap-2 text-xs text-gray-400">
                      <span className="font-medium text-gray-500">{template.topicType}</span>
                      <span>·</span>
                      <span>{getTopicTypeLabel(template.topicType)}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <span className={`w-1.5 h-1.5 rounded-full ${template.isActive ? 'bg-green-500' : 'bg-gray-400'}`} />
                        {template.isActive ? 'Active' : 'Inactive'}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" strokeWidth={1.5} />
                        Max {template.defaultMaxStudents}
                      </span>
                      {usageCount > 0 && (
                        <>
                          <span>·</span>
                          <span>Used {usageCount}x</span>
                        </>
                      )}
                      {template.description && (
                        <>
                          <span>·</span>
                          <span className="truncate max-w-xs text-gray-400">{template.description}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right side: actions */}
                  <div className="flex items-center gap-0.5 flex-shrink-0">
                    <button
                      onClick={() => handleEditTemplate(template)}
                      className="p-1.5 text-gray-400 hover:text-[#7C2946] rounded-md transition-colors"
                      title="Edit template"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                    <button
                      onClick={() => handleDeleteClick(template)}
                      className="p-1.5 text-gray-400 hover:text-[#7C2946] rounded-md transition-colors"
                      title="Delete template"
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

      {/* Form Modal */}
      {isFormModalOpen && (
        <TemplateFormModal
          isOpen={isFormModalOpen}
          onClose={handleFormClose}
          template={selectedTemplate}
          onSuccess={handleFormSuccess}
        />
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!deleteConfirmTemplate}
        onClose={() => setDeleteConfirmTemplate(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Template"
        message={
          deleteConfirmTemplate ? (
            <>
              Are you sure you want to delete the template "{deleteConfirmTemplate.title}"?
              {deleteConfirmTemplate._count && deleteConfirmTemplate._count.derivedTopics > 0 && (
                <span className="block mt-2 text-amber-600 font-medium">
                  Warning: This template has been used {deleteConfirmTemplate._count.derivedTopics} time(s).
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
