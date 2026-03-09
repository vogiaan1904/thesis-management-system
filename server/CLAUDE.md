# Server CLAUDE.md - Thesis Registration System Backend

> **CRITICAL: ALWAYS UPDATE THIS FILE WHEN MAKING CHANGES**
>
> Update this file when you: add/modify features, change database schema, update business logic, add modules/services/controllers, modify API endpoints, or change auth logic.

---

## Quick Reference

| Item | Details |
|------|---------|
| **Framework** | NestJS v10.3.0+ with TypeScript |
| **Database** | PostgreSQL with Prisma ORM |
| **Storage** | MinIO for files/signatures |
| **Auth** | JWT with role-based access (STUDENT/INSTRUCTOR/ADMIN) |
| **Queue** | Bull Queue for batch operations |

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Architecture](#architecture)
3. [Database Schema](#database-schema)
4. [API Endpoints](#api-endpoints)
5. [Business Logic](#business-logic)
6. [Development Guidelines](#development-guidelines)

---

## System Overview

A comprehensive CSE-HCMIU thesis management system with **two separate workflows**:

### Pre-Thesis Workflow (Student-Initiated)
```
Student browses topics → Applies → Instructor reviews → Admin verifies →
Student submits Phase 1/2 deliverables
```

### Thesis Workflow (Instructor-Initiated)
```
Instructor creates thesis → Assigns students → Admin verifies enrollment →
Students submit deliverables → Digital signatures → Completion
```

**Key Point**: Pre-thesis and Thesis are **completely independent workflows**. No automatic thesis creation from pre-thesis applications.

---

## Architecture

### Project Structure

```
server/
├── prisma/
│   ├── schema.prisma          # Database schema (source of truth)
│   ├── migrations/            # Database migrations
│   └── seed.ts                # Demo data seeding
├── src/
│   ├── modules/
│   │   ├── auth/                          # Authentication & authorization
│   │   ├── periods/                       # Period lifecycle management
│   │   ├── pre-thesis-topics/             # Pre-thesis topic CRUD
│   │   ├── pre-thesis-topic-templates/    # Topic templates
│   │   ├── pre-thesis-applications/       # Student applications & reviews
│   │   ├── thesis/                        # Thesis creation & execution
│   │   ├── thesis-enrollments/            # Thesis enrollment verification
│   │   ├── thesis-registration-forms/     # Digital signatures & DOCX forms
│   │   ├── course-enrollments/            # EDUSoft verification
│   │   ├── batch-requirements/            # Credit requirements
│   │   └── documents/                     # DOCX generation
│   ├── infra/
│   │   ├── prisma/            # Prisma service (global)
│   │   └── minio/             # MinIO storage service
│   └── common/                # Guards, decorators, utilities
└── templates/documents/       # DOCX templates
```

### Module Dependencies

```
AuthModule (global) → JwtStrategy, RolesGuard
PrismaModule (global) → PrismaService
MinioModule (global) → MinIO Client

# Pre-Thesis Workflow
PreThesisTopicsModule → Topic CRUD
PreThesisTopicTemplatesModule → Template management
PreThesisApplicationsModule → Applications, reviews, submissions

# Thesis Workflow
ThesisModule → Thesis creation, execution
ThesisEnrollmentsModule → Enrollment verification
ThesisRegistrationFormsModule → Signatures, form generation

# Shared
CourseEnrollmentsModule → EDUSoft verification for BOTH workflows (includes WebSocket gateway for batch-complete notifications)
BatchRequirementsModule → Credit requirements
PeriodsModule → Period lifecycle
```

---

## Database Schema

### Core Models

#### Period
```prisma
model Period {
  id                    String   @id @default(uuid())
  code                  String   @unique  // e.g., "HK22525"
  status                PeriodStatus  // PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION → ARCHIVED
  registrationStartDate DateTime
  registrationEndDate   DateTime
  phase1Deadline        DateTime?
  phase2Deadline        DateTime?
  isActive              Boolean  @default(false)
}
```

#### PreThesisTopic
```prisma
model PreThesisTopic {
  id              String   @id @default(uuid())
  topicCode       String   @unique
  title           String
  description     String?
  topicType       TopicType
  status          TopicStatus  // ACTIVE | INACTIVE | FULL
  maxStudents     Int
  currentStudents Int      @default(0)
  programTypes    String[] // ['CQ', 'CN', 'IU']
  instructorId    String
  periodId        String
  templateId      String?  // Optional template reference
}
```

#### PreThesisApplication
```prisma
model PreThesisApplication {
  id                String   @id @default(uuid())
  studentId         String
  topicId           String
  periodId          String
  status            PreThesisApplicationStatus
  motivationLetter  String?
  instructorComment String?
  adminComment      String?
  creditsClaimed    Int?
  creditsVerified   Int?
  reviewedBy        String?
  reviewedAt        DateTime?
  verifiedBy        String?
  verifiedAt        DateTime?
  submissions       PreThesisSubmission[]
}

enum PreThesisApplicationStatus {
  PENDING_INSTRUCTOR_REVIEW
  INSTRUCTOR_ACCEPTED
  INSTRUCTOR_DENIED
  VERIFIED
  INVALID_CREDITS
  NOT_ENROLLED_EDUSOFT
  ADMIN_REVOKED
  PENDING_CREDIT_UPDATE  // Found in EDUSoft but credits column was empty — admin must update manually
}
```

#### PreThesisSubmission
```prisma
model PreThesisSubmission {
  id            String   @id @default(uuid())
  applicationId String
  type          SubmissionType  // REPORT | REPOSITORY
  phase         Int             // 1 or 2
  fileName      String?
  filePath      String?
  fileSize      Int?
  mimeType      String?
  repositoryUrl String?
  repositoryName String?
  description   String?
  submittedAt   DateTime @default(now())
}
```

#### Thesis
```prisma
model Thesis {
  id               String   @id @default(uuid())
  periodId         String
  instructorId     String
  thesisTitle      String?
  goals            String?
  agreedRequirements String?
  status           ThesisStatus  // IN_PROGRESS | PHASE1_SUBMITTED | PHASE2_SUBMITTED | COMPLETED | DROPPED

  // Student 1 (required)
  student1Id       String
  student1UserId   String   // Display ID like ITCSIU22999
  student1Name     String
  student1PersonalEmail String?
  student1Phone    String?

  // Student 2 (optional)
  student2Id       String?
  student2UserId   String?
  student2Name     String?
  student2PersonalEmail String?
  student2Phone    String?

  extraInstructors Json?    // Co-advisors
  notes            String?
  submissions      ThesisSubmission[]
  enrollments      ThesisEnrollment[]
  registrationForm ThesisTopicRegistrationForm?
}
```

#### ThesisEnrollment
```prisma
model ThesisEnrollment {
  id              String   @id @default(uuid())
  studentId       String
  thesisId        String
  periodId        String
  status          ThesisEnrollmentStatus  // PENDING_VERIFICATION | VERIFIED | NOT_ENROLLED_EDUSOFT | INVALID_CREDITS | ADMIN_REVOKED | PENDING_CREDIT_UPDATE
  creditsVerified Int?
  adminComment    String?
  verifiedBy      String?
  verifiedAt      DateTime?
}
```

#### ThesisTopicRegistrationForm
```prisma
model ThesisTopicRegistrationForm {
  id                     String   @id @default(uuid())
  thesisId               String   @unique
  student1SignaturePath  String?
  student1SignedAt       DateTime?
  student2SignaturePath  String?
  student2SignedAt       DateTime?
  instructorSignaturePath String?
  instructorSignedAt     DateTime?
  allSigned              Boolean  @default(false)
}
```

---

## API Endpoints

### Pre-Thesis Applications

```typescript
// Student endpoints
GET    /pre-thesis-applications/my              // Student's own applications
POST   /pre-thesis-applications/apply           // Create application
DELETE /pre-thesis-applications/:id             // Withdraw application
GET    /pre-thesis-applications/:id/detail      // Application with submissions

// Submissions
POST   /pre-thesis-applications/:id/submissions           // Create submission
GET    /pre-thesis-applications/:id/submissions           // Get submissions
DELETE /pre-thesis-applications/:id/submissions/:subId    // Delete submission
GET    /pre-thesis-applications/files/:submissionId       // Download file

// Instructor endpoints
GET    /pre-thesis-applications/instructor/applications   // Applications for review
GET    /pre-thesis-applications/instructor/students       // Pre-thesis students (accepted/verified)
GET    /pre-thesis-applications/:id/instructor-detail     // Single application detail
POST   /pre-thesis-applications/review                    // Accept/deny application
       // Body: { applicationId, decision: 'ACCEPT' | 'REJECT', comment? }

// Admin endpoints
GET    /pre-thesis-applications                 // All applications (paginated)
POST   /pre-thesis-applications/:id/revoke      // Revoke application
DELETE /pre-thesis-applications/:id             // Delete application
```

### Thesis

```typescript
// Creation & management
POST   /thesis                     // Create thesis (instructor only)
GET    /thesis/:id                 // Get thesis by ID
GET    /thesis/student             // Student's thesis for current period
GET    /thesis/instructor/students // Instructor's thesis students
PATCH  /thesis/:id/info            // Update thesis info

// Submissions
POST   /thesis/:id/submissions     // Submit deliverable
GET    /thesis/:id/submissions     // Get submissions
DELETE /thesis/:id/submissions/:subId  // Delete submission
```

### Registration Forms (Signatures)

```typescript
GET    /thesis-registration-forms/:thesisId/status              // Signature status
POST   /thesis-registration-forms/:thesisId/student1-signature  // Upload student 1 signature
POST   /thesis-registration-forms/:thesisId/student2-signature  // Upload student 2 signature
POST   /thesis-registration-forms/:thesisId/instructor-signature // Upload instructor signature
DELETE /thesis-registration-forms/:thesisId/student1-signature  // Delete student 1 signature
DELETE /thesis-registration-forms/:thesisId/student2-signature  // Delete student 2 signature
DELETE /thesis-registration-forms/:thesisId/instructor-signature // Delete instructor signature
GET    /thesis-registration-forms/:thesisId/download/base       // Download unsigned form
GET    /thesis-registration-forms/:thesisId/download/signed     // Download signed form
```

### Thesis Enrollments

```typescript
GET    /thesis-enrollments                      // All enrollments (paginated, Admin only)
GET    /thesis-enrollments/period/:periodId     // Enrollments by period (Admin only)
GET    /thesis-enrollments/thesis/:thesisId     // Enrollments for thesis (Instructor/Admin)
POST   /thesis-enrollments/:id/verify           // Verify single enrollment (Admin only)
POST   /thesis-enrollments/verify-batch         // Batch verify from EDUSoft (Admin only)
```

### Course Enrollments (EDUSoft Verification)

```typescript
POST   /course-enrollments/pre-thesis/upload    // Upload Excel for PRE_THESIS verification
POST   /course-enrollments/thesis/upload        // Upload Excel for THESIS verification
GET    /course-enrollments/batches              // List verification batches
GET    /course-enrollments                      // List enrollments
POST   /course-enrollments/batches/:id/reprocess // Reprocess batch
PATCH  /course-enrollments/:id/credits          // Manually update credits & re-trigger verification (Admin only)
       // Body: { credits: number }
       // Returns: { courseEnrollment, summary: { updatedEnrollments, status } }
```

### Batch Requirements

```typescript
POST   /batch-requirements         // Create requirement
GET    /batch-requirements         // List all (with filters)
GET    /batch-requirements/:id     // Get single
GET    /batch-requirements/lookup  // Lookup by year/major
PUT    /batch-requirements/:id     // Update
DELETE /batch-requirements/:id     // Delete
```

### Periods

```typescript
POST   /periods                    // Create period
GET    /periods                    // List all
GET    /periods/:id                // Get single
PATCH  /periods/:id                // Update period
POST   /periods/:id/transition     // Transition status
POST   /periods/:id/activate       // Activate period
POST   /periods/:id/archive        // Archive period
```

---

## Business Logic

### Application Review Flow

```typescript
// When instructor accepts
await prisma.$transaction([
  // 1. Check no existing accepted application for period
  // 2. Update application status to INSTRUCTOR_ACCEPTED
  // 3. Increment topic currentStudents
  // 4. Mark topic FULL if slots exhausted
]);
```

### Credit Verification

```typescript
// Formula
minimumCredits = Math.ceil((totalRequiredCredits - thesisCourseCredits) × minimumPercentage)

// Example: 2019 IT batch
// totalRequiredCredits: 126, thesisCourseCredits: 10, minimumPercentage: 0.9
// minimumCredits = Math.ceil((126 - 10) × 0.9) = 105
```

### Optional Credits in EDUSoft Excel

`CourseEnrollment.credits` is nullable (`Int?`). The Excel upload now tolerates:
- **No Credits column at all** — all rows stored with `credits = null`
- **Partial credits** — rows with empty credit cell stored as `null`, others stored normally

When a student is found in EDUSoft but their `credits` is `null`:
- `PreThesisApplication` → status `PENDING_CREDIT_UPDATE`
- `ThesisEnrollment` → status `PENDING_CREDIT_UPDATE`

Admin then uses `PATCH /course-enrollments/:id/credits` to set the value. This automatically re-runs `CreditCheckerService.verifyStudentCredits()` and updates the linked record to `VERIFIED` or `INVALID_CREDITS`.

Re-uploading a complete Excel file also clears `PENDING_CREDIT_UPDATE` statuses for students whose credits now appear in the file.

### Signature Flow

```typescript
// allSigned calculation
Solo project: student1 + instructor
Team project: student1 + student2 + instructor

// Signature storage
MinIO bucket: thesis-registration-forms
Path: {thesisId}/signatures/{student1|student2|instructor}-signature.png
```

### Period Status Flow

```
PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION → ARCHIVED
```

- Only `REGISTRATION`/`REVIEW`/`VERIFICATION` can be activated
- `ARCHIVED` is terminal (cannot transition, update, or activate)
- Archive requires all theses to be `COMPLETED`

### Slot Management

- Accept → `currentStudents++`, check if FULL
- Revoke → `currentStudents--`, status back to ACTIVE
- Slots never go negative

---

## Development Guidelines

### Problem-Solving Approach

- **NO TEMPORARY FIXES**: Always understand root cause
- **Explain Then Confirm**: Describe solution, get approval, then implement
- Present options with pros/cons when applicable

### Pagination Pattern

```typescript
import { createPaginationMeta, getPaginationParams } from '../../common/utils/pagination.util';

async findAll(filterDto?: FilterDto) {
  const { skip, take } = getPaginationParams(filterDto);

  const [data, total] = await Promise.all([
    this.prisma.model.findMany({ where, skip, take, orderBy: { createdAt: 'desc' } }),
    this.prisma.model.count({ where }),
  ]);

  return {
    data,
    meta: createPaginationMeta(total, filterDto),
  };
}

// Response format
{
  data: T[],
  meta: { total, page, limit, totalPages }
}
```

### Error Handling

```typescript
throw new BadRequestException('Clear error message');
throw new NotFoundException(`Resource with ID ${id} not found`);
throw new ForbiddenException('Insufficient permissions');
```

### Guard Usage

```typescript
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
async myMethod() { }
```

### Database Commands

```bash
npm run db:reset          # Full reset (recommended for testing)
npx prisma migrate dev --name describe_change  # Create migration
npm run prisma:studio     # Open Prisma Studio
npm run prisma:generate   # Generate Prisma Client
```

### Before Making Changes

1. Read this CLAUDE.md
2. Check `prisma/schema.prisma` for database schema
3. Review related modules for patterns

### After Making Changes

1. **Update this CLAUDE.md**
2. Update API_DOC.md if endpoints changed
3. Run `npx tsc --noEmit` for type checking
4. Test with `npm run db:reset`

---

## Critical Notes

1. **Pre-thesis vs Thesis**: Completely independent workflows. No automatic thesis creation from pre-thesis
2. **Thesis Creation**: Instructor-initiated ONLY via `POST /thesis`
3. **Status Transitions**: Never skip states in defined flows
4. **File Storage**: All files in MinIO (enrollment Excel, signatures, reports)
5. **Signatures**: Thesis only (NOT pre-thesis). PNG format, max 2MB, stored in MinIO
6. **Period vs Semester**: Use `periodRef` for Period relation
7. **Student IDs**: Use `student1UserId`/`student2UserId` for display, `student1Id`/`student2Id` for database UUIDs
8. **Pagination**: Always use `getPaginationParams()` and `createPaginationMeta()` from `common/utils/pagination.util.ts`
9. **Verification**: CourseEnrollmentsModule handles BOTH pre-thesis and thesis verification
10. **MinIO Config**: Ensure `MINIO_SECRET_KEY=minioadmin123` matches docker-compose.dev.yml
11. **Optional Credits**: `CourseEnrollment.credits` is nullable. Missing credits → `PENDING_CREDIT_UPDATE` status. Admin uses `PATCH /course-enrollments/:id/credits` to fix, which re-triggers verification automatically

---

## Supported Majors (from student ID)

| Code | Major |
|------|-------|
| ITIT | Information Technology |
| ITCS | Computer Science |
| ITDS | Data Science |
| ITCE | Computer Engineering |
| ITNE | Network Engineering |

---

**System Status**: Production-ready
**Last Updated**: March 9, 2026

_For complete API documentation, see API_DOC.md_
