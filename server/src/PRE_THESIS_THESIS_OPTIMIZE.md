# Pre-Thesis and Thesis Separation - Optimization Plan

## Overview

This document outlines the complete separation of Pre-Thesis and Thesis workflows with clear naming conventions and data models.

---

## Current Problems

1. **Confusing Naming**: `Registration` is used for both pre-thesis applications AND thesis enrollments
2. **Mixed Logic**: Same model handles two different workflows with different purposes
3. **Unclear Purpose**: `registrationType` field tries to distinguish but causes confusion
4. **Topic Confusion**: Topics are currently used for both pre-thesis and thesis (thesis shouldn't have topics)

---

## Proposed Solution

### Business Logic Separation

#### Pre-Thesis Flow (Student-Initiated)
```
Student → Browse Topics → Apply → Instructor Review → Admin Verification → DONE
```
- Students browse **Pre-Thesis Topics**
- Students submit **Pre-Thesis Applications**
- Instructor accepts/denies applications
- Admin verifies against EDUSoft enrollment data
- **NO thesis creation** - this is just for pre-thesis course

#### Thesis Flow (Instructor-Initiated)
```
Instructor → Create Thesis → System Creates Enrollments → Admin Verification → Thesis Execution
```
- **NO topic browsing** - instructor creates thesis directly
- Instructor assigns students to thesis
- System creates **Thesis Enrollments** for admin verification
- Admin verifies students are eligible (enrolled in EDUSoft for thesis course)
- Students execute thesis (submit reports, repositories)

---

## Database Schema Changes

### Renamed/New Models

| Current Name | New Name | Purpose |
|--------------|----------|---------|
| `Topic` | `PreThesisTopic` | Topics for pre-thesis course only |
| `TopicTemplate` | `PreThesisTopicTemplate` | Templates for pre-thesis topics |
| `Registration` (PRE_THESIS) | `PreThesisApplication` | Student applications for pre-thesis topics |
| `Registration` (THESIS) | `ThesisEnrollment` | Verification records for thesis students |
| `RegistrationForm` | `PreThesisApplicationForm` | Signature forms for pre-thesis applications |

### Removed Items

- `RegistrationType` enum - no longer needed (separate tables)
- `registrationType` field - removed from models

---

### New Schema Definition

```prisma
// ============ PRE-THESIS MODELS ============

model PreThesisTopicTemplate {
  id                 String    @id @default(uuid())
  titleVn            String    @db.Text
  titleEn            String?   @db.Text
  description        String    @db.Text
  topicType          TopicType
  phase1Requirements String?   @db.Text
  phase2Requirements String?   @db.Text
  prerequisites      String?   @db.Text
  references         Json?
  extraInstructors   Json?
  programTypes       String[]
  defaultMaxStudents Int       @default(1)
  isActive           Boolean   @default(true)

  instructorId  String
  instructor    User              @relation("InstructorPreThesisTemplates", fields: [instructorId], references: [id])
  derivedTopics PreThesisTopic[]  @relation("TemplateToPreThesisTopic")

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@map("pre_thesis_topic_templates")
}

model PreThesisTopic {
  id                 String      @id @default(uuid())
  topicCode          String      @unique // Format: HK251-DCLV-010
  periodId           String
  period             Period      @relation(fields: [periodId], references: [id])
  topicType          TopicType
  titleVn            String      @db.Text
  titleEn            String?     @db.Text
  description        String      @db.Text
  phase1Requirements String?     @db.Text
  phase2Requirements String?     @db.Text
  maxStudents        Int         @default(1)
  currentStudents    Int         @default(0)
  programTypes       String[]
  prerequisites      String?     @db.Text
  references         Json?
  extraInstructors   Json?
  status             TopicStatus @default(ACTIVE)

  // Template reference (optional)
  templateId String?
  template   PreThesisTopicTemplate? @relation("TemplateToPreThesisTopic", fields: [templateId], references: [id])

  instructorId String
  instructor   User                   @relation("InstructorPreThesisTopics", fields: [instructorId], references: [id])
  applications PreThesisApplication[]

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([periodId])
  @@index([instructorId])
  @@index([periodId, status])
  @@map("pre_thesis_topics")
}

// Pre-thesis application status
enum PreThesisApplicationStatus {
  PENDING_INSTRUCTOR_REVIEW
  INSTRUCTOR_ACCEPTED
  INSTRUCTOR_DENIED
  VERIFIED
  INVALID_CREDITS
  NOT_ENROLLED_EDUSOFT
  ADMIN_REVOKED
}

model PreThesisApplication {
  id        String   @id @default(uuid())
  studentId String
  student   User     @relation(fields: [studentId], references: [id])
  periodId  String
  period    Period   @relation(fields: [periodId], references: [id], onDelete: Cascade)
  topicId   String
  topic     PreThesisTopic @relation(fields: [topicId], references: [id], onDelete: Cascade)

  status PreThesisApplicationStatus @default(PENDING_INSTRUCTOR_REVIEW)

  // Application details
  thesisTitle        String? @db.Text
  thesisGoals        String? @db.Text
  thesisRequirements String? @db.Text
  teamMember2Id      String?
  teamMember2Name    String?

  transcriptUrl     String?
  motivationLetter  String?   @db.Text
  instructorComment String?   @db.Text
  adminComment      String?   @db.Text
  reviewedBy        String?
  reviewedAt        DateTime?
  verifiedBy        String?
  verifiedAt        DateTime?
  creditsClaimed    Int?
  creditsVerified   Int?

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  applicationForm PreThesisApplicationForm?

  @@unique([studentId, topicId])
  @@index([studentId])
  @@index([periodId])
  @@index([topicId])
  @@index([status])
  @@index([periodId, status])
  @@map("pre_thesis_applications")
}

model PreThesisApplicationForm {
  id            String               @id @default(uuid())
  applicationId String               @unique
  application   PreThesisApplication @relation(fields: [applicationId], references: [id], onDelete: Cascade)

  studentSignaturePath    String?
  instructorSignaturePath String?
  studentSignedAt         DateTime?
  instructorSignedAt      DateTime?
  allSigned               Boolean @default(false)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([applicationId])
  @@map("pre_thesis_application_forms")
}

// ============ THESIS MODELS ============

// Thesis enrollment status (for admin verification)
enum ThesisEnrollmentStatus {
  PENDING_VERIFICATION    // Waiting for admin to verify
  VERIFIED                // Student confirmed enrolled in EDUSoft
  NOT_ENROLLED_EDUSOFT    // Student not found in EDUSoft
  INVALID_CREDITS         // Student doesn't meet credit requirements
  ADMIN_REVOKED           // Admin manually revoked
}

model ThesisEnrollment {
  id        String   @id @default(uuid())
  studentId String
  student   User     @relation(fields: [studentId], references: [id])
  periodId  String
  period    Period   @relation(fields: [periodId], references: [id], onDelete: Cascade)
  thesisId  String
  thesis    Thesis   @relation(fields: [thesisId], references: [id], onDelete: Cascade)

  status ThesisEnrollmentStatus @default(PENDING_VERIFICATION)

  // Verification details
  adminComment    String?   @db.Text
  verifiedBy      String?
  verifiedAt      DateTime?
  creditsVerified Int?

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@unique([studentId, thesisId])
  @@index([studentId])
  @@index([periodId])
  @@index([thesisId])
  @@index([status])
  @@index([periodId, status])
  @@map("thesis_enrollments")
}

model Thesis {
  id           String @id @default(uuid())
  periodId     String
  period       Period @relation(fields: [periodId], references: [id], onDelete: Cascade)
  instructorId String
  instructor   User   @relation("InstructorTheses", fields: [instructorId], references: [id])

  // Student 1 (primary) - REQUIRED
  student1Id            String
  student1              User    @relation("ThesisStudent1", fields: [student1Id], references: [id])
  student1UserId        String
  student1Name          String
  student1PersonalEmail String?
  student1Phone         String?

  // Student 2 (optional)
  student2Id            String?
  student2              User?   @relation("ThesisStudent2", fields: [student2Id], references: [id])
  student2UserId        String?
  student2Name          String?
  student2PersonalEmail String?
  student2Phone         String?

  // Project details
  thesisTitle        String  @db.Text
  goals              String  @db.Text
  agreedRequirements String? @db.Text
  extraInstructors   Json?
  notes              String? @db.Text

  status ThesisStatus @default(IN_PROGRESS)

  // Relations
  enrollments ThesisEnrollment[]   // Enrollment records for verification
  submissions ThesisSubmission[]

  // Timestamps
  phase1SubmittedAt DateTime?
  phase2SubmittedAt DateTime?
  completedAt       DateTime?

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@unique([periodId, student1Id])
  @@index([student1Id])
  @@index([student2Id])
  @@index([periodId])
  @@index([instructorId])
  @@index([status])
  @@map("theses")
}
```

---

## Module Renaming

### Server Modules

| Current Module | New Module | Purpose |
|----------------|------------|---------|
| `topics/` | `pre-thesis-topics/` | Pre-thesis topic management |
| `topic-templates/` | `pre-thesis-topic-templates/` | Pre-thesis topic templates |
| `registrations/` | `pre-thesis-applications/` | Student applications for pre-thesis |
| `registration-forms/` | `pre-thesis-application-forms/` | Signature forms |
| `thesis/` | `thesis/` | Thesis management (keep name) |
| - (new) | `thesis-enrollments/` | Thesis enrollment verification |

### Service Methods Renaming

#### Pre-Thesis Topics Service
```typescript
// Before
TopicsService.create()
TopicsService.findByPeriod()

// After
PreThesisTopicsService.create()
PreThesisTopicsService.findByPeriod()
```

#### Pre-Thesis Applications Service
```typescript
// Before
RegistrationsService.apply()
RegistrationsService.review()

// After
PreThesisApplicationsService.apply()
PreThesisApplicationsService.review()
```

#### Thesis Enrollments Service (NEW)
```typescript
// New service for thesis enrollment verification
ThesisEnrollmentsService.findByThesis()
ThesisEnrollmentsService.findByPeriod()
ThesisEnrollmentsService.verify()
ThesisEnrollmentsService.verifyBatch()
```

---

## API Endpoint Changes

### Pre-Thesis Topics

| Current | New |
|---------|-----|
| `GET /topics` | `GET /pre-thesis-topics` |
| `POST /topics` | `POST /pre-thesis-topics` |
| `GET /topics/:id` | `GET /pre-thesis-topics/:id` |
| `PUT /topics/:id` | `PUT /pre-thesis-topics/:id` |
| `DELETE /topics/:id` | `DELETE /pre-thesis-topics/:id` |
| `GET /topics/period/:periodId` | `GET /pre-thesis-topics/period/:periodId` |

### Pre-Thesis Topic Templates

| Current | New |
|---------|-----|
| `GET /topic-templates` | `GET /pre-thesis-topic-templates` |
| `POST /topic-templates` | `POST /pre-thesis-topic-templates` |
| `GET /topic-templates/my` | `GET /pre-thesis-topic-templates/my` |
| `POST /topic-templates/:id/clone/:periodId` | `POST /pre-thesis-topic-templates/:id/clone/:periodId` |

### Pre-Thesis Applications

| Current | New |
|---------|-----|
| `POST /registrations/apply` | `POST /pre-thesis-applications/apply` |
| `GET /registrations/my` | `GET /pre-thesis-applications/my` |
| `GET /registrations/instructor/pending` | `GET /pre-thesis-applications/instructor/pending` |
| `POST /registrations/:id/review` | `POST /pre-thesis-applications/:id/review` |
| `GET /registrations` | `GET /pre-thesis-applications` |

### Pre-Thesis Application Forms

| Current | New |
|---------|-----|
| `POST /registration-forms/:id/student-signature` | `POST /pre-thesis-application-forms/:id/student-signature` |
| `POST /registration-forms/:id/instructor-signature` | `POST /pre-thesis-application-forms/:id/instructor-signature` |
| `GET /registration-forms/:id/status` | `GET /pre-thesis-application-forms/:id/status` |
| `GET /registration-forms/:id/download/base` | `GET /pre-thesis-application-forms/:id/download/base` |
| `GET /registration-forms/:id/download/signed` | `GET /pre-thesis-application-forms/:id/download/signed` |

### Thesis (Updated)

| Current | New/Updated |
|---------|-------------|
| `POST /thesis` | `POST /thesis` (same - instructor creates) |
| `GET /thesis/my-thesis` | `GET /thesis/my` (simplified) |
| `PATCH /thesis/:id/info` | `PATCH /thesis/:id` (simplified) |
| `GET /thesis/instructor/students` | `GET /thesis/instructor/my-students` |
| `GET /thesis/admin/all` | `GET /thesis/admin/all` (same) |

### Thesis Enrollments (NEW)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/thesis-enrollments` | GET | List all enrollments (Admin) |
| `/thesis-enrollments/period/:periodId` | GET | Get enrollments by period (Admin) |
| `/thesis-enrollments/thesis/:thesisId` | GET | Get enrollments for thesis (Instructor/Admin) |
| `/thesis-enrollments/:id/verify` | POST | Verify single enrollment (Admin) |
| `/thesis-enrollments/verify-batch` | POST | Verify batch from EDUSoft (Admin) |

### Course Enrollments (EDUSoft Upload)

| Current | New/Updated |
|---------|-------------|
| `POST /verification/upload` | `POST /course-enrollments/upload` |
| `GET /verification/batches` | `GET /course-enrollments/batches` |

---

## Verification Flow Changes

### Pre-Thesis Verification

```typescript
// Upload EDUSoft Excel for PRE_THESIS course
POST /course-enrollments/upload
Body: { periodId, courseType: "PRE_THESIS", file: Excel }

// System verifies pre-thesis applications against enrollment data
// Updates PreThesisApplication.status to VERIFIED or NOT_ENROLLED_EDUSOFT
```

### Thesis Verification

```typescript
// Upload EDUSoft Excel for THESIS course
POST /course-enrollments/upload
Body: { periodId, courseType: "THESIS", file: Excel }

// System verifies thesis enrollments against enrollment data
// Updates ThesisEnrollment.status to VERIFIED or NOT_ENROLLED_EDUSOFT
```

---

## Migration Strategy

### Phase 1: Create New Tables (Non-Breaking)
1. Create new `pre_thesis_topics` table
2. Create new `pre_thesis_applications` table
3. Create new `pre_thesis_application_forms` table
4. Create new `thesis_enrollments` table
5. Keep old tables for now

### Phase 2: Data Migration
1. Migrate Topic → PreThesisTopic
2. Migrate Registration (PRE_THESIS_APPLICATION) → PreThesisApplication
3. Migrate Registration (THESIS_REGISTRATION) → ThesisEnrollment
4. Migrate RegistrationForm → PreThesisApplicationForm

### Phase 3: Update Application Code
1. Update all services to use new models
2. Update all controllers with new endpoints
3. Update all DTOs

### Phase 4: Remove Old Tables
1. Drop old `topics` table
2. Drop old `topic_templates` table
3. Drop old `registrations` table
4. Drop old `registration_forms` table

---

## Benefits

1. **Clear Separation**: Pre-thesis and thesis are completely separate flows
2. **Intuitive Naming**: Names reflect actual purpose (Application vs Enrollment)
3. **Simpler Logic**: No more `registrationType` checks everywhere
4. **Better API**: Endpoints clearly indicate what they handle
5. **Easier Maintenance**: Changes to one flow don't affect the other
6. **Cleaner Code**: Services are focused on single responsibility

---

## Implementation Checklist

### Database
- [ ] Create migration for new tables
- [ ] Create data migration script
- [ ] Test migration on development database

### Backend Modules
- [ ] Create `pre-thesis-topics` module
- [ ] Create `pre-thesis-topic-templates` module
- [ ] Create `pre-thesis-applications` module
- [ ] Create `pre-thesis-application-forms` module
- [ ] Create `thesis-enrollments` module
- [ ] Update `thesis` module
- [ ] Update `course-enrollments` module for both course types

### Frontend Updates
- [ ] Update API client for new endpoints
- [ ] Update topic browsing to use pre-thesis endpoints
- [ ] Update application flow to use pre-thesis endpoints
- [ ] Update thesis management
- [ ] Create thesis enrollment verification UI

### Testing
- [ ] Test pre-thesis application flow end-to-end
- [ ] Test thesis creation and enrollment flow
- [ ] Test verification for both course types
- [ ] Test signature workflow for pre-thesis applications

---

**Document Version:** 1.0
**Created:** January 31, 2026
**Status:** Planned
