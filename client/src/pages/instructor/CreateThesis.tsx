import React, { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, Loader2 } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import { usePeriod } from '../../contexts/PeriodContext';
import { useSetNavbarInfo } from '../../contexts/NavbarInfoContext';
import { useCreateManualThesis } from '../../hooks/useThesis';
import { useInstructorProfile } from '../../hooks/useInstructors';
import { thesisService } from '../../services/api';
import type { CreateManualThesisData, ExtraInstructor } from '../../types';
import Button from '../../components/common/Button';

import ExtraInstructorsForm from '../../components/instructor/ExtraInstructorsForm';
import DomainSearchSelect from '../../components/instructor/DomainSearchSelect';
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
      <p className="mt-1 text-xs text-[#7C2946] flex items-center gap-1">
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

  useSetNavbarInfo('Create Thesis', (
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
          <li>One student per thesis project</li>
          <li>Co-advisors can be added as extra instructors</li>
        </ul>
      </div>
      <div>
        <p className="text-xs font-semibold text-gray-900 mb-1.5">Signatures</p>
        <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
          <li>Student + Instructor must sign</li>
          <li>Signing order is enforced (students first, then instructor)</li>
          <li>Once all signed, the registration form PDF can be downloaded</li>
        </ul>
      </div>
    </div>
  ));
  const createMutation = useCreateManualThesis();
  const { data: instructorProfile } = useInstructorProfile();

  // Domains — auto-populated from instructor profile
  const [domains, setDomains] = useState<{ id: string; name: string }[]>([]);
  const [domainsInitialized, setDomainsInitialized] = useState(false);

  useEffect(() => {
    if (instructorProfile?.domains && !domainsInitialized) {
      setDomains(instructorProfile.domains);
      setDomainsInitialized(true);
    }
  }, [instructorProfile, domainsInitialized]);

  // Student
  const student = useStudentIdField();
  const [studentName, setStudentName] = useState('');

  // Project details
  const [thesisTitle, setThesisTitle] = useState('');
  const [goals, setGoals] = useState('');
  const [agreedRequirements, setAgreedRequirements] = useState('');
  const [extraInstructors, setExtraInstructors] = useState<ExtraInstructor[]>([]);

  // Submission errors (non-student-id)
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Auto-fill name when lookup succeeds
  const handleStudentBlur = async () => {
    await student.onBlur();
    // auto-fill after state updates — use the lookup directly
    const trimmed = student.value.trim();
    if (trimmed && CSE_STUDENT_ID_REGEX.test(trimmed)) {
      try {
        const result = await thesisService.lookupStudent(trimmed);
        setStudentName(result.fullName);
      } catch {
        // not found — leave name as-is
      }
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    // Student 1 ID
    const s1Err = student.validate(student.value);
    if (s1Err) student.setError(s1Err);

    if (!studentName.trim()) {
      newErrors.studentName = 'Student name is required';
    }

    if (!thesisTitle.trim()) {
      newErrors.thesisTitle = 'Thesis title is required';
    }

    if (!currentPeriod?.id) {
      newErrors.period = 'Please select a semester';
    }

    setErrors(newErrors);

    const hasStudentIdErrors = !!student.validate(student.value);

    return Object.keys(newErrors).length === 0 && !hasStudentIdErrors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    const data: CreateManualThesisData = {
      periodId: currentPeriod!.id,
      studentId: student.value.trim(),
      studentName: studentName.trim(),
      thesisTitle: thesisTitle.trim(),
      goals: goals.trim() || '',
    };

    if (agreedRequirements.trim()) {
      data.agreedRequirements = agreedRequirements.trim();
    }

    if (extraInstructors.length > 0) {
      data.extraInstructors = extraInstructors;
    }

    if (domains.length > 0) {
      data.domainIds = domains.map((d) => d.id);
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
      <PageHeader title="Create Thesis" />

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
            Student <span className="text-red-500">*</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="studentId" className="block text-sm font-medium text-gray-700 mb-2">
                Student ID <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="studentId"
                value={student.value}
                onChange={(e) => student.setValue(e.target.value)}
                onBlur={handleStudentBlur}
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] ${
                  student.error ? 'border-red-300' : student.lookup.state === 'found' ? 'border-green-300' : 'border-gray-300'
                }`}
                placeholder="ITDSIU21001"
              />
              <StudentIdHint error={student.error} lookup={student.lookup} />
            </div>

            <div>
              <label htmlFor="studentName" className="block text-sm font-medium text-gray-700 mb-2">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="studentName"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] ${
                  errors.studentName ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="Nguyen Van A"
              />
              {errors.studentName && (
                <p className="mt-1 text-xs text-red-600">{errors.studentName}</p>
              )}
            </div>

          </div>
        </div>

        {/* Student 2 */}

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

        {/* Research Domains */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-sm font-medium text-gray-900 mb-4">Research Domains</h3>
          <DomainSearchSelect
            selectedDomains={domains}
            onAdd={(domain) => setDomains((prev) => [...prev, domain])}
            onRemove={(id) => setDomains((prev) => prev.filter((d) => d.id !== id))}
          />
          <p className="mt-1 text-xs text-gray-500">
            Auto-populated from your profile. Used for reviewer and council matching.
          </p>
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
