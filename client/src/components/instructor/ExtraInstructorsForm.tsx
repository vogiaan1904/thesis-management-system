import { Trash2, Building2, GraduationCap, User } from 'lucide-react';
import { ExtraInstructor } from '../../types';

interface ExtraInstructorsFormProps {
  value: ExtraInstructor[];
  onChange: (instructors: ExtraInstructor[]) => void;
}

// Type selector for instructor type
type InstructorType = 'internal' | 'industry' | 'external-university';

export default function ExtraInstructorsForm({ value, onChange }: ExtraInstructorsFormProps) {
  const addInstructor = (type: InstructorType) => {
    const newInstructor: ExtraInstructor = { name: '' };

    // Pre-populate fields based on type
    if (type === 'industry') {
      newInstructor.company = '';
      newInstructor.position = '';
    } else if (type === 'external-university') {
      newInstructor.university = '';
      newInstructor.department = '';
    }

    onChange([...value, newInstructor]);
  };

  const updateInstructor = (index: number, field: keyof ExtraInstructor, fieldValue: string) => {
    const updated = value.map((instructor, i) =>
      i === index ? { ...instructor, [field]: fieldValue } : instructor
    );
    onChange(updated);
  };

  const removeInstructor = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
  };

  // Determine instructor type from fields
  const getInstructorType = (instructor: ExtraInstructor): InstructorType => {
    if (instructor.company) return 'industry';
    if (instructor.university) return 'external-university';
    return 'internal';
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-gray-700">
          Co-Advisors / Extra Instructors
        </label>
        <div className="flex space-x-2">
          <button
            type="button"
            onClick={() => addInstructor('internal')}
            className="flex items-center space-x-1 text-sm text-[#7C2946] hover:text-[#5a1f33]"
            title="Add internal co-advisor"
          >
            <User className="h-4 w-4" strokeWidth={1.5} />
            <span>Internal</span>
          </button>
          <button
            type="button"
            onClick={() => addInstructor('industry')}
            className="flex items-center space-x-1 text-sm text-[#7C2946] hover:text-[#5a1f33]"
            title="Add industry advisor"
          >
            <Building2 className="h-4 w-4" strokeWidth={1.5} />
            <span>Industry</span>
          </button>
          <button
            type="button"
            onClick={() => addInstructor('external-university')}
            className="flex items-center space-x-1 text-sm text-[#7C2946] hover:text-[#5a1f33]"
            title="Add external university advisor"
          >
            <GraduationCap className="h-4 w-4" strokeWidth={1.5} />
            <span>External Univ.</span>
          </button>
        </div>
      </div>

      {value.length === 0 && (
        <p className="text-sm text-gray-500 italic">No extra instructors added yet.</p>
      )}

      <div className="space-y-4">
        {value.map((instructor, index) => {
          const type = getInstructorType(instructor);

          return (
            <div
              key={index}
              className="bg-gray-50 rounded-lg p-4 border border-gray-200 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-600">
                  {type === 'industry' && 'Industry Advisor'}
                  {type === 'external-university' && 'External University Advisor'}
                  {type === 'internal' && 'Internal Co-Advisor'}
                </span>
                <button
                  type="button"
                  onClick={() => removeInstructor(index)}
                  className="p-1 text-gray-500 hover:text-[#7C2946]"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              {/* Common fields */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={instructor.name}
                  onChange={(e) => updateInstructor(index, 'name', e.target.value)}
                  placeholder="Full Name *"
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  required
                />
                <input
                  type="text"
                  value={instructor.title || ''}
                  onChange={(e) => updateInstructor(index, 'title', e.target.value)}
                  placeholder="Title (Ph.D., Assoc. Prof., M.Sc.)"
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
                <input
                  type="email"
                  value={instructor.email || ''}
                  onChange={(e) => updateInstructor(index, 'email', e.target.value)}
                  placeholder="Email"
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>

              {/* Industry-specific fields */}
              {type === 'industry' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={instructor.company || ''}
                    onChange={(e) => updateInstructor(index, 'company', e.target.value)}
                    placeholder="Company Name"
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                  <input
                    type="text"
                    value={instructor.position || ''}
                    onChange={(e) => updateInstructor(index, 'position', e.target.value)}
                    placeholder="Position / Job Title"
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
              )}

              {/* External university-specific fields */}
              {type === 'external-university' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={instructor.university || ''}
                    onChange={(e) => updateInstructor(index, 'university', e.target.value)}
                    placeholder="University Name"
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                  <input
                    type="text"
                    value={instructor.department || ''}
                    onChange={(e) => updateInstructor(index, 'department', e.target.value)}
                    placeholder="Department / Faculty"
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
              )}

              {/* Optional fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={instructor.phone || ''}
                  onChange={(e) => updateInstructor(index, 'phone', e.target.value)}
                  placeholder="Phone Number"
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
                <input
                  type="text"
                  value={instructor.specialization || ''}
                  onChange={(e) => updateInstructor(index, 'specialization', e.target.value)}
                  placeholder="Specialization / Research Area"
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
