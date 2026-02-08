# Server CLAUDE.md - Thesis Registration System Backend

> **🚨 CRITICAL RULE: ALWAYS UPDATE THIS FILE WHEN MAKING CHANGES 🚨**
>
> **You MUST update this CLAUDE.md file whenever you:**
>
> - Add, modify, or remove features
> - Change database schema or models
> - Update business logic or validation rules
> - Add new modules, services, or controllers
> - Modify API endpoints or their behavior
> - Change authentication or authorization logic
> - Update configuration or environment variables
>
> **Failure to update this file makes it harder for future AI agents (including yourself in future sessions) to understand the system architecture.**

## Table of Contents

1. [System Overview](#system-overview)
2. [Architecture](#architecture)
3. [Database Schema](#database-schema)
4. [Key Modules](#key-modules)
5. [Business Logic](#business-logic)
6. [Development Guidelines](#development-guidelines)

---

## System Overview

A comprehensive CSE-HCMIU specific thesis management system with **two separate workflows**:

### Pre-Thesis Workflow (Student-Initiated)
Students browse topics, apply, and get verified for the pre-thesis course:

1. **Topic Planning**: Instructors create PreThesisTopics from templates
2. **Application Phase**: Students browse topics and submit PreThesisApplications
3. **Review Phase**: Instructors review applications (ACCEPT/DENY)
4. **Verification Phase**: Admin verifies accepted applications against EDUSoft enrollment for PRE_THESIS course
5. **Completion**: Students complete pre-thesis course

### Thesis Workflow (Instructor-Initiated)
Instructors create theses and assign students for the actual thesis:

1. **Thesis Creation**: Instructor creates Thesis and assigns students (no topic browsing)
2. **Enrollment Verification**: System creates ThesisEnrollment records, admin verifies against EDUSoft enrollment for THESIS course
3. **Execution Phase**: Students submit deliverables (reports, repository)
4. **Defense & Completion**: Students defend and complete thesis

**System Scope**: CSE-HCMIU specific system for CSE majors only (IT, CS, DS, CE, NE)

**Key Architectural Change (v2.0)**: Complete separation of pre-thesis and thesis into separate data models and workflows. Pre-thesis uses topics and student applications; thesis is instructor-created with direct student assignment.

### Tech Stack

- **Framework**: NestJS v10.3.0+
- **Language**: TypeScript v5.3.0+
- **Database**: PostgreSQL with Prisma ORM
- **Object Storage**: MinIO for file/signature storage
- **Authentication**: JWT with role-based access control
- **File Processing**: Multer + ExcelJS for EDUSoft verification
- **Queue Processing**: Bull Queue for batch operations
- **Document Generation**: docxtemplater + pizzip + docxtemplater-image-module-free for DOCX forms with signatures

---

## Architecture

### Project Structure

```
server/
├── prisma/
│   ├── schema.prisma          # Database schema (single source of truth)
│   ├── migrations/            # Database migrations
│   └── seed.ts                # Demo data seeding
├── src/
│   ├── modules/
│   │   ├── auth/                          # Authentication & authorization
│   │   ├── periods/                       # Period lifecycle management
│   │   ├── pre-thesis-topics/             # ✅ Pre-thesis topic CRUD
│   │   ├── pre-thesis-topic-templates/    # ✅ Pre-thesis topic templates
│   │   ├── pre-thesis-applications/       # ✅ Student application & review flow
│   │   ├── thesis/                        # ✅ Thesis creation & execution
│   │   ├── thesis-enrollments/            # ✅ Thesis enrollment verification
│   │   ├── thesis-registration-forms/     # ✅ Digital signature & DOCX forms for thesis
│   │   ├── course-enrollments/            # ✅ EDUSoft verification (PRE_THESIS & THESIS)
│   │   ├── batch-requirements/            # Credit requirement management
│   │   ├── documents/                     # DOCX document generation
│   │   ├── notifications/                 # Email notifications
│   │   └── reports/                       # Reporting & analytics
│   ├── infra/
│   │   ├── prisma/            # Prisma service (global)
│   │   └── minio/             # MinIO object storage service
│   └── common/                # Shared utilities, guards, decorators
├── templates/                 # Document templates directory
│   └── documents/             # DOCX templates for form generation
└── uploads/                   # File storage (transcripts, reports)
```

### Module Dependencies (v2.0)

```
AuthModule (global) → JwtStrategy, RolesGuard
PrismaModule (global) → PrismaService
MinioModule (global) → MinIO Client for object storage

# Period Management
PeriodsModule → Period lifecycle (PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION → ARCHIVED)

# Pre-Thesis Workflow (NO signatures needed)
PreThesisTopicsModule → Topic CRUD for pre-thesis course
PreThesisTopicTemplatesModule → Template management & topic cloning
PreThesisApplicationsModule → Student applications & instructor reviews

# Thesis Workflow
ThesisModule → Thesis creation by instructor, student assignment
ThesisEnrollmentsModule → Enrollment verification for thesis students
ThesisRegistrationFormsModule → ✨ Digital signatures & signed DOCX forms for thesis

# Shared Services
CourseEnrollmentsModule → Excel upload & verification for BOTH pre-thesis and thesis
BatchRequirementsModule → Credit requirement configuration per batch/major/program
DocumentsModule → DOCX generation from templates
NotificationsModule → Email notifications
ReportsModule → Analytics and reporting
```

---

## Database Schema (v2.0 - Separated Pre-Thesis & Thesis)

### Core Models Overview

#### User

- **Purpose**: Students and instructors with role-based access
- **Key Fields**: `userId` (Student/Instructor ID), `role`, `major`, `program`
- **Relations**: `preThesisApplications[]`, `preThesisTopics[]`, `thesesAsInstructor[]`, `thesesAsStudent1[]`, `thesesAsStudent2[]`, `thesisEnrollments[]`

#### Period

- **Purpose**: Academic periods with lifecycle management
- **Status Flow**: `PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION → ARCHIVED`
- **Key Fields**: `code` (HK22525), `status`, `registrationStartDate`, `phase1Deadline`, `phase2Deadline`
- **Rules**: Only one active period, ARCHIVED is terminal state

---

### Pre-Thesis Models (Student-Initiated Workflow)

#### PreThesisTopicTemplate

- **Purpose**: Reusable topic templates for instructors
- **Key Fields**: `title`, `description`, `topicType`, `phase1Requirements`, `phase2Requirements`, `prerequisites`, `references`, `extraInstructors`, `programTypes`, `defaultMaxStudents`
- **Relations**: `derivedTopics[]` (PreThesisTopics created from this template)

#### PreThesisTopic

- **Purpose**: Pre-thesis course topics that students can browse and apply to
- **Key Fields**: `topicCode`, `title`, `maxStudents`, `currentStudents`, `programTypes`
- **Status**: `ACTIVE | INACTIVE | FULL`
- **Relations**: `period`, `instructor`, `template` (optional), `applications[]`
- **Business Rule**: Slots increment/decrement based on accepted/withdrawn applications

#### PreThesisApplication

- **Purpose**: Student applications for pre-thesis topics (simplified)
- **Status Flow**:

```
PENDING_INSTRUCTOR_REVIEW → INSTRUCTOR_ACCEPTED → VERIFIED
                         → INSTRUCTOR_DENIED
                         → INVALID_CREDITS | NOT_ENROLLED_EDUSOFT | ADMIN_REVOKED
```

- **Key Fields**: `motivationLetter`, `creditsClaimed`, `creditsVerified`, `instructorComment`, `adminComment`
- **Business Rule**: One accepted application per student per period
- **Relations**: `student`, `topic`, `period`, `submissions[]`
- **Note**: No signature forms for pre-thesis (signatures only required for thesis)
- **Note**: Thesis project details (title, goals, requirements, team members) are now defined in the Thesis model when instructor creates it

#### PreThesisSubmission ✨ NEW

- **Purpose**: Document/report submissions for pre-thesis applications
- **Types**: `REPORT` (PDF/DOCX file upload) or `REPOSITORY` (GitHub/GitLab link)
- **Phases**: 1 (Phase 1 - Preliminary) or 2 (Phase 2 - Final)
- **Key Fields**: `type`, `phase`, `fileName`, `filePath`, `fileSize`, `mimeType`, `repositoryUrl`, `repositoryName`, `description`
- **Relations**: `application` (PreThesisApplication)
- **Storage**: Files stored in `uploads/pre-thesis/` directory
- **File Limits**: Max 50MB, PDF and DOCX only
- **Deadline Enforcement**: Based on period's `phase1Deadline` and `phase2Deadline`

---

### Thesis Models (Instructor-Initiated Workflow)

#### Thesis

- **Purpose**: Actual thesis project execution
- **Creation**: Instructor manually creates thesis and assigns students (no topic browsing)
- **Status Flow**: `IN_PROGRESS → PHASE1_SUBMITTED → PHASE2_SUBMITTED → COMPLETED | DROPPED`
- **Key Fields**:
  - `thesisTitle`, `goals`, `agreedRequirements`, `extraInstructors`, `notes`
  - `student1Id`, `student1UserId`, `student1Name`, `student1PersonalEmail`, `student1Phone` (REQUIRED)
  - `student2Id`, `student2UserId`, `student2Name`, `student2PersonalEmail`, `student2Phone` (OPTIONAL)
- **Relations**: `period`, `instructor`, `student1`, `student2`, `enrollments[]`, `submissions[]`
- **Unique Constraint**: `(periodId, student1Id)` - one thesis per student per period

#### ThesisEnrollment ✨ NEW

- **Purpose**: Enrollment verification records for thesis students (replaces Registration for thesis phase)
- **Creation**: Auto-created when instructor creates a thesis (one per student assigned)
- **Status Flow**:

```
PENDING_VERIFICATION → VERIFIED
                     → NOT_ENROLLED_EDUSOFT
                     → INVALID_CREDITS
                     → ADMIN_REVOKED
```

- **Key Fields**: `creditsVerified`, `adminComment`, `verifiedBy`, `verifiedAt`
- **Relations**: `student`, `thesis`, `period`
- **Business Rule**: Admin verifies students are enrolled in THESIS course in EDUSoft

#### ThesisSubmission

- **Purpose**: Report files and repository links for thesis deliverables
- **Types**: `REPORT` (file upload) or `REPOSITORY` (GitHub/GitLab link)
- **Phases**: 1 (preliminary) or 2 (final)
- **Relations**: `thesis`

---

### Shared Models

#### BatchCreditRequirement

- **Purpose**: Credit requirements for different student batches, majors
- **Key Fields**: `batchYear`, `major`, `totalRequiredCredits`, `thesisCourseCredits`, `minimumPercentage`
- **Unique Constraint**: `(batchYear, major)`
- **Credit Formula**: `minimumCredits = (totalRequiredCredits - thesisCourseCredits) × minimumPercentage`

#### CourseEnrollment (formerly in VerificationBatch)

- **Purpose**: EDUSoft enrollment data for verification
- **Course Types**: `PRE_THESIS` (for PreThesisApplications) | `THESIS` (for ThesisEnrollments)
- **Verification**: Matches TMS records against EDUSoft enrollment data

---

## Key Modules

### 1. Semesters Module

**Purpose**: Manage academic semesters and their lifecycle

**Critical Methods**:

```typescript
create(dto: CreateSemesterDto)  // Includes phase deadlines
transition(id: string, targetStatus: SemesterStatus)
activate(id: string)  // Enforces REGISTRATION/REVIEW/VERIFICATION-only activation
archive(id: string)   // Archive EXECUTION semesters (validates all theses COMPLETED)
```

**Activation Rules**:

- Cannot activate EXECUTION or ARCHIVED semesters (terminal state protection)
- Only REGISTRATION/REVIEW/VERIFICATION can be activated
- Cannot deactivate REGISTRATION for non-REGISTRATION

**Archive Rules**:

- Can only archive EXECUTION semesters
- All theses must be COMPLETED
- ARCHIVED is terminal (cannot transition out, update, or activate)

### 2. Topics Module

**Purpose**: Manage thesis topics and templates

**Key Features**:

- Topic templates (reusable across semesters)
- Semester-specific instances with slot management
- Extra instructors support (co-advisors, industry, external university)
- Auto-status updates (ACTIVE → FULL when slots filled)

**Critical Logic**:

```typescript
// Slot availability
Status must be ACTIVE AND currentStudents < maxStudents AND Semester in REGISTRATION

// Extra instructors structure
extraInstructors: Array<{
  name: string,
  title?: string,
  email?: string,
  phone?: string,
  company?: string,      // Industry advisors
  position?: string,
  university?: string,   // External university advisors
  department?: string,
  specialization?: string
}>
```

### 3. Pre-Thesis Applications Module

**Purpose**: Handle student applications for pre-thesis topics (simplified workflow)

**Key Features**:

- Students apply with topic selection and optional motivation letter
- Instructor reviews based on student profile and motivation
- One accepted application per student per period
- **Thesis project details defined later** when instructor creates Thesis
- **Pre-thesis submissions** for Phase 1 and Phase 2 deliverables ✨

**API Design**:

- **Unified instructor endpoint**: `GET /pre-thesis-applications/instructor/applications` with query filters
- Supports filtering by `status` and `periodId`
- **Paginated response**: Uses `page` and `limit` query parameters (inherits from `PaginationDto`)
- Returns data in `{ data: [], meta: { total, page, limit, totalPages } }` format
- Replaces separate endpoints for pending reviews and accepted students
- More flexible and maintainable than multiple specialized endpoints

**Critical Review Flow**:

```typescript
// When instructor accepts
await prisma.$transaction([
  // 1. Check no existing accepted application for period
  // 2. Update application status to INSTRUCTOR_ACCEPTED
  // 3. Increment topic slot count
  // 4. Mark topic FULL if slots exhausted
]);
```

**Application Fields**:

- `topicId` (required)
- `motivationLetter` (optional)

**Pre-Thesis Submissions** ✨:

Students with INSTRUCTOR_ACCEPTED or VERIFIED applications can submit deliverables:

```typescript
// Submission API Endpoints
GET    /pre-thesis-applications/:id/detail               // Get application with submissions
POST   /pre-thesis-applications/:id/submissions          // Create submission (multipart/form-data)
GET    /pre-thesis-applications/:id/submissions          // Get all submissions for application
DELETE /pre-thesis-applications/:id/submissions/:subId   // Delete submission (before deadline)
GET    /pre-thesis-applications/files/:submissionId      // Download submission file

// Submission types
type: 'REPORT' | 'REPOSITORY'
phase: 1 | 2  // Phase 1 = Preliminary, Phase 2 = Final

// File upload configuration
- Storage: ./uploads/pre-thesis/
- Max size: 50MB
- Allowed types: PDF, DOCX
- Deadline enforcement based on period.phase1Deadline / phase2Deadline
```

**Submission Authorization**:

- Students: Can create/delete submissions for their own applications
- Application must be INSTRUCTOR_ACCEPTED or VERIFIED
- Cannot delete after phase deadline passes

### 4. Course Enrollments Module (Verification)

**Purpose**: Separate verification endpoints for pre-thesis applications AND thesis enrollments against EDUSoft enrollment data. Pre-thesis and Thesis are **completely separate workflows** with NO relation between them.

**Storage Architecture**:

- Excel files uploaded to MinIO bucket: `enrollment-files`
- Path structure: `{periodId}/{courseType}/{timestamp}_{originalFilename}.xlsx`
- Files processed asynchronously by Bull Queue (`enrollment-queue`)
- Supports reprocessing from stored MinIO files

**Verification Flow**:

```typescript
// PRE-THESIS VERIFICATION (separate endpoint)
POST /course-enrollments/pre-thesis/upload
Body: { periodId, file: Excel }
// Verifies PreThesisApplication records → VERIFIED or NOT_ENROLLED_EDUSOFT
// NO thesis creation - pre-thesis is a standalone workflow

// THESIS VERIFICATION (separate endpoint)
POST /course-enrollments/thesis/upload
Body: { periodId, file: Excel }
// Verifies ThesisEnrollment records → VERIFIED or NOT_ENROLLED_EDUSOFT
// Thesis already exists (created by instructor)
```

**Key Features**:

- **Separate endpoints** for pre-thesis and thesis verification
- Memory-based file upload (no disk storage)
- MinIO object storage for persistence
- Reprocessing capability via stored files
- Async processing with Bull Queue
- CreditCheckerService for credit validation
- **NO relation between pre-thesis and thesis** - they are independent workflows

**API Endpoints**:

```typescript
POST   /course-enrollments/pre-thesis/upload      // Upload Excel for PRE_THESIS verification (Admin only)
POST   /course-enrollments/thesis/upload          // Upload Excel for THESIS verification (Admin only)
GET    /course-enrollments/batches                // List all batches (Admin only)
GET    /course-enrollments                        // List all enrollments (Admin only)
POST   /course-enrollments/batches/:id/reprocess  // Reprocess batch (Admin only)
```

**Important**: Pre-thesis verification only updates `PreThesisApplication` status. Thesis verification only updates `ThesisEnrollment` status. There is NO automatic thesis creation from pre-thesis applications.

### 5. Batch Requirements Module ✨

**Purpose**: Manage credit requirements for different student batches, majors, and programs

**Key Features**:

- CRUD operations for batch credit requirements
- Admin-only access with role-based authorization
- Support for wildcard program matching (program = '\*')
- Validation to prevent duplicate and invalid requirements
- Lookup functionality for verification process

**Important Service Methods**:

```typescript
// CRUD operations
create(dto: CreateBatchRequirementDto, createdBy: string)
findAll(filters?: FilterBatchRequirementsDto)
findOne(id: string)
update(id: string, dto: UpdateBatchRequirementDto)
remove(id: string)

// Lookup functionality
lookup(batchYear: number, major: string, program: string)
  // Returns requirement for specific batch/major/program
  // Used by CreditCheckerService during verification
```

**API Endpoints**:

```typescript
POST   /batch-requirements        // Create new requirement (Admin only)
GET    /batch-requirements        // List all with optional filters (Admin only)
GET    /batch-requirements/:id    // Get single requirement (Admin only)
GET    /batch-requirements/lookup // Lookup by batch/major/program (Admin only)
PUT    /batch-requirements/:id    // Update requirement (Admin only)
DELETE /batch-requirements/:id    // Delete requirement (Admin only)
```

**Validation Rules**:

```typescript
// Business validation
- totalRequiredCredits must be > thesisCourseCredits
- Unique constraint on (batchYear, major)
- batchYear must be valid (2018-2099 range)
- major must be valid CSE major code

// Conflict detection
- Cannot create duplicate (batchYear, major) combinations
- Update operations check for conflicts with existing records
```

**Wildcard Matching Logic**:

```typescript
// CreditCheckerService uses this hierarchy:
1. Try exact match: (batchYear, major)
2. If not found, try wildcard: (batchYear, major)
3. If still not found, return null (verification fails)

// Example: Student ITCSIU22999 (2022 batch, CS major, IU program)
// Will match either:
// - (2022, 'ITCSIU', 'IU') - exact match
```

**Supported Majors**:

```typescript
// From student-id-parser.ts
ITIT - Information Technology
ITCS - Computer Science
ITDS - Data Science
ITCE  - Computer Engineering (CE)
ITNE  - Network Engineering (NE)
```

**Credit Calculation Formula**:

```typescript
// Formula used during verification
minimumCredits = Math.ceil(
  (totalRequiredCredits - thesisCourseCredits) × minimumPercentage
)

// Example: 2019 IT batch
// totalRequiredCredits: 126
// thesisCourseCredits: 10
// minimumPercentage: 0.9
// minimumCredits = Math.ceil((126 - 10) × 0.9) = Math.ceil(104.4) = 105
```

### 6. Thesis Module

**Purpose**: Manage thesis execution and student-instructor collaboration

**Key Features**:

- Instructor-created theses (always created by instructors, not auto-generated)
- Report file uploads (PDF/DOCX, max 50MB)
- Repository link submissions (GitHub/GitLab)
- Phase management with deadline enforcement
- Status transitions based on submission completeness
- Flexible thesis information updates (students update contact info, instructors update all fields)

**Creation Methods**:

```typescript
// Instructor creates thesis directly
POST /thesis
  - Creates thesis with student assignments
  - Auto-generates registration records
  - Sets instructor as supervisor
```

**Update Permissions**:

```typescript
// PATCH /thesis/:id/info
// All thesis members (student1, student2, main instructor) can update:
  - All thesis fields (title, goals, requirements, notes)
  - All student contact information (both student1 and student2)
  - Extra instructors

// Authorization:
  - User must be a member of the thesis (student1, student2, or main instructor)
  - Users not in the thesis receive 403 Forbidden
```

**Phase Logic**:

```typescript
// Phase 1: At least 1 REPORT → PHASE1_SUBMITTED
// Phase 2: At least 1 REPORT + PHASE1_SUBMITTED → PHASE2_SUBMITTED
// Admin completion: PHASE2_SUBMITTED → COMPLETED
```

### 7. Documents Module

**Purpose**: Generate DOCX documents from templates

**Key Features**:

- Template-based generation using docxtemplater
- Topic registration form for verified registrations
- Extra instructors support in templates
- Authorization: Students (own), Admin/Instructors (any)

**Template Structure**:

- Location: `templates/documents/topic-registration.docx`
- Syntax: `{placeholder}` for variables, `{#array}...{/array}` for loops
- Auto-generated filenames: `DangKyDeTai_{studentId}_{topicCode}.docx`

### 8. Thesis Registration Forms Module ✨

**Purpose**: Manage digital signatures and generate signed topic registration forms **for thesis only** (NOT for pre-thesis applications)

**Note**: Pre-thesis workflow does NOT require signatures. Students apply → Instructor accepts → Admin verifies. Signatures are only collected during the thesis phase.

**Key Features**:

- Digital signature upload (PNG from canvas, max 2MB)
- Signature storage in MinIO object storage
- On-demand DOCX generation with/without signatures
- Separate student and instructor signature workflows
- Signature deletion for re-signing capability

**Storage Architecture**:

- Signatures stored in MinIO bucket: `thesis-registration-forms`
- Path structure: `{thesisId}/signatures/{student1|student2|instructor}-signature.png`
- Metadata includes: signature type, signer ID, timestamp
- Database tracks signature paths and signing timestamps

**API Endpoints**:

```typescript
// Student 1 signature (required)
POST   /thesis-registration-forms/:thesisId/student1-signature     // Upload student 1 signature
DELETE /thesis-registration-forms/:thesisId/student1-signature     // Delete student 1 signature

// Student 2 signature (only for team projects)
POST   /thesis-registration-forms/:thesisId/student2-signature     // Upload student 2 signature
DELETE /thesis-registration-forms/:thesisId/student2-signature     // Delete student 2 signature

// Instructor signature (required)
POST   /thesis-registration-forms/:thesisId/instructor-signature   // Upload instructor signature
DELETE /thesis-registration-forms/:thesisId/instructor-signature   // Delete instructor signature

// Status and download
GET    /thesis-registration-forms/:thesisId/status                 // Check signature status
GET    /thesis-registration-forms/:thesisId/download/base          // Download form without signatures
GET    /thesis-registration-forms/:thesisId/download/signed        // Download form with signatures
```

**Signature Flow**:

```typescript
1. Thesis must exist (created by instructor)
2. Student 1 uploads PNG signature → Stored in MinIO
3. Student 2 uploads PNG signature (if team project) → Stored in MinIO
4. Instructor uploads PNG signature → Stored in MinIO
5. On download, system generates DOCX with embedded signatures
6. allSigned = true when all required signatures collected:
   - Solo project: student1 + instructor
   - Team project: student1 + student2 + instructor
```

**Document Generation Logic**:

```typescript
// Base form (no signatures)
downloadFormWithoutSignatures() → Simple DOCX with data only

// Signed form (with available signatures)
downloadFormWithSignatures() → DOCX with embedded PNG signatures
  - Uses docxtemplater-image-module-free
  - Signature size: 150x50 pixels
  - Includes signing dates
  - Generates fresh DOCX on each request (not cached)
```

**Authorization Rules**:

- Students: Can sign/delete own signatures only (for their thesis)
- Instructors: Can sign/delete signatures for theses they supervise
- Admin: Can view/download all forms (cannot sign)

**Database Model (ThesisTopicRegistrationForm)**:

```typescript
{
  thesisId: string (unique, 1:1 with Thesis)
  student1SignaturePath: string? (MinIO object path)
  student1SignedAt: DateTime?
  student2SignaturePath: string? (MinIO object path, for team projects)
  student2SignedAt: DateTime?
  instructorSignaturePath: string? (MinIO object path)
  instructorSignedAt: DateTime?
  allSigned: boolean (true when all required signatures collected)
}
```

**Technical Implementation**:

- Template cached in memory on service startup (performance optimization)
- PNG validation on upload (mimetype check)
- Signature buffers fetched from MinIO on-demand during DOCX generation
- Falls back gracefully if signatures not found in MinIO

---

## Business Logic

### Registration Workflow

1. **Student Application**: Apply with specific thesis project details
2. **Instructor Review**: Review actual project (not just motivation)
3. **Slot Management**: Accept decreases slots, FULL prevents new applications
4. **Admin Verification**: Validate against EDUSoft enrollment data using batch-specific credit requirements
5. **Thesis Creation**: Auto-create thesis with project details on VERIFIED

### Critical Business Rules

**One Acceptance Per Semester**: Student can only have ONE accepted/verified registration per semester

**Slot Management**:

- Accept → `currentStudents++`, check if FULL
- Revoke → `currentStudents--`, status back to ACTIVE
- Slots never go negative

**Batch Credit Validation** ✨:

- Each student batch/major/program combination has specific credit requirements
- Admin must configure requirements before verification can proceed
- Formula: `studentCredits >= (totalRequiredCredits - thesisCourseCredits) × 90%`
- Strict mode: Verification fails if no requirement found for student's batch/major/program
- Wildcard support: Requirements with `program = '*'` apply to all programs in that major

**Thesis Creation**:

- Always created by instructors via `POST /thesis`
- Instructors assign students and define thesis scope
- Auto-generates registration records for tracking
- No automatic creation from verification (instructor-driven workflow)

**Archive Requirements**:

- Only EXECUTION semesters can be archived
- All theses must be COMPLETED
- ARCHIVED semesters are terminal (no updates/activation)

### Credit Requirement Management ✨

**Admin Workflow**:

```typescript
1. Before creating new semester periods, admin adds credit requirements for expected student batches
2. Requirements can be specific per program or use wildcard ('*') for uniform requirements
3. System validates requirements during creation/update:
   - Prevents duplicates
   - Ensures totalCredits > thesisCourseCredits
   - Validates major codes and year ranges
4. During verification, CreditCheckerService automatically looks up appropriate requirement
5. If no requirement found, verification fails with INVALID_CREDITS status
```

**Batch Year Calculation**:

```typescript
// Student ID format: DDMMPPYYYY
// Example: ITITCQ19001 → 2019 batch
// ITDS21045 → 2021 batch

const batchYear = 2000 + parseInt(yearFromStudentId, 10);
```

**Requirement Lookup Priority**:

```typescript
1. Exact match: (batchYear, major, program)
2. Wildcard match: (batchYear, major, '*')
3. Not found: Verification fails
```

---

## Development Guidelines

### Problem-Solving Approach

- **NO TEMPORARY FIXES**: Always understand root cause
- **Production-Ready**: Follow NestJS and Prisma best practices
- **Explain Then Confirm**: Describe solution, get approval, then implement
- **Multiple Approaches**: Present options with pros/cons when applicable

### Before Making Changes

1. **Read this file** to understand current architecture
2. **Check database schema** in `prisma/schema.prisma`
3. **Review related modules** for patterns and conventions
4. **Test with fresh data**: `npm run db:reset`

### After Making Changes

1. **Update this CLAUDE.md file** with your changes
2. **Update API_DOC.md** if endpoints changed
3. **Run type checking**: `npx tsc --noEmit`
4. **Test the changes**: Reset DB and verify workflows

### Database Commands

```bash
# Full reset (recommended for testing)
npm run db:reset

# Create migration after schema changes
npx prisma migrate dev --name describe_your_change

# Open Prisma Studio (GUI)
npm run prisma:studio

# Generate Prisma Client
npm run prisma:generate
```

### Code Patterns

**Pagination Pattern** ✨:

Use the reusable pagination utilities from `src/common/utils/pagination.util.ts`:

```typescript
// 1. Import the utilities
import {
  createPaginationMeta,
  getPaginationParams,
} from '../../common/utils/pagination.util';

// 2. In your service method:
async findAll(filterDto?: MyFilterDto) {
  const where = { /* your where conditions */ };

  // Get skip and take values from pagination params
  const { skip, take } = getPaginationParams(filterDto);

  // Execute query and count in parallel
  const [data, total] = await Promise.all([
    this.prisma.myModel.findMany({
      where,
      skip,
      take,
      include: { /* your includes */ },
      orderBy: { createdAt: 'desc' },
    }),
    this.prisma.myModel.count({ where }),
  ]);

  // Return standardized paginated response
  return {
    data,
    meta: createPaginationMeta(total, filterDto),
  };
}
```

**Available Pagination Utilities**:

- `getPaginationParams(dto)` - Returns `{ skip, take }` from pagination DTO
- `createPaginationMeta(total, dto)` - Creates standardized meta object
- `paginate(model, options, dto)` - Full pagination helper for simple queries

**Paginated Response Format**:

```typescript
{
  data: T[],
  meta: {
    total: number,      // Total items matching filter
    page: number,       // Current page (1-based)
    limit: number,      // Items per page
    totalPages: number  // Total pages available
  }
}
```

**Filter DTOs must extend PaginationDto**:

```typescript
export class MyFilterDto extends PaginationDto {
  @IsOptional()
  @IsString()
  status?: string;
}
```

**Transaction Usage**:

```typescript
await this.prisma.$transaction([
  this.prisma.registration.update({...}),
  this.prisma.topic.update({...})
]);
```

**Error Handling**:

```typescript
throw new BadRequestException('Clear error message');
throw new NotFoundException(`Resource with ID ${id} not found`);
throw new ForbiddenException('Insufficient permissions');
```

**Guard Usage**:

```typescript
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
async myMethod() { }
```

**Batch Requirement Validation Pattern** ✨:

```typescript
// Before creating new semester/period
const missingRequirements =
  await this.checkMissingBatchRequirements(expectedBatches);
if (missingRequirements.length > 0) {
  throw new BadRequestException(
    `Missing batch requirements: ${missingRequirements.join(', ')}`,
  );
}
```

### Testing Workflows

**Complete Registration Flow**:

```bash
npm run db:reset
# 1. Admin creates batch credit requirements for expected batches ✨
# 2. Student applies with thesis project details
# 3. Instructor reviews project and accepts
# 4. Admin uploads EDUSoft data and triggers verification
# 5. System validates credits against batch requirements ✨
# 6. Thesis auto-created for verified registrations
# 7. Student submits reports through phases
```

**Batch Requirements Testing** ✨:

```bash
# 1. Create batch requirements via admin API
# 2. Test lookup functionality with different student IDs
# 3. Test wildcard matching vs exact matching
# 4. Test validation errors (duplicate, invalid data)
# 5. Test verification with and without requirements
```

---

## Critical Technical Decisions

### Topics vs Thesis Projects

- **Topic**: Broad research area (e.g., "IoT with AI")
- **Thesis Project**: Specific implementation (e.g., "Smart Agriculture IoT Monitoring")
- **Flow**: Students discuss with instructor → apply with specific project → thesis created with project details

### Extra Instructors Support

- JSON field storing array of co-advisor objects
- Three types: Internal, Industry, External University
- Preserved during template cloning operations

### Document Generation

- Template-based DOCX generation with placeholder replacement
- User-provided templates in `templates/documents/` directory
- Authorization-aware download (students own, admin/instructors any)

### Batch Credit Requirements Architecture ✨

- **Database Table Approach**: Flexible configuration vs hardcoded rules
- **Unique Constraint**: Prevents duplicate requirements per (batch, major, program)
- **Wildcard Support**: Reduces data duplication when requirements are uniform
- **Strict Mode**: Verification fails if requirement not found (no default fallback)
- **Formula Flexibility**: Configurable percentage and thesis course credits per requirement

---

## Known Limitations

1. **Bulk Operations**: No admin tools for bulk thesis completion
2. **Mobile Support**: Web-only interface
3. **Real-time Updates**: Limited WebSocket implementation
4. **Archive Management**: No UI filtering for archived semesters
5. **Batch Requirement Dependencies**: Admin must manually ensure requirements exist before semester creation ✨

---

## Critical Notes

1. **Period vs Semester**: Use `periodRef` for Period relation, `semester` for legacy string
2. **Thesis Creation**: Instructor-initiated ONLY via `POST /thesis` - NO automatic creation from pre-thesis applications
3. **Status Transitions**: Never skip states in defined flows
4. **File Storage**: All files in MinIO (no `/uploads` directory); enrollment Excel, signatures, reports all stored in respective buckets ✨
5. **Template Cloning**: Must preserve extraInstructors field
6. **Archive Validation**: All theses COMPLETED before semester archiving
7. **One Acceptance Rule**: Enforced during instructor review process
8. **Credit Requirements**: Must exist before verification, use wildcard ('\*') for uniform programs ✨
9. **Student ID Parsing**: Supports new majors CE (ITICE) and NE (ITINE) ✨
10. **Credit Formula**: `(totalRequiredCredits - thesisCourseCredits) × minimumPercentage` ✨
11. **MinIO Configuration**: Ensure `MINIO_SECRET_KEY=minioadmin123` matches docker-compose.dev.yml ✨
12. **Signature Storage**: PNG only, max 2MB, stored in MinIO with metadata (thesis only, NOT pre-thesis) ✨
13. **Form Generation**: DOCX generated on-demand with signatures embedded, not pre-cached (thesis only) ✨
14. **Enrollment Files**: Excel uploaded to MinIO `enrollment-files` bucket via CourseEnrollmentsModule; supports both PRE_THESIS and THESIS course types ✨
15. **Memory Upload**: Controller uses memory storage; files go directly to MinIO without filesystem writes ✨
16. **Unified Verification**: CourseEnrollmentsModule handles verification for BOTH pre-thesis applications AND thesis enrollments ✨
17. **Pagination**: Always use `getPaginationParams()` and `createPaginationMeta()` from `common/utils/pagination.util.ts` for consistent paginated responses ✨

---

_For complete API documentation, see API_DOC.md_
