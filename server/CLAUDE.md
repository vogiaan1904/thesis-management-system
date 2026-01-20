# Server CLAUDE.md - Thesis Registration System Backend

> **🚨 CRITICAL RULE: ALWAYS UPDATE THIS FILE WHEN MAKING CHANGES 🚨**
>
> **You MUST update this CLAUDE.md file whenever you:**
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
6. [Recent Updates](#recent-updates)
7. [Development Guidelines](#development-guidelines)

---

## System Overview

A comprehensive CSE-HCMIU specific thesis registration management system with three main phases:

1. **Registration Phase**: Students apply for topics, instructors review applications
2. **Verification Phase**: Admin verifies against EDUSoft enrollment data
3. **Execution Phase**: Students submit thesis deliverables (preliminary & final reports)

**System Scope**: CSE-HCMIU specific system for CSE majors only (IT, CS, DS)

### Tech Stack
- **Framework**: NestJS v10.3.0+
- **Language**: TypeScript v5.3.0+
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: JWT with role-based access control
- **File Processing**: Multer + ExcelJS for EDUSoft verification
- **Document Generation**: docxtemplater + pizzip for DOCX forms ✨

---

## Architecture

### Project Structure
```
server/
├── prisma/
│   ├── schema.prisma          # Database schema (single source of truth)
│   ├── migrations/            # Database migrations
│   ├── seed.ts                # Demo data seeding
│   └── seed-thesis.ts         # Thesis migration script
├── src/
│   ├── modules/
│   │   ├── auth/              # Authentication & authorization
│   │   ├── periods/           # Period lifecycle management (renamed from semesters)
│   │   ├── topics/            # Topic CRUD & templates
│   │   ├── topic-templates/   # Topic template management
│   │   ├── registrations/     # Application & review flow
│   │   ├── verification/      # EDUSoft batch verification
│   │   ├── thesis/            # Thesis execution module
│   │   ├── documents/         # ✨ NEW: DOCX document generation
│   │   ├── notifications/     # Email notifications
│   │   └── reports/           # Reporting & analytics
│   ├── prisma/                # Prisma service (global)
│   └── common/                # Shared utilities, guards, decorators
├── templates/                 # ✨ NEW: Document templates directory
│   └── documents/             # DOCX templates for form generation
└── uploads/                   # File storage (transcripts, reports)
```

### Module Dependencies
```
AuthModule (global)
  └── JwtStrategy, RolesGuard

PrismaModule (global)
  └── PrismaService

SemestersModule
  ├── Semester CRUD
  └── Status transitions (PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION)

TopicsModule
  ├── Topic templates (reusable)
  └── Semester-specific topics

RegistrationsModule
  ├── Student applications
  ├── Instructor reviews
  └── Status flow (PENDING → ACCEPTED/DENIED → VERIFIED/INVALID)

VerificationModule
  ├── Excel upload (EDUSoft data)
  ├── Bull queue processor
  └── Batch verification results

ThesisModule ✨
  ├── Auto-creation on VERIFIED status
  ├── Report & repository submissions
  ├── Phase management (Phase 1 → Phase 2 → Completed)
  └── Deadline enforcement
```

---

## Database Schema

### Core Models

#### User
```prisma
model User {
  id         String   @id @default(uuid())
  userId     String   @unique  // Student/Instructor ID
  fullName   String
  email      String   @unique
  password   String   // bcrypt hashed
  role       UserRole @default(STUDENT)

  // Student-specific fields
  major      String?
  program    String?  // CQ/CN/B2/SN/VLVH/TX

  // Relations
  registrations  Registration[]
  topics         Topic[]
  topicTemplates TopicTemplate[]
}
```

#### Semester
```prisma
model Semester {
  id        String         @id @default(uuid())
  code      String         @unique  // HK251, HK252, etc.
  name      String
  academicYear String      // 2024-2025
  status    SemesterStatus @default(PLANNING)

  // Registration period
  registrationStartDate DateTime?
  registrationEndDate   DateTime?
  reviewDeadline        DateTime?
  verificationDate      DateTime?

  // ✨ NEW: Thesis execution deadlines
  phase1Deadline        DateTime?  // Preliminary report
  phase2Deadline        DateTime?  // Final report

  isActive Boolean @default(false)  // Only 1 active at a time
  maxApplicationsPerStudent Int @default(3)
}
```

**SemesterStatus Enum**: `PLANNING | REGISTRATION | REVIEW | VERIFICATION | EXECUTION | ARCHIVED`

**Semester Lifecycle**:
```
PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION → ARCHIVED (terminal)
```

**Archive Requirements**:
- Can only archive semesters in EXECUTION status
- All theses must be COMPLETED before archiving
- ARCHIVED semesters cannot be updated or activated
- Use `POST /semesters/:id/archive` endpoint (Admin only)

#### Topic
```prisma
model Topic {
  id                 String      @id @default(uuid())
  topicCode          String      @unique  // HK251-DCLV-010
  topicType          TopicType              // DCLV, ĐACN, etc.
  titleVn            String      @db.Text
  titleEn            String?     @db.Text
  description        String      @db.Text
  phase1Requirements String?     @db.Text
  phase2Requirements String?     @db.Text
  maxStudents        Int         @default(1)
  currentStudents    Int         @default(0)
  programTypes       String[]    // ['CQ', 'CN', 'B2']
  prerequisites      String?     @db.Text
  references         Json?       // Array of { text, url }
  extraInstructors   Json?       // ✨ Array of extra instructor objects
  status             TopicStatus @default(ACTIVE)

  // Relations
  periodId       String?
  periodRef      Period?        @relation(fields: [periodId], references: [id])
  semester       String         // Legacy semester code string
  instructorId   String
  instructor     User           @relation(fields: [instructorId], references: [id])
  templateId     String?
  template       TopicTemplate? @relation(fields: [templateId], references: [id])
  registrations  Registration[]
}

// Note: No department field - CSE-HCMIU specific system
// Note: extraInstructors JSON structure:
// [
//   {
//     name: string,
//     title?: string,
//     email?: string,
//     phone?: string,
//     company?: string,      // For industry advisors
//     position?: string,     // Job title
//     university?: string,   // For external university advisors
//     department?: string,
//     specialization?: string
//   }
// ]
```

**TopicStatus**: `ACTIVE | INACTIVE | FULL`
**TopicType**: `DCLV | ĐACN | ĐAMHKTMT | LVTN | ĐATN`

#### Registration
```prisma
model Registration {
  id                String             @id @default(uuid())
  status            RegistrationStatus @default(PENDING_INSTRUCTOR_REVIEW)
  creditsClaimed    Int?
  creditsVerified   Int?
  transcriptUrl     String?
  motivationLetter  String?            @db.Text
  instructorComment String?            @db.Text
  adminComment      String?            @db.Text  // Renamed from departmentComment
  reviewedBy        String?
  reviewedAt        DateTime?
  verifiedBy        String?
  verifiedAt        DateTime?

  // Relations
  studentId  String
  student    User     @relation(fields: [studentId], references: [id])
  topicId    String
  topic      Topic    @relation(fields: [topicId], references: [id])
  thesis     Thesis?  // ✨ Created when VERIFIED

  @@unique([studentId, topicId])
}
```

**RegistrationStatus Flow**:
```
PENDING_INSTRUCTOR_REVIEW
  ├── INSTRUCTOR_ACCEPTED → (verification) → VERIFIED ✨ (creates Thesis)
  │                                       ├── INVALID_CREDITS
  │                                       ├── NOT_ENROLLED_EDUSOFT
  │                                       └── ADMIN_REVOKED  // Renamed from DEPARTMENT_REVOKED
  └── INSTRUCTOR_DENIED
```

#### Thesis ✨ NEW
```prisma
model Thesis {
  id                String        @id @default(uuid())
  status            ThesisStatus  @default(IN_PROGRESS)
  customTitle       String?       @db.Text
  notes             String?       @db.Text

  registrationId    String        @unique
  registration      Registration  @relation(fields: [registrationId], references: [id])
  submissions       ThesisSubmission[]

  phase1SubmittedAt DateTime?
  phase2SubmittedAt DateTime?
  completedAt       DateTime?

  createdAt         DateTime      @default(now())
  updatedAt         DateTime      @updatedAt

  @@index([status])
}
```

**ThesisStatus Flow**: `IN_PROGRESS → PHASE1_SUBMITTED → PHASE2_SUBMITTED → COMPLETED`

#### ThesisSubmission ✨ NEW
```prisma
model ThesisSubmission {
  id             String          @id @default(uuid())
  type           SubmissionType  // REPORT or REPOSITORY
  phase          Int             // 1 or 2

  // For REPORT type
  fileName       String?
  filePath       String?
  fileSize       Int?
  mimeType       String?

  // For REPOSITORY type
  repositoryUrl  String?
  repositoryName String?

  description    String?         @db.Text
  thesisId       String
  thesis         Thesis          @relation(fields: [thesisId], references: [id], onDelete: Cascade)
  submittedAt    DateTime        @default(now())

  @@index([thesisId])
  @@index([phase])
}
```

---

## Key Modules

### 1. Semesters Module

**Purpose**: Manage academic semesters and their lifecycle

**Key Features**:
- CRUD operations with validation
- Status transitions: `PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION`
- Only one active semester at a time
- Deadline management for registration AND thesis phases ✨

**Important Service Methods**:
```typescript
// Semester lifecycle
create(dto: CreateSemesterDto)  // ✨ Now includes phase1Deadline, phase2Deadline
update(id: string, dto: UpdateSemesterDto)  // ✨ Now includes deadline fields (blocks EXECUTION & ARCHIVED)
transition(id: string, targetStatus: SemesterStatus)
activate(id: string)  // ✨ Deactivates all others with strict validation
archive(id: string)   // ✨ NEW: Archive EXECUTION semesters (validates all theses COMPLETED)

// Recently Updated (Jan 2026):
// - Added phase1Deadline and phase2Deadline fields
// - create() and update() methods now persist these deadline fields
// - activate() now enforces REGISTRATION/REVIEW/VERIFICATION-only activation
// - archive() added for marking completed semesters
```

**Activation Rules** (lines 424-478):
1. **Cannot activate EXECUTION or ARCHIVED semesters** - Terminal state protection
2. **Only REGISTRATION/REVIEW/VERIFICATION can be activated** - Prevents PLANNING activation
3. **Cannot deactivate REGISTRATION for non-REGISTRATION** - Protects student enrollment

**Archive Rules** (lines 480-520):
1. **Can only archive EXECUTION semesters** - Must complete full lifecycle first
2. **All theses must be COMPLETED** - Validates no incomplete thesis work
3. **ARCHIVED is terminal** - Cannot transition out, cannot be updated or activated

**Validation Rules**:
- PLANNING → REGISTRATION: Must have topics, registration dates set, all topics ACTIVE
- REGISTRATION → REVIEW: Can proceed (pending reviews logged as warning)
- REVIEW → VERIFICATION: Must have at least one INSTRUCTOR_ACCEPTED registration
- VERIFICATION → EXECUTION: No validation (marks thesis execution begins)
- EXECUTION → ARCHIVED: All theses must be COMPLETED ✨
- Cannot update semesters in EXECUTION or ARCHIVED phase
- Cannot delete semesters except PLANNING status with no topics

### 2. Topics Module

**Purpose**: Manage thesis topics (both templates and semester-specific)

**Key Features**:
- Topic templates (reusable across semesters)
- Semester-specific topic instances (derived from templates or created from scratch)
- Slot management (currentStudents vs maxStudents)
- Auto-status updates (ACTIVE → FULL when slots filled)

**Important Service Methods**:
```typescript
// Template operations
createTemplate(instructorId: string, dto: CreateTopicTemplateDto)
getInstructorTemplates(instructorId: string)

// Semester topic operations
create(instructorId: string, dto: CreateTopicDto)
findAllForSemester(semesterId: string, filters?)
update(id: string, dto: UpdateTopicDto)
delete(id: string)
```

**Topic Availability Logic**:
- Status must be ACTIVE
- Semester must not be COMPLETED
- currentStudents < maxStudents
- Semester must be in REGISTRATION phase

### 3. Registrations Module

**Purpose**: Handle student applications and instructor reviews

**Key Features**:
- Student application submission
- Instructor accept/deny with comments
- Admin filtering (only sees INSTRUCTOR_ACCEPTED and beyond)
- WebSocket notifications for status changes
- CSE major validation (IT, CS, DS only)

**Important Service Methods**:
```typescript
// Student operations
apply(studentId: string, dto: ApplyDto)  // Creates PENDING_INSTRUCTOR_REVIEW
getMyApplications(studentId: string, semesterId?: string)
cancelApplication(id: string, studentId: string)

// Instructor operations
getPendingForInstructor(instructorId: string, semesterId?: string)
review(id: string, instructorId: string, dto: ReviewDto)  // ACCEPT/DENY

// Admin operations
getAllRegistrations(filters: FilterDto)  // Excludes PENDING and DENIED by default
```

**Critical Review Flow**:
When instructor accepts:
```typescript
await prisma.$transaction([
  // 1. Check if student already has accepted/verified registration for semester
  const existingAccepted = await prisma.registration.findFirst({
    where: {
      studentId,
      topic: { semesterId },
      status: { in: ['INSTRUCTOR_ACCEPTED', 'VERIFIED'] }
    }
  });
  if (existingAccepted) {
    throw new BadRequestException(
      'Student already has an accepted registration for this semester'
    );
  }

  // 2. Update registration status
  prisma.registration.update({
    where: { id },
    data: {
      status: 'INSTRUCTOR_ACCEPTED',
      reviewedBy: instructorId,
      reviewedAt: new Date(),
      instructorComment: comment
    }
  }),

  // 3. Increment topic slot count
  prisma.topic.update({
    where: { id: topicId },
    data: {
      currentStudents: { increment: 1 },
      status: currentStudents + 1 >= maxStudents ? 'FULL' : status
    }
  })
]);
```

### 4. Verification Module

**Purpose**: Batch verify registrations against EDUSoft enrollment data

**Key Features**:
- Excel file upload (EDUSoft export)
- Bull queue for async processing
- Batch verification with results tracking
- Status updates: VERIFIED, INVALID_CREDITS, NOT_ENROLLED_EDUSOFT, ADMIN_REVOKED
- CSE-HCMIU specific validation

**Excel Format Expected**:
| No. | Student ID | Full name | Date of birth | Class | Credits |
|-----|------------|-----------|---------------|-------|---------|
| 1 | ITITIU20001 | Name | DD/MM/YYYY | Class | 120 |

**Verification Logic** (verification.processor.ts):
```typescript
for (const registration of INSTRUCTOR_ACCEPTED) {
  const edusoftRecord = findStudentInExcel(registration.student.userId);

  if (!edusoftRecord) {
    status = NOT_ENROLLED_EDUSOFT;
  } else if (edusoftRecord.credits < registration.creditsClaimed) {
    status = INVALID_CREDITS;
  } else {
    status = VERIFIED;  // ✨ Triggers thesis creation!
  }

  await updateRegistration(id, status, creditsVerified);
}
```

**Auto-Thesis Creation Hook** ✨:
```typescript
// In verification.processor.ts (lines 207-218)
if (newStatus === RegistrationStatus.VERIFIED) {
  await thesisService.createThesisForRegistration(registration.id);
  // Creates Thesis with status IN_PROGRESS
}
```

### 5. Thesis Module ✨ NEW (Jan 2026)

**Purpose**: Manage thesis execution phase after registration verification

**Key Features**:
- Auto-creation when registration becomes VERIFIED
- Report file uploads (PDF/DOCX, max 50MB)
- Repository link submissions (GitHub/GitLab)
- Phase management (Preliminary → Final)
- Deadline enforcement
- Instructor visibility into student submissions

**Important Service Methods**:
```typescript
// Auto-creation (called by verification processor)
createThesisForRegistration(registrationId: string)  // Idempotent

// Student operations
getMyThesis(studentId: string, semesterId?: string)
submitReport(thesisId: string, file: Express.Multer.File, dto: SubmissionDto)
addRepository(thesisId: string, dto: RepositoryDto)
deleteSubmission(thesisId: string, submissionId: string, studentId: string)
updateNotes(thesisId: string, studentId: string, dto: UpdateThesisDto)

// Instructor operations
getStudentTheses(instructorId: string, semesterId?: string, status?: ThesisStatus)

// Admin operations
getAllTheses(filters: ThesisFilterDto)
markCompleted(thesisId: string)
getStats(semesterId: string)
```

**Thesis Status Transitions**:
```typescript
// Phase 1 submission
if (phase === 1 && hasReportSubmission) {
  status = PHASE1_SUBMITTED;
  phase1SubmittedAt = new Date();
}

// Phase 2 submission
if (phase === 2 && hasReportSubmission && status === PHASE1_SUBMITTED) {
  status = PHASE2_SUBMITTED;
  phase2SubmittedAt = new Date();
}

// Manual completion (admin)
markCompleted(thesisId) {
  status = COMPLETED;
  completedAt = new Date();
}
```

**File Upload Configuration** (thesis.module.ts):
```typescript
MulterModule.register({
  storage: diskStorage({
    destination: './uploads/thesis',
    filename: (req, file, callback) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      callback(null, `${uniqueSuffix}${extname(file.originalname)}`);
    },
  }),
  fileFilter: (req, file, callback) => {
    const allowedMimes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    callback(null, allowedMimes.includes(file.mimetype));
  },
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
})
```

### 6. Documents Module ✨ NEW (Jan 2026)

**Purpose**: Generate DOCX documents from templates for administrative forms

**Key Features**:
- Template-based DOCX generation using docxtemplater
- Topic registration form generation for verified registrations
- Automatic data population from database
- Extra instructors support in document templates
- Authorization: Students can download own forms, Admin/Instructors can download any

**Important Service Methods**:
```typescript
// Document generation
generateTopicRegistrationForm(registrationId: string): Promise<{ buffer: Buffer, filename: string }>
  // Generates DOCX from template with registration data
  // Only works for VERIFIED registrations
  // Returns buffer and auto-generated filename

// Template management
listTemplates(): string[]
  // Lists available templates in templates/documents/
templateExists(templateName: string): boolean
  // Checks if template file exists
```

**API Endpoints**:
```typescript
GET /documents/registration/:id/topic-registration-form
  // Download topic registration form
  // Authorization: Student (own), Admin/Instructor (any)
  // Returns: DOCX file stream

GET /documents/templates
  // List available document templates
  // Authorization: Admin only
  // Returns: { templates: string[] }
```

**Template Structure**:
- Templates stored in: `server/templates/documents/`
- Required filename: `topic-registration.docx`
- Uses `{placeholder}` syntax for variable replacement
- Supports loops: `{#arrayName}...{/arrayName}`
- Supports conditionals: `{#condition}...{/condition}`
- See `templates/documents/README.md` for complete placeholder documentation

**Available Template Data**:
```typescript
interface TopicRegistrationFormData {
  // Student Information
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentProgram: string;
  studentProgramLabel: string;  // Vietnamese label

  // Topic Information
  topicCode: string;
  topicTitleVn: string;
  topicTitleEn?: string;
  topicType: string;
  topicTypeLabel: string;  // Vietnamese label
  topicDescription: string;

  // Thesis Project Details
  thesisTitle?: string;
  thesisGoals?: string;
  thesisRequirements?: string;
  teamMember2Id?: string;
  teamMember2Name?: string;
  hasTeamMember: boolean;

  // Main Instructor
  instructorName: string;
  instructorEmail: string;
  instructorTitle?: string;

  // Extra Instructors
  extraInstructors: Array<{
    name: string;
    title?: string;
    email?: string;
    phone?: string;
    company?: string;      // Industry advisors
    position?: string;
    university?: string;   // External university advisors
    department?: string;
    specialization?: string;
    type: 'internal' | 'industry' | 'external-university';
  }>;
  hasExtraInstructors: boolean;

  // Period/Registration Information
  periodCode: string;
  periodName: string;
  academicYear: string;
  registrationDate: string;  // Localized Vietnamese format
  generatedAt: string;       // Localized Vietnamese format
}
```

**Error Handling**:
- `NotFoundException`: Registration not found
- `BadRequestException`: Registration not verified or template missing
- `ForbiddenException`: Unauthorized access
- Template rendering errors include detailed error messages

**Files Structure**:
```
src/modules/documents/
├── documents.module.ts
├── documents.controller.ts
├── documents.service.ts
├── dto/
│   └── generate-document.dto.ts
├── interfaces/
│   └── document-data.interface.ts
└── utils/
    └── docx-generator.util.ts

templates/documents/
├── README.md                    # Template documentation
└── topic-registration.docx      # User-provided template
```

---

## Business Logic

### Registration Limits
- Students can apply to max 3 topics per semester (configurable)
- Cannot apply to same topic twice
- Cannot apply after registration period closes
- Cannot withdraw after instructor has reviewed
- **One Acceptance Per Semester Rule**: Student can only have ONE accepted/verified registration per semester
  - Enforced during instructor review (cannot accept if student already accepted elsewhere)
  - Prevents students from having multiple confirmed topics in the same semester

### Topic Slot Management
- When instructor accepts: `currentStudents++`
- If `currentStudents >= maxStudents`: topic status → FULL
- FULL topics cannot receive new applications

### Verification Requirements
- Only INSTRUCTOR_ACCEPTED registrations are verified
- Student must exist in EDUSoft Excel (Student ID match)
- If Credits column present: credits must meet claimed amount
- Results stored in VerificationBatch model

### Thesis Creation ✨
- Automatically created when registration status → VERIFIED
- Idempotent: won't create duplicate if already exists
- Initial status: IN_PROGRESS
- Student can immediately start submitting deliverables

### Thesis Submission Rules ✨
- Phase 1: At least 1 REPORT required to mark as PHASE1_SUBMITTED
- Phase 2: At least 1 REPORT required to mark as PHASE2_SUBMITTED
- Repository links are optional for both phases
- Submissions blocked after deadline passes
- Students can delete own submissions before deadline
- Instructors can view/download all submissions

---

## Recent Updates

### January 2026: Thesis Project Model - Business Process Upgrade 🚀✨

**CRITICAL ARCHITECTURAL CHANGE**: Topics vs Thesis Projects

**Problem Solved**:
- Previously, topics were broad (e.g., "IoT with AI") and students applied without specifying their actual thesis project
- Thesis auto-created with no project details, using topic title as thesis title
- No record of what student actually agreed to work on with instructor

**New Business Flow**:
1. Instructor publishes broad topic (e.g., "IoT with AI", slots: 5)
2. **Student discusses with instructor OUTSIDE system** to determine specific thesis project
3. Student applies with **thesis project details**:
   - Thesis Project Title (specific, e.g., "Smart Agriculture IoT Monitoring")
   - Goals & Objectives
   - Requirements
   - Team Member (optional - for group work)
4. Instructor reviews **actual project details** when accepting
5. Admin verifies via EDUSoft
6. Thesis auto-created WITH project details from application

**Database Changes**:
- **Registration model** - Added 5 new fields:
  - `thesisTitle` (Text) - Specific thesis project title
  - `thesisGoals` (Text) - Goals and objectives
  - `thesisRequirements` (Text, optional) - Agreed deliverables
  - `teamMember2Id` (String, optional) - Partner student ID
  - `teamMember2Name` (String, optional) - Partner name
- **Thesis model** - Added 5 corresponding fields:
  - `thesisTitle`, `goals`, `agreedRequirements`, `teamMemberId`, `teamMemberName`
  - Populated automatically from registration when thesis is created

**Backend Changes**:
- `ApplyTopicDto`: Made `thesisTitle` and `thesisGoals` REQUIRED fields
- `RegistrationsService.applyForTopic()`: Saves thesis project details to registration
- `ThesisService.createThesisForRegistration()`: Copies project details from registration to thesis
- `DocumentsService`: Includes thesis project fields in registration form generation

**Benefits**:
- Thesis records now contain meaningful project-specific information
- Instructors review actual agreed-upon projects, not just motivation letters
- Document generation includes real thesis details
- Support for group/team projects
- Clear separation: Topic = broad area, Thesis = specific project

**Backward Compatibility**: Existing registrations/theses without new fields continue to work (nullable fields)

**Migration**: `20260120082203_add_thesis_project_fields`

### January 2026: Extra Instructors & Document Generation Features ✨

**What Changed**:
1. **Extra Instructors Support**: Topics and templates can now have optional co-advisors/external instructors
   - Added `extraInstructors` JSON field to Topic and TopicTemplate models
   - Three types supported: Internal Co-Advisor, Industry Advisor, External University Advisor
   - Created `ExtraInstructorDto` with full validation (name, title, email, phone, company, position, university, department, specialization)
   - Updated `CreateTopicDto` and `CreateTemplateDto` to include extraInstructors
   - Modified all create/update/clone methods to handle extraInstructors
   - **CRITICAL**: Clone operations (cloneToPeriod, cloneBulkTopics) preserve extraInstructors when copying templates

2. **Document Generation Module**: DOCX form generation from templates
   - Installed docxtemplater, pizzip, @types/pizzip dependencies
   - Created complete DocumentsModule with controller, service, utility classes
   - Template-based generation: User provides `.docx` template with `{placeholder}` syntax
   - First form implemented: Topic Registration Form (for verified registrations)
   - Authorization: Students can download own forms, Admin/Instructors can download any
   - Auto-generated filenames: `DangKyDeTai_{studentId}_{topicCode}.docx`
   - Created `templates/documents/` directory with comprehensive README

**Files Created**:
- `src/modules/documents/documents.module.ts`
- `src/modules/documents/documents.controller.ts`
- `src/modules/documents/documents.service.ts`
- `src/modules/documents/utils/docx-generator.util.ts`
- `src/modules/documents/interfaces/document-data.interface.ts`
- `src/modules/documents/dto/generate-document.dto.ts`
- `templates/documents/README.md` (template documentation)

**Files Modified**:
- `src/modules/topics/dto/extra-instructor.dto.ts` (NEW)
- `src/modules/topics/dto/create-topic.dto.ts`: Added extraInstructors field
- `src/modules/topic-templates/dto/create-template.dto.ts`: Added extraInstructors field
- `src/modules/topics/topics.service.ts`: Updated create(), update() to handle extraInstructors
- `src/modules/topic-templates/topic-templates.service.ts`: Updated create(), update(), cloneToPeriod(), cloneBulkTopics()
- `src/app.module.ts`: Registered DocumentsModule
- `prisma/schema.prisma`: Added extraInstructors Json field to Topic and TopicTemplate

**Template Setup**:
1. Create Word template with placeholders: `{studentName}`, `{topicTitleVn}`, etc.
2. For extra instructors loop: `{#extraInstructors}...{/extraInstructors}`
3. Save as `topic-registration.docx`
4. Place in `server/templates/documents/` directory
5. See `templates/documents/README.md` for complete placeholder list

**API Endpoints Added**:
- `GET /documents/registration/:id/topic-registration-form` - Download form
- `GET /documents/templates` - List available templates (Admin only)

### January 2026: Semester Archiving Feature ✨

**What Changed**:
1. **ARCHIVED Status Added**: Implemented complete semester archiving system
   - New `ARCHIVED` status in SemesterStatus enum
   - Archive endpoint: `POST /semesters/:id/archive` (Admin only)
   - Validation: Can only archive EXECUTION semesters with all theses COMPLETED
   - ARCHIVED is terminal state - cannot update, activate, or transition out
2. **Enhanced Validation Rules**:
   - EXECUTION → ARCHIVED transition added to valid transitions
   - `update()` blocks ARCHIVED semesters
   - `activate()` blocks ARCHIVED semesters
   - Archive validation ensures no incomplete theses

**Files Modified**:
- `prisma/schema.prisma`: Added ARCHIVED to SemesterStatus enum
- `semesters.service.ts`:
  - Updated `validTransitions` to include EXECUTION → ARCHIVED
  - Added `archive()` method (lines 480-520)
  - Updated `update()` to block ARCHIVED semesters
  - Updated `activate()` to block ARCHIVED semesters
- `semesters.controller.ts`: Added archive endpoint with Swagger docs
- `dto/transition-semester.dto.ts`: Added ARCHIVED to SemesterStatus enum

**Migration**:
- `20260117074802_add_archived_semester_status`

### January 2026: Semester Activation Rules & Enhanced Seed Data ✨

**What Changed**:
1. **Semester Activation Validation**: Added strict rules to prevent activating PLANNING semesters
   - Only REGISTRATION, REVIEW, or VERIFICATION semesters can be activated
   - Cannot activate non-REGISTRATION semester while a REGISTRATION semester is active
   - Prevents accidentally disrupting student enrollment
2. **Enhanced Seed Data**: Expanded seed data from 3 to 11 semesters
   - 6 historical EXECUTION semesters (HK231-HK243) for realistic testing
   - 1 recent EXECUTION semester (HK251) with completed thesis
   - 1 active REGISTRATION semester (HK252)
   - 3 future PLANNING semesters (HK253, HK261)
   - Dynamic date generation using relative timestamps

**Files Modified**:
- `semesters.service.ts`: Updated `activate()` method with Rules 2 & 3 (lines 424-478)
- `seed.ts`: Expanded to 11 semesters with helper function for date generation

### January 2026: Thesis Execution Module & Bug Fixes ✨

**What Changed**:
1. **New Models**: Added `Thesis` and `ThesisSubmission` to schema
2. **Semester Deadlines**: Added `phase1Deadline` and `phase2Deadline` to Semester model
3. **Auto-Creation**: Thesis automatically created when registration VERIFIED
4. **Deadline Persistence**: Fixed bug where semester service wasn't persisting deadline fields
5. **File Upload**: Implemented report upload with Multer (PDF/DOCX support)
6. **Repository Links**: Support for GitHub/GitLab repository submissions
7. **One Acceptance Per Semester Validation**: Added check to prevent students from having multiple accepted registrations in the same semester
8. **Seed Data Fix**: Updated seed data to comply with one-acceptance-per-semester rule
9. **Dynamic Semester Dates**: Updated seed.ts to use relative dates instead of hardcoded dates

**Files Modified**:
- `prisma/schema.prisma`: Added Thesis & ThesisSubmission models, enums
- `semesters.service.ts`: Added deadline field persistence (lines 63-68, 290-299)
- `verification.processor.ts`: Added auto-thesis creation hook (lines 207-218)
- `registrations.service.ts`: Added one-acceptance-per-semester validation in reviewApplication() (lines 222-240)
- `seed.ts`: Fixed duplicate accepted registrations, added dynamic dates for semesters

**Files Created**:
- `src/modules/thesis/thesis.module.ts`
- `src/modules/thesis/thesis.controller.ts`
- `src/modules/thesis/thesis.service.ts` (603 lines)
- `src/modules/thesis/dto/` (3 DTO files)
- `prisma/seed-thesis.ts` (data migration script)

**Migration Script**:
```bash
# Run this to create theses for existing VERIFIED registrations
npx ts-node prisma/seed-thesis.ts
```

### Previous Updates (2024)

**Admin Filtering**:
- `getAllRegistrations()` excludes PENDING_INSTRUCTOR_REVIEW and INSTRUCTOR_DENIED by default
- Admin only sees registrations that passed instructor review

**API Field Fixes**:
- Review endpoint uses `comment` field (not `notes`)

---

## Development Guidelines

### Problem-Solving Approach
- **NO TEMPORARY FIXES**: Always understand root cause before implementing solution
- Explain problem and proposed solution, then ask for confirmation
- Provide production-ready solutions following best practices
- Present multiple approaches with pros/cons when applicable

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
5. **Update seed.ts** if schema changed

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

### Testing Workflows

**Registration Flow**:
```bash
npm run db:reset
# 1. Student applies (PENDING_INSTRUCTOR_REVIEW)
# 2. Instructor reviews (INSTRUCTOR_ACCEPTED/DENIED)
# 3. Department verifies (VERIFIED/INVALID/NOT_ENROLLED)
# 4. Thesis auto-created (IN_PROGRESS) ✨
```

**Thesis Execution Flow** ✨:
```bash
npm run db:reset
# 1. Use verified registration (creates Thesis)
# 2. Student submits Phase 1 report (PHASE1_SUBMITTED)
# 3. Student submits Phase 2 report (PHASE2_SUBMITTED)
# 4. Admin marks complete (COMPLETED)
```

### Code Patterns

**Transaction Usage**:
```typescript
// Always use transactions when updating multiple tables
await this.prisma.$transaction([
  this.prisma.registration.update({...}),
  this.prisma.topic.update({...})
]);
```

**Error Handling**:
```typescript
// Use NestJS exceptions
throw new BadRequestException('Clear error message');
throw new NotFoundException(`Resource with ID ${id} not found`);
throw new ForbiddenException('Insufficient permissions');
```

**Guard Usage**:
```typescript
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.INSTRUCTOR)
async myMethod() { }
```

### Validation

**DTOs with class-validator**:
```typescript
export class CreateTopicDto {
  @IsString()
  @IsNotEmpty()
  titleVn: string;

  @IsOptional()
  @IsString()
  titleEn?: string;

  @IsInt()
  @Min(1)
  maxStudents: number;
}
```

---

## API Documentation

For complete API endpoint documentation, see [API_DOC.md](./API_DOC.md).

For database management and seeding, see [DATABASE_MANAGEMENT.md](./DATABASE_MANAGEMENT.md).

For demo data details, see [DEMO_DATA.md](./DEMO_DATA.md).

---

## Critical Notes

1. **Always update this file** when making architectural changes
2. **Period/Semester naming**: Use `periodRef` for Period relation, `semester` for legacy string field
3. **Thesis creation**: Happens automatically in verification processor
4. **File uploads**: Reports go to `uploads/thesis/` directory
5. **Status transitions**: Follow predefined flows, never skip states
6. **Transactions**: Required when updating related tables (registration + topic)
7. **WebSocket events**: Dispatch for real-time updates to clients
8. **Period activation**: Only REGISTRATION/REVIEW/VERIFICATION periods can be activated
9. **Period archiving**: Use `archive()` method - validates all theses are COMPLETED
10. **Extra instructors**: Clone operations must preserve extraInstructors field ✨
11. **Document templates**: Place `.docx` templates in `templates/documents/` directory ✨
12. **Template placeholders**: Use `{variableName}` syntax, see README for full list ✨

---

## Known Limitations & Future Enhancements

### 1. Bulk Thesis Operations
**Future Enhancement**: Admin tools to bulk-mark theses as completed when semester ends

### 2. Semester Statistics Dashboard
**Future Enhancement**: Real-time dashboard showing registration/thesis progress per semester

### 3. Archive Filtering in UI
**Future Enhancement**: Add frontend filter to hide/show archived semesters in semester list

---

*Last Updated: January 2026 - Semester Archiving Feature Implementation*
