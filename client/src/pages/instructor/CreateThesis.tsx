import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, X, CheckCircle, Loader2 } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import { usePeriod } from '../../contexts/PeriodContext';
import { useCreateManualThesis } from '../../hooks/useThesis';
import { thesisService } from '../../services/api';
import type { CreateManualThesisData, ExtraInstructor } from '../../types';
import Button from '../../components/common/Button';

import ExtraInstructorsForm from '../../components/instructor/ExtraInstructorsForm';
import LongTextArea from '../../components/common/LongTextArea';

// CSE Student ID format validation
const CSE_STUDENT_ID_REGEX = /^IT[A-Z]{2}[A-Z]{2}\d{2}\d{3}$/;

type LookupState = 'idle' | 'loading' | 'found' | 'not-found' | 'error';

interface StudentLookup {
  state: LookupState;
  fullName?: string;
}

function useStudentIdField() {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [lookup, setLookup] = useState<StudentLookup>({ state: 'idle' });

  const validate = useCallback((id: string): string => {
    if (!id.trim()) return 'Student ID is required';
    if (!CSE_STUDENT_ID_REGEX.test(id.trim())) return 'Invalid format — expected e.g. ITDSIU21001';
    return '';
  }, []);

  const handleChange = useCallback((raw: string) => {
    const upper = raw.toUpperCase();
    setValue(upper);
    // Clear error on edit if format becomes valid
    if (error && CSE_STUDENT_ID_REGEX.test(upper.trim())) {
      setError('');
    }
    // Reset lookup when value changes
    setLookup({ state: 'idle' });
  }, [error]);

  const handleBlur = useCallback(async () => {
    const trimmed = value.trim();
    if (!trimmed) {
      setError('');
      setLookup({ state: 'idle' });
      return;
    }

    const formatError = validate(trimmed);
    if (formatError) {
      setError(formatError);
      setLookup({ state: 'idle' });
      return;
    }

    // Format is valid — look up the student
    setError('');
    setLookup({ state: 'loading' });
    try {
      const result = await thesisService.lookupStudent(trimmed);
      setLookup({ state: 'found', fullName: result.fullName });
    } catch {
      setLookup({ state: 'not-found' });
    }
  }, [value, validate]);

  return { value, error, lookup, setError, setValue: handleChange, onBlur: handleBlur, validate, setLookup };
}

function StudentIdHint({ error, lookup }: { error: string; lookup: StudentLookup }) {
  if (error) {
    return <p className="mt-1 text-xs text-red-600">{error}</p>;
  }
  if (lookup.state === 'loading') {
    return (
      <p className="mt-1 text-xs text-gray-400 flex items-center gap-1">
        <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.5} />
        Checking student...
      </p>
    );
  }
  if (lookup.state === 'found') {
    return (
      <p className="mt-1 text-xs text-green-600 flex items-center gap-1">
        <CheckCircle className="h-3 w-3" strokeWidth={1.5} />
        Found: {lookup.fullName}
      </p>
    );
  }
  if (lookup.state === 'not-found') {
    return (
      <p className="mt-1 text-xs text-amber-600">
        Student not found in system — they may not have logged in yet
      </p>
    );
  }
  return <p className="mt-1 text-xs text-gray-400">Format: ITDSIU21001 (CSE student ID)</p>;
}

export default function CreateThesis() {
  const navigate = useNavigate();
  const { currentPeriod } = usePeriod();
  const createMutation = useCreateManualThesis();

  // Student 1
  const student1 = useStudentIdField();
  const [student1Name, setStudent1Name] = useState('');
  const [student1Email, setStudent1Email] = useState('');
  const [student1Phone, setStudent1Phone] = useState('');

  // Student 2
  const [enableStudent2, setEnableStudent2] = useState(false);
  const student2 = useStudentIdField();
  const [student2Name, setStudent2Name] = useState('');
  const [student2Email, setStudent2Email] = useState('');
  const [student2Phone, setStudent2Phone] = useState('');

  // Project details
  const [thesisTitle, setThesisTitle] = useState('');
  const [goals, setGoals] = useState('');
  const [agreedRequirements, setAgreedRequirements] = useState('');
  const [extraInstructors, setExtraInstructors] = useState<ExtraInstructor[]>([]);

  // Submission errors (non-student-id)
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Auto-fill name when lookup succeeds
  const handleStudent1Blur = async () => {
    await student1.onBlur();
    // auto-fill after state updates — use the lookup directly
    const trimmed = student1.value.trim();
    if (trimmed && CSE_STUDENT_ID_REGEX.test(trimmed)) {
      try {
        const result = await thesisService.lookupStudent(trimmed);
        setStudent1Name(result.fullName);
      } catch {
        // not found — leave name as-is
      }
    }
  };

  const handleStudent2Blur = async () => {
    await student2.onBlur();
    const trimmed = student2.value.trim();
    if (trimmed && CSE_STUDENT_ID_REGEX.test(trimmed)) {
      try {
        const result = await thesisService.lookupStudent(trimmed);
        setStudent2Name(result.fullName);
      } catch {
        // not found
      }
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    // Student 1 ID
    const s1Err = student1.validate(student1.value);
    if (s1Err) student1.setError(s1Err);

    if (!student1Name.trim()) {
      newErrors.student1Name = 'Student name is required';
    }

    // Student 2
    if (enableStudent2) {
      const s2Err = student2.validate(student2.value);
      if (s2Err) student2.setError(s2Err);

      if (!student2Name.trim()) {
        newErrors.student2Name = 'Student name is required';
      }

      if (
        student1.value.trim() &&
        student2.value.trim() &&
        student1.value.trim() === student2.value.trim()
      ) {
        student2.setError('Student 1 and Student 2 cannot be identical');
      }
    }

    if (!thesisTitle.trim()) {
      newErrors.thesisTitle = 'Thesis title is required';
    }

    if (!currentPeriod?.id) {
      newErrors.period = 'Please select a semester';
    }

    setErrors(newErrors);

    const hasStudentIdErrors = !!student1.validate(student1.value) ||
      (enableStudent2 && (!!student2.validate(student2.value) ||
        (student1.value.trim() && student2.value.trim() && student1.value.trim() === student2.value.trim())));

    return Object.keys(newErrors).length === 0 && !hasStudentIdErrors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    const data: CreateManualThesisData = {
      periodId: currentPeriod!.id,
      student1Id: student1.value.trim(),
      student1Name: student1Name.trim(),
      thesisTitle: thesisTitle.trim(),
      goals: goals.trim() || '',
    };

    if (student1Email.trim()) {
      data.student1PersonalEmail = student1Email.trim();
    }
    if (student1Phone.trim()) {
      data.student1Phone = student1Phone.trim();
    }

    if (enableStudent2) {
      data.student2Id = student2.value.trim();
      data.student2Name = student2Name.trim();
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
                value={student1.value}
                onChange={(e) => student1.setValue(e.target.value)}
                onBlur={handleStudent1Blur}
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] ${
                  student1.error ? 'border-red-300' : student1.lookup.state === 'found' ? 'border-green-300' : 'border-gray-300'
                }`}
                placeholder="ITDSIU21001"
              />
              <StudentIdHint error={student1.error} lookup={student1.lookup} />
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
                <p className="mt-1 text-xs text-red-600">{errors.student1Name}</p>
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
                  student2.setValue('');
                  student2.setError('');
                  student2.setLookup({ state: 'idle' });
                  setStudent2Name('');
                  setStudent2Email('');
                  setStudent2Phone('');
                  setErrors((prev) => {
                    const { student2Name, ...rest } = prev;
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
                  value={student2.value}
                  onChange={(e) => student2.setValue(e.target.value)}
                  onBlur={handleStudent2Blur}
                  className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] ${
                    student2.error ? 'border-red-300' : student2.lookup.state === 'found' ? 'border-green-300' : 'border-gray-300'
                  }`}
                  placeholder="ITDSIU21002"
                />
                <StudentIdHint error={student2.error} lookup={student2.lookup} />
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
                  <p className="mt-1 text-xs text-red-600">{errors.student2Name}</p>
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
