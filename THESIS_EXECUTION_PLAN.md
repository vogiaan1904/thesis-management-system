# Thesis Execution Module - Design & Migration Plan
## Mark the progress of the checklist immediately when completing each
> **Document Version**: 1.0  
> **Created**: January 13, 2026  
> **Status**: Planning

---

## Table of Contents

1. [Overview](#1-overview)
2. [Current System Analysis](#2-current-system-analysis)
3. [Database Schema Changes](#3-database-schema-changes)
4. [Thesis Lifecycle](#4-thesis-lifecycle)
5. [API Changes](#5-api-changes)
6. [Frontend Changes](#6-frontend-changes)
7. [Notification System](#7-notification-system)
8. [Migration Strategy](#8-migration-strategy)
9. [Implementation Checklist](#9-implementation-checklist)
10. [Testing Plan](#10-testing-plan)

---

## 1. Overview

### 1.1 Problem Statement

The current thesis management system handles the **registration phase** well:
- Students apply for topics
- Instructors accept/deny applications
- Department verifies with EDUSoft

However, after a registration is `VERIFIED`, the system provides no functionality for:
- Tracking thesis execution progress
- Submitting deliverables (reports, code repositories)
- Managing deadlines for Phase 1 (Preliminary Report) and Phase 2 (Final Report)
- Notifying students about upcoming deadlines

### 1.2 Proposed Solution

Implement a **Thesis Execution Module** that:
- Creates a `Thesis` entity when a registration is verified
- Tracks progress through Phase 1 and Phase 2
- Allows students to submit reports (PDF/DOCX) and repository links (GitHub/GitLab)
- Sends deadline reminders (7 days, 1 day before)
- Notifies instructors when students submit deliverables

### 1.3 Key Features

| Feature | Description |
|---------|-------------|
| **Thesis Entity** | New model to track thesis execution separate from registration |
| **Submission Tracking** | Students upload reports and add repository links |
| **Phase Management** | Two phases: Preliminary Report (Phase 1) and Final Report (Phase 2) |
| **Deadline System** | Semester-wide deadlines with automated reminders |
| **Notifications** | Email/in-app notifications for deadlines and submissions |

### 1.4 Key Concept: Registration vs Thesis

**These are two distinct lifecycle phases:**

| Concept | Entity | Purpose |
|---------|--------|---------|
| **Registration** | `Registration` | Application process: apply → accept → verify |
| **Thesis Execution** | `Thesis` | Work tracking: submit reports → complete |

**Workflow:**
1. Student applies for topic → `Registration` created with status `PENDING_INSTRUCTOR_REVIEW`
2. Instructor accepts → status becomes `INSTRUCTOR_ACCEPTED`
3. Department verifies → status becomes `VERIFIED`
4. **NEW:** System auto-creates `Thesis` record linked to the registration
5. Student works on thesis, submits deliverables through `Thesis` entity
6. After all submissions complete → `Thesis.status` becomes `COMPLETED`

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    ENTITY LIFECYCLE SEPARATION                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  REGISTRATION (Application Phase)         THESIS (Execution Phase)          │
│  ════════════════════════════════         ════════════════════════          │
│                                                                             │
│  ┌─────────────────────────────┐         ┌─────────────────────────────┐   │
│  │ PENDING_INSTRUCTOR_REVIEW   │         │                             │   │
│  │           ↓                 │         │                             │   │
│  │ INSTRUCTOR_ACCEPTED         │         │                             │   │
│  │           ↓                 │         │                             │   │
│  │ VERIFIED ───────────────────┼────────▶│ IN_PROGRESS                 │   │
│  │                             │ (auto-  │           ↓                 │   │
│  │                             │ create) │ PHASE1_SUBMITTED            │   │
│  │                             │         │           ↓                 │   │
│  │                             │         │ PHASE2_SUBMITTED            │   │
│  │                             │         │           ↓                 │   │
│  │                             │         │ COMPLETED                   │   │
│  └─────────────────────────────┘         └─────────────────────────────┘   │
│                                                                             │
│  Statuses handled by:                    Statuses handled by:               │
│  • Instructor review                     • Student submissions              │
│  • Department verification               • Deadline tracking                │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Current System Analysis

### 2.1 Existing Schema (Relevant Parts)

```prisma
// Current Registration model
model Registration {
  id                String             @id @default(uuid())
  status            RegistrationStatus @default(PENDING_INSTRUCTOR_REVIEW)
  creditsClaimed    Int?
  creditsVerified   Int?
  transcriptUrl     String?
  motivationLetter  String?            @db.Text
  instructorComment String?            @db.Text
  departmentComment String?            @db.Text
  reviewedBy        String?
  reviewedAt        DateTime?
  verifiedBy        String?
  verifiedAt        DateTime?

  studentId         String
  student           User               @relation(fields: [studentId], references: [id])
  topicId           String
  topic             Topic              @relation(fields: [topicId], references: [id])

  createdAt         DateTime           @default(now())
  updatedAt         DateTime           @updatedAt

  @@unique([studentId, topicId])
  @@map("registrations")
}

// Current Semester model
model Semester {
  id                        String            @id @default(uuid())
  code                      String            @unique
  name                      String
  academicYear              String
  status                    SemesterStatus    @default(PLANNING)
  planningStartDate         DateTime?
  planningEndDate           DateTime?
  registrationStartDate     DateTime?
  registrationEndDate       DateTime?
  reviewDeadline            DateTime?
  verificationDate          DateTime?
  maxApplicationsPerStudent Int               @default(3)
  isActive                  Boolean           @default(false)
  // ... relations ...
}

// Current RegistrationStatus enum
enum RegistrationStatus {
  PENDING_INSTRUCTOR_REVIEW
  INSTRUCTOR_ACCEPTED
  INSTRUCTOR_DENIED
  VERIFIED
  INVALID_CREDITS
  NOT_ENROLLED_EDUSOFT
  DEPARTMENT_REVOKED
}
```

### 2.2 Current Limitations

| Aspect | Current State | Limitation |
|--------|---------------|------------|
| **Post-verification** | No tracking | Students can't submit work |
| **Deliverables** | Only transcript upload | No report/code submission |
| **Deadlines** | No thesis deadlines | Only registration period dates |
| **Progress** | Status ends at VERIFIED | No phase tracking |
| **Notifications** | Only registration events | No deadline reminders |

### 2.3 Current Student Flow (Stops at Verification)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    CURRENT STUDENT FLOW                                      │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  Student                 Instructor              Admin                      │
│     │                        │                      │                       │
│  Browse Topics               │                      │                       │
│     │                        │                      │                       │
│  Apply ──────────────────▶ Review                   │                       │
│     │                        │                      │                       │
│     │ ◀────────────────── Accept                    │                       │
│     │                        │                      │                       │
│     │                        └───────────────────▶ Verify                   │
│     │                                               │                       │
│  ✅ VERIFIED                                        │                       │
│     │                                                                       │
│     ▼                                                                       │
│  ⚠️ NOTHING HAPPENS AFTER THIS!                                             │
│  • No way to submit reports                                                 │
│  • No way to track progress                                                 │
│  • No deadline management                                                   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Database Schema Changes

### 3.1 New Enums

```prisma
// prisma/schema.prisma

enum ThesisStatus {
  IN_PROGRESS         // Thesis work started, no submissions yet
  PHASE1_SUBMITTED    // Preliminary report submitted
  PHASE2_SUBMITTED    // Final report submitted
  COMPLETED           // All requirements met, thesis finished
}

enum SubmissionType {
  REPORT              // PDF/DOCX report files
  REPOSITORY          // GitHub/GitLab repository links
}
```

### 3.2 New Thesis Model

```prisma
model Thesis {
  id                  String        @id @default(uuid())
  status              ThesisStatus  @default(IN_PROGRESS)
  
  // Optional: Custom title if different from topic
  customTitle         String?       @db.Text
  
  // Progress notes (optional, for student's own tracking)
  notes               String?       @db.Text
  
  // Relations
  registrationId      String        @unique
  registration        Registration  @relation(fields: [registrationId], references: [id])
  submissions         ThesisSubmission[]
  
  // Phase completion timestamps
  phase1SubmittedAt   DateTime?
  phase2SubmittedAt   DateTime?
  completedAt         DateTime?
  
  createdAt           DateTime      @default(now())
  updatedAt           DateTime      @updatedAt
  
  @@index([status])
  @@map("theses")
}
```

### 3.3 New ThesisSubmission Model

```prisma
model ThesisSubmission {
  id              String          @id @default(uuid())
  type            SubmissionType
  phase           Int             // 1 = Phase 1 (Preliminary), 2 = Phase 2 (Final)
  
  // For REPORT type
  fileName        String?
  filePath        String?         // Server storage path
  fileSize        Int?            // In bytes
  mimeType        String?         // application/pdf, application/vnd.openxmlformats...
  
  // For REPOSITORY type
  repositoryUrl   String?         // https://github.com/user/repo
  repositoryName  String?         // Display name
  
  // Optional description
  description     String?         @db.Text
  
  // Relations
  thesisId        String
  thesis          Thesis          @relation(fields: [thesisId], references: [id], onDelete: Cascade)
  
  submittedAt     DateTime        @default(now())
  
  @@index([thesisId])
  @@index([phase])
  @@map("thesis_submissions")
}
```

### 3.4 Modified Semester Model

Add thesis deadline fields:

```prisma
model Semester {
  id                        String            @id @default(uuid())
  code                      String            @unique
  name                      String
  academicYear              String
  status                    SemesterStatus    @default(PLANNING)
  
  // Existing period configuration
  planningStartDate         DateTime?
  planningEndDate           DateTime?
  registrationStartDate     DateTime?
  registrationEndDate       DateTime?
  reviewDeadline            DateTime?
  verificationDate          DateTime?
  
  // NEW: Thesis execution deadlines
  phase1Deadline            DateTime?         // Preliminary report deadline
  phase2Deadline            DateTime?         // Final report deadline
  
  // Settings
  maxApplicationsPerStudent Int               @default(3)
  isActive                  Boolean           @default(false)
  
  // Relations
  topics                    Topic[]
  verificationBatches       VerificationBatch[]
  
  createdAt                 DateTime          @default(now())
  updatedAt                 DateTime          @updatedAt
  
  @@map("semesters")
}
```

### 3.5 Modified Registration Model

Add relation to Thesis:

```prisma
model Registration {
  id                String             @id @default(uuid())
  status            RegistrationStatus @default(PENDING_INSTRUCTOR_REVIEW)
  // ... existing fields ...
  
  // NEW: Thesis relation (created when VERIFIED)
  thesis            Thesis?
  
  createdAt         DateTime           @default(now())
  updatedAt         DateTime           @updatedAt
  
  @@unique([studentId, topicId])
  @@map("registrations")
}
```

### 3.6 Complete Schema Additions

```prisma
// prisma/schema.prisma - ADDITIONS

// ============ NEW ENUMS ============

enum ThesisStatus {
  IN_PROGRESS
  PHASE1_SUBMITTED
  PHASE2_SUBMITTED
  COMPLETED
}

enum SubmissionType {
  REPORT
  REPOSITORY
}

// ============ NEW MODELS ============

model Thesis {
  id                  String              @id @default(uuid())
  status              ThesisStatus        @default(IN_PROGRESS)
  customTitle         String?             @db.Text
  notes               String?             @db.Text
  
  registrationId      String              @unique
  registration        Registration        @relation(fields: [registrationId], references: [id])
  submissions         ThesisSubmission[]
  
  phase1SubmittedAt   DateTime?
  phase2SubmittedAt   DateTime?
  completedAt         DateTime?
  
  createdAt           DateTime            @default(now())
  updatedAt           DateTime            @updatedAt
  
  @@index([status])
  @@map("theses")
}

model ThesisSubmission {
  id              String          @id @default(uuid())
  type            SubmissionType
  phase           Int
  
  fileName        String?
  filePath        String?
  fileSize        Int?
  mimeType        String?
  
  repositoryUrl   String?
  repositoryName  String?
  
  description     String?         @db.Text
  
  thesisId        String
  thesis          Thesis          @relation(fields: [thesisId], references: [id], onDelete: Cascade)
  
  submittedAt     DateTime        @default(now())
  
  @@index([thesisId])
  @@index([phase])
  @@map("thesis_submissions")
}

// ============ MODIFIED MODELS ============

// Add to Semester model:
//   phase1Deadline    DateTime?
//   phase2Deadline    DateTime?

// Add to Registration model:
//   thesis            Thesis?
```

### 3.7 Entity Relationship Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    ENTITY RELATIONSHIPS                                      │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────┐      ┌──────────────┐      ┌──────────────┐              │
│  │   Semester   │──────│    Topic     │──────│ Registration │              │
│  └──────────────┘ 1:N  └──────────────┘ 1:N  └──────────────┘              │
│         │                     │                     │                       │
│         │                     │                     │ 1:1                   │
│         │                     │                     ▼                       │
│         │                     │              ┌──────────────┐              │
│         │                     │              │    Thesis    │◀─── NEW      │
│         │                     │              └──────────────┘              │
│         │                     │                     │                       │
│         │                     │                     │ 1:N                   │
│         │                     │                     ▼                       │
│         │                     │              ┌──────────────────┐          │
│         │                     │              │ ThesisSubmission │◀─── NEW  │
│         │                     │              └──────────────────┘          │
│         │                                                                   │
│         │ Deadlines:                                                        │
│         │ • phase1Deadline ◀─── NEW                                         │
│         │ • phase2Deadline ◀─── NEW                                         │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Thesis Lifecycle

### 4.1 Status Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         THESIS LIFECYCLE                                     │
└─────────────────────────────────────────────────────────────────────────────┘

┌──────────────┐    ┌──────────────────┐    ┌──────────────────┐    ┌────────────┐
│ IN_PROGRESS  │───▶│ PHASE1_SUBMITTED │───▶│ PHASE2_SUBMITTED │───▶│ COMPLETED  │
│              │    │                  │    │                  │    │            │
│ Duration:    │    │ Duration:        │    │ Duration:        │    │ State:     │
│ Until Phase1 │    │ Until Phase2     │    │ Until completion │    │ Final      │
│ deadline     │    │ deadline         │    │                  │    │            │
│              │    │                  │    │                  │    │            │
│ Actions:     │    │ Actions:         │    │ Actions:         │    │ Actions:   │
│ • Work on    │    │ • Work on final  │    │ • Submit final   │    │ • View     │
│   thesis     │    │   report         │    │   deliverables   │    │   archive  │
│ • Submit     │    │ • Submit final   │    │                  │    │            │
│   Phase 1    │    │   report + repo  │    │                  │    │            │
│   report     │    │                  │    │                  │    │            │
└──────────────┘    └──────────────────┘    └──────────────────┘    └────────────┘
```

### 4.2 Status Transition Rules

| From Status | To Status | Trigger | Validation |
|-------------|-----------|---------|------------|
| (none) | IN_PROGRESS | Registration becomes VERIFIED | Auto-create |
| IN_PROGRESS | PHASE1_SUBMITTED | Student submits Phase 1 report | At least 1 report file |
| PHASE1_SUBMITTED | PHASE2_SUBMITTED | Student submits Phase 2 report | At least 1 report file |
| PHASE2_SUBMITTED | COMPLETED | Admin/system marks complete | Manual or automatic |

### 4.3 Submission Requirements per Phase

| Phase | Required Submissions | Optional |
|-------|---------------------|----------|
| **Phase 1** (Preliminary) | At least 1 report file (PDF/DOCX) | Repository link |
| **Phase 2** (Final) | At least 1 report file (PDF/DOCX) | Repository link |

### 4.4 Deadline Integration with Semester

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    SEMESTER TIMELINE WITH THESIS DEADLINES                   │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  PLANNING ─▶ REGISTRATION ─▶ REVIEW ─▶ VERIFICATION ─▶ ... EXECUTION       │
│     │             │            │            │                │              │
│     │             │            │            │                │              │
│     │             │            │            ▼                │              │
│     │             │            │      ┌─────────────┐       │              │
│     │             │            │      │ Theses      │       │              │
│     │             │            │      │ Created     │       │              │
│     │             │            │      └─────────────┘       │              │
│     │             │            │            │                │              │
│     │             │            │            ▼                │              │
│     │             │            │      ┌─────────────┐       │              │
│     │             │            │      │ Phase 1     │       │              │
│     │             │            │      │ Deadline    │◀──────┼── NEW        │
│     │             │            │      └─────────────┘       │              │
│     │             │            │            │                │              │
│     │             │            │            ▼                │              │
│     │             │            │      ┌─────────────┐       │              │
│     │             │            │      │ Phase 2     │       │              │
│     │             │            │      │ Deadline    │◀──────┼── NEW        │
│     │             │            │      └─────────────┘       │              │
│     │             │            │            │                │              │
│     │             │            │            ▼                │              │
│     │             │            │      Semester EXECUTION    │              │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 5. API Changes

### 5.1 New Thesis Endpoints

```typescript
// ============ THESIS MANAGEMENT ============

// Get current student's thesis (for verified registrations)
GET /api/thesis/my-thesis
Query: { semesterId?: string }
Response: {
  id: string;
  status: ThesisStatus;
  registration: {
    id: string;
    topic: {
      id: string;
      titleVn: string;
      titleEn?: string;
      topicCode: string;
      instructor: { ... };
      semesterRef: {
        id: string;
        code: string;
        phase1Deadline?: Date;
        phase2Deadline?: Date;
      };
    };
  };
  submissions: ThesisSubmission[];
  phase1SubmittedAt?: Date;
  phase2SubmittedAt?: Date;
  completedAt?: Date;
}

// Get thesis by ID
GET /api/thesis/:id
Response: Thesis with relations

// Submit deliverable (report or repository)
POST /api/thesis/:id/submit
Body (multipart/form-data for files): {
  type: 'REPORT' | 'REPOSITORY';
  phase: 1 | 2;
  // For REPORT
  file?: File;
  // For REPOSITORY
  repositoryUrl?: string;
  repositoryName?: string;
  description?: string;
}
Response: ThesisSubmission

// Get all submissions for a thesis
GET /api/thesis/:id/submissions
Query: { phase?: 1 | 2; type?: 'REPORT' | 'REPOSITORY' }
Response: ThesisSubmission[]

// Delete a submission (before deadline)
DELETE /api/thesis/:id/submissions/:submissionId
Response: { message: string }

// Update thesis notes (student only)
PATCH /api/thesis/:id
Body: { notes?: string; customTitle?: string }
Response: Thesis
```

### 5.2 Instructor Thesis Endpoints

```typescript
// ============ INSTRUCTOR THESIS VIEW ============

// Get all theses for instructor's students
GET /api/thesis/instructor/students
Query: { semesterId?: string; status?: ThesisStatus }
Response: {
  data: Array<{
    id: string;
    status: ThesisStatus;
    registration: {
      student: { ... };
      topic: { ... };
    };
    submissions: ThesisSubmission[];
    phase1SubmittedAt?: Date;
    phase2SubmittedAt?: Date;
  }>;
}

// Get specific student's thesis details
GET /api/thesis/instructor/students/:thesisId
Response: Thesis with full details
```

### 5.3 Admin Thesis Endpoints

```typescript
// ============ ADMIN THESIS MANAGEMENT ============

// Get all theses for a semester
GET /api/thesis/admin
Query: { semesterId?: string; status?: ThesisStatus; search?: string }
Response: PaginatedResponse<Thesis>

// Mark thesis as completed (manual override)
POST /api/thesis/admin/:id/complete
Body: { comment?: string }
Response: Thesis

// Get thesis statistics for semester
GET /api/thesis/admin/stats
Query: { semesterId: string }
Response: {
  total: number;
  inProgress: number;
  phase1Submitted: number;
  phase2Submitted: number;
  completed: number;
}
```

### 5.4 Modified Semester Endpoints

```typescript
// Update semester (add deadline fields)
PATCH /api/semesters/:id
Body: {
  // ... existing fields ...
  phase1Deadline?: Date;    // NEW
  phase2Deadline?: Date;    // NEW
}
```

### 5.5 File Upload Endpoint

```typescript
// Upload thesis report file
POST /api/thesis/:id/upload
Content-Type: multipart/form-data
Body: {
  file: File;               // PDF or DOCX
  phase: 1 | 2;
  description?: string;
}
Response: {
  id: string;
  fileName: string;
  filePath: string;
  fileSize: number;
  mimeType: string;
  submittedAt: Date;
}

// Download thesis file
GET /api/thesis/files/:submissionId
Response: File stream with appropriate headers
```

### 5.6 Response Types

```typescript
// Thesis response
interface ThesisResponse {
  id: string;
  status: ThesisStatus;
  customTitle?: string;
  notes?: string;
  
  registrationId: string;
  registration: {
    id: string;
    status: RegistrationStatus;
    student: {
      id: string;
      userId: string;
      fullName: string;
      email: string;
      major?: string;
      program?: string;
    };
    topic: {
      id: string;
      topicCode: string;
      titleVn: string;
      titleEn?: string;
      instructor: {
        id: string;
        fullName: string;
        email: string;
      };
      semesterRef?: {
        id: string;
        code: string;
        name: string;
        phase1Deadline?: Date;
        phase2Deadline?: Date;
      };
    };
  };
  
  submissions: ThesisSubmission[];
  
  phase1SubmittedAt?: Date;
  phase2SubmittedAt?: Date;
  completedAt?: Date;
  
  createdAt: Date;
  updatedAt: Date;
}

// Thesis submission response
interface ThesisSubmissionResponse {
  id: string;
  type: 'REPORT' | 'REPOSITORY';
  phase: 1 | 2;
  
  // For REPORT type
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  downloadUrl?: string;  // Generated URL for download
  
  // For REPOSITORY type
  repositoryUrl?: string;
  repositoryName?: string;
  
  description?: string;
  submittedAt: Date;
}
```

---

## 6. Frontend Changes

### 6.1 New Components Structure

```
client/src/
├── components/
│   ├── thesis/                          # NEW FOLDER
│   │   ├── ThesisProgressCard.tsx       # Status and phase progress
│   │   ├── ThesisDeadlineBanner.tsx     # Upcoming deadline warnings
│   │   ├── SubmissionForm.tsx           # Upload reports / add repos
│   │   ├── SubmissionList.tsx           # List of submissions
│   │   ├── SubmissionCard.tsx           # Individual submission display
│   │   ├── ReportUploader.tsx           # File upload component
│   │   └── RepositoryInput.tsx          # GitHub/GitLab link input
│   └── common/
│       └── FileUpload.tsx               # Reusable file upload component
├── pages/
│   ├── student/
│   │   ├── StudentDashboard.tsx         # UPDATE: Add thesis section
│   │   └── MyThesis.tsx                 # NEW: Thesis management page
│   └── instructor/
│       └── StudentTheses.tsx            # NEW: View students' theses
├── hooks/
│   ├── useThesis.ts                     # NEW: Thesis data fetching
│   └── useSubmissions.ts                # NEW: Submission management
├── services/
│   └── api.ts                           # UPDATE: Add thesis endpoints
└── types/
    └── index.ts                         # UPDATE: Add thesis types
```

### 6.2 New Types

```typescript
// client/src/types/index.ts (additions)

// Thesis Status
export type ThesisStatus = 'IN_PROGRESS' | 'PHASE1_SUBMITTED' | 'PHASE2_SUBMITTED' | 'COMPLETED';
export type SubmissionType = 'REPORT' | 'REPOSITORY';

// Thesis entity
export interface Thesis {
  id: string;
  status: ThesisStatus;
  customTitle?: string | null;
  notes?: string | null;
  
  registrationId: string;
  registration?: ThesisRegistration;
  submissions?: ThesisSubmission[];
  
  phase1SubmittedAt?: string | Date | null;
  phase2SubmittedAt?: string | Date | null;
  completedAt?: string | Date | null;
  
  createdAt: string | Date;
  updatedAt: string | Date;
}

// Simplified registration for thesis context
export interface ThesisRegistration {
  id: string;
  status: RegistrationStatus;
  student?: {
    id: string;
    userId: string;
    fullName: string;
    email: string;
    major?: string | null;
    program?: string | null;
  };
  topic?: {
    id: string;
    topicCode: string;
    titleVn: string;
    titleEn?: string | null;
    instructor?: {
      id: string;
      fullName: string;
      email: string;
    };
    semesterRef?: {
      id: string;
      code: string;
      name: string;
      phase1Deadline?: string | Date | null;
      phase2Deadline?: string | Date | null;
    };
  };
}

// Thesis submission
export interface ThesisSubmission {
  id: string;
  type: SubmissionType;
  phase: 1 | 2;
  
  // For REPORT type
  fileName?: string | null;
  filePath?: string | null;
  fileSize?: number | null;
  mimeType?: string | null;
  
  // For REPOSITORY type
  repositoryUrl?: string | null;
  repositoryName?: string | null;
  
  description?: string | null;
  submittedAt: string | Date;
}

// Submission form data
export interface SubmissionFormData {
  type: SubmissionType;
  phase: 1 | 2;
  file?: File;
  repositoryUrl?: string;
  repositoryName?: string;
  description?: string;
}

// Thesis deadlines from semester
export interface ThesisDeadlines {
  phase1Deadline?: Date | null;
  phase2Deadline?: Date | null;
}
```

### 6.3 MyThesis Page

```typescript
// client/src/pages/student/MyThesis.tsx

import { useState } from 'react';
import { useThesis } from '../../hooks/useThesis';
import ThesisProgressCard from '../../components/thesis/ThesisProgressCard';
import ThesisDeadlineBanner from '../../components/thesis/ThesisDeadlineBanner';
import SubmissionForm from '../../components/thesis/SubmissionForm';
import SubmissionList from '../../components/thesis/SubmissionList';

export default function MyThesis() {
  const { thesis, isLoading, refetch } = useThesis();
  const [activePhase, setActivePhase] = useState<1 | 2>(1);

  if (isLoading) {
    return <LoadingSpinner />;
  }

  if (!thesis) {
    return (
      <EmptyState 
        title="No Active Thesis"
        description="You don't have a verified thesis registration yet."
        action={{ label: 'View Applications', href: '/student/dashboard' }}
      />
    );
  }

  const deadlines = {
    phase1Deadline: thesis.registration?.topic?.semesterRef?.phase1Deadline,
    phase2Deadline: thesis.registration?.topic?.semesterRef?.phase2Deadline,
  };

  return (
    <div className="space-y-6">
      {/* Deadline Warning Banner */}
      <ThesisDeadlineBanner 
        deadlines={deadlines}
        currentStatus={thesis.status}
      />

      {/* Progress Overview */}
      <ThesisProgressCard thesis={thesis} />

      {/* Topic Info */}
      <TopicInfoCard topic={thesis.registration?.topic} />

      {/* Submission Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Phase 1 */}
        <PhaseSection
          phase={1}
          title="Phase 1: Preliminary Report"
          deadline={deadlines.phase1Deadline}
          submissions={thesis.submissions?.filter(s => s.phase === 1) || []}
          isActive={thesis.status === 'IN_PROGRESS'}
          onSubmit={refetch}
        />

        {/* Phase 2 */}
        <PhaseSection
          phase={2}
          title="Phase 2: Final Report"
          deadline={deadlines.phase2Deadline}
          submissions={thesis.submissions?.filter(s => s.phase === 2) || []}
          isActive={thesis.status === 'PHASE1_SUBMITTED'}
          onSubmit={refetch}
        />
      </div>
    </div>
  );
}
```

### 6.4 ThesisProgressCard Component

```typescript
// client/src/components/thesis/ThesisProgressCard.tsx

import { Thesis, ThesisStatus } from '../../types';
import { CheckCircle, Clock, FileText } from 'lucide-react';

interface Props {
  thesis: Thesis;
}

const statusSteps: { status: ThesisStatus; label: string }[] = [
  { status: 'IN_PROGRESS', label: 'In Progress' },
  { status: 'PHASE1_SUBMITTED', label: 'Phase 1 Submitted' },
  { status: 'PHASE2_SUBMITTED', label: 'Phase 2 Submitted' },
  { status: 'COMPLETED', label: 'Completed' },
];

export default function ThesisProgressCard({ thesis }: Props) {
  const currentIndex = statusSteps.findIndex(s => s.status === thesis.status);

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-lg font-semibold mb-4">Thesis Progress</h2>
      
      <div className="flex items-center justify-between">
        {statusSteps.map((step, index) => (
          <div key={step.status} className="flex items-center">
            <div className={`
              flex items-center justify-center w-10 h-10 rounded-full
              ${index <= currentIndex 
                ? 'bg-green-100 text-green-600' 
                : 'bg-gray-100 text-gray-400'}
            `}>
              {index < currentIndex ? (
                <CheckCircle className="w-6 h-6" />
              ) : index === currentIndex ? (
                <Clock className="w-6 h-6" />
              ) : (
                <FileText className="w-6 h-6" />
              )}
            </div>
            <span className={`ml-2 text-sm ${
              index <= currentIndex ? 'text-gray-900' : 'text-gray-400'
            }`}>
              {step.label}
            </span>
            {index < statusSteps.length - 1 && (
              <div className={`w-12 h-0.5 mx-4 ${
                index < currentIndex ? 'bg-green-500' : 'bg-gray-200'
              }`} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
```

### 6.5 SubmissionForm Component

```typescript
// client/src/components/thesis/SubmissionForm.tsx

import { useState } from 'react';
import { Upload, Github } from 'lucide-react';
import { SubmissionType, SubmissionFormData } from '../../types';
import { thesisService } from '../../services/api';

interface Props {
  thesisId: string;
  phase: 1 | 2;
  onSuccess: () => void;
}

export default function SubmissionForm({ thesisId, phase, onSuccess }: Props) {
  const [type, setType] = useState<SubmissionType>('REPORT');
  const [file, setFile] = useState<File | null>(null);
  const [repoUrl, setRepoUrl] = useState('');
  const [repoName, setRepoName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (type === 'REPORT' && file) {
        await thesisService.uploadReport(thesisId, {
          file,
          phase,
          description,
        });
      } else if (type === 'REPOSITORY' && repoUrl) {
        await thesisService.addRepository(thesisId, {
          phase,
          repositoryUrl: repoUrl,
          repositoryName: repoName,
          description,
        });
      }
      onSuccess();
    } catch (error) {
      console.error('Submission failed:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Submission type selector */}
      <div className="flex space-x-4">
        <button
          type="button"
          onClick={() => setType('REPORT')}
          className={`flex items-center px-4 py-2 rounded-lg ${
            type === 'REPORT' 
              ? 'bg-[#7C2946] text-white' 
              : 'bg-gray-100 text-gray-700'
          }`}
        >
          <Upload className="w-4 h-4 mr-2" />
          Upload Report
        </button>
        <button
          type="button"
          onClick={() => setType('REPOSITORY')}
          className={`flex items-center px-4 py-2 rounded-lg ${
            type === 'REPOSITORY' 
              ? 'bg-[#7C2946] text-white' 
              : 'bg-gray-100 text-gray-700'
          }`}
        >
          <Github className="w-4 h-4 mr-2" />
          Add Repository
        </button>
      </div>

      {/* Form fields based on type */}
      {type === 'REPORT' ? (
        <ReportUploader file={file} setFile={setFile} />
      ) : (
        <RepositoryInput
          url={repoUrl}
          setUrl={setRepoUrl}
          name={repoName}
          setName={setRepoName}
        />
      )}

      {/* Description */}
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Add a description (optional)"
        className="w-full px-3 py-2 border rounded-lg"
        rows={3}
      />

      {/* Submit button */}
      <button
        type="submit"
        disabled={loading || (type === 'REPORT' && !file) || (type === 'REPOSITORY' && !repoUrl)}
        className="w-full px-4 py-2 bg-[#7C2946] text-white rounded-lg disabled:opacity-50"
      >
        {loading ? 'Submitting...' : 'Submit'}
      </button>
    </form>
  );
}
```

### 6.6 Updated StudentDashboard

Add thesis section to existing dashboard:

```typescript
// client/src/pages/student/StudentDashboard.tsx (additions)

// Add import
import { useThesis } from '../../hooks/useThesis';
import { Link } from 'react-router-dom';

// Inside component, add:
const { thesis } = useThesis();

// Add thesis section after applications:
{thesis && (
  <Card className="mt-6">
    <CardHeader>
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-semibold">My Thesis</h2>
        <Link 
          to="/student/my-thesis"
          className="text-[#7C2946] hover:underline text-sm"
        >
          View Details →
        </Link>
      </div>
    </CardHeader>
    <CardBody>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-medium">{thesis.registration?.topic?.titleVn}</h3>
          <p className="text-sm text-gray-600">
            Status: {getThesisStatusLabel(thesis.status)}
          </p>
        </div>
        <ThesisStatusBadge status={thesis.status} />
      </div>
    </CardBody>
  </Card>
)}
```

### 6.7 Navigation Updates

Add new menu item for students:

```typescript
// client/src/components/common/Sidebar.tsx (additions)

// For student role:
const studentMenuItems = [
  { label: 'Dashboard', path: '/student/dashboard', icon: Home },
  { label: 'Browse Topics', path: '/student/topics', icon: Search },
  { label: 'My Thesis', path: '/student/my-thesis', icon: FileText },  // NEW
];
```

---

## 7. Notification System

### 7.1 Notification Events

| Event | Recipient | Trigger | Timing |
|-------|-----------|---------|--------|
| **Deadline Reminder (7 days)** | Student | Scheduled job | 7 days before phase deadline |
| **Deadline Reminder (1 day)** | Student | Scheduled job | 1 day before phase deadline |
| **Submission Received** | Instructor | Student submits | Immediate |
| **Thesis Created** | Student | Registration verified | Immediate |

### 7.2 Notification Model (Optional Enhancement)

If you want persistent notifications:

```prisma
model Notification {
  id          String   @id @default(uuid())
  type        String   // 'DEADLINE_REMINDER' | 'SUBMISSION_RECEIVED' | 'THESIS_CREATED'
  title       String
  message     String   @db.Text
  isRead      Boolean  @default(false)
  
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  
  // Optional: Link to related entity
  thesisId    String?
  
  createdAt   DateTime @default(now())
  
  @@index([userId, isRead])
  @@map("notifications")
}
```

### 7.3 Scheduled Deadline Reminder Job

```typescript
// server/src/modules/notifications/deadline-reminder.scheduler.ts

import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from './notifications.service';

@Injectable()
export class DeadlineReminderScheduler {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  // Run every day at 9:00 AM
  @Cron('0 9 * * *')
  async checkDeadlines() {
    const now = new Date();
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const oneDayFromNow = new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000);

    // Find theses with approaching deadlines
    const theses = await this.prisma.thesis.findMany({
      where: {
        status: { in: ['IN_PROGRESS', 'PHASE1_SUBMITTED'] },
      },
      include: {
        registration: {
          include: {
            student: true,
            topic: {
              include: {
                semesterRef: true,
              },
            },
          },
        },
      },
    });

    for (const thesis of theses) {
      const semester = thesis.registration.topic.semesterRef;
      if (!semester) continue;

      // Check Phase 1 deadline for IN_PROGRESS theses
      if (thesis.status === 'IN_PROGRESS' && semester.phase1Deadline) {
        const deadline = new Date(semester.phase1Deadline);
        if (this.isApproaching(deadline, sevenDaysFromNow, 7)) {
          await this.sendReminder(thesis, 1, 7);
        } else if (this.isApproaching(deadline, oneDayFromNow, 1)) {
          await this.sendReminder(thesis, 1, 1);
        }
      }

      // Check Phase 2 deadline for PHASE1_SUBMITTED theses
      if (thesis.status === 'PHASE1_SUBMITTED' && semester.phase2Deadline) {
        const deadline = new Date(semester.phase2Deadline);
        if (this.isApproaching(deadline, sevenDaysFromNow, 7)) {
          await this.sendReminder(thesis, 2, 7);
        } else if (this.isApproaching(deadline, oneDayFromNow, 1)) {
          await this.sendReminder(thesis, 2, 1);
        }
      }
    }
  }

  private isApproaching(deadline: Date, target: Date, days: number): boolean {
    const diff = deadline.getTime() - target.getTime();
    // Within the same day
    return diff >= 0 && diff < 24 * 60 * 60 * 1000;
  }

  private async sendReminder(thesis: any, phase: number, daysRemaining: number) {
    await this.notificationsService.sendDeadlineReminder({
      userId: thesis.registration.student.id,
      thesisId: thesis.id,
      phase,
      daysRemaining,
      topicTitle: thesis.registration.topic.titleVn,
    });
  }
}
```

### 7.4 WebSocket Events for Real-time Notifications

```typescript
// server/src/modules/thesis/thesis.gateway.ts

import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';

@WebSocketGateway({ cors: true })
export class ThesisGateway {
  @WebSocketServer()
  server: Server;

  // Notify instructor when student submits
  notifySubmission(instructorId: string, submission: any) {
    this.server.to(`user:${instructorId}`).emit('thesis:submission', {
      type: 'SUBMISSION_RECEIVED',
      data: submission,
    });
  }

  // Notify student when thesis is created
  notifyThesisCreated(studentId: string, thesis: any) {
    this.server.to(`user:${studentId}`).emit('thesis:created', {
      type: 'THESIS_CREATED',
      data: thesis,
    });
  }
}
```

---

## 8. Migration Strategy

### 8.1 Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       MIGRATION PHASES                                       │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  Phase 1: Schema Migration                                                  │
│  ├── Add new enums (ThesisStatus, SubmissionType)                          │
│  ├── Add new tables (theses, thesis_submissions)                           │
│  ├── Add deadline fields to semesters                                      │
│  └── Add thesis relation to registrations                                  │
│                                                                             │
│  Phase 2: Data Migration                                                    │
│  ├── Create Thesis records for existing VERIFIED registrations             │
│  └── Backfill any historical data if needed                                │
│                                                                             │
│  Phase 3: Backend Implementation                                            │
│  ├── Create thesis module (controller, service, DTOs)                      │
│  ├── Add auto-create thesis logic to verification flow                     │
│  ├── Implement file upload endpoints                                       │
│  └── Add notification scheduler                                            │
│                                                                             │
│  Phase 4: Frontend Implementation                                           │
│  ├── Add thesis types and services                                         │
│  ├── Create thesis components                                              │
│  ├── Create MyThesis page                                                  │
│  └── Update navigation and dashboard                                       │
│                                                                             │
│  Phase 5: Testing & Deployment                                              │
│  ├── Unit and integration tests                                            │
│  ├── E2E tests                                                             │
│  └── Production deployment                                                 │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 8.2 Database Migration Scripts

#### Migration 1: Add New Enums and Tables

```sql
-- prisma/migrations/YYYYMMDD_add_thesis_module/migration.sql

-- CreateEnum
CREATE TYPE "ThesisStatus" AS ENUM ('IN_PROGRESS', 'PHASE1_SUBMITTED', 'PHASE2_SUBMITTED', 'COMPLETED');
CREATE TYPE "SubmissionType" AS ENUM ('REPORT', 'REPOSITORY');

-- Add deadline columns to semesters
ALTER TABLE "semesters" ADD COLUMN "phase1_deadline" TIMESTAMP(3);
ALTER TABLE "semesters" ADD COLUMN "phase2_deadline" TIMESTAMP(3);

-- CreateTable: theses
CREATE TABLE "theses" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "status" "ThesisStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "custom_title" TEXT,
    "notes" TEXT,
    "registration_id" UUID NOT NULL,
    "phase1_submitted_at" TIMESTAMP(3),
    "phase2_submitted_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "theses_pkey" PRIMARY KEY ("id")
);

-- CreateTable: thesis_submissions
CREATE TABLE "thesis_submissions" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "type" "SubmissionType" NOT NULL,
    "phase" INTEGER NOT NULL,
    "file_name" VARCHAR(255),
    "file_path" VARCHAR(500),
    "file_size" INTEGER,
    "mime_type" VARCHAR(100),
    "repository_url" VARCHAR(500),
    "repository_name" VARCHAR(255),
    "description" TEXT,
    "thesis_id" UUID NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "thesis_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "theses_registration_id_key" ON "theses"("registration_id");
CREATE INDEX "theses_status_idx" ON "theses"("status");
CREATE INDEX "thesis_submissions_thesis_id_idx" ON "thesis_submissions"("thesis_id");
CREATE INDEX "thesis_submissions_phase_idx" ON "thesis_submissions"("phase");

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_registration_id_fkey" 
    FOREIGN KEY ("registration_id") REFERENCES "registrations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "thesis_submissions" ADD CONSTRAINT "thesis_submissions_thesis_id_fkey" 
    FOREIGN KEY ("thesis_id") REFERENCES "theses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
```

### 8.3 Data Migration Script

```typescript
// prisma/data/migrate_verified_registrations.ts

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function migrateVerifiedRegistrations() {
  console.log('Starting thesis creation for verified registrations...');
  
  // Find all VERIFIED registrations without a thesis
  const verifiedRegistrations = await prisma.registration.findMany({
    where: {
      status: 'VERIFIED',
      thesis: null,  // No thesis created yet
    },
    select: {
      id: true,
      verifiedAt: true,
    },
  });
  
  console.log(`Found ${verifiedRegistrations.length} verified registrations without thesis`);
  
  // Create thesis for each
  let created = 0;
  for (const reg of verifiedRegistrations) {
    try {
      await prisma.thesis.create({
        data: {
          registrationId: reg.id,
          status: 'IN_PROGRESS',
          createdAt: reg.verifiedAt || new Date(),
        },
      });
      created++;
    } catch (error) {
      console.error(`Failed to create thesis for registration ${reg.id}:`, error);
    }
  }
  
  console.log(`Created ${created} thesis records`);
  console.log('Migration completed!');
}

migrateVerifiedRegistrations()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
```

### 8.4 Auto-Create Thesis Logic

Modify verification service to auto-create thesis:

```typescript
// server/src/modules/verification/verification.service.ts (modification)

// After setting registration status to VERIFIED:
async function onRegistrationVerified(registrationId: string) {
  // Create thesis record
  await this.prisma.thesis.create({
    data: {
      registrationId,
      status: 'IN_PROGRESS',
    },
  });
  
  // Send notification to student
  this.thesisGateway.notifyThesisCreated(registration.studentId, thesis);
}
```

---

## 9. Implementation Checklist

> **Status Legend**: ✅ Complete | 🔄 In Progress | ⬜ Not Started

### 9.1 Backend Tasks

```
✅ Database Schema
    ✅ Add ThesisStatus enum
    ✅ Add SubmissionType enum
    ✅ Create Thesis model
    ✅ Create ThesisSubmission model
    ✅ Add phase1Deadline to Semester
    ✅ Add phase2Deadline to Semester
    ✅ Add thesis relation to Registration
    ✅ Run migration: npx prisma db push

⬜ Data Migration
    ⬜ Create migration script for existing VERIFIED registrations
    ⬜ Test migration on development database
    ⬜ Run migration on production

✅ Thesis Module
    ✅ Create thesis.module.ts
    ✅ Create thesis.controller.ts
    ✅ Create thesis.service.ts
    ✅ Create DTOs (create-submission.dto.ts, etc.)
    ✅ Implement GET /api/thesis/my-thesis
    ✅ Implement POST /api/thesis/:id/submit
    ✅ Implement GET /api/thesis/:id/submissions
    ✅ Implement DELETE /api/thesis/:id/submissions/:submissionId
    ✅ Implement GET /api/thesis/instructor/students
    ✅ Implement file upload endpoint
    ✅ Implement file download endpoint

✅ Auto-Create Thesis
    ✅ Modify verification.processor.ts
    ✅ Add thesis creation on VERIFIED status
    ⬜ Add WebSocket notification

⬜ Notifications
    ⬜ Create deadline reminder scheduler
    ⬜ Implement submission notification
    ⬜ Add thesis WebSocket gateway

✅ Update Semester Module
    ✅ Add phase1Deadline and phase2Deadline to DTOs
    ⬜ Update semester form validation
    ⬜ Update semester CRUD endpoints
```

### 9.2 Frontend Tasks

```
✅ Types and Services
    ✅ Add ThesisStatus type
    ✅ Add SubmissionType type
    ✅ Add Thesis interface
    ✅ Add ThesisSubmission interface
    ✅ Add thesis service methods to api.ts

✅ Hooks
    ✅ Create useThesis hook
    ✅ Create useSubmissions hook (included in useThesis)

✅ Components
    ✅ Create ThesisProgressCard
    ✅ Create ThesisDeadlineBanner
    ✅ Create SubmissionForm
    ✅ Create SubmissionList
    ⬜ Create SubmissionCard (combined into SubmissionList)
    ⬜ Create ReportUploader (combined into SubmissionForm)
    ⬜ Create RepositoryInput (combined into SubmissionForm)
    ✅ Create ThesisStatusBadge

✅ Pages
    ✅ Create MyThesis.tsx page
    ✅ Update StudentDashboard with thesis section
    ⬜ Create StudentTheses.tsx (instructor view)

✅ Navigation
    ✅ Add "My Thesis" to student sidebar
    ⬜ Add "Student Theses" to instructor sidebar
    ✅ Add routes to App.tsx

⬜ Admin Features
    ⬜ Add deadline fields to semester form
    ⬜ Add thesis statistics to admin dashboard
```

### 9.3 Testing Tasks

```
⬜ Backend Tests
    ⬜ Unit tests for thesis.service.ts
    ⬜ Unit tests for submission validation
    ⬜ Integration tests for thesis creation flow
    ⬜ E2E tests for submission endpoints

⬜ Frontend Tests
    ⬜ Component tests for SubmissionForm
    ⬜ Hook tests for useThesis
    ⬜ E2E tests for submission flow
```

### 9.4 Deployment Checklist

```
⬜ Pre-deployment
    ⬜ Backup production database
    ⬜ Test migrations on staging
    ⬜ Test data migration script
    ⬜ Configure file storage (uploads directory)
    ⬜ Prepare rollback plan

⬜ Phase 1: Database
    ⬜ Run schema migration
    ⬜ Verify new tables created
    ⬜ Run data migration for existing registrations
    ⬜ Verify thesis records created

⬜ Phase 2: Backend
    ⬜ Deploy backend changes
    ⬜ Verify API endpoints working
    ⬜ Test file upload functionality
    ⬜ Verify notification scheduler running

⬜ Phase 3: Frontend
    ⬜ Deploy frontend changes
    ⬜ Verify My Thesis page loads
    ⬜ Test submission flow
    ⬜ Verify instructor view works

⬜ Post-deployment
    ⬜ Monitor error logs
    ⬜ Verify deadline reminders sending
    ⬜ Check file storage usage
    ⬜ Update user documentation
```

---

## 10. Testing Plan

### 10.1 Unit Tests

```typescript
// server/src/modules/thesis/thesis.service.spec.ts

describe('ThesisService', () => {
  describe('getMyThesis', () => {
    it('should return thesis for verified student', async () => {});
    it('should return null if no verified registration', async () => {});
    it('should filter by semester', async () => {});
  });

  describe('submitDeliverable', () => {
    it('should create report submission', async () => {});
    it('should create repository submission', async () => {});
    it('should update thesis status to PHASE1_SUBMITTED', async () => {});
    it('should reject submission after deadline', async () => {});
    it('should reject if not thesis owner', async () => {});
  });

  describe('deleteSubmission', () => {
    it('should delete own submission', async () => {});
    it('should reject deletion after deadline', async () => {});
    it('should reject deletion by non-owner', async () => {});
  });
});
```

### 10.2 Integration Tests

```typescript
// server/test/thesis.e2e-spec.ts

describe('Thesis Flow (e2e)', () => {
  it('should create thesis when registration is verified', async () => {
    // 1. Create registration
    // 2. Accept registration (instructor)
    // 3. Verify registration (admin)
    // 4. Check thesis was created
  });

  it('should allow student to submit phase 1 report', async () => {
    // 1. Get thesis
    // 2. Upload PDF file
    // 3. Verify submission created
    // 4. Check status changed to PHASE1_SUBMITTED
  });

  it('should allow student to add repository link', async () => {
    // 1. Get thesis
    // 2. Add GitHub link
    // 3. Verify submission created
  });

  it('should allow instructor to view student submissions', async () => {
    // 1. Student submits
    // 2. Instructor fetches students' theses
    // 3. Verify submission visible
  });
});
```

### 10.3 E2E Test Scenarios

| Scenario | Steps | Expected Result |
|----------|-------|-----------------|
| **Student submits Phase 1 report** | 1. Login as student<br>2. Go to My Thesis<br>3. Upload PDF<br>4. Add description<br>5. Submit | Submission created, status changes to PHASE1_SUBMITTED |
| **Student adds repository** | 1. Login as student<br>2. Go to My Thesis<br>3. Click Add Repository<br>4. Enter GitHub URL<br>5. Submit | Repository submission created |
| **Instructor views submissions** | 1. Login as instructor<br>2. Go to Student Theses<br>3. Select student | Student's submissions visible |
| **Deadline reminder sent** | 1. Set deadline 7 days from now<br>2. Run scheduler<br>3. Check notifications | Reminder notification sent to student |
| **Late submission blocked** | 1. Set deadline in past<br>2. Try to submit | Error: Deadline passed |

---

## Appendix A: File Upload Configuration

### Server Configuration

```typescript
// server/src/modules/thesis/thesis.module.ts

import { MulterModule } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';

@Module({
  imports: [
    MulterModule.register({
      storage: diskStorage({
        destination: './uploads/thesis',
        filename: (req, file, callback) => {
          const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
          callback(null, `${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
      fileFilter: (req, file, callback) => {
        // Only allow PDF and DOCX
        const allowedMimes = [
          'application/pdf',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ];
        if (allowedMimes.includes(file.mimetype)) {
          callback(null, true);
        } else {
          callback(new BadRequestException('Only PDF and DOCX files are allowed'), false);
        }
      },
      limits: {
        fileSize: 50 * 1024 * 1024, // 50MB max
      },
    }),
  ],
})
export class ThesisModule {}
```

### Upload Directory Structure

```
server/
└── uploads/
    └── thesis/
        ├── 1704067200000-123456789.pdf
        ├── 1704067200001-987654321.docx
        └── ...
```

---

## Appendix B: Questions for Department (Optional)

If further clarification is needed:

1. **File Size Limits**: What is the maximum file size for reports? (Default: 50MB)
2. **File Naming**: Are there specific naming conventions required for submitted files?
3. **Revision History**: Should the system track multiple submissions per phase (revisions)?
4. **Defense Phase**: Is there a Phase 3 for defense/presentation beyond the final report?
5. **Grading Integration**: Will grading ever be integrated into this system?
6. **Archive Policy**: How long should thesis files be retained after completion?
7. **Repository Validation**: Should the system validate GitHub/GitLab URLs are accessible?

---

## Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | Jan 13, 2026 | System | Initial design document |

---

*End of Document*

