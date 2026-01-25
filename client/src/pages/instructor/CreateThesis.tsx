import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Info, Plus, X } from 'lucide-react';
import { usePeriod } from '../../contexts/PeriodContext';
import { useCreateManualThesis } from '../../hooks/useThesis';
import type { CreateManualThesisData, ExtraInstructor } from '../../types';
import Button from '../../components/common/Button';
import SemesterSelector from '../../components/common/SemesterSelector';
import ExtraInstructorsForm from '../../components/instructor/ExtraInstructorsForm';

// CSE Student ID format validation
const CSE_STUDENT_ID_REGEX = /^IT[A-Z]{2}[A-Z]{2}\d{2}\d{3}$/;

export default function CreateThesis() {
  const navigate = useNavigate();
  const { currentPeriod } = usePeriod();
  const createMutation = useCreateManualThesis();

  // Form state
  const [student1Id, setStudent1Id] = useState('');
  const [student1Name, setStudent1Name] = useState('');
  const [student1Email, setStudent1Email] = useState('');
  const [student1Phone, setStudent1Phone] = useState('');
  const [enableStudent2, setEnableStudent2] = useState(false);
  const [student2Id, setStudent2Id] = useState('');
  const [student2Name, setStudent2Name] = useState('');
  const [student2Email, setStudent2Email] = useState('');
  const [student2Phone, setStudent2Phone] = useState('');
  const [thesisTitle, setThesisTitle] = useState('');
  const [goals, setGoals] = useState('');
  const [agreedRequirements, setAgreedRequirements] = useState('');
  const [extraInstructors, setExtraInstructors] = useState<ExtraInstructor[]>([]);

  // Validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    // Student 1 validation
    if (!student1Id.trim()) {
      newErrors.student1Id = 'Student ID is required';
    } else if (!CSE_STUDENT_ID_REGEX.test(student1Id.trim())) {
      newErrors.student1Id = 'Invalid CSE student ID format (e.g., ITDSIU21001)';
    }

    if (!student1Name.trim()) {
      newErrors.student1Name = 'Student name is required';
    }

    // Student 2 validation (if enabled)
    if (enableStudent2) {
      if (!student2Id.trim()) {
        newErrors.student2Id = 'Student ID is required';
      } else if (!CSE_STUDENT_ID_REGEX.test(student2Id.trim())) {
        newErrors.student2Id = 'Invalid CSE student ID format (e.g., ITDSIU21001)';
      }

      if (!student2Name.trim()) {
        newErrors.student2Name = 'Student name is required';
      }

      // Check if student IDs are identical
      if (
        student1Id.trim() &&
        student2Id.trim() &&
        student1Id.trim() === student2Id.trim()
      ) {
        newErrors.student2Id = 'Student 1 and Student 2 cannot be identical';
      }
    }

    // Project details validation
    if (!thesisTitle.trim()) {
      newErrors.thesisTitle = 'Thesis title is required';
    }

    if (!goals.trim()) {
      newErrors.goals = 'Project goals are required';
    }

    // Period validation
    if (!currentPeriod?.id) {
      newErrors.period = 'Please select a semester';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    const data: CreateManualThesisData = {
      periodId: currentPeriod!.id,
      student1Id: student1Id.trim(),
      student1Name: student1Name.trim(),
      thesisTitle: thesisTitle.trim(),
      goals: goals.trim(),
    };

    // Add optional student 1 contact info
    if (student1Email.trim()) {
      data.student1PersonalEmail = student1Email.trim();
    }
    if (student1Phone.trim()) {
      data.student1Phone = student1Phone.trim();
    }

    if (enableStudent2) {
      data.student2Id = student2Id.trim();
      data.student2Name = student2Name.trim();
      // Add optional student 2 contact info
      if (student2Email.trim()) {
        data.student2PersonalEmail = student2Email.trim();
      }
      if (student2Phone.trim()) {
        data.student2Phone = student2Phone.trim();
      }
    }

    if (agreedRequirements.trim()) {
      data.agreedRequirements = agreedRequirements.trim();
    }

    if (extraInstructors.length > 0) {
      data.extraInstructors = extraInstructors;
    }

    try {
      await createMutation.mutateAsync(data);
      navigate('/instructor/student-theses');
    } catch (error) {
      console.error('Failed to create thesis:', error);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => navigate('/instructor/student-theses')}
          className="flex items-center text-sm text-gray-600 hover:text-gray-900 mb-4"
        >
          <ArrowLeft className="h-4 w-4 mr-1" strokeWidth={1.5} />
          Back to Student Theses
        </button>
        <h1 className="text-2xl font-semibold text-gray-900">Create Thesis Project</h1>
        <p className="mt-1 text-sm text-gray-600">
          Manually create a thesis project for your students
        </p>
      </div>

      {/* Info Banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
        <div className="flex items-start space-x-3">
          <Info className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" strokeWidth={1.5} />
          <div className="text-sm text-blue-800">
            <p className="font-medium mb-1">Thesis Project Creation Workflow</p>
            <ul className="list-disc list-inside space-y-1 text-xs">
              <li>
                Create thesis projects directly with student IDs from EDUSoft enrollment
              </li>
              <li>System will auto-generate registration records for students</li>
              <li>Students will fill in their contact info (email, phone) after logging in</li>
              <li>Students can then sign the registration form and submit reports</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Semester Selector */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Semester <span className="text-red-500">*</span>
          </label>
          <SemesterSelector />
          {errors.period && (
            <p className="mt-1 text-sm text-red-600">{errors.period}</p>
          )}
        </div>

        {/* Student 1 (Primary) */}
        <div className="bg-white rounded-lg border border-gray-200 border-l-4 border-l-[#7C2946] p-6">
          <h3 className="text-sm font-medium text-gray-900 mb-4">
            Student 1 (Primary) <span className="text-red-500">*</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="student1Id" className="block text-sm font-medium text-gray-700 mb-2">
                Student ID <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="student1Id"
                value={student1Id}
                onChange={(e) => setStudent1Id(e.target.value.toUpperCase())}
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent ${
                  errors.student1Id ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="ITDSIU21001"
              />
              {errors.student1Id ? (
                <p className="mt-1 text-sm text-red-600">{errors.student1Id}</p>
              ) : (
                <p className="mt-1 text-xs text-gray-500">
                  Format: ITDSIU21001 (CSE student ID)
                </p>
              )}
            </div>

            <div>
              <label htmlFor="student1Name" className="block text-sm font-medium text-gray-700 mb-2">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="student1Name"
                value={student1Name}
                onChange={(e) => setStudent1Name(e.target.value)}
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent ${
                  errors.student1Name ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="Nguyen Van A"
              />
              {errors.student1Name && (
                <p className="mt-1 text-sm text-red-600">{errors.student1Name}</p>
              )}
            </div>

            <div>
              <label htmlFor="student1Email" className="block text-sm font-medium text-gray-700 mb-2">
                Personal Email
              </label>
              <input
                type="email"
                id="student1Email"
                value={student1Email}
                onChange={(e) => setStudent1Email(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent"
                placeholder="student@gmail.com"
              />
            </div>

            <div>
              <label htmlFor="student1Phone" className="block text-sm font-medium text-gray-700 mb-2">
                Phone Number
              </label>
              <input
                type="tel"
                id="student1Phone"
                value={student1Phone}
                onChange={(e) => setStudent1Phone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent"
                placeholder="0901234567"
              />
            </div>
          </div>
        </div>

        {/* Student 2 */}
        {!enableStudent2 ? (
          <div className="bg-white rounded-lg border border-gray-200 border-dashed p-6">
            <button
              type="button"
              onClick={() => setEnableStudent2(true)}
              className="flex items-center space-x-2 text-sm font-normal text-[#7C2946] hover:text-[#5a1d33] transition-colors"
            >
              <Plus className="h-4 w-4" strokeWidth={1.5} />
              <span>Add Student 2</span>
            </button>
            <p className="mt-2 text-xs text-gray-500">
              Add a second student for team projects
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-gray-200 border-l-4 border-l-[#7C2946] p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-gray-900">Student 2</h3>
              <button
                type="button"
                onClick={() => {
                  setEnableStudent2(false);
                  setStudent2Id('');
                  setStudent2Name('');
                  setStudent2Email('');
                  setStudent2Phone('');
                  setErrors((prev) => {
                    const { student2Id, student2Name, ...rest } = prev;
                    return rest;
                  });
                }}
                className="flex items-center space-x-1 text-sm font-normal text-gray-500 hover:text-red-600 transition-colors"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
                <span>Remove</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="student2Id" className="block text-sm font-medium text-gray-700 mb-2">
                  Student ID <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  id="student2Id"
                  value={student2Id}
                  onChange={(e) => setStudent2Id(e.target.value.toUpperCase())}
                  className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent ${
                    errors.student2Id ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="ITDSIU21002"
                />
                {errors.student2Id && (
                  <p className="mt-1 text-sm text-red-600">{errors.student2Id}</p>
                )}
              </div>

              <div>
                <label htmlFor="student2Name" className="block text-sm font-medium text-gray-700 mb-2">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  id="student2Name"
                  value={student2Name}
                  onChange={(e) => setStudent2Name(e.target.value)}
                  className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent ${
                    errors.student2Name ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="Tran Thi B"
                />
                {errors.student2Name && (
                  <p className="mt-1 text-sm text-red-600">{errors.student2Name}</p>
                )}
              </div>

              <div>
                <label htmlFor="student2Email" className="block text-sm font-medium text-gray-700 mb-2">
                  Personal Email
                </label>
                <input
                  type="email"
                  id="student2Email"
                  value={student2Email}
                  onChange={(e) => setStudent2Email(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent"
                  placeholder="student@gmail.com"
                />
              </div>

              <div>
                <label htmlFor="student2Phone" className="block text-sm font-medium text-gray-700 mb-2">
                  Phone Number
                </label>
                <input
                  type="tel"
                  id="student2Phone"
                  value={student2Phone}
                  onChange={(e) => setStudent2Phone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent"
                  placeholder="0901234567"
                />
              </div>
            </div>
          </div>
        )}

        {/* Project Details */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-sm font-medium text-gray-900 mb-4">Project Details</h3>

          <div className="space-y-4">
            <div>
              <label htmlFor="thesisTitle" className="block text-sm font-medium text-gray-700 mb-2">
                Thesis Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="thesisTitle"
                value={thesisTitle}
                onChange={(e) => setThesisTitle(e.target.value)}
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent ${
                  errors.thesisTitle ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="Enter the thesis project title"
              />
              {errors.thesisTitle && (
                <p className="mt-1 text-sm text-red-600">{errors.thesisTitle}</p>
              )}
            </div>

            <div>
              <label htmlFor="goals" className="block text-sm font-medium text-gray-700 mb-2">
                Project Goals <span className="text-red-500">*</span>
              </label>
              <textarea
                id="goals"
                value={goals}
                onChange={(e) => setGoals(e.target.value)}
                rows={4}
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent ${
                  errors.goals ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="Describe the main objectives and goals of this thesis project"
              />
              {errors.goals && (
                <p className="mt-1 text-sm text-red-600">{errors.goals}</p>
              )}
            </div>

            <div>
              <label htmlFor="requirements" className="block text-sm font-medium text-gray-700 mb-2">
                Agreed Requirements (Optional)
              </label>
              <textarea
                id="requirements"
                value={agreedRequirements}
                onChange={(e) => setAgreedRequirements(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent"
                placeholder="List any specific requirements or deliverables"
              />
            </div>
          </div>
        </div>

        {/* Extra Instructors */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <ExtraInstructorsForm value={extraInstructors} onChange={setExtraInstructors} />
        </div>

        {/* Actions */}
        <div className="flex justify-end space-x-3 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/instructor/student-theses')}
            disabled={createMutation.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? 'Creating...' : 'Create Thesis Project'}
          </Button>
        </div>
      </form>
    </div>
  );
}
