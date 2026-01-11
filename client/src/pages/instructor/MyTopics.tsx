import { useState, useEffect } from 'react';
import { templateService } from '../../services/api';
import { TopicTemplate, TopicType } from '../../types';
import Button from '../../components/common/Button';
import {
  FileText,
  Plus,
  Edit2,
  Trash2,
  MoreVertical,
  RefreshCw,
  BookTemplate,
  Copy,
} from 'lucide-react';
import toast from 'react-hot-toast';
import TemplateFormModal from '../../components/instructor/TemplateFormModal';

export default function MyTopics() {
  const [templates, setTemplates] = useState<TopicTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<TopicTemplate | null>(null);
  const [deleteConfirmTemplate, setDeleteConfirmTemplate] = useState<TopicTemplate | null>(null);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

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

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = () => setOpenDropdownId(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const handleCreateTemplate = () => {
    setSelectedTemplate(null);
    setIsFormModalOpen(true);
  };

  const handleEditTemplate = (template: TopicTemplate) => {
    setSelectedTemplate(template);
    setIsFormModalOpen(true);
    setOpenDropdownId(null);
  };

  const handleDeleteClick = (template: TopicTemplate) => {
    setDeleteConfirmTemplate(template);
    setOpenDropdownId(null);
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

  const toggleDropdown = (e: React.MouseEvent, templateId: string) => {
    e.stopPropagation();
    setOpenDropdownId(openDropdownId === templateId ? null : templateId);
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">My Topic Templates</h1>
          <p className="text-sm text-gray-500 mt-1">
            Create and manage reusable topic templates that can be used across multiple semesters
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <Button variant="secondary" onClick={fetchTemplates} className="flex items-center space-x-1">
            <RefreshCw className="h-4 w-4" />
            <span>Refresh</span>
          </Button>
          <Button onClick={handleCreateTemplate} className="flex items-center space-x-1">
            <Plus className="h-4 w-4" />
            <span>Create Template</span>
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Templates</p>
              <p className="text-2xl font-bold text-gray-900">{templates.length}</p>
            </div>
            <BookTemplate className="h-8 w-8 text-blue-500" />
          </div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Active Templates</p>
              <p className="text-2xl font-bold text-gray-900">
                {templates.filter((t) => t.isActive).length}
              </p>
            </div>
            <FileText className="h-8 w-8 text-green-500" />
          </div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Topics Created</p>
              <p className="text-2xl font-bold text-gray-900">
                {templates.reduce((sum, t) => sum + (t._count?.derivedTopics || 0), 0)}
              </p>
            </div>
            <Copy className="h-8 w-8 text-purple-500" />
          </div>
        </div>
      </div>

      {/* Templates List */}
      <div className="bg-white rounded-lg border border-gray-200">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946]"></div>
          </div>
        ) : templates.length === 0 ? (
          <div className="text-center py-12">
            <BookTemplate className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Templates Yet</h3>
            <p className="text-gray-500 mb-4">
              Create your first topic template to reuse across multiple semesters.
            </p>
            <Button onClick={handleCreateTemplate} className="flex items-center space-x-1">
              <Plus className="h-4 w-4" />
              <span>Create First Template</span>
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {templates.map((template) => (
              <div
                key={template.id}
                className="p-6 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {template.titleVn}
                      </h3>
                      <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                        {getTopicTypeLabel(template.topicType)}
                      </span>
                      {!template.isActive && (
                        <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-600 rounded-full">
                          Inactive
                        </span>
                      )}
                      {template._count && template._count.derivedTopics > 0 && (
                        <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded-full">
                          Used {template._count.derivedTopics}x
                        </span>
                      )}
                    </div>
                    {template.titleEn && (
                      <p className="text-sm text-gray-600 mb-2">{template.titleEn}</p>
                    )}
                    <p className="text-sm text-gray-700 mb-3 line-clamp-2">
                      {template.description}
                    </p>
                    <div className="flex items-center space-x-4 text-sm text-gray-500">
                      <span className="flex items-center space-x-1">
                        <BookTemplate className="h-4 w-4 text-gray-500" />
                        <span>{template.department}</span>
                      </span>
                      <span className="flex items-center">
                        Max Students: {template.defaultMaxStudents}
                      </span>
                      <span className="flex items-center">
                        Programs: {template.programTypes.join(', ')}
                      </span>
                    </div>
                  </div>

                  {/* Actions Dropdown */}
                  <div className="relative ml-4">
                    <button
                      onClick={(e) => toggleDropdown(e, template.id)}
                      className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
                    >
                      <MoreVertical className="h-5 w-5 text-gray-500" />
                    </button>

                    {openDropdownId === template.id && (
                      <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50">
                        <button
                          onClick={() => handleEditTemplate(template)}
                          className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 flex items-center space-x-1.5"
                        >
                          <Edit2 className="h-4 w-4 text-gray-500" />
                          <span>Edit Template</span>
                        </button>
                        <div className="border-t border-gray-100 my-1"></div>
                        <button
                          onClick={() => handleDeleteClick(template)}
                          className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center space-x-1.5"
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                          <span>Delete</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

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
      {deleteConfirmTemplate && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Delete Template</h3>
            <p className="text-sm text-gray-600 mb-4">
              Are you sure you want to delete the template "{deleteConfirmTemplate.titleVn}"?
              {deleteConfirmTemplate._count && deleteConfirmTemplate._count.derivedTopics > 0 && (
                <span className="block mt-2 text-amber-600 font-medium">
                  Warning: This template has been used {deleteConfirmTemplate._count.derivedTopics} time(s).
                  Deleting it will not affect existing topics, but you won't be able to use it for new semesters.
                </span>
              )}
            </p>
            <div className="flex justify-end space-x-3">
              <Button
                variant="secondary"
                onClick={() => setDeleteConfirmTemplate(null)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleConfirmDelete}
                className="bg-red-600 hover:bg-red-700"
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
