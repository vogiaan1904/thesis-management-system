# Pre-Thesis and Thesis Separation - Client Implementation Plan

This document provides detailed implementation guidance for frontend changes to support the two-course workflow.

---

## Table of Contents

1. [Architecture Changes](#architecture-changes)
2. [New TypeScript Types](#new-typescript-types)
3. [New Pages](#new-pages)
4. [Updated Pages](#updated-pages)
5. [New Components](#new-components)
6. [API Services](#api-services)
7. [React Query Hooks](#react-query-hooks)
8. [Navigation & Routing](#navigation--routing)
9. [UI/UX Patterns](#uiux-patterns)
10. [Testing Checklist](#testing-checklist)

---

## Architecture Changes

### Registration Type Awareness

**New Concept:** Applications now have two types:
- `PRE_THESIS_APPLICATION` - Student applies to topic
- `THESIS_REGISTRATION` - Auto-created when instructor creates thesis

**Impact Areas:**
```typescript
// Status badges show different colors/text
const getRegistrationTypeBadge = (type: RegistrationType) => {
  if (type === 'PRE_THESIS_APPLICATION') {
    return <Badge color="blue">Pre-Thesis</Badge>;
  }
  return <Badge color="purple">Thesis</Badge>;
};

// Forms show different fields
{registrationType === 'PRE_THESIS_APPLICATION' && (
  <ThesisProjectDetailsSection /> // Only for pre-thesis
)}

// Filters separate the two types
<Tab value="PRE_THESIS_APPLICATION">Pre-Thesis Applications</Tab>
<Tab value="THESIS_REGISTRATION">Thesis Registrations</Tab>
```

### Course Type Context (Optional Enhancement)

Consider adding course type to SemesterContext:

```typescript
// client/src/contexts/SemesterContext.tsx
interface SemesterContextValue {
  currentSemester: Semester | null;
  courseType: 'PRE_THESIS' | 'THESIS' | null;
  setCourseType: (type: 'PRE_THESIS' | 'THESIS') => void;
}
```

**Benefits:**
- UI can adapt based on active course type
- Pages can show/hide features contextually
- Better user experience switching between courses

**Alternative:** Use URL parameters or page-specific state if global context seems overkill.

---

## New TypeScript Types

### Create: `client/src/types/enrollment.ts`

```typescript
/**
 * Course type enum for pre-thesis vs thesis
 */
export type CourseType = 'PRE_THESIS' | 'THESIS';

/**
 * Enrollment record from EDUSoft Excel
 */
export interface CourseEnrollment {
  id: string;
  periodId: string;
  courseType: CourseType;
  studentId: string;
  studentName: string;
  credits: number;
  major: string;
  program: string;
  batchId: string;
  createdAt: string;
}

/**
 * Excel upload batch tracking
 */
export interface EnrollmentBatch {
  id: string;
  periodId: string;
  courseType: CourseType;
  fileName: string;
  fileUrl: string;
  uploadedBy: string;
  uploadedAt: string;
  totalStudents: number;
  processedAt?: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
}

/**
 * Discrepancy types
 */
export type DiscrepancyType =
  | 'STUDENT_IN_EDUSOFT_NOT_TMS'
  | 'STUDENT_IN_TMS_NOT_EDUSOFT';

export type DiscrepancyStatus = 'PENDING' | 'RESOLVED' | 'IGNORED';

/**
 * Verification discrepancy tracking
 */
export interface VerificationDiscrepancy {
  id: string;
  periodId: string;
  courseType: CourseType;
  batchId: string;
  discrepancyType: DiscrepancyType;
  studentId: string;
  studentName: string;
  relatedEntityId?: string; // Registration ID or Thesis ID
  status: DiscrepancyStatus;
  resolution?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
}
```

### Update: `client/src/types/registration.ts`

```typescript
/**
 * Registration type enum
 */
export type RegistrationType = 'PRE_THESIS_APPLICATION' | 'THESIS_REGISTRATION';

export interface Registration {
  id: string;
  studentId: string;
  periodId: string;

  // Now optional - one of these will be set
  topicId?: string;  // For pre-thesis applications
  thesisId?: string; // For thesis registrations

  // New field
  registrationType: RegistrationType;

  status: RegistrationStatus;

  // Project details (optional for thesis registrations)
  thesisTitle?: string;
  thesisGoals?: string;
  thesisRequirements?: string;
  teamMember2Id?: string;
  teamMember2Name?: string;

  // Existing fields...
  creditsClaimed?: number;
  creditsVerified?: number;
  motivationLetter?: string;
  instructorComment?: string;
  adminComment?: string;

  createdAt: string;
  updatedAt: string;

  // Relations
  student?: User;
  period?: Period;
  topic?: ThesisTopic;
  thesis?: Thesis;
}
```

### Update: `client/src/types/thesis.ts`

```typescript
export interface Thesis {
  id: string;
  periodId: string;
  instructorId: string;

  // Student 1 (primary) - REQUIRED
  student1Id: string;
  student1Name: string;
  student1PersonalEmail?: string;
  student1Phone?: string;

  // Student 2 (optional for team projects)
  student2Id?: string;
  student2Name?: string;
  student2PersonalEmail?: string;
  student2Phone?: string;

  // Project details
  thesisTitle: string;
  goals: string;
  agreedRequirements?: string;

  // Status
  status: 'IN_PROGRESS' | 'PHASE1_SUBMITTED' | 'PHASE2_SUBMITTED' | 'COMPLETED' | 'FAILED';

  // Instructors
  instructorName?: string;
  instructorEmail?: string;
  extraInstructors?: ExtraInstructor[];

  // Remove topicId (no longer linked to topics)
  // topicId?: string; ❌ REMOVE
  // topic?: ThesisTopic; ❌ REMOVE

  // Relations
  registrations?: Registration[]; // Multiple registrations (one per student)
  submissions?: ThesisSubmission[];
  period?: Period;
  instructor?: User;

  createdAt: string;
  updatedAt: string;
}
```

---

## New Pages

### 1. Instructor: Create Thesis Project

**File:** `client/src/pages/instructor/CreateThesis.tsx`

**Purpose:** Instructor creates thesis project manually with student details

**URL:** `/instructor/create-thesis`

**Full Implementation:**

```typescript
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Plus, X, ChevronDown } from 'lucide-react';
import Button from '../../components/common/Button';
import { useSemesters } from '../../hooks/usePeriods';
import { useCreateManualThesis } from '../../hooks/useThesis';
import ExtraInstructorsForm from '../../components/instructor/ExtraInstructorsForm';
import toast from 'react-hot-toast';

interface CreateThesisFormData {
  periodId: string;
  student1Id: string;
  student1Name: string;
  includeStudent2: boolean;
  student2Id?: string;
  student2Name?: string;
  thesisTitle: string;
  goals: string;
  agreedRequirements?: string;
  extraInstructors?: ExtraInstructor[];
}

export default function CreateThesis() {
  const navigate = useNavigate();
  const { data: semesters, isLoading: loadingSemesters } = useSemesters();
  const createThesisMutation = useCreateManualThesis();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<CreateThesisFormData>({
    defaultValues: {
      includeStudent2: false,
    },
  });

  const [extraInstructors, setExtraInstructors] = useState<ExtraInstructor[]>([]);
  const includeStudent2 = watch('includeStudent2');

  const onSubmit = async (data: CreateThesisFormData) => {
    try {
      // Validate student IDs not identical
      if (data.includeStudent2 && data.student1Id === data.student2Id) {
        toast.error('Student 1 and Student 2 cannot be the same');
        return;
      }

      const payload = {
        periodId: data.periodId,
        student1Id: data.student1Id.toUpperCase().trim(),
        student1Name: data.student1Name.trim(),
        student2Id: data.includeStudent2 ? data.student2Id?.toUpperCase().trim() : undefined,
        student2Name: data.includeStudent2 ? data.student2Name?.trim() : undefined,
        thesisTitle: data.thesisTitle,
        goals: data.goals,
        agreedRequirements: data.agreedRequirements,
        extraInstructors,
      };

      await createThesisMutation.mutateAsync(payload);
      toast.success('Thesis project created successfully');
      navigate('/instructor/student-theses');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to create thesis project');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">Create Thesis Project</h1>
        <p className="text-sm text-gray-600 mt-1">
          Create a thesis project for your students. System will auto-create registrations for verification.
        </p>
      </div>

      {/* Info banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
        <div className="flex items-start">
          <Info className="h-5 w-5 text-blue-600 mr-3 mt-0.5" strokeWidth={1.5} />
          <div>
            <h3 className="text-sm font-medium text-blue-900">Thesis Project Creation</h3>
            <p className="text-sm text-blue-700 mt-1">
              Use this form to create thesis projects directly. Students will see the project
              in their "My Thesis" page after admin verification. This is for the <strong>Thesis course</strong>,
              not Pre-thesis applications.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Semester selector */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Semester</h2>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Select Semester *
            </label>
            <select
              {...register('periodId', { required: 'Semester is required' })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value="">-- Select Semester --</option>
              {semesters?.map((sem) => (
                <option key={sem.id} value={sem.id}>
                  {sem.name} ({sem.code})
                </option>
              ))}
            </select>
            {errors.periodId && (
              <p className="text-sm text-red-600 mt-1">{errors.periodId.message}</p>
            )}
          </div>
        </div>

        {/* Student 1 */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Student 1 (Primary)</h2>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Student ID *
              </label>
              <input
                {...register('student1Id', {
                  required: 'Student ID is required',
                  pattern: {
                    value: /^IT[A-Z]{2}[A-Z]{2}\d{2}\d{3}$/,
                    message: 'Invalid student ID format (e.g., ITITCQ22001)',
                  },
                })}
                type="text"
                placeholder="ITITCQ22001"
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
              {errors.student1Id && (
                <p className="text-sm text-red-600 mt-1">{errors.student1Id.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Student Name *
              </label>
              <input
                {...register('student1Name', { required: 'Student name is required' })}
                type="text"
                placeholder="John Doe"
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
              {errors.student1Name && (
                <p className="text-sm text-red-600 mt-1">{errors.student1Name.message}</p>
              )}
            </div>
          </div>

          <p className="text-xs text-gray-500 mt-2">
            Student will fill personal email and phone after logging in.
          </p>
        </div>

        {/* Student 2 (optional) */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-gray-900">Student 2 (Optional)</h2>
            <label className="flex items-center">
              <input
                {...register('includeStudent2')}
                type="checkbox"
                className="mr-2"
              />
              <span className="text-sm text-gray-700">Include second student (team project)</span>
            </label>
          </div>

          {includeStudent2 && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Student ID *
                </label>
                <input
                  {...register('student2Id', {
                    required: includeStudent2 ? 'Student 2 ID is required' : false,
                    pattern: {
                      value: /^IT[A-Z]{2}[A-Z]{2}\d{2}\d{3}$/,
                      message: 'Invalid student ID format',
                    },
                  })}
                  type="text"
                  placeholder="ITITCQ22002"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                />
                {errors.student2Id && (
                  <p className="text-sm text-red-600 mt-1">{errors.student2Id.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Student Name *
                </label>
                <input
                  {...register('student2Name', {
                    required: includeStudent2 ? 'Student 2 name is required' : false,
                  })}
                  type="text"
                  placeholder="Jane Smith"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                />
                {errors.student2Name && (
                  <p className="text-sm text-red-600 mt-1">{errors.student2Name.message}</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Project details */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Project Details</h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Thesis Title *
              </label>
              <input
                {...register('thesisTitle', { required: 'Thesis title is required' })}
                type="text"
                placeholder="Smart Home Automation System using IoT"
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
              {errors.thesisTitle && (
                <p className="text-sm text-red-600 mt-1">{errors.thesisTitle.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Goals & Objectives *
              </label>
              <textarea
                {...register('goals', { required: 'Goals are required' })}
                rows={4}
                placeholder="1. Design and implement smart home system&#10;2. Integrate IoT sensors and actuators&#10;3. Develop mobile application"
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
              {errors.goals && (
                <p className="text-sm text-red-600 mt-1">{errors.goals.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Agreed Requirements (Optional)
              </label>
              <textarea
                {...register('agreedRequirements')}
                rows={3}
                placeholder="Phase 1: System design, hardware selection&#10;Phase 2: Implementation and testing"
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>
          </div>
        </div>

        {/* Extra instructors */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">
            Co-Advisors & External Advisors (Optional)
          </h2>
          <ExtraInstructorsForm
            value={extraInstructors}
            onChange={setExtraInstructors}
          />
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end space-x-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/instructor/student-theses')}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={createThesisMutation.isLoading}
          >
            {createThesisMutation.isLoading ? 'Creating...' : 'Create Thesis Project'}
          </Button>
        </div>
      </form>
    </div>
  );
}
```

**Key Features:**
- Semester selector
- Student 1 required, Student 2 optional (toggle)
- Student ID validation (CSE format)
- Project details (title, goals, requirements)
- Reuse ExtraInstructorsForm component
- Validation before submit
- Success navigation to Student Theses page

### 2. Student: Edit Contact Info

**File:** `client/src/pages/student/EditThesisContact.tsx`

**Purpose:** Student fills personal email and phone for thesis

**URL:** `/student/thesis/:id/edit-contact`

**Implementation:**

```typescript
import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, Mail, Phone } from 'lucide-react';
import Button from '../../components/common/Button';
import { useThesis, useUpdateStudentContact } from '../../hooks/useThesis';
import toast from 'react-hot-toast';

interface ContactFormData {
  personalEmail: string;
  phone: string;
}

export default function EditThesisContact() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: thesis, isLoading } = useThesis(id!);
  const updateContactMutation = useUpdateStudentContact();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ContactFormData>({
    defaultValues: {
      personalEmail: thesis?.student1PersonalEmail || '',
      phone: thesis?.student1Phone || '',
    },
  });

  const onSubmit = async (data: ContactFormData) => {
    try {
      await updateContactMutation.mutateAsync({
        thesisId: id!,
        data,
      });
      toast.success('Contact information updated successfully');
      navigate(`/student/thesis/${id}`);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to update contact info');
    }
  };

  if (isLoading) {
    return <div className="text-center py-8">Loading...</div>;
  }

  if (!thesis) {
    return <div className="text-center py-8 text-red-600">Thesis not found</div>;
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => navigate(`/student/thesis/${id}`)}
          className="flex items-center text-sm text-gray-600 hover:text-gray-900 mb-4"
        >
          <ArrowLeft className="h-4 w-4 mr-1" strokeWidth={1.5} />
          Back to Thesis
        </button>

        <h1 className="text-2xl font-semibold text-gray-900">Edit Contact Information</h1>
        <p className="text-sm text-gray-600 mt-1">
          Update your personal email and phone number for thesis communication
        </p>
      </div>

      {/* Thesis info (read-only) */}
      <div className="bg-gray-50 rounded-lg p-4 mb-6">
        <div className="space-y-2">
          <div>
            <span className="text-sm text-gray-500">Project Title:</span>
            <p className="text-sm font-medium text-gray-900">{thesis.thesisTitle}</p>
          </div>
          <div>
            <span className="text-sm text-gray-500">Student ID:</span>
            <p className="text-sm font-medium text-gray-900">{thesis.student1Id}</p>
          </div>
          <div>
            <span className="text-sm text-gray-500">Student Name:</span>
            <p className="text-sm font-medium text-gray-900">{thesis.student1Name}</p>
          </div>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <Mail className="inline h-4 w-4 mr-1" strokeWidth={1.5} />
              Personal Email *
            </label>
            <input
              {...register('personalEmail', {
                required: 'Personal email is required',
                pattern: {
                  value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                  message: 'Invalid email address',
                },
              })}
              type="email"
              placeholder="john.doe@gmail.com"
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
            {errors.personalEmail && (
              <p className="text-sm text-red-600 mt-1">{errors.personalEmail.message}</p>
            )}
            <p className="text-xs text-gray-500 mt-1">
              Use your personal email for thesis communication (not university email)
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <Phone className="inline h-4 w-4 mr-1" strokeWidth={1.5} />
              Phone Number *
            </label>
            <input
              {...register('phone', {
                required: 'Phone number is required',
                pattern: {
                  value: /^[0-9]{10,15}$/,
                  message: 'Invalid phone number (10-15 digits)',
                },
              })}
              type="tel"
              placeholder="0901234567"
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
            {errors.phone && (
              <p className="text-sm text-red-600 mt-1">{errors.phone.message}</p>
            )}
            <p className="text-xs text-gray-500 mt-1">
              Enter phone number without spaces or dashes
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end space-x-3 mt-6">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(`/student/thesis/${id}`)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={updateContactMutation.isLoading}
          >
            {updateContactMutation.isLoading ? 'Saving...' : 'Save Contact Info'}
          </Button>
        </div>
      </form>
    </div>
  );
}
```

**Key Features:**
- Shows thesis info (read-only)
- Form for personal email and phone
- Email and phone validation
- Success navigation back to MyThesis

### 3. Admin: Course Enrollments

**File:** `client/src/pages/admin/CourseEnrollments.tsx`

**Purpose:** Admin uploads Excel files and views enrollment data

**URL:** `/admin/course-enrollments`

**Implementation:** (Abbreviated - full version ~400 lines)

```typescript
export default function CourseEnrollments() {
  const [courseType, setCourseType] = useState<CourseType>('PRE_THESIS');
  const { currentSemester } = useSemester();

  const { data: batches } = useCourseEnrollmentBatches(currentSemester?.id, courseType);
  const { data: enrollments } = useCourseEnrollments(currentSemester?.id, courseType);
  const uploadMutation = useUploadCourseEnrollmentExcel();

  const handleFileUpload = async (file: File) => {
    if (!currentSemester) {
      toast.error('No semester selected');
      return;
    }

    await uploadMutation.mutateAsync({
      periodId: currentSemester.id,
      courseType,
      file,
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Course type selector */}
      <CourseTypeSelector value={courseType} onChange={setCourseType} />

      {/* Upload section */}
      <FileUploadZone onUpload={handleFileUpload} />

      {/* Batch history */}
      <EnrollmentBatchTable batches={batches} />

      {/* Current enrollments */}
      <EnrollmentsTable enrollments={enrollments} />
    </div>
  );
}
```

### 4. Admin: Verification Discrepancies

**File:** `client/src/pages/admin/VerificationDiscrepancies.tsx`

**URL:** `/admin/verification-discrepancies`

**Implementation:** (Abbreviated)

```typescript
export default function VerificationDiscrepancies() {
  const [filters, setFilters] = useState({
    courseType: 'PRE_THESIS' as CourseType,
    status: 'PENDING' as DiscrepancyStatus,
  });

  const { data: discrepancies } = useVerificationDiscrepancies({
    periodId: currentSemester?.id,
    ...filters,
  });

  const resolveMutation = useResolveDiscrepancy();
  const ignoreMutation = useIgnoreDiscrepancy();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Statistics cards */}
      <DiscrepancyStatistics />

      {/* Filters */}
      <DiscrepancyFilters filters={filters} onChange={setFilters} />

      {/* Discrepancy list */}
      <div className="space-y-4">
        {discrepancies?.map((disc) => (
          <DiscrepancyCard
            key={disc.id}
            discrepancy={disc}
            onResolve={(resolution) => resolveMutation.mutate({ id: disc.id, resolution })}
            onIgnore={() => ignoreMutation.mutate(disc.id)}
          />
        ))}
      </div>
    </div>
  );
}
```

---

## Updated Pages

### 1. TopicBrowser.tsx - Add Banner

```typescript
// Add at the top of the topic list
<div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
  <div className="flex items-start">
    <Info className="h-5 w-5 text-blue-600 mr-3 mt-0.5" strokeWidth={1.5} />
    <div>
      <h3 className="text-sm font-medium text-blue-900">Pre-Thesis Topic Browsing</h3>
      <p className="text-sm text-blue-700 mt-1">
        Topics listed here are for <strong>Pre-thesis course</strong> applications.
        For thesis projects, your instructor will create a project for you directly.
      </p>
    </div>
  </div>
</div>
```

### 2. ApplicationModal.tsx - Conditional Fields

```typescript
// Only show project details for pre-thesis
{registrationType === 'PRE_THESIS_APPLICATION' ? (
  <>
    {/* Full form with thesis title, goals, requirements */}
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
      <h3 className="text-sm font-medium text-blue-900 mb-2">
        Thesis Project Details
      </h3>
      {/* ... project fields ... */}
    </div>
  </>
) : (
  <>
    {/* Simplified form - just motivation */}
    <div>
      <label>Motivation Letter (Optional)</label>
      <textarea {...register('motivationLetter')} />
    </div>
  </>
)}
```

### 3. MyThesis.tsx - Add Contact Info Section

```typescript
// Add after ThesisStatusCard
<div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
  <div className="flex items-center justify-between mb-4">
    <h2 className="text-lg font-medium text-gray-900">Your Contact Information</h2>
    <Button
      variant="outline"
      size="sm"
      onClick={() => navigate(`/student/thesis/${thesis.id}/edit-contact`)}
    >
      <Edit className="h-4 w-4 mr-2" strokeWidth={1.5} />
      Edit Contact Info
    </Button>
  </div>

  <div className="grid grid-cols-2 gap-4">
    <div>
      <label className="text-sm text-gray-500">Personal Email</label>
      <p className="text-sm text-gray-900">
        {thesis.student1PersonalEmail || (
          <span className="text-amber-600">Not provided - Please add</span>
        )}
      </p>
    </div>
    <div>
      <label className="text-sm text-gray-500">Phone Number</label>
      <p className="text-sm text-gray-900">
        {thesis.student1Phone || (
          <span className="text-amber-600">Not provided - Please add</span>
        )}
      </p>
    </div>
  </div>
</div>
```

### 4. InstructorDashboard.tsx - Add Button

```typescript
<div className="flex space-x-3">
  <Button onClick={() => navigate('/instructor/create-topic')}>
    <Plus className="h-4 w-4 mr-2" strokeWidth={1.5} />
    Create Pre-Thesis Topic
  </Button>
  <Button onClick={() => navigate('/instructor/create-thesis')} variant="outline">
    <Plus className="h-4 w-4 mr-2" strokeWidth={1.5} />
    Create Thesis Project
  </Button>
</div>
```

---

## New Components

### 1. CourseTypeSelector

```typescript
// client/src/components/common/CourseTypeSelector.tsx
interface Props {
  value: CourseType;
  onChange: (type: CourseType) => void;
}

export default function CourseTypeSelector({ value, onChange }: Props) {
  return (
    <div className="flex items-center space-x-2 bg-white border border-gray-200 rounded-lg p-1">
      <button
        onClick={() => onChange('PRE_THESIS')}
        className={`px-4 py-2 text-sm font-normal rounded-md ${
          value === 'PRE_THESIS'
            ? 'bg-blue-100 text-blue-800'
            : 'text-gray-600 hover:bg-gray-100'
        }`}
      >
        Pre-Thesis
      </button>
      <button
        onClick={() => onChange('THESIS')}
        className={`px-4 py-2 text-sm font-normal rounded-md ${
          value === 'THESIS'
            ? 'bg-purple-100 text-purple-800'
            : 'text-gray-600 hover:bg-gray-100'
        }`}
      >
        Thesis
      </button>
    </div>
  );
}
```

### 2. DiscrepancyCard

```typescript
// client/src/components/admin/DiscrepancyCard.tsx
interface Props {
  discrepancy: VerificationDiscrepancy;
  onResolve: (resolution: string) => void;
  onIgnore: () => void;
}

export default function DiscrepancyCard({ discrepancy, onResolve, onIgnore }: Props) {
  const [showResolveModal, setShowResolveModal] = useState(false);

  const getTypeBadge = () => {
    if (discrepancy.discrepancyType === 'STUDENT_IN_EDUSOFT_NOT_TMS') {
      return (
        <span className="px-2 py-1 text-xs font-medium bg-amber-100 text-amber-800 rounded">
          In EDUSoft, Not in TMS
        </span>
      );
    }
    return (
      <span className="px-2 py-1 text-xs font-medium bg-red-100 text-red-800 rounded">
        In TMS, Not in EDUSoft
      </span>
    );
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6">
      <div className="flex items-start justify-between mb-4">
        <div>
          <div className="flex items-center space-x-2 mb-2">
            {getTypeBadge()}
            <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded">
              {discrepancy.courseType === 'PRE_THESIS' ? 'Pre-Thesis' : 'Thesis'}
            </span>
          </div>
          <h3 className="text-lg font-medium text-gray-900">
            {discrepancy.studentName}
          </h3>
          <p className="text-sm text-gray-600">{discrepancy.studentId}</p>
        </div>

        <div className="flex items-center space-x-2">
          <Button size="sm" variant="outline" onClick={() => setShowResolveModal(true)}>
            Resolve
          </Button>
          <Button size="sm" variant="outline" onClick={onIgnore}>
            Ignore
          </Button>
        </div>
      </div>

      {/* Explanation */}
      <div className="text-sm text-gray-700">
        {discrepancy.discrepancyType === 'STUDENT_IN_EDUSOFT_NOT_TMS' ? (
          <p>
            This student is enrolled in EDUSoft but has no application/project in TMS.
            Contact the student to determine next steps.
          </p>
        ) : (
          <p>
            This student has an application/project in TMS but is not enrolled in EDUSoft.
            The student may have dropped the course or failed to register.
          </p>
        )}
      </div>

      {showResolveModal && (
        <ResolveDiscrepancyModal
          onClose={() => setShowResolveModal(false)}
          onResolve={onResolve}
        />
      )}
    </div>
  );
}
```

### 3. EnrollmentBatchTable

```typescript
// client/src/components/admin/EnrollmentBatchTable.tsx
interface Props {
  batches: EnrollmentBatch[];
  onReprocess: (batchId: string) => void;
}

export default function EnrollmentBatchTable({ batches, onReprocess }: Props) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
              Upload Date
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
              Course Type
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
              File Name
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
              Students
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
              Status
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {batches?.map((batch) => (
            <tr key={batch.id}>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                {new Date(batch.uploadedAt).toLocaleDateString()}
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <span className={`px-2 py-1 text-xs font-medium rounded ${
                  batch.courseType === 'PRE_THESIS'
                    ? 'bg-blue-100 text-blue-800'
                    : 'bg-purple-100 text-purple-800'
                }`}>
                  {batch.courseType === 'PRE_THESIS' ? 'Pre-Thesis' : 'Thesis'}
                </span>
              </td>
              <td className="px-6 py-4 text-sm text-gray-900">
                {batch.fileName}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                {batch.totalStudents}
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <StatusBadge status={batch.status} />
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onReprocess(batch.id)}
                  disabled={batch.status === 'PROCESSING'}
                >
                  Reprocess
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

---

## API Services

Update `client/src/services/api.ts`:

```typescript
// Course Enrollments Service
export const courseEnrollmentService = {
  uploadExcel: async (periodId: string, courseType: CourseType, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('periodId', periodId);
    formData.append('courseType', courseType);

    const response = await api.post('/course-enrollments/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  getBatches: async (periodId?: string, courseType?: CourseType) => {
    const response = await api.get('/course-enrollments/batches', {
      params: { periodId, courseType },
    });
    return response.data;
  },

  getEnrollments: async (periodId?: string, courseType?: CourseType) => {
    const response = await api.get('/course-enrollments', {
      params: { periodId, courseType },
    });
    return response.data;
  },

  reprocessBatch: async (batchId: string) => {
    const response = await api.post(`/course-enrollments/batches/${batchId}/reprocess`);
    return response.data;
  },
};

// Verification Discrepancies Service
export const verificationDiscrepancyService = {
  getAll: async (filters?: {
    periodId?: string;
    courseType?: CourseType;
    status?: DiscrepancyStatus;
    discrepancyType?: DiscrepancyType;
  }) => {
    const response = await api.get('/verification-discrepancies', { params: filters });
    return response.data;
  },

  getStatistics: async (periodId: string) => {
    const response = await api.get('/verification-discrepancies/statistics', {
      params: { periodId },
    });
    return response.data;
  },

  resolve: async (id: string, resolution: string) => {
    const response = await api.put(`/verification-discrepancies/${id}/resolve`, {
      resolution,
    });
    return response.data;
  },

  ignore: async (id: string) => {
    const response = await api.put(`/verification-discrepancies/${id}/ignore`);
    return response.data;
  },
};

// Thesis Service Updates
export const thesisService = {
  // ... existing methods ...

  createManual: async (data: CreateManualThesisData) => {
    const response = await api.post('/thesis/create-manual', data);
    return response.data;
  },

  updateStudentContact: async (thesisId: string, data: StudentContactData) => {
    const response = await api.put(`/thesis/${thesisId}/student-contact`, data);
    return response.data;
  },
};
```

---

## React Query Hooks

### Create `client/src/hooks/useCourseEnrollments.ts`:

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { courseEnrollmentService } from '../services/api';
import type { CourseType } from '../types/enrollment';

export const useCourseEnrollmentBatches = (periodId?: string, courseType?: CourseType) => {
  return useQuery({
    queryKey: ['enrollment-batches', periodId, courseType],
    queryFn: () => courseEnrollmentService.getBatches(periodId, courseType),
    enabled: !!periodId,
  });
};

export const useCourseEnrollments = (periodId?: string, courseType?: CourseType) => {
  return useQuery({
    queryKey: ['course-enrollments', periodId, courseType],
    queryFn: () => courseEnrollmentService.getEnrollments(periodId, courseType),
    enabled: !!periodId,
  });
};

export const useUploadCourseEnrollmentExcel = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      periodId,
      courseType,
      file,
    }: {
      periodId: string;
      courseType: CourseType;
      file: File;
    }) => courseEnrollmentService.uploadExcel(periodId, courseType, file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['enrollment-batches'] });
      queryClient.invalidateQueries({ queryKey: ['course-enrollments'] });
      queryClient.invalidateQueries({ queryKey: ['verification-discrepancies'] });
    },
  });
};

export const useReprocessBatch = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (batchId: string) => courseEnrollmentService.reprocessBatch(batchId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['enrollment-batches'] });
      queryClient.invalidateQueries({ queryKey: ['verification-discrepancies'] });
    },
  });
};
```

### Create `client/src/hooks/useVerificationDiscrepancies.ts`:

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { verificationDiscrepancyService } from '../services/api';
import type { CourseType, DiscrepancyStatus, DiscrepancyType } from '../types/enrollment';

export const useVerificationDiscrepancies = (filters?: {
  periodId?: string;
  courseType?: CourseType;
  status?: DiscrepancyStatus;
  discrepancyType?: DiscrepancyType;
}) => {
  return useQuery({
    queryKey: ['verification-discrepancies', filters],
    queryFn: () => verificationDiscrepancyService.getAll(filters),
    enabled: !!filters?.periodId,
  });
};

export const useDiscrepancyStatistics = (periodId?: string) => {
  return useQuery({
    queryKey: ['discrepancy-statistics', periodId],
    queryFn: () => verificationDiscrepancyService.getStatistics(periodId!),
    enabled: !!periodId,
  });
};

export const useResolveDiscrepancy = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, resolution }: { id: string; resolution: string }) =>
      verificationDiscrepancyService.resolve(id, resolution),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verification-discrepancies'] });
      queryClient.invalidateQueries({ queryKey: ['discrepancy-statistics'] });
    },
  });
};

export const useIgnoreDiscrepancy = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => verificationDiscrepancyService.ignore(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verification-discrepancies'] });
      queryClient.invalidateQueries({ queryKey: ['discrepancy-statistics'] });
    },
  });
};
```

### Update `client/src/hooks/useThesis.ts`:

```typescript
// Add these to existing hooks

export const useCreateManualThesis = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateManualThesisData) => thesisService.createManual(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['instructor-students'] });
      queryClient.invalidateQueries({ queryKey: ['registrations'] });
      toast.success('Thesis project created successfully');
    },
  });
};

export const useUpdateStudentContact = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ thesisId, data }: { thesisId: string; data: StudentContactData }) =>
      thesisService.updateStudentContact(thesisId, data),
    onSuccess: (_, { thesisId }) => {
      queryClient.invalidateQueries({ queryKey: ['thesis', thesisId] });
      toast.success('Contact information updated');
    },
  });
};
```

---

## Navigation & Routing

### Update `client/src/App.tsx`:

```typescript
// Add new routes
<Route path="/instructor/create-thesis" element={<CreateThesis />} />

<Route path="/student/thesis/:id/edit-contact" element={<EditThesisContact />} />

<Route path="/admin/course-enrollments" element={<CourseEnrollments />} />
<Route path="/admin/verification-discrepancies" element={<VerificationDiscrepancies />} />
```

### Update `client/src/components/common/Sidebar.tsx`:

```typescript
// Admin section
<NavItem
  to="/admin/course-enrollments"
  icon={Upload}
  label="Course Enrollments"
/>
<NavItem
  to="/admin/verification-discrepancies"
  icon={AlertTriangle}
  label="Discrepancies"
/>

// Instructor section
<NavItem
  to="/instructor/create-thesis"
  icon={Plus}
  label="Create Thesis Project"
/>
```

---

## UI/UX Patterns

### Course Type Badge

```typescript
const getCourseTypeBadge = (type: CourseType) => {
  if (type === 'PRE_THESIS') {
    return (
      <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded">
        Pre-Thesis
      </span>
    );
  }
  return (
    <span className="px-2 py-1 text-xs font-medium bg-purple-100 text-purple-800 rounded">
      Thesis
    </span>
  );
};
```

### Discrepancy Type Badge

```typescript
const getDiscrepancyBadge = (type: DiscrepancyType) => {
  if (type === 'STUDENT_IN_EDUSOFT_NOT_TMS') {
    return (
      <span className="px-2 py-1 text-xs font-medium bg-amber-100 text-amber-800 rounded">
        In EDUSoft, Not in TMS
      </span>
    );
  }
  return (
    <span className="px-2 py-1 text-xs font-medium bg-red-100 text-red-800 rounded">
      In TMS, Not in EDUSoft
    </span>
  );
};
```

### Registration Type Badge

```typescript
const getRegistrationTypeBadge = (type: RegistrationType) => {
  if (type === 'PRE_THESIS_APPLICATION') {
    return (
      <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded">
        Pre-Thesis Application
      </span>
    );
  }
  return (
    <span className="px-2 py-1 text-xs font-medium bg-purple-100 text-purple-800 rounded">
      Thesis Registration
    </span>
  );
};
```

---

## Testing Checklist

### Pre-Thesis Flow
- [ ] Student browses topics and sees pre-thesis banner
- [ ] Student applies to topic with simplified form (no project details)
- [ ] Instructor reviews and accepts application
- [ ] Application appears in My Applications with PRE_THESIS type badge
- [ ] Status updates correctly

### Thesis Flow
- [ ] Instructor navigates to Create Thesis Project page
- [ ] Form validates student ID format
- [ ] Form prevents duplicate student IDs
- [ ] Can toggle Student 2 on/off
- [ ] ExtraInstructorsForm works correctly
- [ ] Submission succeeds and redirects
- [ ] Student sees project in MyThesis page
- [ ] Student can edit contact info
- [ ] Contact info saves and displays correctly

### Admin Workflows
- [ ] Course Enrollments page loads
- [ ] Can switch between Pre-Thesis and Thesis tabs
- [ ] Excel upload works (shows progress, success/error)
- [ ] Batch history displays correctly
- [ ] Can reprocess batch
- [ ] Discrepancies page loads
- [ ] Statistics cards show correct counts
- [ ] Can filter discrepancies by type, status, course type
- [ ] Can resolve/ignore discrepancies
- [ ] Resolution modal works

### Edge Cases
- [ ] Instructor creates thesis with non-existent student ID (shows warning, allows creation)
- [ ] Student tries to edit other student's contact info (blocked)
- [ ] Multiple Excel uploads in quick succession (queued properly)
- [ ] Excel with invalid format (error message shown)
- [ ] Student in both systems (no discrepancy created)
- [ ] Student in neither system (no discrepancy, just missing)

---

**Document Version:** 1.0
**Last Updated:** January 23, 2026
**Status:** Ready for Implementation
