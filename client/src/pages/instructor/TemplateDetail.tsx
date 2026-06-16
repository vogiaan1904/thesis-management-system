import { useParams, Link, useNavigate } from 'react-router-dom';
import Spinner from '../../components/common/Spinner';
import {
  ArrowLeft,
  AlertCircle,
  Mail,
  Globe,
  Pencil,
} from 'lucide-react';
import { useTemplateById } from '../../hooks';
import Button from '../../components/common/Button';
import { TopicType } from '../../types';

const TOPIC_TYPE_LABELS: Record<TopicType, string> = {
  THESIS: 'Graduation Thesis',
  CAPSTONE: 'Capstone Project',
};

export default function TemplateDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: template, isLoading, error } = useTemplateById(id || '');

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
        <p className="text-gray-600 mb-6">
          The template you're looking for doesn't exist or you don't have permission to view it.
        </p>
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

  const formatDate = (date: string | Date) =>
    date instanceof Date ? date.toLocaleDateString() : new Date(date).toLocaleDateString();

  const usageCount = template._count?.derivedTopics ?? 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Back link + Edit button */}
      <div className="flex items-center justify-between">
        <Link
          to="/instructor/templates"
          className="inline-flex items-center text-sm text-gray-500 hover:text-gray-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-1" strokeWidth={1.5} />
          Back to Templates
        </Link>
        <Button
          onClick={() => navigate(`/instructor/templates/${template.id}/edit`)}
          className="flex items-center gap-1.5"
        >
          <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Edit Template</span>
        </Button>
      </div>

      {/* Main detail card */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="px-6 py-6 space-y-6">
          {/* Header */}
          <div className="border-b pb-4">
            <div className="flex items-center flex-wrap gap-2 mb-3">
              <span className="px-2.5 py-0.5 bg-[#7C2946]/10 text-[#7C2946] text-xs font-medium rounded-md">
                {TOPIC_TYPE_LABELS[template.topicType] || template.topicType}
              </span>
              <span className="px-2.5 py-0.5 bg-gray-100 text-gray-700 text-xs font-medium rounded-md">
                Max {template.defaultMaxStudents} student(s)
              </span>
              <span className="px-2.5 py-0.5 bg-gray-100 text-gray-700 text-xs font-medium rounded-md">
                Used {usageCount}x
              </span>
              <span
                className={`px-2.5 py-0.5 text-xs font-medium rounded-md ${
                  template.isActive
                    ? 'bg-green-100 text-green-800'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {template.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
            <h1 className="text-xl font-bold text-gray-900">{template.title}</h1>
          </div>

          {/* Instructor Information */}
          {template.instructor && (
            <div className="bg-gray-50 p-4 rounded-lg">
              <h2 className="text-xs text-gray-600 uppercase tracking-wide mb-3">
                Instructor Information
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Name</p>
                  <p className="text-sm text-gray-900">{template.instructor.fullName}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Employee ID</p>
                  <p className="text-sm text-gray-900">{template.instructor.userId}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Department</p>
                  <p className="text-sm text-gray-900">{template.instructor.department || 'CSE'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Email</p>
                  <a
                    href={`mailto:${template.instructor.email}`}
                    className="text-sm text-[#7C2946] hover:underline flex items-center space-x-1"
                  >
                    <Mail className="h-3 w-3 text-[#7C2946]" strokeWidth={1.5} />
                    <span>{template.instructor.email}</span>
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Extra Instructors */}
          {template.extraInstructors && template.extraInstructors.length > 0 && (
            <div className="bg-gray-50 p-4 rounded-lg">
              <h2 className="text-xs text-gray-600 uppercase tracking-wide mb-3">
                Co-Advisors / Extra Instructors
              </h2>
              <div className="space-y-4">
                {template.extraInstructors.map((instructor, index) => {
                  const type = instructor.company
                    ? 'Industry Advisor'
                    : instructor.university
                    ? 'External University Advisor'
                    : 'Internal Co-Advisor';

                  return (
                    <div
                      key={index}
                      className="bg-white p-3 rounded border border-gray-200"
                    >
                      <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">
                        {type}
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <p className="text-xs text-gray-500 mb-0.5">Name</p>
                          <p className="text-sm text-gray-900">
                            {instructor.title ? `${instructor.title} ${instructor.name}` : instructor.name}
                          </p>
                        </div>
                        {instructor.email && (
                          <div>
                            <p className="text-xs text-gray-500 mb-0.5">Email</p>
                            <a
                              href={`mailto:${instructor.email}`}
                              className="text-sm text-[#7C2946] hover:underline flex items-center space-x-1"
                            >
                              <Mail className="h-3 w-3 text-[#7C2946]" strokeWidth={1.5} />
                              <span>{instructor.email}</span>
                            </a>
                          </div>
                        )}
                        {instructor.phone && (
                          <div>
                            <p className="text-xs text-gray-500 mb-0.5">Phone</p>
                            <p className="text-sm text-gray-900">{instructor.phone}</p>
                          </div>
                        )}
                        {instructor.company && (
                          <div>
                            <p className="text-xs text-gray-500 mb-0.5">Company</p>
                            <p className="text-sm text-gray-900">{instructor.company}</p>
                          </div>
                        )}
                        {instructor.position && (
                          <div>
                            <p className="text-xs text-gray-500 mb-0.5">Position</p>
                            <p className="text-sm text-gray-900">{instructor.position}</p>
                          </div>
                        )}
                        {instructor.university && (
                          <div>
                            <p className="text-xs text-gray-500 mb-0.5">University</p>
                            <p className="text-sm text-gray-900">{instructor.university}</p>
                          </div>
                        )}
                        {instructor.department && (
                          <div>
                            <p className="text-xs text-gray-500 mb-0.5">Department</p>
                            <p className="text-sm text-gray-900">{instructor.department}</p>
                          </div>
                        )}
                        {instructor.specialization && (
                          <div className="md:col-span-2">
                            <p className="text-xs text-gray-500 mb-0.5">Specialization</p>
                            <p className="text-sm text-gray-900">{instructor.specialization}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Research Domains */}
          {template.domains && template.domains.length > 0 && (
            <div>
              <h2 className="text-xs text-gray-600 uppercase tracking-wide mb-2">
                Research Domains
              </h2>
              <div className="flex items-center gap-1.5 flex-wrap">
                <Globe className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                {template.domains.map((d) => (
                  <span
                    key={d.id}
                    className="inline-block px-2 py-0.5 text-xs font-medium rounded bg-gray-100 text-gray-700"
                  >
                    {d.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Description */}
          <div>
            <h2 className="text-xs text-gray-600 uppercase tracking-wide mb-2">
              Description
            </h2>
            <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
              {template.description}
            </p>
          </div>

          {/* Requirements */}
          {(template.phase1Requirements || template.phase2Requirements) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {template.phase1Requirements && (
                <div className="bg-[#7C2946]/5 p-4 rounded-lg border border-[#7C2946]/10">
                  <h2 className="text-xs text-[#7C2946] uppercase tracking-wide mb-2">
                    Phase 1 Requirements
                  </h2>
                  <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                    {template.phase1Requirements}
                  </p>
                </div>
              )}
              {template.phase2Requirements && (
                <div className="bg-[#7C2946]/5 p-4 rounded-lg border border-[#7C2946]/10">
                  <h2 className="text-xs text-[#7C2946] uppercase tracking-wide mb-2">
                    Phase 2 Requirements
                  </h2>
                  <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                    {template.phase2Requirements}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Prerequisites */}
          {template.prerequisites && (
            <div>
              <h2 className="text-xs text-gray-600 uppercase tracking-wide mb-2">Prerequisites</h2>
              <div className="bg-gray-50 p-3 rounded border border-gray-200">
                <p className="text-sm text-gray-700 whitespace-pre-line">{template.prerequisites}</p>
              </div>
            </div>
          )}

          {/* References */}
          {template.references && template.references.length > 0 && (
            <div>
              <h2 className="text-xs text-gray-600 uppercase tracking-wide mb-2">
                References
              </h2>
              <div className="space-y-2">
                {template.references.map((ref, index) => (
                  <div
                    key={index}
                    className="bg-gray-50 p-3 rounded border-l-4 border-[#7C2946] text-sm text-gray-700"
                  >
                    {ref.url ? (
                      <a
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#7C2946] hover:underline"
                      >
                        {ref.text}
                      </a>
                    ) : (
                      ref.text
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Timestamps */}
          <div className="flex items-center justify-between text-xs text-gray-500 border-t pt-3">
            <span>Created: {formatDate(template.createdAt)}</span>
            <span>Updated: {formatDate(template.updatedAt)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
