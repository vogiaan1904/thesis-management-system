import { useState, useEffect } from 'react';
import Spinner from '../../components/common/Spinner';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, AlertCircle } from 'lucide-react';
import { TopicTemplateFormData, TopicType } from '../../types';
import { useTemplateById, useUpdateTemplate } from '../../hooks';
import Button from '../../components/common/Button';
import Dropdown from '../../components/common/Dropdown';
import ExtraInstructorsForm from '../../components/instructor/ExtraInstructorsForm';
import DomainSearchSelect from '../../components/instructor/DomainSearchSelect';

const TOPIC_TYPES = [
  { value: 'THESIS', label: 'Graduation Thesis' },
  { value: 'CAPSTONE', label: 'Capstone Project' },
];

export default function EditTemplate() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: template, isLoading, error } = useTemplateById(id || '');
  const updateTemplate = useUpdateTemplate();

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
    }
  }, [template]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-center">
          <Spinner size="lg" className="mx-auto" />
          <p className="mt-4 text-gray-600">Loading template...</p>
        </div>
      </div>
    );
  }

  if (error || !template) {
    return (
      <div className="max-w-2xl mx-auto py-8 text-center">
        <AlertCircle className="w-16 h-16 text-gray-300 mx-auto mb-4" strokeWidth={1.5} />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Template Not Found</h2>
        <Link
          to="/instructor/templates"
          className="inline-flex items-center px-4 py-2 bg-[#7C2946] text-white rounded-lg hover:bg-[#631d38] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" strokeWidth={1.5} />
          Back to Templates
        </Link>
      </div>
    );
  }

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!formData.title.trim()) newErrors.title = 'Title is required';
    if (!formData.description.trim()) newErrors.description = 'Description is required';
    if (formData.defaultMaxStudents < 1)
      newErrors.defaultMaxStudents = 'Max students must be at least 1';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      await updateTemplate.mutateAsync({
        id: template.id,
        data: {
          ...formData,
          domainIds: domains.map((d) => d.id),
        },
      });
      navigate(`/instructor/templates/${template.id}`);
    } catch (err) {
      console.error('Failed to update template:', err);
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

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(`/instructor/templates/${template.id}`)}
          className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md transition-colors"
          aria-label="Back to template"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
        </button>
        <h1 className="text-lg font-semibold text-gray-900">Edit Template</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="bg-white rounded-lg shadow-sm">
          <div className="p-5 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Topic Type <span className="text-red-500">*</span>
                </label>
                <Dropdown
                  options={TOPIC_TYPES}
                  value={formData.topicType}
                  onChange={(val) =>
                    setFormData((prev) => ({ ...prev, topicType: val as TopicType }))
                  }
                  minWidth="100%"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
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
                    errors.defaultMaxStudents ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {errors.defaultMaxStudents && (
                  <p className="mt-1 text-xs text-red-500">{errors.defaultMaxStudents}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="Template title"
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] ${
                  errors.title ? 'border-red-500' : 'border-gray-300'
                }`}
              />
              {errors.title && <p className="mt-1 text-xs text-red-500">{errors.title}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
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
                  errors.description ? 'border-red-500' : 'border-gray-300'
                }`}
              />
              {errors.description && (
                <p className="mt-1 text-xs text-red-500">{errors.description}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Research Domains
              </label>
              <DomainSearchSelect
                selectedDomains={domains}
                onAdd={(domain) => setDomains((prev) => [...prev, domain])}
                onRemove={(domainId) =>
                  setDomains((prev) => prev.filter((d) => d.id !== domainId))
                }
              />
              <p className="mt-1 text-xs text-gray-500">
                Optional. Domains are copied to topics cloned from this template.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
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
          </div>

          <div className="border-t border-gray-100 p-5">
            <ExtraInstructorsForm
              value={formData.extraInstructors || []}
              onChange={(instructors) =>
                setFormData((prev) => ({ ...prev, extraInstructors: instructors }))
              }
            />
          </div>

          <div className="border-t border-gray-100 p-5">
            <p className="text-sm font-medium text-gray-700 mb-3">Phase Requirements</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Phase 1</label>
                <textarea
                  value={formData.phase1Requirements}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, phase1Requirements: e.target.value }))
                  }
                  rows={3}
                  placeholder="Preliminary research requirements..."
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Phase 2</label>
                <textarea
                  value={formData.phase2Requirements}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, phase2Requirements: e.target.value }))
                  }
                  rows={3}
                  placeholder="Implementation requirements..."
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-gray-100 p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-medium text-gray-700">References</p>
              <button
                type="button"
                onClick={addReference}
                className="flex items-center gap-1 text-xs font-medium text-[#7C2946] hover:text-[#631d38] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Add Reference</span>
              </button>
            </div>
            <div className="space-y-2">
              {formData.references?.map((ref, index) => (
                <div key={index} className="flex items-start gap-2">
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
                      placeholder="URL (optional)"
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeReference(index)}
                    className="p-2 text-gray-400 hover:text-[#7C2946] transition-colors"
                    aria-label="Remove reference"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate(`/instructor/templates/${template.id}`)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={updateTemplate.isPending}
            isLoading={updateTemplate.isPending}
          >
            Update Template
          </Button>
        </div>
      </form>
    </div>
  );
}
