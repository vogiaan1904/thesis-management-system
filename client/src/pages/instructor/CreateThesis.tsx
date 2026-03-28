import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, X } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import { usePeriod } from '../../contexts/PeriodContext';
import { useCreateManualThesis } from '../../hooks/useThesis';
import type { CreateManualThesisData, ExtraInstructor } from '../../types';
import Button from '../../components/common/Button';

import ExtraInstructorsForm from '../../components/instructor/ExtraInstructorsForm';
import LongTextArea from '../../components/common/LongTextArea';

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

    // Goals is now optional - no validation needed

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
      goals: goals.trim() || '', // Goals is now optional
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
    <div className="space-y-4">
      <PageHeader
        title="Create Thesis"
        infoContent={
          <div className="space-y-4">
            <p>
              Create a thesis project and directly assign students. Unlike pre-thesis (which is student-initiated), thesis projects are created by instructors with full control over student assignment.
            </p>
            <div>
              <p className="text-xs font-semibold text-gray-900 mb-1.5">Workflow</p>
              <ol className="list-decimal list-inside space-y-1 text-xs text-gray-500">
                <li>Fill in student IDs (from EDUSoft) and thesis details</li>
                <li>System auto-creates enrollment records for each student</li>
                <li>Students log in to fill contact info (email, phone)</li>
                <li>Admin verifies enrollments against EDUSoft data</li>
                <li>Students and instructor sign the registration form digitally</li>
                <li>Students submit deliverables (reports, repositories)</li>
              </ol>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-900 mb-1.5">Rules</p>
              <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
                <li>Can create during Registration or Review periods</li>
                <li>Student IDs must follow the CSE format (e.g. ITITIU21004)</li>
                <li>Solo or team (max 2 students) projects supported</li>
                <li>Co-advisors can be added as extra instructors</li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-900 mb-1.5">Signatures</p>
              <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
                <li>Solo: Student 1 + Instructor must sign</li>
                <li>Team: Student 1 + Student 2 + Instructor must sign</li>
                <li>Signing order is enforced (students first, then instructor)</li>
                <li>Once all signed, the registration form PDF can be downloaded</li>
              </ul>
            </div>
          </div>
        }
      />

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Current Semester */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Semester <span className="text-red-500">*</span>
          </label>
          <div className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium text-gray-900">
            {currentPeriod?.code || 'No period selected'}
            {currentPeriod && (
              <span className="ml-2 text-xs text-gray-500">— select a different period from the navbar if needed</span>
            )}
          </div>
          {errors.period && (
            <p className="mt-1 text-sm text-red-600">{errors.period}</p>
          )}
        </div>

        {/* Student 1 (Primary) */}
        <div className="bg-white rounded-lg shadow-sm border-l-4 border-l-[#7C2946] p-6">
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
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] ${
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
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] ${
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
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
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
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                placeholder="0901234567"
              />
            </div>
          </div>
        </div>

        {/* Student 2 */}
        {!enableStudent2 ? (
          <div className="bg-white rounded-lg shadow-sm border border-dashed border-gray-300 p-6">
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
          <div className="bg-white rounded-lg shadow-sm border-l-4 border-l-[#7C2946] p-6">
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
                className="flex items-center space-x-1 text-sm font-normal text-gray-500 hover:text-[#7C2946] transition-colors"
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
                  className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] ${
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
                  className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] ${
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
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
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
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                  placeholder="0901234567"
                />
              </div>
            </div>
          </div>
        )}

        {/* Project Details */}
        <div className="bg-white rounded-lg shadow-sm p-6">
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
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] ${
                  errors.thesisTitle ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="Enter the thesis project title"
              />
              {errors.thesisTitle && (
                <p className="mt-1 text-sm text-red-600">{errors.thesisTitle}</p>
              )}
            </div>

            <LongTextArea
              id="goals"
              label="Project Goals"
              value={goals}
              onChange={setGoals}
              placeholder="Describe the main objectives and goals of this thesis project. Include the scope, research questions, and expected outcomes."
              minRows={6}
              maxRows={15}
              helpText="Describe the scope, objectives, and expected outcomes of the thesis"
            />

            <LongTextArea
              id="requirements"
              label="Agreed Requirements"
              value={agreedRequirements}
              onChange={setAgreedRequirements}
              placeholder="List the specific requirements, deliverables, and milestones for this thesis project."
              minRows={6}
              maxRows={15}
              helpText="List deliverables, technical requirements, and milestones"
            />
          </div>
        </div>

        {/* Extra Instructors */}
        <div className="bg-white rounded-lg shadow-sm p-6">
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
