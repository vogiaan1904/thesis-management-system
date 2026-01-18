# Server CLAUDE.md - Thesis Registration System Backend

> **CRITICAL**: Always update this file when making changes to the backend logic, architecture, or data models.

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
│   │   ├── semesters/         # Semester lifecycle management
│   │   ├── topics/            # Topic CRUD & templates
│   │   ├── registrations/     # Application & review flow
│   │   ├── verification/      # EDUSoft batch verification
│   │   └── thesis/            # ✨ NEW: Thesis execution module
│   ├── prisma/                # Prisma service (global)
│   └── common/                # Shared utilities, guards, decorators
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
  status             TopicStatus @default(ACTIVE)

  // Relations
  semesterId     String
  semester       Semester       @relation(fields: [semesterId], references: [id])
  instructorId   String
  instructor     User           @relation(fields: [instructorId], references: [id])
  templateId     String?
  template       TopicTemplate? @relation(fields: [templateId], references: [id])
  registrations  Registration[]
}

// Note: No department field - CSE-HCMIU specific system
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
2. **Semester deadlines**: Use `phase1Deadline` and `phase2Deadline` for thesis phases
3. **Thesis creation**: Happens automatically in verification processor
4. **File uploads**: Reports go to `uploads/thesis/` directory
5. **Status transitions**: Follow predefined flows, never skip states
6. **Transactions**: Required when updating related tables (registration + topic)
7. **WebSocket events**: Dispatch for real-time updates to clients
8. **Semester activation**: Only REGISTRATION/REVIEW/VERIFICATION semesters can be activated
9. **Semester archiving**: Use `archive()` method - validates all theses are COMPLETED ✨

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
