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

A comprehensive CSE-HCMIU specific thesis registration management system with three main phases:

1. **Registration Phase**: Students apply for topics with thesis project details, instructors review applications
2. **Verification Phase**: Admin verifies against EDUSoft enrollment data using batch-specific credit requirements
3. **Execution Phase**: Students submit thesis deliverables (preliminary & final reports)

**System Scope**: CSE-HCMIU specific system for CSE majors only (IT, CS, DS, CE, NE)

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
│   │   ├── auth/              # Authentication & authorization
│   │   ├── periods/           # Period lifecycle management
│   │   ├── topics/            # Topic CRUD & templates
│   │   ├── topic-templates/   # Topic template management
│   │   ├── registrations/     # Application & review flow
│   │   ├── registration-forms/# ✨ Digital signature & DOCX form generation
│   │   ├── verification/      # EDUSoft batch verification
│   │   ├── batch-requirements/# ✨ Credit requirement management per batch/major/program
│   │   ├── thesis/            # Thesis execution module
│   │   ├── documents/         # DOCX document generation
│   │   ├── notifications/     # Email notifications
│   │   └── reports/           # Reporting & analytics
│   ├── infra/
│   │   ├── prisma/            # Prisma service (global)
│   │   └── minio/             # MinIO object storage service
│   └── common/                # Shared utilities, guards, decorators
├── templates/                 # Document templates directory
│   └── documents/             # DOCX templates for form generation
└── uploads/                   # File storage (transcripts, reports)
```

### Module Dependencies

```
AuthModule (global) → JwtStrategy, RolesGuard
PrismaModule (global) → PrismaService
MinioModule (global) → MinIO Client for object storage
SemestersModule → Semester lifecycle (PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION → ARCHIVED)
TopicsModule → Topic templates & semester instances
RegistrationsModule → Student applications & instructor reviews
RegistrationFormsModule → ✨ Digital signatures & signed DOCX form generation
VerificationModule → Excel upload & batch verification
BatchRequirementsModule → ✨ Credit requirement configuration per batch/major/program
ThesisModule → Auto-creation & submission management
DocumentsModule → DOCX generation from templates
```

---

## Database Schema

### Core Models Overview

#### User

- **Purpose**: Students and instructors with role-based access
- **Key Fields**: `userId` (Student/Instructor ID), `role`, `major`, `program`
- **Relations**: `registrations[]`, `topics[]`, `topicTemplates[]`

#### Semester

- **Purpose**: Academic periods with lifecycle management
- **Status Flow**: `PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION → ARCHIVED`
- **Key Fields**: `code` (HK251), `status`, `registrationStartDate`, `phase1Deadline`, `phase2Deadline`
- **Rules**: Only one active semester, ARCHIVED is terminal state

#### Topic

- **Purpose**: Thesis topics with slot management
- **Key Fields**: `topicCode`, `titleVn`, `maxStudents`, `currentStudents`, `extraInstructors`
- **Status**: `ACTIVE | INACTIVE | FULL`
- **Relations**: `registrations[]`, `template`, `instructor`

#### Registration

- **Purpose**: Student applications with thesis project details
- **Status Flow**:

```
PENDING_INSTRUCTOR_REVIEW → INSTRUCTOR_ACCEPTED → VERIFIED (creates Thesis)
                         → INSTRUCTOR_DENIED
                         → INVALID_CREDITS | NOT_ENROLLED_EDUSOFT | ADMIN_REVOKED
```

- **Key Fields**: `thesisTitle`, `thesisGoals`, `thesisRequirements`, `teamMember2Id`, `creditsClaimed`, `creditsVerified`
- **Business Rule**: One accepted registration per student per semester

#### BatchCreditRequirement ✨

- **Purpose**: Store credit requirements for different student batches, majors, and programs
- **Key Fields**: `batchYear`, `major`, `program`, `totalRequiredCredits`, `thesisCourseCredits`, `minimumPercentage`
- **Unique Constraint**: `(batchYear, major, program)` - one requirement per batch/major/program combination
- **Wildcard Support**: Use `program = '*'` for requirements that apply to all programs in a major
- **Credit Formula**: `minimumCredits = (totalRequiredCredits - thesisCourseCredits) × minimumPercentage`

#### Thesis

- **Purpose**: Thesis execution tracking
- **Status Flow**: `IN_PROGRESS → PHASE1_SUBMITTED → PHASE2_SUBMITTED → COMPLETED`
- **Auto-Creation**: Created when registration becomes VERIFIED
- **Key Fields**: `thesisTitle`, `goals`, `agreedRequirements`, `teamMemberId`

#### ThesisSubmission

- **Purpose**: Report files and repository links
- **Types**: `REPORT` (file upload) or `REPOSITORY` (GitHub/GitLab link)
- **Phases**: 1 (preliminary) or 2 (final)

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

### 3. Registrations Module

**Purpose**: Handle student applications with thesis project details

**Key Features**:

- Students apply with specific thesis project (not just motivation)
- Instructor reviews actual project details when accepting
- One accepted registration per student per semester
- Auto-thesis creation on verification

**Critical Review Flow**:

```typescript
// When instructor accepts
await prisma.$transaction([
  // 1. Check no existing accepted registration for semester
  // 2. Update registration status to INSTRUCTOR_ACCEPTED
  // 3. Increment topic slot count
  // 4. Mark topic FULL if slots exhausted
]);
```

**Required Application Fields**:

- `thesisTitle` (specific project title)
- `thesisGoals` (project objectives)
- `thesisRequirements` (optional agreed deliverables)
- `teamMember2Id/Name` (optional for group projects)

### 4. Verification Module

**Purpose**: Batch verify registrations against EDUSoft enrollment data

**Storage Architecture**:

- Excel files uploaded to MinIO bucket: `verification-files`
- Path structure: `{periodCode}/{timestamp}_{originalFilename}.xlsx`
- Files processed asynchronously by Bull Queue
- Supports reprocessing from stored MinIO files

**Verification Flow**:

```typescript
// Step 1: Upload Excel to MinIO
await minioService.uploadFile(BUCKETS.VERIFICATION_FILES, objectName, fileBuffer);

// Step 2: Queue processing job
await verificationQueue.add('verify-excel', { batchId, filePath: objectName });

// Step 3: Processor downloads from MinIO and parses
const fileBuffer = await minioService.downloadFile(BUCKETS.VERIFICATION_FILES, filePath);
const workbook = XLSX.read(fileBuffer, { type: 'buffer' });

// Step 4: Verify each registration
for (const registration of INSTRUCTOR_ACCEPTED) {
  const edusoftRecord = findStudentInExcel(registration.student.userId);

  if (!edusoftRecord) {
    status = NOT_ENROLLED_EDUSOFT;
  } else {
    // Use CreditCheckerService to validate against batch requirements
    const validation = await creditChecker.verifyStudentCredits(
      registration.student.userId,
      edusoftRecord.credits,
    );

    if (validation.success) {
      status = VERIFIED; // Triggers thesis creation!
    } else {
      status = INVALID_CREDITS;
    }
  }
}
```

**Key Features**:

- Memory-based file upload (no disk storage in source code)
- MinIO object storage for persistence
- Reprocessing capability via stored files
- Async processing with Bull Queue
- Metadata tracking (uploader, period, original filename)

**Auto-Thesis Creation**: When status becomes VERIFIED, automatically creates Thesis with project details from registration.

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

### 8. Registration Forms Module ✨

**Purpose**: Manage digital signatures and generate signed topic registration forms

**Key Features**:

- Digital signature upload (PNG from canvas, max 2MB)
- Signature storage in MinIO object storage
- On-demand DOCX generation with/without signatures
- Separate student and instructor signature workflows
- Signature deletion for re-signing capability

**Storage Architecture**:

- Signatures stored in MinIO bucket: `registration-forms`
- Path structure: `{registrationId}/signatures/{student|instructor}-signature.png`
- Metadata includes: signature type, signer ID, timestamp
- Database tracks signature paths and signing timestamps

**API Endpoints**:

```typescript
POST   /registration-forms/:id/student-signature     // Upload student signature (Student only)
POST   /registration-forms/:id/instructor-signature  // Upload instructor signature (Instructor only)
GET    /registration-forms/:id/status                // Check signature status (All roles)
GET    /registration-forms/:id/download/base         // Download form without signatures (All roles)
GET    /registration-forms/:id/download/signed       // Download form with signatures (All roles)
DELETE /registration-forms/:id/student-signature     // Delete student signature (Student only)
DELETE /registration-forms/:id/instructor-signature  // Delete instructor signature (Instructor only)
```

**Signature Flow**:

```typescript
1. Registration status must be INSTRUCTOR_ACCEPTED or VERIFIED
2. Student uploads PNG signature → Stored in MinIO
3. Instructor uploads PNG signature → Stored in MinIO
4. On download, system generates DOCX with embedded signatures
5. Filename suffix indicates signature state: unsigned, signed_student, signed_instructor, signed_both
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

- Students: Can sign/delete own signatures only
- Instructors: Can sign/delete signatures for topics they own
- Admin: Can view/download all forms (cannot sign)

**Database Model (RegistrationForm)**:

```typescript
{
  registrationId: string (unique, 1:1 with Registration)
  studentSignaturePath: string? (MinIO object path)
  studentSignedAt: DateTime?
  instructorSignaturePath: string? (MinIO object path)
  instructorSignedAt: DateTime?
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
2. **Thesis Creation**: Automatic in verification processor after credit validation, idempotent
3. **Status Transitions**: Never skip states in defined flows
4. **File Storage**: All files in MinIO (no `/uploads` directory); verification Excel, signatures, reports all stored in respective buckets ✨
5. **Template Cloning**: Must preserve extraInstructors field
6. **Archive Validation**: All theses COMPLETED before semester archiving
7. **One Acceptance Rule**: Enforced during instructor review process
8. **Credit Requirements**: Must exist before verification, use wildcard ('\*') for uniform programs ✨
9. **Student ID Parsing**: Supports new majors CE (ITICE) and NE (ITINE) ✨
10. **Credit Formula**: `(totalRequiredCredits - thesisCourseCredits) × minimumPercentage` ✨
11. **MinIO Configuration**: Ensure `MINIO_SECRET_KEY=minioadmin123` matches docker-compose.dev.yml ✨
12. **Signature Storage**: PNG only, max 2MB, stored in MinIO with metadata ✨
13. **Form Generation**: DOCX generated on-demand with signatures embedded, not pre-cached ✨
14. **Verification Files**: Excel uploaded to MinIO `verification-files` bucket; reprocessable from storage ✨
15. **Memory Upload**: Controller uses memory storage; files go directly to MinIO without filesystem writes ✨

---

_For complete API documentation, see API_DOC.md_
