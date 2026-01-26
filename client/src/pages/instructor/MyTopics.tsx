import { useState, useEffect } from 'react';
import { templateService } from '../../services/api';
import { TopicTemplate, TopicType } from '../../types';
import Button from '../../components/common/Button';
import ConfirmModal from '../../components/common/ConfirmModal';
import {
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  BookTemplate,
  FileText,
  Users,
  Tag,
  CheckCircle,
  XCircle,
  Copy,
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
      DCLV: 'Đồ án chuyên ngành',
      DACN: 'Đồ án cơ sở',
      DAMHKTMT: 'Đồ án MHKTMT',
      LVTN: 'Luận văn tốt nghiệp',
      DATN: 'Đồ án tốt nghiệp',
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
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="text-sm text-gray-600">
          Manage reusable topic templates across semesters
        </div>
        <div className="flex items-center space-x-3">
          <Button variant="secondary" onClick={fetchTemplates} className="flex items-center space-x-1">
            <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
            <span>Refresh</span>
          </Button>
          <Button onClick={handleCreateTemplate} className="flex items-center space-x-1">
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Create Template</span>
          </Button>
        </div>
      </div>

      {/* Statistics Cards - CLICKABLE */}
      <div className="grid grid-cols-2 gap-4">
        <button
          onClick={() => setStatusFilter('all')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'all'
              ? 'bg-gray-100'
              : 'bg-white hover:bg-gray-50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">{templates.length}</div>
          <div className="text-xs text-gray-600 mt-1">Total</div>
        </button>
        <button
          onClick={() => setStatusFilter('active')}
          className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
            statusFilter === 'active'
              ? 'bg-green-50'
              : 'bg-white hover:bg-green-50/50'
          }`}
        >
          <div className="text-2xl font-semibold text-gray-900 tabular-nums">
            {activeTemplates.length}
          </div>
          <div className="text-xs text-green-600 mt-1">Active</div>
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
        <div className="space-y-3">
          {filteredTemplates.map((template) => {
            const usageCount = template._count?.derivedTopics || 0;
            
            return (
              <div 
                key={template.id} 
                className="bg-white rounded-lg shadow-sm hover:shadow-md transition-all duration-200"
              >
                <div className="p-5">
                  {/* Top Row: Type Badge, Status, Usage, Actions */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-1 bg-[#7C2946] text-white text-xs font-medium rounded-md">
                        {template.topicType}
                      </span>
                      <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs rounded border border-blue-200">
                        {getTopicTypeLabel(template.topicType)}
                      </span>
                      {template.isActive ? (
                        <span className="flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-700 text-xs rounded border border-green-200">
                          <CheckCircle className="h-3 w-3" strokeWidth={1.5} />
                          <span>Active</span>
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 px-2 py-0.5 bg-gray-50 text-gray-600 text-xs rounded border border-gray-200">
                          <XCircle className="h-3 w-3" strokeWidth={1.5} />
                          <span>Inactive</span>
                        </span>
                      )}
                      {usageCount > 0 && (
                        <span className="flex items-center gap-1 px-2 py-0.5 bg-purple-50 text-purple-700 text-xs rounded border border-purple-200">
                          <Copy className="h-3 w-3" strokeWidth={1.5} />
                          <span>Used {usageCount}x</span>
                        </span>
                      )}
                    </div>
                    
                    {/* Compact Action Buttons */}
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleEditTemplate(template)}
                        className="p-2 text-gray-500 hover:text-[#7C2946] hover:bg-gray-100 rounded-md transition-colors"
                        title="Edit template"
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                      <button
                        onClick={() => handleDeleteClick(template)}
                        className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        title="Delete template"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>

                  {/* Title */}
                  <h3 className="text-base font-medium text-gray-900 mb-1 line-clamp-2 leading-snug">
                    {template.titleVn}
                  </h3>
                  {template.titleEn && (
                    <p className="text-sm text-gray-500 italic mb-3 line-clamp-1">
                      {template.titleEn}
                    </p>
                  )}

                  {/* Description Preview */}
                  {template.description && (
                    <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-100">
                      <div className="flex items-start gap-2">
                        <FileText className="h-4 w-4 text-gray-400 flex-shrink-0 mt-0.5" strokeWidth={1.5} />
                        <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">
                          {template.description}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Bottom Row: Meta Info */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                    {/* Max Students */}
                    <div className="flex items-center gap-1.5 text-gray-600">
                      <Users className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                      <span>Max {template.defaultMaxStudents} students</span>
                    </div>
                    
                    {/* Program Types */}
                    {template.programTypes && template.programTypes.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <Tag className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                        <div className="flex gap-1">
                          {template.programTypes.map((type) => (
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
              Are you sure you want to delete the template "{deleteConfirmTemplate.titleVn}"?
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
