import { useState, useEffect } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import { TopicTemplate, TopicTemplateFormData, TopicType } from '../../types';
import { templateService } from '../../services/api';
import Button from '../common/Button';
import Dropdown from '../common/Dropdown';
import ExtraInstructorsForm from './ExtraInstructorsForm';
import DomainSearchSelect from './DomainSearchSelect';

interface TemplateFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  template?: TopicTemplate | null;
  onSuccess: () => void;
}

const TOPIC_TYPES: { value: TopicType; label: string }[] = [
  { value: 'THESIS', label: 'Graduation Thesis' },
  { value: 'CAPSTONE', label: 'Capstone Project' },
];

export default function TemplateFormModal({
  isOpen,
  onClose,
  template,
  onSuccess,
}: TemplateFormModalProps) {
  const isEditing = !!template;

  const [formData, setFormData] = useState<TopicTemplateFormData>({
    topicType: 'THESIS',
    title: '',
    description: '',
    phase1Requirements: '',
    phase2Requirements: '',
    references: [],
    extraInstructors: [],
    prerequisites: '',
    defaultMaxStudents: 1,
  });

  const [domains, setDomains] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (template) {
      setFormData({
        topicType: template.topicType,
        title: template.title,
        description: template.description,
        phase1Requirements: template.phase1Requirements || '',
        phase2Requirements: template.phase2Requirements || '',
        references: template.references || [],
        extraInstructors: template.extraInstructors || [],
        prerequisites: template.prerequisites || '',
        defaultMaxStudents: template.defaultMaxStudents,
      });
      setDomains(template.domains || []);
    } else {
      setFormData({
        topicType: 'THESIS',
        title: '',
        description: '',
        phase1Requirements: '',
        phase2Requirements: '',
        references: [],
        extraInstructors: [],
        prerequisites: '',
        defaultMaxStudents: 1,
      });
      setDomains([]);
    }
    setErrors({});
  }, [template, isOpen]);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      newErrors.title = 'Title is required';
    }
    if (!formData.description.trim()) {
      newErrors.description = 'Description is required';
    }
    if (formData.defaultMaxStudents < 1) {
      newErrors.defaultMaxStudents = 'Max students must be at least 1';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    setLoading(true);
    try {
      const payload = {
        ...formData,
        domainIds: domains.map((d) => d.id),
      };
      if (isEditing && template) {
        await templateService.update(template.id, payload);
      } else {
        await templateService.create(payload);
      }
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Failed to save template:', error);
    } finally {
      setLoading(false);
    }
  };

  const addReference = () => {
    setFormData((prev) => ({
      ...prev,
      references: [...(prev.references || []), { text: '', url: '' }],
    }));
  };

  const updateReference = (index: number, field: 'text' | 'url', value: string) => {
    setFormData((prev) => ({
      ...prev,
      references: prev.references?.map((ref, i) =>
        i === index ? { ...ref, [field]: value } : ref
      ),
    }));
  };

  const removeReference = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      references: prev.references?.filter((_, i) => i !== index),
    }));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">
            {isEditing ? 'Edit Template' : 'Create New Template'}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="h-5 w-5" strokeWidth={1.5} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto max-h-[calc(90vh-140px)]">
          <div className="p-6 space-y-6">
            {/* Topic Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Topic Type <span className="text-red-500">*</span>
              </label>
              <Dropdown
                options={TOPIC_TYPES.map((type) => ({
                  value: type.value,
                  label: type.label,
                }))}
                value={formData.topicType}
                onChange={(val) =>
                  setFormData((prev) => ({
                    ...prev,
                    topicType: val as TopicType,
                  }))
                }
                minWidth="100%"
              />
            </div>

            {/* Title */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="Topic title"
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] ${
                  errors.title ? 'border-red-300' : 'border-gray-300'
                }`}
              />
              {errors.title && (
                <p className="mt-1 text-sm text-red-600">{errors.title}</p>
              )}
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description <span className="text-red-500">*</span>
              </label>
              <textarea
                value={formData.description}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, description: e.target.value }))
                }
                rows={4}
                placeholder="Detailed description of the topic template..."
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] ${
                  errors.description ? 'border-red-300' : 'border-gray-300'
                }`}
              />
              {errors.description && (
                <p className="mt-1 text-sm text-red-600">{errors.description}</p>
              )}
            </div>

            {/* Max Students */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Default Max Students <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={formData.defaultMaxStudents}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    defaultMaxStudents: parseInt(e.target.value) || 1,
                  }))
                }
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] ${
                  errors.defaultMaxStudents ? 'border-red-300' : 'border-gray-300'
                }`}
              />
              {errors.defaultMaxStudents && (
                <p className="mt-1 text-sm text-red-600">{errors.defaultMaxStudents}</p>
              )}
            </div>

            {/* Research Domains */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Research Domains
              </label>
              <DomainSearchSelect
                selectedDomains={domains}
                onAdd={(domain) => setDomains((prev) => [...prev, domain])}
                onRemove={(id) => setDomains((prev) => prev.filter((d) => d.id !== id))}
              />
              <p className="mt-1 text-xs text-gray-500">
                Optional. Domains are copied to topics cloned from this template.
              </p>
            </div>

            {/* Prerequisites */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Prerequisites
              </label>
              <textarea
                value={formData.prerequisites}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, prerequisites: e.target.value }))
                }
                rows={2}
                placeholder="Required skills and knowledge..."
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              />
            </div>

            {/* Extra Instructors */}
            <ExtraInstructorsForm
              value={formData.extraInstructors || []}
              onChange={(instructors) =>
                setFormData((prev) => ({ ...prev, extraInstructors: instructors }))
              }
            />

            {/* Phase Requirements */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Phase 1 Requirements
                </label>
                <textarea
                  value={formData.phase1Requirements}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      phase1Requirements: e.target.value,
                    }))
                  }
                  rows={3}
                  placeholder="Preliminary research requirements..."
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Phase 2 Requirements
                </label>
                <textarea
                  value={formData.phase2Requirements}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      phase2Requirements: e.target.value,
                    }))
                  }
                  rows={3}
                  placeholder="Implementation requirements..."
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                />
              </div>
            </div>

            {/* References */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  References
                </label>
                <button
                  type="button"
                  onClick={addReference}
                  className="flex items-center space-x-1 text-sm text-[#7C2946] hover:text-[#5a1f33]"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.5} />
                  <span>Add Reference</span>
                </button>
              </div>
              <div className="space-y-3">
                {formData.references?.map((ref, index) => (
                  <div key={index} className="flex items-start space-x-2">
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={ref.text}
                        onChange={(e) => updateReference(index, 'text', e.target.value)}
                        placeholder="Reference text"
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                      />
                      <input
                        type="url"
                        value={ref.url || ''}
                        onChange={(e) => updateReference(index, 'url', e.target.value)}
                        placeholder="URL"
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeReference(index)}
                      className="p-2 text-gray-500 hover:text-[#7C2946]"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end space-x-3 p-6 border-t border-gray-200 bg-gray-50">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading
                ? 'Saving...'
                : isEditing
                ? 'Update Template'
                : 'Create Template'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
