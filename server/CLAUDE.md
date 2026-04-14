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
PreThesis auto-created → Student submits deliverables (optional)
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
│   │   ├── pre-thesis/                    # Pre-thesis work & submissions
│   │   ├── thesis/                        # Thesis creation, execution & enrollment verification
│   │   ├── thesis-registration-forms/     # Digital signatures & DOCX forms
│   │   ├── course-enrollments/            # EDUSoft verification
│   │   ├── batch-requirements/            # Credit requirements
│   │   ├── domains/                       # Research domain catalog (admin-managed)
│   │   ├── instructors/                   # Instructor profile & pre-registration
│   │   ├── thesis-reviewers/              # Reviewer assignment (single + bulk) & suggestions
│   │   ├── thesis-grades/                 # Grading (HD/PB/UV) & grade calculation; council criteria-based grading (7 criteria)
│   │   ├── defense-councils/              # Defense council management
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
EventEmitterModule (global) → EventEmitter2 (injectable everywhere)

# Pre-Thesis Workflow
PreThesisTopicsModule → Topic CRUD
PreThesisTopicTemplatesModule → Template management
PreThesisApplicationsModule → Applications, reviews
PreThesisModule → Pre-thesis work tracking, deliverable submissions

# Thesis Workflow
ThesisModule → Thesis creation, execution, admin enrollment verification
ThesisRegistrationFormsModule → Signatures, form generation

# Grading & Defense Workflow
DomainsModule → Research domain catalog CRUD
InstructorsModule → Instructor pre-registration, profile, directory
ThesisReviewersModule → Reviewer assignment (single + bulk), suggestions (single + bulk), workload
ThesisGradesModule → HD/PB/UV grading, Phase 1/2 auto-calculation
DefenseCouncilsModule → Council creation, thesis assignment

# Shared
CourseEnrollmentsModule → EDUSoft verification for BOTH workflows (includes WebSocket gateway for batch-complete notifications)
BatchRequirementsModule → Credit requirements
PeriodsModule → Period lifecycle + PeriodScheduler (daily cron auto-transition)
NotificationsModule → Persistent notifications (DB + Socket.io + Email)
```

### Notification System Architecture

```
Service method → this.eventEmitter.emit(EVENT_NAME, payload)
                    ↓
              NotificationListener (@OnEvent handlers)
                    ↓
              NotificationsService.createAndSend()
              ├── Prisma: persist Notification to DB
              ├── NotificationsGateway: Socket.io push to /notifications namespace
              └── Email: only for HIGH priority events
```

**Key files**:
| File | Purpose |
|------|---------|
| `modules/notifications/notification-events.ts` | Event name constants + typed payload interfaces |
| `modules/notifications/notification.listener.ts` | `@OnEvent()` handlers → calls `createAndSend()` |
| `modules/notifications/notifications.gateway.ts` | JWT-authenticated Socket.io gateway (`/notifications` namespace) |
| `modules/notifications/notifications.controller.ts` | REST API for notification list, unread count, mark-as-read |
| `modules/notifications/notifications.service.ts` | `createAndSend()`, `getUserNotifications()`, `getUnreadCount()`, `markAsRead()`, `markAllAsRead()`, `notifyPeriodTransition()` |

---

## Database Schema

### Core Models

#### Period
```prisma
model Period {
  id                    String   @id @default(uuid())
  code                  String   @unique  // e.g., "HK12526" — auto-generated from academicYear + semester
  name                  String   // "Semester 1" — auto-generated
  academicYear          String   // "2025-2026"
  semester              Int?     // 1 or 2 (nullable for legacy periods)
  status                PeriodStatus  // PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION → ARCHIVED
  registrationStartDate DateTime
  registrationEndDate   DateTime
  submissionDeadline    DateTime?
  isActive              Boolean  @default(false)
  autoTransition        Boolean  @default(true)  // Cron auto-transitions when phase dates expire
}
```

**Period creation**: `code` and `name` are auto-generated from `academicYear` + `semester`. The frontend sends only `semester` (1 or 2) and `academicYear` (e.g., "2025-2026"). The backend generates `code` = `HK{semester}{y1last2}{y2last2}` and `name` = `Semester {1|2}`. After creation, `semester` and `academicYear` are immutable (excluded from `UpdatePeriodDto`).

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

#### PreThesis
```prisma
model PreThesis {
  id            String   @id @default(uuid())
  periodId      String
  studentId     String
  topicId       String
  applicationId String
  status        PreThesisStatus  // IN_PROGRESS
  submissions   PreThesisSubmission[]
  @@unique([periodId, studentId])
}

enum PreThesisStatus {
  IN_PROGRESS
}
```

**Auto-creation**: `PreThesis` is created automatically when a `PreThesisApplication` reaches `VERIFIED` status during EDUSoft verification (in `CourseEnrollmentsService`). Not created manually.

#### PreThesisSubmission
```prisma
model PreThesisSubmission {
  id            String   @id @default(uuid())
  preThesisId   String
  type          SubmissionType  // REPORT | REPOSITORY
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
  status           ThesisStatus  // IN_PROGRESS | SUBMITTED | PHASE1_GRADING | ELIGIBLE_FOR_DEFENSE | NOT_ELIGIBLE | DEFENSE_SCHEDULED | COMPLETED | FAILED | DROPPED
  finalGrade       Float?        // Final average of all grade columns (0-100)

  // Student (required)
  studentId        String
  studentUserId    String   // Display ID like ITCSIU22999
  studentName      String
  studentPersonalEmail String?
  studentPhone     String?

  extraInstructors Json?    // Co-advisors
  notes            String?

  // Enrollment verification (admin-owned)
  enrollmentStatus        ThesisEnrollmentStatus @default(PENDING_VERIFICATION)
  // PENDING_VERIFICATION | VERIFIED | NOT_ENROLLED_EDUSOFT | INVALID_CREDITS | ADMIN_REVOKED | PENDING_CREDIT_UPDATE
  enrollmentAdminComment  String?
  enrollmentVerifiedBy    String?
  enrollmentVerifiedAt    DateTime?
  creditsVerified         Int?

  submissions      ThesisSubmission[]
  registrationForm ThesisTopicRegistrationForm?
}
```

> **Note**: The `ThesisEnrollment` model was removed. Since each thesis has exactly one student, the 5 verification fields now live directly on `Thesis` (`enrollmentStatus`, `enrollmentAdminComment`, `enrollmentVerifiedBy`, `enrollmentVerifiedAt`, `creditsVerified`). Admin verify/revoke actions are exposed on `/thesis/admin/*` routes.

#### ThesisTopicRegistrationForm
```prisma
model ThesisTopicRegistrationForm {
  id                     String   @id @default(uuid())
  thesisId               String   @unique
  studentSignaturePath   String?
  studentSignedAt        DateTime?
  instructorSignaturePath String?
  instructorSignedAt     DateTime?
  allSigned              Boolean  @default(false)
}
```

#### Domain Junction Tables

Topics, templates, and theses have explicit many-to-many domain relationships via junction tables:

```prisma
model PreThesisTopicTemplateDomain { templateId + domainId (composite PK) }
model PreThesisTopicDomain         { topicId + domainId (composite PK) }
model ThesisDomain                 { thesisId + domainId (composite PK) }
```

- **Templates & Topics**: `domainIds?: string[]` in create/update DTOs. Validated against active domains.
- **Thesis**: If `domainIds` omitted on creation, auto-populated from instructor's domains (`InstructorDomain`).
- **Clone operations**: Template→Topic and Topic→Topic cloning copies domains automatically.
- **Algorithm usage**: Reviewer suggestions and council generation use thesis domains (with fallback to supervisor domains if thesis has none).

#### Notification
```prisma
model Notification {
  id         String               @id @default(uuid())
  userId     String
  user       User                 @relation("UserNotifications", fields: [userId], references: [id], onDelete: Cascade)
  type       NotificationType
  priority   NotificationPriority @default(MEDIUM)
  title      String
  message    String               @db.Text
  isRead     Boolean              @default(false)
  readAt     DateTime?
  entityId   String?              // ID of the related entity (e.g., applicationId, thesisId)
  entityType String?              // "application" | "thesis" | "period" etc.
  metadata   Json?
  createdAt  DateTime             @default(now())

  @@index([userId, isRead])
  @@index([userId, createdAt])
  @@map("notifications")
}

enum NotificationPriority {
  HIGH    // Always email + socket
  MEDIUM  // Socket only
  LOW     // Socket only
}

enum NotificationType {
  NEW_APPLICATION
  APPLICATION_ACCEPTED
  APPLICATION_DENIED
  APPLICATION_REVOKED
  VERIFICATION_VERIFIED
  VERIFICATION_INVALID_CREDITS
  VERIFICATION_NOT_ENROLLED
  VERIFICATION_PENDING_CREDIT
  THESIS_CREATED
  THESIS_COMPLETED
  DELIVERABLE_SUBMITTED
  SIGNATURE_UPLOADED
  ALL_SIGNATURES_COMPLETE
  SIGNATURE_DELETED
  PERIOD_REGISTRATION_OPEN
  PERIOD_REVIEW_STARTED
  PERIOD_VERIFICATION_STARTED
  PERIOD_EXECUTION_STARTED
  AUTO_TRANSITION_BLOCKED
  BATCH_PROCESSING_COMPLETE
  DISCREPANCY_DETECTED
  ENROLLMENT_REVOKED
  MANUAL_CREDIT_UPDATE
  APPLICATION_WITHDRAWN
  THESIS_INFO_UPDATED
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

// Instructor endpoints
GET    /pre-thesis-applications/instructor/applications   // Applications for review
       // Query: periodId, status, search, page, limit, sortBy, sortOrder
GET    /pre-thesis-applications/:id/instructor-detail     // Single application detail
POST   /pre-thesis-applications/review                    // Accept/deny application
       // Body: { applicationId, decision: 'ACCEPT' | 'REJECT', comment? }
POST   /pre-thesis-applications/bulk-review               // Bulk accept/deny (Instructor only)
       // Body: { applicationIds: string[], decision: 'ACCEPT' | 'REJECT', comment? }
       // Returns: { succeeded: string[], failed: { id, reason }[] }

// Admin endpoints
GET    /pre-thesis-applications                 // All applications (paginated, sortable, searchable)
       // Query: periodId, status, search, page, limit, sortBy, sortOrder
GET    /pre-thesis-applications/export          // Export CSV (Admin only)
       // Query: periodId, status?
POST   /pre-thesis-applications/:id/revoke      // Revoke application
DELETE /pre-thesis-applications/:id             // Delete application
```

### Pre-Thesis (Work & Submissions)

```typescript
// Student endpoints
GET    /pre-thesis/my                          // Student's pre-thesis for current period
       // Query: periodId?
GET    /pre-thesis/:id                         // Get pre-thesis by ID

// Submissions
POST   /pre-thesis/:id/submissions             // Submit deliverable (file or repo)
GET    /pre-thesis/:id/submissions             // Get submissions
DELETE /pre-thesis/:id/submissions/:subId      // Delete submission
GET    /pre-thesis/files/:submissionId         // Download file

// Instructor endpoints
GET    /pre-thesis/instructor/students         // Pre-theses for instructor's students
       // Query: periodId?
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

// Admin endpoints
GET    /thesis/admin/all                // Get all theses (paginated, sortable, searchable)
       // Query: periodId, status, instructorId, reviewerId, search, page, limit, sortBy, sortOrder
POST   /thesis/admin/bulk-submitted     // Bulk mark theses as submitted (Admin only)
       // Body: { thesisIds: string[] }
       // Returns: { succeeded: string[], failed: { id: string, reason: string }[] }
POST   /thesis/admin/:id/complete       // Mark thesis as completed (Admin only)
POST   /thesis/admin/:id/submitted      // Mark single thesis as submitted (Admin only)
POST   /thesis/instructor/:id/drop      // Mark thesis as dropped (Supervisor only)
GET    /thesis/admin/stats              // Thesis stats for a period (all statuses)
       // Query: semesterId → { total, inProgress, submitted, phase1Grading, eligibleForDefense, notEligible, defenseScheduled, completed, failed, dropped }

// Admin enrollment verification (replaces legacy /thesis-enrollments endpoints)
GET    /thesis/admin/enrollment-stats                // Enrollment verification stats for a period
       // Query: periodId → { pendingVerification, verified, notEnrolled, invalidCredits, revoked, pendingCreditUpdate }
POST   /thesis/admin/:id/verify-enrollment           // Verify/override a single thesis enrollment
       // Body: { status: ThesisEnrollmentStatus, adminComment?, creditsVerified? }
POST   /thesis/admin/:id/revoke-enrollment           // Revoke a single thesis enrollment
       // Body: { comment?: string }
POST   /thesis/admin/bulk-revoke-enrollment          // Bulk revoke thesis enrollments
       // Body: { thesisIds: string[], comment?: string }
```

### Registration Forms (Signatures)

```typescript
GET    /thesis-registration-forms/:thesisId/status              // Signature status
POST   /thesis-registration-forms/:thesisId/student-signature     // Upload student signature
POST   /thesis-registration-forms/:thesisId/instructor-signature // Upload instructor signature
DELETE /thesis-registration-forms/:thesisId/student-signature    // Delete student signature
DELETE /thesis-registration-forms/:thesisId/instructor-signature // Delete instructor signature
GET    /thesis-registration-forms/:thesisId/download/base       // Download unsigned form
GET    /thesis-registration-forms/:thesisId/download/signed     // Download signed form
```

### Instructor Saved Signature

```typescript
POST   /instructors/saved-signature   // Upload saved default signature (PNG, multipart, Instructor only)
GET    /instructors/saved-signature   // Get saved signature as PNG image (Instructor only, 404 if none)
DELETE /instructors/saved-signature   // Delete saved signature (Instructor only)
```

Stored in MinIO: `instructors/{userId}/saved-signature.png`. Allows instructors to reuse a signature across multiple theses without redrawing.

### Course Enrollments (EDUSoft Verification)

```typescript
POST   /course-enrollments/pre-thesis/upload    // Upload Excel for PRE_THESIS verification
POST   /course-enrollments/thesis/upload        // Upload Excel for THESIS verification
GET    /course-enrollments/batches              // List verification batches
GET    /course-enrollments/export               // Export CSV (Admin only)
       // Query: periodId, courseType, batchId?
GET    /course-enrollments                      // List enrollments (sortable)
       // Query: periodId, courseType, batchId, page, limit, sortBy, sortOrder, creditsFilter (ALL|NO_CREDITS|HAS_CREDITS)
DELETE /course-enrollments/bulk                 // Bulk delete enrollments (Admin only)
       // Body: { ids: string[] }
PATCH  /course-enrollments/bulk-credits         // Bulk update credits (Admin only)
       // Body: { ids: string[], credits: number }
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
GET    /periods/current            // Get the active period — returns Period + aggregated `stats`
                                   //   { topics: { total, active, full },
                                   //     applications: { total, pending, verified },
                                   //     thesisEnrollments: { total, verified, pending },
                                   //     theses: { total, inProgress, completed } }
GET    /periods/:id                // Get single
GET    /periods/:id/stats          // Full period stats breakdown (admin)
PATCH  /periods/:id                // Update period
POST   /periods/:id/transition     // Transition status
POST   /periods/:id/activate       // Activate period
POST   /periods/:id/archive        // Archive period
```

### Notifications

```typescript
GET    /notifications                      // List notifications (paginated) — JWT required
GET    /notifications/unread-count         // Get unread count — JWT required
PATCH  /notifications/:id/read             // Mark single notification as read — JWT required
PATCH  /notifications/read-all             // Mark all notifications as read — JWT required
```

**Socket.io** (namespace `/notifications`, JWT in handshake auth):
- Server → Client events: `notification` (new notification object), `unread-count` (number)
- Client connects with `{ auth: { token: "Bearer <jwt>" } }`

### Verification Discrepancies

```typescript
GET    /verification-discrepancies              // All discrepancies (paginated, sortable)
       // Query: periodId, courseType, status, discrepancyType, search, page, limit, sortBy, sortOrder
GET    /verification-discrepancies/statistics   // Stats for a period
       // Query: periodId
GET    /verification-discrepancies/export       // Export CSV (Admin only)
       // Query: periodId, courseType?, status?
POST   /verification-discrepancies/bulk-resolve // Bulk resolve (Admin only)
       // Body: { ids: string[], resolution: string }
POST   /verification-discrepancies/bulk-ignore  // Bulk ignore (Admin only)
       // Body: { ids: string[] }
POST   /verification-discrepancies/bulk-action  // Bulk action with specific action type (Admin only)
       // Body: { ids: string[], action: DiscrepancyAction, resolution?: string }
PUT    /verification-discrepancies/:id/resolve  // Resolve single (now supports action)
       // Body: { resolution: string, action?: DiscrepancyAction }
PUT    /verification-discrepancies/:id/add-note // Add note (for AWAITING_STUDENT action)
       // Body: { note: string }
POST   /verification-discrepancies/:id/ignore   // Ignore single
```

### Defense Council Suggestions

```typescript
GET    /defense-councils/suggestions    // Suggest council members ranked by domain coverage + workload (Admin only)
       // Query: periodId → CouncilMemberSuggestion[]
       // Each suggestion: { id, userId, fullName, email, academicTitle, domains[], domainCoverageCount, currentCouncilCount, score }
```

### Thesis Grades

```typescript
POST   /thesis-grades/supervisor        // Submit supervisor (HD) grade (Instructor only)
POST   /thesis-grades/reviewer          // Submit reviewer (PB) grade (Instructor only)
       // Body for supervisor/reviewer: { thesisId, score: 0-100, comment? }
POST   /thesis-grades/council           // Submit council grade with 7 criteria (Instructor only)
       // Body: { thesisId, criteria: { criterionIndex: 1-7, score: number }[], comment? }
       // Total score auto-computed from criteria. Each score validated against maxScore.
GET    /thesis-grades/council-criteria   // Get 7 council grading criteria definitions (Instructor only)
       // Returns: { index, maxScore, description }[]
GET    /thesis-grades/my-pending        // Theses pending grading for current instructor
       // Query: periodId? → { asSupervisor[], asReviewer[], asCouncilMember[] }
       // Council grades include criteria breakdown in existingGrade.criteria[]
GET    /thesis-grades/thesis/:thesisId  // Get all grades for a thesis (includes criteria for council grades)
GET    /thesis-grades/period-summary    // Grade summary for all theses in period (Admin only)
       // Query: periodId
```

**Council Grading Criteria** (7 criteria, total = 100, hardcoded in `council-criteria.constants.ts`):
| # | Max | Criteria |
|---|-----|----------|
| 1 | 15 | Research problem understanding & literature review |
| 2 | 10 | Problem formulation & realistic constraints |
| 3 | 20 | Methods, tools & instrumentation |
| 4 | 20 | Results meet/exceed objectives |
| 5 | 10 | Evaluation of validity/reliability |
| 6 | 10 | Significance & applicability |
| 7 | 15 | Oral presentation & defense |

**DB model**: `CouncilGradeCriteria` stores per-criterion scores linked to `ThesisGrade` via `thesisGradeId`. Only populated for `COUNCIL` grade type.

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

`CourseEnrollment.credits` is nullable (`Int?`) with a `@@unique([periodId, courseType, studentId])` constraint. The Excel upload supports a **two-stage workflow**:

1. **Initial enrollment list** — Student ID + Full Name only (no credits column). Creates records with `credits = null`.
2. **Credits update** — Upload a second file with Student ID, Full Name, and Credits. Updates credits via smart upsert (preserves manually-set credits).

**Column header support** (English and Vietnamese):
- Student ID: `Student ID` / `MSSV` / `Mã Số Sinh Viên`
- Full Name: `Full Name` / `HoTen` / `Ho Ten` / `Họ Tên`
- Credits: `Credits` / `SoTCTL` / `So TCTL` / `Số Tín Chỉ` / `Tín Chỉ`

**Smart upsert behavior**: Re-uploading does NOT delete existing records. It upserts by `(periodId, courseType, studentId)`:
- New students → created
- Existing students → `studentName` and `batchId` updated; `credits` only updated if the new file provides a non-null value (manually-set credits are preserved)

When a student is found in EDUSoft but their `credits` is `null`:
- `PreThesisApplication` → status `PENDING_CREDIT_UPDATE`
- `Thesis.enrollmentStatus` → `PENDING_CREDIT_UPDATE`

Admin then uses `PATCH /course-enrollments/:id/credits` to set the value. This automatically re-runs `CreditCheckerService.verifyStudentCredits()` and updates the linked record to `VERIFIED` or `INVALID_CREDITS`.

Re-uploading a complete Excel file also clears `PENDING_CREDIT_UPDATE` statuses for students whose credits now appear in the file.

### Signature Flow

```typescript
// allSigned calculation
student + instructor (allSigned when both present)

// Signature storage
MinIO bucket: thesis-registration-forms
Path: {thesisId}/signatures/{student|instructor}-signature.png
```

### Event-Driven Notifications

Services emit events via `EventEmitter2` after business logic succeeds. `NotificationListener` handles all events:

| Service | Method | Event emitted | Recipients |
|---------|--------|---------------|------------|
| `pre-thesis-applications` | `applyForTopic()` | `APPLICATION_SUBMITTED` | Instructor |
| `pre-thesis-applications` | `reviewApplication()` | `APPLICATION_REVIEWED` | Student |
| `pre-thesis-applications` | `withdrawApplication()` | `APPLICATION_WITHDRAWN` | Instructor (if pending) |
| `pre-thesis-applications` | `revokeApplication()` | `APPLICATION_REVOKED` | Student (HIGH) + Instructor |
| `pre-thesis` | `createSubmission()` | `DELIVERABLE_SUBMITTED` | Instructor |
| `thesis` | `createThesis()` | `THESIS_CREATED` | Student1 + Student2 |
| `thesis` | `createSubmission()` | `DELIVERABLE_SUBMITTED` | Instructor |
| `thesis` | `markCompleted()` | `THESIS_COMPLETED` | Students + Instructor |
| `thesis` | `updateThesisInfo()` | `THESIS_INFO_UPDATED` | Other thesis members |
| `periods` | `transition()` | `PERIOD_TRANSITIONED` | Role-based bulk |
| `periods` | `PeriodScheduler` cron | `AUTO_TRANSITION_BLOCKED` | All admins (HIGH) |
| `thesis-registration-forms` | `uploadStudent1Signature()` | `SIGNATURE_UPLOADED` | Instructor + Student2 |
| `thesis-registration-forms` | `uploadStudent2Signature()` | `SIGNATURE_UPLOADED` | Instructor + Student1 |
| `thesis-registration-forms` | `uploadInstructorSignature()` | `SIGNATURE_UPLOADED` | Students |
| `thesis-registration-forms` | any upload when allSigned | `ALL_SIGNATURES_COMPLETE` | All parties |
| `thesis-registration-forms` | `delete*Signature()` | `SIGNATURE_DELETED` | Other parties |
| `thesis` | `verifyEnrollment()` (admin) | `VERIFICATION_COMPLETE` | Student |
| `thesis` | `revokeEnrollment()` (admin) | `ENROLLMENT_REVOKED` | Student + Instructor |
| `thesis` | `bulkRevokeEnrollments()` (admin) | `ENROLLMENT_REVOKED` | Students + Instructors |
| `course-enrollments` | `updateCreditsAndReverify()` | `MANUAL_CREDIT_UPDATE` | Student |

**Emitting pattern** (inject `EventEmitter2`, no module import needed since it's global):

```typescript
import { EventEmitter2 } from '@nestjs/event-emitter';
import { NotificationEvents } from '../notifications/notification-events';

constructor(private readonly eventEmitter: EventEmitter2) {}

// After business logic succeeds:
this.eventEmitter.emit(NotificationEvents.APPLICATION_SUBMITTED, {
  applicationId: application.id,
  studentId: student.id,
  studentName: student.fullName,
  topicTitle: topic.title,
  instructorId: topic.instructorId,
});
```

### Period Status Flow

```
PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION → ARCHIVED
```

- Only `REGISTRATION`/`REVIEW`/`VERIFICATION` can be activated
- `ARCHIVED` is terminal (cannot transition, update, or activate)
- Archive requires all theses to be `COMPLETED`

### Auto-Transition Cron Job

`PeriodScheduler` (in `periods/period.scheduler.ts`) runs daily at 00:05 AM (Asia/Ho\_Chi\_Minh) via `@nestjs/schedule`. For each period with `autoTransition = true`:

| Current Status | Trigger Date | Target Status |
|---|---|---|
| PLANNING | planningEndDate | REGISTRATION |
| REGISTRATION | registrationEndDate | REVIEW |
| REVIEW | reviewDeadline | VERIFICATION |
| VERIFICATION | verificationDate | EXECUTION |

Logic: if `triggerDate < startOfToday()`, calls `PeriodsService.transition()`. On failure (unmet prerequisites), emits `AUTO_TRANSITION_BLOCKED` event which notifies all admins with HIGH priority. EXECUTION never auto-transitions to ARCHIVED (requires all theses completed). All period dates are normalized to midnight UTC on save.

### Period Status Enforcement Rules

Every mutating operation validates period status before proceeding. Helper: `assertPeriodStatus()` in `common/utils/period-status.util.ts`.

| Operation | Allowed Statuses | Module | Method |
|-----------|-----------------|--------|--------|
| Student applies for topic | `REGISTRATION` | pre-thesis-applications | `applyForTopic()` |
| Instructor reviews application | `REGISTRATION`, `REVIEW` | pre-thesis-applications | `reviewApplication()` |
| Pre-thesis deliverable submission | All except `ARCHIVED` | pre-thesis | `createSubmission()` |
| Instructor creates thesis | `REGISTRATION`, `REVIEW` | thesis | `createThesis()` |
| Thesis deliverable submission | All except `ARCHIVED` | thesis | `createSubmission()` |
| Mark thesis completed | All except `ARCHIVED` | thesis | `markCompleted()` |
| EDUSoft Excel upload | `REVIEW`, `VERIFICATION` | course-enrollments | `uploadExcel()` |
| Manual credit update & re-verify | `REVIEW`, `VERIFICATION` | course-enrollments | `updateCreditsAndReverify()` |
| Verify thesis enrollment (single) | `REVIEW`, `VERIFICATION` | thesis | `verifyEnrollment()` |
| Revoke thesis enrollment | All except `ARCHIVED` | thesis | `revokeEnrollment()` |
| Bulk revoke thesis enrollments | All except `ARCHIVED` | thesis | `bulkRevokeEnrollments()` |

**Rationale**: Instructors prepare theses during `REGISTRATION`/`REVIEW` with `enrollmentStatus = PENDING_VERIFICATION`. Admin then uploads EDUSoft Excel during `REVIEW`/`VERIFICATION` to verify enrollments. Deliverables are submitted during `EXECUTION` but are gated by the submission deadline rather than strict status checks (only `ARCHIVED` is blocked).

### Discrepancy Action Workflows

Discrepancies are categorized as **Type A** (`STUDENT_IN_EDUSOFT_NOT_TMS`) or **Type B** (`STUDENT_IN_TMS_NOT_EDUSOFT`). Each type supports specific actions via the `DiscrepancyAction` enum:

```prisma
enum DiscrepancyAction {
  RESOLVE              // Simple resolve with note (Type A default)
  IGNORE               // Mark as not important (Type A)
  REMOVE_APPLICATION   // Revoke linked application/enrollment (Type B)
  GRANT_EXEMPTION      // Revert linked entity to pre-verification status (Type B)
  AWAITING_STUDENT     // Admin contacted student, waiting for action (Type B)
}
```

The `VerificationDiscrepancy` model has an optional `action: DiscrepancyAction?` field tracking what action was taken.

| Action | Type | Effect |
|--------|------|--------|
| `RESOLVE` | A | Simple resolve with note, no entity changes |
| `IGNORE` | A | Mark as not important, no entity changes |
| `REMOVE_APPLICATION` | B | Sets linked PreThesisApplication to `ADMIN_REVOKED` (frees topic slot) or Thesis `enrollmentStatus` to `ADMIN_REVOKED`. Emits `APPLICATION_REVOKED`/`ENROLLMENT_REVOKED` notification |
| `GRANT_EXEMPTION` | B | Reverts linked entity to `INSTRUCTOR_ACCEPTED` (pre-thesis) or `PENDING_VERIFICATION` (thesis). Will be re-verified on next Excel upload |
| `AWAITING_STUDENT` | B | Keeps discrepancy `PENDING`, saves note. Application stays `NOT_ENROLLED_EDUSOFT` |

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

### Pagination & Sorting Pattern

```typescript
import { createPaginationMeta, getPaginationParams, getSortParams } from '../../common/utils/pagination.util';

async findAll(filterDto?: FilterDto) {
  const { skip, take } = getPaginationParams(filterDto);
  const orderBy = getSortParams(filterDto, ['createdAt', 'studentId', 'status'], 'createdAt', 'desc');

  const [data, total] = await Promise.all([
    this.prisma.model.findMany({ where, skip, take, orderBy }),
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

**`PaginationDto`** includes optional `sortBy?: string` and `sortOrder?: 'asc' | 'desc'` fields.

**`getSortParams(pagination, allowedFields[], defaultField, defaultOrder)`** — builds Prisma `orderBy` with field whitelisting. Supports nested fields via dot notation (e.g., `'student.fullName'` → `{ student: { fullName: order } }`).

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
7. **Student IDs**: Use `studentUserId` for display, `studentId` for database UUID. Each thesis has exactly 1 student.
8. **Pagination & Sorting**: Always use `getPaginationParams()`, `createPaginationMeta()`, and `getSortParams()` from `common/utils/pagination.util.ts`. `PaginationDto` includes optional `sortBy`/`sortOrder` fields
9. **Verification**: CourseEnrollmentsModule handles BOTH pre-thesis and thesis verification
10. **MinIO Config**: Ensure `MINIO_SECRET_KEY=minioadmin123` matches docker-compose.dev.yml
11. **Optional Credits**: `CourseEnrollment.credits` is nullable. Missing credits → `PENDING_CREDIT_UPDATE` status. Admin uses `PATCH /course-enrollments/:id/credits` to fix, which re-triggers verification automatically
12. **EventEmitter**: `EventEmitter2` is globally available (from `EventEmitterModule.forRoot()` in AppModule). Inject it directly in any service — no module import changes required
13. **Notifications**: Never call `NotificationsService` directly from business logic services. Always use `EventEmitter2.emit()` and let `NotificationListener` handle it
14. **NotificationsModule structure**: Imports `JwtModule` (forwardRef to AuthModule) for gateway auth. Registers `NotificationsGateway`, `NotificationsController`, `NotificationListener`
15. **Period Status Enforcement**: All mutating operations MUST validate period status using `assertPeriodStatus()` from `common/utils/period-status.util.ts`. See "Period Status Enforcement Rules" table in Business Logic section. Never allow operations against `ARCHIVED` periods
16. **Bulk Endpoints**: Place bulk/export/stats routes BEFORE `:id` parameterized routes to avoid NestJS route conflicts
17. **CSV Export Pattern**: Export endpoints return `text/csv` with BOM prefix (`\uFEFF`) and `Content-Disposition: attachment` header. Use `@Res() res: Response` from express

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
**Last Updated**: April 14, 2026 (added domain junction tables for topics/templates/theses; reviewer suggestion and council generation algorithms now use thesis-level domains with fallback to supervisor domains)

_For complete API documentation, see API_DOC.md_
