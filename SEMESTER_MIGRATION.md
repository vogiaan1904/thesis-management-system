# Multi-Semester Feature - Design & Migration Plan

> **Document Version**: 1.0  
> **Created**: December 22, 2024  
> **Status**: Planning

---

## Table of Contents

1. [Overview](#1-overview)
2. [Current System Analysis](#2-current-system-analysis)
3. [Database Schema Changes](#3-database-schema-changes)
4. [Semester Lifecycle](#4-semester-lifecycle)
5. [API Changes](#5-api-changes)
6. [Frontend Changes](#6-frontend-changes)
7. [Impact Analysis by Role](#7-impact-analysis-by-role)
8. [Migration Strategy](#8-migration-strategy)
9. [Implementation Checklist](#9-implementation-checklist)
10. [Testing Plan](#10-testing-plan)

---

## 1. Overview

### 1.1 Problem Statement

The current thesis registration system is designed for a single semester operation. There is no structured way to:
- Manage multiple semesters
- Allow instructors to reuse topics across semesters
- Archive historical registration data
- Configure different registration periods per semester

### 1.2 Proposed Solution

Implement a multi-semester feature that allows:
- **Instructors**: Clone existing topics or create new ones for each semester
- **Students**: Register only during active registration periods
- **Admin**: Manage semester lifecycle and perform semester-specific verification

### 1.3 Key Features

| Feature | Description |
|---------|-------------|
| Semester Entity | Dedicated model for semester management with lifecycle states |
| Topic Templates | Reusable topic definitions that can be cloned into semesters |
| Semester Lifecycle | PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION |
| Period-based Access | Actions restricted based on semester status |
| Historical Data | All past semesters archived and accessible for reference |

### 1.4 Important Concepts: `isActive` vs `status`

**⚠️ These are two different things:**

| Concept | Type | Description |
|---------|------|-------------|
| **`isActive`** | Boolean | Marks which semester is the "default" semester the system should show users when they log in. **Only ONE semester can be active at a time.** |
| **`status`** | Enum | The lifecycle phase of the semester: `PLANNING` → `REGISTRATION` → `REVIEW` → `VERIFICATION` → `EXECUTION` |

**Example:**
- HK252 has `isActive: true` and `status: PLANNING`
- This means HK252 is the default semester shown to users, and it's currently in the Planning phase

**Workflow:**
1. Admin creates semester HK252 with status `PLANNING`
2. Admin clicks "Set as Active" → `isActive` becomes `true`
3. Now when instructors/students log in, they see HK252 by default
4. Admin transitions status: `PLANNING` → `REGISTRATION` → ... → `EXECUTION`
5. Users can always switch to view any semester (including those in execution phase) using the semester dropdown

---

## 2. Current System Analysis

### 2.1 Existing Schema

```prisma
// Current Topic model
model Topic {
  id                 String      @id @default(uuid())
  topicCode          String      @unique  // HK251-DCLV-010
  semester           String                // "HK251" - just a string!
  topicType          TopicType
  titleVn            String      @db.Text
  // ... other fields
}

// Current VerificationBatch
model VerificationBatch {
  id         String   @id @default(uuid())
  semester   String   // Just a string reference
  // ... other fields
}
```

### 2.2 Current Limitations

| Aspect | Current State | Limitation |
|--------|---------------|------------|
| **Semester** | String field on Topic | No lifecycle, no configuration |
| **Topic Codes** | `HK251-DCLV-010` | Hard-coded semester prefix |
| **Registration Period** | Environment variables | Single global period |
| **Topic Reuse** | Manual recreation | No clone/template feature |
| **Dashboard** | Shows all data | No semester filtering |
| **Verification** | Has semester string | No relation to semester entity |

### 2.3 Current Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    CURRENT SINGLE-SEMESTER FLOW                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Instructor                Student                Admin         │
│      │                        │                      │          │
│  Create Topic ───────────▶ Browse Topics            │          │
│      │                        │                      │          │
│      │                    Apply for Topic            │          │
│      │                        │                      │          │
│  Review App ◀────────────────┘                      │          │
│      │                                               │          │
│  Accept/Deny                                         │          │
│      │                                               │          │
│      └──────────────────────────────────────▶ Upload EDUSoft   │
│                                                      │          │
│                                                  Verify         │
│                                                      │          │
│                                                  Complete       │
│                                                                 │
│  ⚠️ No semester boundaries                                      │
│  ⚠️ No period restrictions                                      │
│  ⚠️ Topics exist forever                                        │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 3. Database Schema Changes

### 3.1 New Enums

```prisma
// prisma/schema.prisma

enum SemesterStatus {
  PLANNING          // Instructors prepare topics
  REGISTRATION      // Students can apply
  REVIEW            // Instructors review applications  
  VERIFICATION      // Admin verifies with EDUSoft
  EXECUTION         // Thesis execution in progress
}
```

### 3.2 New Semester Model

```prisma
model Semester {
  id                      String         @id @default(uuid())
  code                    String         @unique  // "HK251", "HK252"
  name                    String                  // "Học kỳ 1 năm 2025"
  academicYear            String                  // "2024-2025"
  status                  SemesterStatus @default(PLANNING)
  
  // Period Configuration
  planningStartDate       DateTime?
  planningEndDate         DateTime?
  registrationStartDate   DateTime?
  registrationEndDate     DateTime?
  reviewDeadline          DateTime?
  verificationDate        DateTime?
  
  // Settings
  maxApplicationsPerStudent Int          @default(3)
  isActive                Boolean        @default(false)
  
  // Relations
  topics                  Topic[]
  verificationBatches     VerificationBatch[]
  
  createdAt               DateTime       @default(now())
  updatedAt               DateTime       @updatedAt
  
  @@map("semesters")
}
```

### 3.3 New TopicTemplate Model

```prisma
// Master topic template that can be cloned into semesters
model TopicTemplate {
  id                 String      @id @default(uuid())
  titleVn            String      @db.Text
  titleEn            String?     @db.Text
  description        String      @db.Text
  topicType          TopicType
  phase1Requirements String?     @db.Text
  phase2Requirements String?     @db.Text
  prerequisites      String?     @db.Text
  references         Json?       // Array of { text: string; url?: string }
  programTypes       String[]
  department         String
  defaultMaxStudents Int         @default(1)
  
  // Relations
  instructorId       String
  instructor         User        @relation("InstructorTemplates", fields: [instructorId], references: [id])
  derivedTopics      Topic[]     @relation("TemplateToTopic")
  
  isActive           Boolean     @default(true)
  createdAt          DateTime    @default(now())
  updatedAt          DateTime    @updatedAt
  
  @@map("topic_templates")
}
```

### 3.4 Modified Topic Model

```prisma
model Topic {
  id                 String      @id @default(uuid())
  topicCode          String      @unique  // HK251-DCLV-010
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
  status             TopicStatus @default(ACTIVE)
  department         String
  
  // CHANGED: Semester relation (replaces string field)
  semesterId         String
  semester           Semester    @relation(fields: [semesterId], references: [id])
  
  // NEW: Template reference (optional)
  templateId         String?
  template           TopicTemplate? @relation("TemplateToTopic", fields: [templateId], references: [id])
  
  // Existing relations
  instructorId       String
  instructor         User        @relation("InstructorTopics", fields: [instructorId], references: [id])
  registrations      Registration[]
  
  createdAt          DateTime    @default(now())
  updatedAt          DateTime    @updatedAt
  
  @@map("topics")
}
```

### 3.5 Modified User Model

```prisma
model User {
  id           String   @id @default(uuid())
  userId       String   @unique
  fullName     String
  email        String   @unique
  password     String
  role         UserRole @default(STUDENT)
  department   String?
  major        String?
  program      String?
  isActive     Boolean  @default(true)

  // Existing Relations
  registrations Registration[]
  topics        Topic[]        @relation("InstructorTopics")
  
  // NEW: Topic templates relation
  topicTemplates TopicTemplate[] @relation("InstructorTemplates")

  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  @@map("users")
}
```

### 3.6 Modified VerificationBatch Model

```prisma
model VerificationBatch {
  id         String   @id @default(uuid())
  fileName   String
  filePath   String
  uploadedBy String
  results    Json
  errors     String?  @db.Text
  
  // CHANGED: Semester relation (replaces string field)
  semesterId String
  semester   Semester @relation(fields: [semesterId], references: [id])
  
  createdAt  DateTime @default(now())
  
  @@map("verification_batches")
}
```

### 3.7 Complete Updated Schema

```prisma
// prisma/schema.prisma - FULL UPDATED VERSION

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ============ ENUMS ============

enum UserRole {
  STUDENT
  INSTRUCTOR
  DEPARTMENT
  ADMIN
}

enum TopicType {
  DCLV
  DACN
  DAMHKTMT
  LVTN
  DATN
}

enum TopicStatus {
  ACTIVE
  INACTIVE
  FULL
}

enum RegistrationStatus {
  PENDING_INSTRUCTOR_REVIEW
  INSTRUCTOR_ACCEPTED
  INSTRUCTOR_DENIED
  VERIFIED
  INVALID_CREDITS
  NOT_ENROLLED_EDUSOFT
  DEPARTMENT_REVOKED
}

enum SemesterStatus {
  PLANNING
  REGISTRATION
  REVIEW
  VERIFICATION
  EXECUTION
}

// ============ MODELS ============

model User {
  id             String          @id @default(uuid())
  userId         String          @unique
  fullName       String
  email          String          @unique
  password       String
  role           UserRole        @default(STUDENT)
  department     String?
  major          String?
  program        String?
  isActive       Boolean         @default(true)

  registrations  Registration[]
  topics         Topic[]         @relation("InstructorTopics")
  topicTemplates TopicTemplate[] @relation("InstructorTemplates")

  createdAt      DateTime        @default(now())
  updatedAt      DateTime        @updatedAt

  @@map("users")
}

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

  topics                    Topic[]
  verificationBatches       VerificationBatch[]

  createdAt                 DateTime          @default(now())
  updatedAt                 DateTime          @updatedAt

  @@map("semesters")
}

model TopicTemplate {
  id                 String    @id @default(uuid())
  titleVn            String    @db.Text
  titleEn            String?   @db.Text
  description        String    @db.Text
  topicType          TopicType
  phase1Requirements String?   @db.Text
  phase2Requirements String?   @db.Text
  prerequisites      String?   @db.Text
  references         Json?
  programTypes       String[]
  department         String
  defaultMaxStudents Int       @default(1)
  isActive           Boolean   @default(true)

  instructorId       String
  instructor         User      @relation("InstructorTemplates", fields: [instructorId], references: [id])
  derivedTopics      Topic[]   @relation("TemplateToTopic")

  createdAt          DateTime  @default(now())
  updatedAt          DateTime  @updatedAt

  @@map("topic_templates")
}

model Topic {
  id                 String        @id @default(uuid())
  topicCode          String        @unique
  topicType          TopicType
  titleVn            String        @db.Text
  titleEn            String?       @db.Text
  description        String        @db.Text
  phase1Requirements String?       @db.Text
  phase2Requirements String?       @db.Text
  maxStudents        Int           @default(1)
  currentStudents    Int           @default(0)
  programTypes       String[]
  prerequisites      String?       @db.Text
  references         Json?
  status             TopicStatus   @default(ACTIVE)
  department         String

  semesterId         String
  semester           Semester      @relation(fields: [semesterId], references: [id])
  templateId         String?
  template           TopicTemplate? @relation("TemplateToTopic", fields: [templateId], references: [id])
  instructorId       String
  instructor         User          @relation("InstructorTopics", fields: [instructorId], references: [id])
  registrations      Registration[]

  createdAt          DateTime      @default(now())
  updatedAt          DateTime      @updatedAt

  @@map("topics")
}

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

model VerificationBatch {
  id         String   @id @default(uuid())
  fileName   String
  filePath   String
  uploadedBy String
  results    Json
  errors     String?  @db.Text

  semesterId String
  semester   Semester @relation(fields: [semesterId], references: [id])

  createdAt  DateTime @default(now())

  @@map("verification_batches")
}
```

---

## 4. Semester Lifecycle

### 4.1 Status Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         SEMESTER LIFECYCLE                                   │
└─────────────────────────────────────────────────────────────────────────────┘

┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│   PLANNING   │───▶│ REGISTRATION │───▶│    REVIEW    │───▶│ VERIFICATION │
│              │    │              │    │              │    │              │
│ Duration:    │    │ Duration:    │    │ Duration:    │    │ Duration:    │
│ ~2 weeks     │    │ ~2 weeks     │    │ ~1 week      │    │ ~1 week      │
│              │    │              │    │              │    │              │
│ Who:         │    │ Who:         │    │ Who:         │    │ Who:         │
│ • Instructor │    │ • Student    │    │ • Instructor │    │ • Admin      │
│ • Admin      │    │ • Instructor │    │              │    │              │
│              │    │              │    │              │    │              │
│ Actions:     │    │ Actions:     │    │ Actions:     │    │ Actions:     │
│ • Clone      │    │ • Browse     │    │ • Accept/    │    │ • Upload     │
│   topics     │    │   topics     │    │   Deny apps  │    │   EDUSoft    │
│ • Create new │    │ • Apply      │    │              │    │ • Verify     │
│   topics     │    │              │    │              │    │ • Revoke     │
│ • Configure  │    │              │    │              │    │              │
│   slots      │    │              │    │              │    │              │
└──────────────┘    └──────────────┘    └──────────────┘    └──────────────┘
                                                                   │
                                                                   ▼
                                                           ┌──────────────┐
                                                           │  EXECUTION   │
                                                           │              │
                                                           │ State:       │
                                                           │ • Archived   │
                                                           │ • Read-only  │
                                                           │ • Historical │
                                                           └──────────────┘
```

### 4.2 Status Transition Rules

| From Status | To Status | Conditions | Actions |
|-------------|-----------|------------|---------|
| PLANNING | REGISTRATION | All topics configured, dates set | Notify students |
| REGISTRATION | REVIEW | Registration end date passed | Close applications |
| REVIEW | VERIFICATION | Review deadline passed | Flag pending reviews |
| VERIFICATION | EXECUTION | Verification complete | Begin thesis execution phase |

### 4.3 Permissions by Semester Status

| Action | PLANNING | REGISTRATION | REVIEW | VERIFICATION | EXECUTION |
|--------|----------|--------------|--------|--------------|-----------|
| **Instructor** |
| Create topic | ✅ | ❌ | ❌ | ❌ | ❌ |
| Edit topic | ✅ | ✅ (limited) | ❌ | ❌ | ❌ |
| Delete topic | ✅ | ❌ | ❌ | ❌ | ❌ |
| Review application | ❌ | ✅ | ✅ | ❌ | ❌ |
| **Student** |
| Browse topics | ✅ (view) | ✅ | ✅ (view) | ✅ (view) | ✅ (view) |
| Apply for topic | ❌ | ✅ | ❌ | ❌ | ❌ |
| Withdraw application | ❌ | ✅ | ❌ | ❌ | ❌ |
| **Admin** |
| Manage semester | ✅ | ✅ | ✅ | ✅ | ❌ |
| Upload verification | ❌ | ❌ | ❌ | ✅ | ❌ |
| Revoke registration | ❌ | ❌ | ❌ | ✅ | ❌ |

---

## 5. API Changes

### 5.1 New Semester Endpoints

```typescript
// ============ SEMESTER MANAGEMENT (Admin only) ============

// Create a new semester
POST /api/semesters
Body: {
  code: string;                    // "HK252"
  name: string;                    // "Học kỳ 2 năm 2025"
  academicYear: string;            // "2024-2025"
  planningStartDate?: Date;
  planningEndDate?: Date;
  registrationStartDate?: Date;
  registrationEndDate?: Date;
  reviewDeadline?: Date;
  verificationDate?: Date;
  maxApplicationsPerStudent?: number;
}

// Get all semesters
GET /api/semesters
Query: { status?: SemesterStatus }
Response: Semester[]

// Get active semester (for students/instructors)
GET /api/semesters/active
Response: Semester | null

// Get semester by ID
GET /api/semesters/:id
Response: Semester with topics count, registrations count

// Update semester
PATCH /api/semesters/:id
Body: Partial<Semester>

// Transition semester status
PATCH /api/semesters/:id/transition
Body: { targetStatus: SemesterStatus }

// Set semester as active
POST /api/semesters/:id/activate

// Delete semester (only if PLANNING and no topics)
DELETE /api/semesters/:id
```

### 5.2 New Topic Template Endpoints

```typescript
// ============ TOPIC TEMPLATES (Instructor) ============

// Create topic template
POST /api/topic-templates
Body: {
  titleVn: string;
  titleEn?: string;
  description: string;
  topicType: TopicType;
  phase1Requirements?: string;
  phase2Requirements?: string;
  prerequisites?: string;
  references?: { text: string; url?: string }[];
  programTypes: string[];
  department: string;
  defaultMaxStudents: number;
}

// Get instructor's templates
GET /api/topic-templates
Response: TopicTemplate[]

// Get template by ID
GET /api/topic-templates/:id

// Update template
PATCH /api/topic-templates/:id

// Delete template
DELETE /api/topic-templates/:id

// Clone template to semester
POST /api/topic-templates/:id/clone
Body: {
  semesterId: string;
  maxStudents?: number;  // Override default
}
```

### 5.3 Modified Topic Endpoints

```typescript
// ============ TOPICS (Updated) ============

// Create topic (now requires semesterId)
POST /api/topics
Body: {
  semesterId: string;              // REQUIRED - NEW
  templateId?: string;             // Optional - NEW
  topicCode?: string;              // Auto-generated if not provided
  titleVn: string;
  titleEn?: string;
  description: string;
  topicType: TopicType;
  maxStudents: number;
  // ... other fields
}

// Get topics (with semester filter)
GET /api/topics
Query: {
  semesterId?: string;             // NEW - filter by semester
  status?: TopicStatus;
  search?: string;
  page?: number;
  limit?: number;
}

// Clone multiple topics to new semester
POST /api/topics/clone-bulk
Body: {
  sourceTopicIds: string[];
  targetSemesterId: string;
  adjustSlots?: Record<string, number>;  // { topicId: newMaxStudents }
}

// Get instructor's topics for semester
GET /api/topics/my-topics
Query: { semesterId?: string }     // NEW - filter by semester
```

### 5.4 Modified Registration Endpoints

```typescript
// ============ REGISTRATIONS (Updated) ============

// Apply for topic (validation updated)
POST /api/registrations/apply
Body: {
  topicId: string;
  creditsClaimed?: number;
  motivationLetter?: string;
}
// NEW: Validates semester.status === 'REGISTRATION'
// NEW: Validates within registration period
// NEW: Checks maxApplicationsPerStudent per semester

// Get registrations with semester filter
GET /api/registrations
Query: {
  semesterId?: string;             // NEW
  status?: RegistrationStatus;
  search?: string;
  page?: number;
  limit?: number;
}

// Get student's applications
GET /api/registrations/my-applications
Query: { semesterId?: string }     // NEW - filter by semester
```

### 5.5 Modified Verification Endpoints

```typescript
// ============ VERIFICATION (Updated) ============

// Upload EDUSoft (now requires semester in VERIFICATION status)
POST /api/verification/upload
Body (FormData): {
  file: File;
  semesterId: string;              // NEW - required
}
// Validates semester.status === 'VERIFICATION'

// Get verification history for semester
GET /api/verification/history
Query: { semesterId?: string }     // NEW - filter by semester
```

### 5.6 Updated Response Types

```typescript
// Topic with semester info
interface TopicResponse {
  id: string;
  topicCode: string;
  titleVn: string;
  titleEn?: string;
  description: string;
  topicType: TopicType;
  maxStudents: number;
  currentStudents: number;
  status: TopicStatus;
  department: string;
  programTypes: string[];
  prerequisites?: string;
  phase1Requirements?: string;
  phase2Requirements?: string;
  references?: { text: string; url?: string }[];
  
  // Relations
  instructorId: string;
  instructor: {
    id: string;
    userId: string;
    fullName: string;
    email: string;
    department?: string;
  };
  
  // NEW: Semester info
  semesterId: string;
  semester: {
    id: string;
    code: string;
    name: string;
    status: SemesterStatus;
    registrationStartDate?: Date;
    registrationEndDate?: Date;
  };
  
  // NEW: Template reference
  templateId?: string;
  template?: {
    id: string;
    titleVn: string;
  };
  
  createdAt: Date;
  updatedAt: Date;
}

// Semester response
interface SemesterResponse {
  id: string;
  code: string;
  name: string;
  academicYear: string;
  status: SemesterStatus;
  planningStartDate?: Date;
  planningEndDate?: Date;
  registrationStartDate?: Date;
  registrationEndDate?: Date;
  reviewDeadline?: Date;
  verificationDate?: Date;
  maxApplicationsPerStudent: number;
  isActive: boolean;
  
  // Counts
  _count?: {
    topics: number;
    verificationBatches: number;
  };
  
  // Stats (optional, for admin)
  stats?: {
    totalTopics: number;
    totalRegistrations: number;
    pendingReviews: number;
    acceptedRegistrations: number;
    verifiedRegistrations: number;
  };
  
  createdAt: Date;
  updatedAt: Date;
}
```

---

## 6. Frontend Changes

### 6.1 New Components

```
client/src/
├── components/
│   ├── common/
│   │   ├── SemesterSelector.tsx          # Dropdown to select semester
│   │   └── SemesterBadge.tsx             # Status badge for semester
│   ├── admin/
│   │   ├── SemesterManagement.tsx        # CRUD semesters
│   │   ├── SemesterTransitionModal.tsx   # Change semester status
│   │   └── SemesterCard.tsx              # Display semester info
│   └── instructor/
│       ├── TopicTemplateList.tsx         # List/manage templates
│       ├── TopicTemplateForm.tsx         # Create/edit template
│       ├── CloneTopicsModal.tsx          # Clone topics to semester
│       └── SemesterPlanningView.tsx      # Topics for specific semester
├── pages/
│   ├── admin/
│   │   └── SemesterSettings.tsx          # Semester management page
│   └── instructor/
│       └── TopicTemplates.tsx            # Template management page
├── contexts/
│   └── SemesterContext.tsx               # Current semester state
├── services/
│   ├── semester.service.ts               # Semester API calls
│   └── template.service.ts               # Template API calls
└── types/
    └── index.ts                          # Updated types
```

### 6.2 SemesterContext

```typescript
// client/src/contexts/SemesterContext.tsx

import { createContext, useContext, useState, useEffect, useMemo, ReactNode } from 'react';
import { semesterService } from '../services/semester.service';

interface Semester {
  id: string;
  code: string;
  name: string;
  academicYear: string;
  status: 'PLANNING' | 'REGISTRATION' | 'REVIEW' | 'VERIFICATION' | 'EXECUTION';
  registrationStartDate?: Date;
  registrationEndDate?: Date;
  isActive: boolean;
}

interface SemesterContextType {
  currentSemester: Semester | null;
  availableSemesters: Semester[];
  activeSemesters: Semester[];  // Non-completed semesters
  setCurrentSemester: (semester: Semester) => void;
  isRegistrationOpen: boolean;
  canApply: boolean;
  canReview: boolean;
  canVerify: boolean;
  loading: boolean;
  refreshSemesters: () => Promise<void>;
}

const SemesterContext = createContext<SemesterContextType | null>(null);

export function SemesterProvider({ children }: { children: ReactNode }) {
  const [currentSemester, setCurrentSemester] = useState<Semester | null>(null);
  const [availableSemesters, setAvailableSemesters] = useState<Semester[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSemesters = async () => {
    try {
      const [active, all] = await Promise.all([
        semesterService.getActive(),
        semesterService.getAll()
      ]);
      
      setAvailableSemesters(all);
      
      // Set current to active semester by default
      if (active && !currentSemester) {
        setCurrentSemester(active);
      }
    } catch (error) {
      console.error('Failed to fetch semesters:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSemesters();
  }, []);

  const activeSemesters = useMemo(() => 
    availableSemesters, // All semesters except archived
    [availableSemesters]
  );

  const isRegistrationOpen = useMemo(() => {
    if (!currentSemester) return false;
    if (currentSemester.status !== 'REGISTRATION') return false;
    
    const now = new Date();
    const start = currentSemester.registrationStartDate ? new Date(currentSemester.registrationStartDate) : null;
    const end = currentSemester.registrationEndDate ? new Date(currentSemester.registrationEndDate) : null;
    
    if (start && now < start) return false;
    if (end && now > end) return false;
    
    return true;
  }, [currentSemester]);

  const canApply = isRegistrationOpen;
  const canReview = currentSemester?.status === 'REGISTRATION' || currentSemester?.status === 'REVIEW';
  const canVerify = currentSemester?.status === 'VERIFICATION';

  return (
    <SemesterContext.Provider value={{
      currentSemester,
      availableSemesters,
      activeSemesters,
      setCurrentSemester,
      isRegistrationOpen,
      canApply,
      canReview,
      canVerify,
      loading,
      refreshSemesters: fetchSemesters
    }}>
      {children}
    </SemesterContext.Provider>
  );
}

export function useSemester() {
  const context = useContext(SemesterContext);
  if (!context) {
    throw new Error('useSemester must be used within SemesterProvider');
  }
  return context;
}
```

### 6.3 SemesterSelector Component

```typescript
// client/src/components/common/SemesterSelector.tsx

import { useSemester } from '../../contexts/SemesterContext';
import { ChevronDown, Calendar, Check } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';

interface SemesterSelectorProps {
  showAll?: boolean;  // Include completed semesters
  onChange?: (semesterId: string) => void;
}

export default function SemesterSelector({ showAll = false, onChange }: SemesterSelectorProps) {
  const { currentSemester, availableSemesters, activeSemesters, setCurrentSemester } = useSemester();
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const semesters = showAll ? availableSemesters : activeSemesters;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (semester: typeof currentSemester) => {
    if (semester) {
      setCurrentSemester(semester);
      onChange?.(semester.id);
    }
    setIsOpen(false);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PLANNING': return 'bg-blue-100 text-blue-800';
      case 'REGISTRATION': return 'bg-green-100 text-green-800';
      case 'REVIEW': return 'bg-yellow-100 text-yellow-800';
      case 'VERIFICATION': return 'bg-purple-100 text-purple-800';
      case 'EXECUTION': return 'bg-indigo-100 text-indigo-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
      >
        <Calendar className="h-4 w-4 text-gray-500" />
        <span className="font-medium">
          {currentSemester?.code || 'Select Semester'}
        </span>
        {currentSemester && (
          <span className={`px-2 py-0.5 text-xs rounded-full ${getStatusColor(currentSemester.status)}`}>
            {currentSemester.status}
          </span>
        )}
        <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-2 w-72 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50">
          {semesters.length === 0 ? (
            <p className="px-4 py-2 text-sm text-gray-500">No semesters available</p>
          ) : (
            semesters.map((semester) => (
              <button
                key={semester.id}
                onClick={() => handleSelect(semester)}
                className={`w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center justify-between ${
                  currentSemester?.id === semester.id ? 'bg-gray-50' : ''
                }`}
              >
                <div>
                  <div className="font-medium text-gray-900">{semester.code}</div>
                  <div className="text-sm text-gray-500">{semester.name}</div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className={`px-2 py-0.5 text-xs rounded-full ${getStatusColor(semester.status)}`}>
                    {semester.status}
                  </span>
                  {currentSemester?.id === semester.id && (
                    <Check className="h-4 w-4 text-green-600" />
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
```

### 6.4 Updated TypeScript Types

```typescript
// client/src/types/index.ts (additions)

// Semester Types
export type SemesterStatus = 'PLANNING' | 'REGISTRATION' | 'REVIEW' | 'VERIFICATION' | 'EXECUTION';

export interface Semester {
  id: string;
  code: string;
  name: string;
  academicYear: string;
  status: SemesterStatus;
  planningStartDate?: string | Date;
  planningEndDate?: string | Date;
  registrationStartDate?: string | Date;
  registrationEndDate?: string | Date;
  reviewDeadline?: string | Date;
  verificationDate?: string | Date;
  maxApplicationsPerStudent: number;
  isActive: boolean;
  _count?: {
    topics: number;
    verificationBatches: number;
  };
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface SemesterFormData {
  code: string;
  name: string;
  academicYear: string;
  planningStartDate?: Date;
  planningEndDate?: Date;
  registrationStartDate?: Date;
  registrationEndDate?: Date;
  reviewDeadline?: Date;
  verificationDate?: Date;
  maxApplicationsPerStudent?: number;
}

// Topic Template Types
export interface TopicTemplate {
  id: string;
  titleVn: string;
  titleEn?: string;
  description: string;
  topicType: TopicType;
  phase1Requirements?: string;
  phase2Requirements?: string;
  prerequisites?: string;
  references?: TopicReference[];
  programTypes: string[];
  department: string;
  defaultMaxStudents: number;
  isActive: boolean;
  instructorId: string;
  instructor?: {
    id: string;
    fullName: string;
  };
  _count?: {
    derivedTopics: number;
  };
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface TopicTemplateFormData {
  titleVn: string;
  titleEn?: string;
  description: string;
  topicType: TopicType;
  phase1Requirements?: string;
  phase2Requirements?: string;
  prerequisites?: string;
  references?: TopicReference[];
  programTypes: string[];
  department: string;
  defaultMaxStudents: number;
}

// Updated ThesisTopic (add semester relation)
export interface ThesisTopic {
  // ... existing fields ...
  
  // NEW fields
  semesterId: string;
  semester?: {
    id: string;
    code: string;
    name: string;
    status: SemesterStatus;
    registrationStartDate?: string | Date;
    registrationEndDate?: string | Date;
  };
  templateId?: string;
  template?: {
    id: string;
    titleVn: string;
  };
}

// Clone Topics DTO
export interface CloneTopicsDto {
  sourceTopicIds: string[];
  targetSemesterId: string;
  adjustSlots?: Record<string, number>;
}
```

---

## 7. Impact Analysis by Role

### 7.1 Student Impact

| Aspect | Before | After |
|--------|--------|-------|
| **Topic Browser** | Shows all topics | Filtered by active semester |
| **Apply Button** | Always available | Only during registration period |
| **Application Limit** | Global limit | Per-semester limit |
| **My Applications** | All-time list | Organized by semester |
| **Status Visibility** | Topic status only | Topic + Semester status |

**New Student Experience:**

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    STUDENT DASHBOARD (Multi-Semester)                        │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌───────────────────────────────────────────────────────────────────┐     │
│  │  📅 Current: HK252 (Registration Open)    [Switch Semester ▼]     │     │
│  │  Registration: Feb 1 - Feb 14, 2025                               │     │
│  └───────────────────────────────────────────────────────────────────┘     │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  MY APPLICATIONS FOR HK252                                          │   │
│  │  ┌─────────────────────────────────────────────────────────────┐   │   │
│  │  │ ✅ Machine Learning Research - INSTRUCTOR_ACCEPTED           │   │   │
│  │  │ ⏳ Web Development - PENDING_INSTRUCTOR_REVIEW               │   │   │
│  │  └─────────────────────────────────────────────────────────────┘   │   │
│  │                                                                     │   │
│  │  Applied: 2 / 3 maximum for this semester                          │   │
│  │  [Browse More Topics]                                               │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  PAST SEMESTERS                                                     │   │
│  │  • HK251: 1 application (VERIFIED)                                 │   │
│  │  • HK243: No applications                                          │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 7.2 Instructor Impact

| Aspect | Before | After |
|--------|--------|-------|
| **Create Topic** | Manual each time | Clone from template or past semester |
| **Topic List** | All topics | Filtered by semester |
| **Review Window** | Always open | Limited to REGISTRATION/REVIEW phases |
| **Slot Management** | Per-topic only | Reset each semester |
| **Historical View** | Mixed | Separated by semester |

**New Instructor Experience:**

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                  INSTRUCTOR DASHBOARD (Multi-Semester)                       │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌───────────────────────────────────────────────────────────────────┐     │
│  │  📅 Semester: HK252 (Planning)           [Switch Semester ▼]      │     │
│  └───────────────────────────────────────────────────────────────────┘     │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  MY TOPIC TEMPLATES                            [Create Template]    │   │
│  │  ┌─────────────────────────────────────────────────────────────┐   │   │
│  │  │ ☐ Machine Learning Research (used 5 times)                  │   │   │
│  │  │ ☐ Web Development Project (used 3 times)                    │   │   │
│  │  │ ☐ IoT System Design (used 2 times)                          │   │   │
│  │  └─────────────────────────────────────────────────────────────┘   │   │
│  │  [Clone Selected to HK252]                                          │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  TOPICS FOR HK252 (3 topics)                     [Add New Topic]    │   │
│  │  ┌─────────────────────────────────────────────────────────────┐   │   │
│  │  │ HK252-DCLV-001 | Machine Learning | 3 slots | ACTIVE        │   │   │
│  │  │ HK252-DCLV-002 | Web Development | 2 slots | ACTIVE         │   │   │
│  │  │ HK252-DACN-001 | IoT System | 1 slot | ACTIVE               │   │   │
│  │  └─────────────────────────────────────────────────────────────┘   │   │
│  │                                                                     │   │
│  │  Total capacity: 6 students                                         │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ℹ️ Planning phase: You can create, edit, and delete topics.              │
│     Registration opens on Feb 1, 2025.                                     │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 7.3 Admin Impact

| Aspect | Before | After |
|--------|--------|-------|
| **Data View** | All registrations | Semester-specific views |
| **Verification** | Manual semester input | Semester-bound process |
| **Reports** | Global stats | Per-semester stats |
| **Lifecycle** | No control | Full semester lifecycle management |
| **Period Config** | Environment variables | Per-semester configuration |

**New Admin Experience:**

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      ADMIN DASHBOARD (Multi-Semester)                        │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  SEMESTER MANAGEMENT                                      [Create Semester] │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │ HK252 | Registration | Feb 1-14, 2025 | 45 topics | [Manage] [→]   │   │
│  │ HK251 | Completed | Dec 2024 | 42 topics | [View Archive]          │   │
│  │ HK243 | Completed | Sep 2024 | 38 topics | [View Archive]          │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
├─────────────────────────────────────────────────────────────────────────────┤
│  CURRENT SEMESTER: HK252 (Registration)                                     │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  📊 STATS                                                           │   │
│  │  Topics: 45 | Applications: 120 | Accepted: 85 | Pending: 35       │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  LIFECYCLE ACTIONS                                                  │   │
│  │  Current: REGISTRATION                                              │   │
│  │  Next: REVIEW (available after Feb 14, 2025)                       │   │
│  │  [Transition to Review Phase]                                       │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  [Upload EDUSoft] [Export Data] [View All Registrations]                   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 8. Migration Strategy

### 8.1 Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       MIGRATION PHASES                                       │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  Phase 1: Schema Migration (Backward Compatible)                            │
│  ├── Add new tables (semesters, topic_templates)                           │
│  ├── Add new columns (semester_id, template_id)                            │
│  └── Keep old 'semester' string column                                     │
│                                                                             │
│  Phase 2: Data Migration                                                    │
│  ├── Create semester records from existing data                            │
│  ├── Link existing topics to semester records                              │
│  └── Link verification batches to semesters                                │
│                                                                             │
│  Phase 3: Backend Update                                                    │
│  ├── Add semester module and endpoints                                     │
│  ├── Add topic template module                                             │
│  ├── Update topic/registration services                                    │
│  └── Add semester validation                                               │
│                                                                             │
│  Phase 4: Frontend Update                                                   │
│  ├── Add SemesterContext                                                   │
│  ├── Add semester selector components                                      │
│  ├── Update dashboards with semester filter                                │
│  └── Add semester management pages                                         │
│                                                                             │
│  Phase 5: Cleanup                                                           │
│  ├── Remove old 'semester' string columns                                  │
│  ├── Remove environment-based registration period                          │
│  └── Archive old data                                                      │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 8.2 Database Migration Scripts

#### Migration 1: Add Semester Table

```sql
-- prisma/migrations/YYYYMMDD_add_semester_table/migration.sql

-- CreateEnum
CREATE TYPE "SemesterStatus" AS ENUM ('PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION');

-- CreateTable
CREATE TABLE "semesters" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "code" VARCHAR(10) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "academic_year" VARCHAR(20) NOT NULL,
    "status" "SemesterStatus" NOT NULL DEFAULT 'PLANNING',
    "planning_start_date" TIMESTAMP(3),
    "planning_end_date" TIMESTAMP(3),
    "registration_start_date" TIMESTAMP(3),
    "registration_end_date" TIMESTAMP(3),
    "review_deadline" TIMESTAMP(3),
    "verification_date" TIMESTAMP(3),
    "max_applications_per_student" INTEGER NOT NULL DEFAULT 3,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "semesters_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "semesters_code_key" ON "semesters"("code");
```

#### Migration 2: Add Topic Template Table

```sql
-- prisma/migrations/YYYYMMDD_add_topic_template/migration.sql

-- CreateTable
CREATE TABLE "topic_templates" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "title_vn" TEXT NOT NULL,
    "title_en" TEXT,
    "description" TEXT NOT NULL,
    "topic_type" "TopicType" NOT NULL,
    "phase1_requirements" TEXT,
    "phase2_requirements" TEXT,
    "prerequisites" TEXT,
    "references" JSONB,
    "program_types" TEXT[],
    "department" VARCHAR(100) NOT NULL,
    "default_max_students" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "instructor_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "topic_templates_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "topic_templates" ADD CONSTRAINT "topic_templates_instructor_id_fkey" 
    FOREIGN KEY ("instructor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
```

#### Migration 3: Add Semester Relations

```sql
-- prisma/migrations/YYYYMMDD_add_semester_relations/migration.sql

-- Add semester_id to topics (nullable initially)
ALTER TABLE "topics" ADD COLUMN "semester_id" UUID;
ALTER TABLE "topics" ADD COLUMN "template_id" UUID;

-- Add semester_id to verification_batches (nullable initially)
ALTER TABLE "verification_batches" ADD COLUMN "semester_id" UUID;

-- Add foreign keys
ALTER TABLE "topics" ADD CONSTRAINT "topics_semester_id_fkey" 
    FOREIGN KEY ("semester_id") REFERENCES "semesters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "topics" ADD CONSTRAINT "topics_template_id_fkey" 
    FOREIGN KEY ("template_id") REFERENCES "topic_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "verification_batches" ADD CONSTRAINT "verification_batches_semester_id_fkey" 
    FOREIGN KEY ("semester_id") REFERENCES "semesters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
```

### 8.3 Data Migration Script

```typescript
// prisma/migrations/data/migrate_semesters.ts

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function migrateSemesters() {
  console.log('Starting semester data migration...');
  
  // Step 1: Get all unique semester codes from topics
  const uniqueSemesters = await prisma.topic.findMany({
    select: { semester: true },
    distinct: ['semester'],
  });
  
  console.log(`Found ${uniqueSemesters.length} unique semesters`);
  
  // Step 2: Create semester records
  for (const { semester: code } of uniqueSemesters) {
    if (!code) continue;
    
    // Parse semester code (e.g., "HK251" -> year 2025, semester 1)
    const year = code.substring(2, 4);
    const sem = code.substring(4, 5);
    const academicYear = `20${year}-20${parseInt(year) + 1}`;
    const name = `Học kỳ ${sem} năm 20${year}`;
    
    const existing = await prisma.semester.findUnique({
      where: { code },
    });
    
    if (!existing) {
      await prisma.semester.create({
        data: {
          code,
          name,
          academicYear,
          status: 'EXECUTION', // Mark existing as in execution phase
          isActive: false,
        },
      });
      console.log(`Created semester: ${code}`);
    }
  }
  
  // Step 3: Link topics to semesters
  const topics = await prisma.topic.findMany({
    select: { id: true, semester: true },
  });
  
  for (const topic of topics) {
    if (!topic.semester) continue;
    
    const semester = await prisma.semester.findUnique({
      where: { code: topic.semester },
    });
    
    if (semester) {
      await prisma.topic.update({
        where: { id: topic.id },
        data: { semesterId: semester.id },
      });
    }
  }
  
  console.log(`Linked ${topics.length} topics to semesters`);
  
  // Step 4: Link verification batches to semesters
  const batches = await prisma.verificationBatch.findMany({
    select: { id: true, semester: true },
  });
  
  for (const batch of batches) {
    if (!batch.semester) continue;
    
    const semester = await prisma.semester.findUnique({
      where: { code: batch.semester },
    });
    
    if (semester) {
      await prisma.verificationBatch.update({
        where: { id: batch.id },
        data: { semesterId: semester.id },
      });
    }
  }
  
  console.log(`Linked ${batches.length} verification batches to semesters`);
  
  console.log('Semester data migration completed!');
}

migrateSemesters()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
```

### 8.4 Make Relations Required

```sql
-- prisma/migrations/YYYYMMDD_require_semester_relations/migration.sql

-- Make semester_id required on topics
ALTER TABLE "topics" ALTER COLUMN "semester_id" SET NOT NULL;

-- Make semester_id required on verification_batches
ALTER TABLE "verification_batches" ALTER COLUMN "semester_id" SET NOT NULL;

-- Add indexes for performance
CREATE INDEX "topics_semester_id_idx" ON "topics"("semester_id");
CREATE INDEX "verification_batches_semester_id_idx" ON "verification_batches"("semester_id");
```

### 8.5 Remove Old Columns (Final Cleanup)

```sql
-- prisma/migrations/YYYYMMDD_remove_old_semester_columns/migration.sql

-- Remove old semester string column from topics
ALTER TABLE "topics" DROP COLUMN "semester";

-- Remove old semester string column from verification_batches  
ALTER TABLE "verification_batches" DROP COLUMN "semester";
```

---

## 9. Implementation Checklist

> **Last Updated**: December 23, 2024  
> **Implementation Status**: ✅ All Core Features Complete (including Admin Semester Management UI)

### 9.1 Backend Tasks

```
[x] Database Schema
    [x] Create SemesterStatus enum
    [x] Create Semester model
    [x] Create TopicTemplate model
    [x] Update Topic model with semesterId
    [x] Update Topic model with templateId
    [x] Update VerificationBatch model with semesterId
    [x] Update User model with topicTemplates relation
    [ ] Run migrations (pending: npx prisma migrate dev)
    [x] Data migration script created (prisma/data/migrate_semesters.ts)

[x] Semester Module
    [x] Create semesters.module.ts
    [x] Create semesters.controller.ts
    [x] Create semesters.service.ts
    [x] Implement CRUD endpoints
    [x] Implement status transition logic
    [x] Implement activate semester endpoint
    [x] Add validation in service methods

[x] Topic Template Module
    [x] Create topic-templates.module.ts
    [x] Create topic-templates.controller.ts
    [x] Create topic-templates.service.ts
    [x] Implement CRUD endpoints
    [x] Implement clone-to-semester endpoint
    [x] Implement bulk clone endpoint

[x] Update Topics Module
    [x] Add semesterId filter to list endpoint
    [x] Add semester info to topic responses
    [x] Update getByInstructor with semester filter

[x] Update Registrations Module
    [x] Add semester status validation to apply
    [x] Check registration period dates
    [x] Check per-semester application limit
    [ ] Add semester filter to list endpoints (optional)

[ ] Update Verification Module (Optional Enhancement)
    [ ] Require semesterId in upload
    [ ] Validate semester is in VERIFICATION status
    [ ] Add semester filter to history endpoint

[ ] Guards and Validation (Optional Enhancement)
    [ ] Create SemesterStatusGuard
    [ ] Create RegistrationPeriodGuard
    [ ] Add semester validation decorators

[ ] Testing
    [ ] Unit tests for semester service
    [ ] Unit tests for template service
    [ ] Integration tests for semester transitions
    [ ] E2E tests for full flow
```

### 9.2 Frontend Tasks

```
[x] Types and Services
    [x] Add Semester types (client/src/types/index.ts)
    [x] Add TopicTemplate types (client/src/types/index.ts)
    [x] Add semesterService (client/src/services/api.ts)
    [x] Add templateService (client/src/services/api.ts)
    [x] Update topicService with semesterId (client/src/services/api.ts)

[x] Context
    [x] Create SemesterContext (client/src/contexts/SemesterContext.tsx)
    [x] Create SemesterProvider
    [x] Create useSemester hook
    [x] Integrate into App.tsx

[x] Common Components
    [x] Create SemesterSelector (client/src/components/common/SemesterSelector.tsx)
    [x] Create RegistrationPeriodBanner (client/src/components/common/RegistrationPeriodBanner.tsx)
    [x] Semester status helpers (getSemesterStatusColor, getSemesterStatusLabel)

[x] Admin Components/Pages
    [x] Update AdminDashboard with semester selector
    [x] Add semester info banner
    [x] Create SemesterManagement page (client/src/pages/admin/SemesterManagement.tsx)
    [x] Create SemesterForm modal (integrated in SemesterManagement)
    [x] Create SemesterTransitionModal (integrated in SemesterManagement)

[x] Instructor Components/Pages
    [x] Update InstructorDashboard with semester filter
    [x] Add semester status banner with phase info
    [ ] Create TopicTemplates page (optional)
    [ ] Create CloneTopicsModal (optional)

[x] Student Components/Pages
    [x] Update TopicBrowser with semester info and filter
    [x] Update StudentDashboard with semester selector
    [x] Add RegistrationPeriodBanner to student pages
    [x] Add application limit info per semester
    [x] Update ApplicationModal with semester validation
    [x] Disable apply button when registration is closed

[ ] Testing
    [ ] Test SemesterContext
    [ ] Test SemesterSelector
    [ ] Test semester filtering
    [ ] E2E tests for flows
```

### 9.3 Deployment Checklist

```
[ ] Pre-deployment
    [ ] Backup production database
    [ ] Test migrations on staging
    [ ] Test data migration script
    [ ] Prepare rollback plan

[ ] Phase 1: Schema (No downtime)
    [ ] Run: npx prisma migrate dev --name add_semester_support
    [ ] Verify new tables created (semesters, topic_templates)
    [ ] Verify new columns added (topics.semesterId, etc.)

[ ] Phase 2: Data Migration
    [ ] Run: npx ts-node prisma/data/migrate_semesters.ts
    [ ] Verify all topics linked to semesters
    [ ] Verify all verification batches linked

[ ] Phase 3: Backend
    [ ] Rebuild: npm run build
    [ ] Restart server
    [ ] Verify API endpoints working
    [ ] Test: GET /api/semesters
    [ ] Test: POST /api/semesters (create)
    [ ] Test: POST /api/topic-templates

[ ] Phase 4: Frontend
    [ ] Rebuild: npm run build
    [ ] Deploy updated frontend
    [ ] Verify semester selector shows
    [ ] Test instructor dashboard
    [ ] Test admin dashboard
    [ ] Test student topic browser

[ ] Phase 5: Initial Setup
    [ ] Create first active semester via API or seed
    [ ] Set semester to PLANNING status
    [ ] Notify instructors to prepare topics

[ ] Post-deployment
    [ ] Monitor error logs
    [ ] Verify all flows working
    [ ] Document new features for users
```

---

## 10. Testing Plan

### 10.1 Unit Tests

```typescript
// server/src/modules/semesters/semesters.service.spec.ts

describe('SemestersService', () => {
  describe('create', () => {
    it('should create a semester with PLANNING status', async () => {});
    it('should generate unique code', async () => {});
    it('should reject duplicate code', async () => {});
  });

  describe('transitionStatus', () => {
    it('should transition from PLANNING to REGISTRATION', async () => {});
    it('should reject invalid transitions', async () => {});
    it('should validate topics before REGISTRATION', async () => {});
    it('should notify users on transition', async () => {});
  });

  describe('activate', () => {
    it('should set isActive to true', async () => {});
    it('should deactivate other semesters', async () => {});
  });
});

describe('TopicTemplatesService', () => {
  describe('create', () => {
    it('should create template for instructor', async () => {});
  });

  describe('cloneToSemester', () => {
    it('should create topic from template', async () => {});
    it('should generate new topic code', async () => {});
    it('should allow slot override', async () => {});
  });
});
```

### 10.2 Integration Tests

```typescript
// server/test/semester.e2e-spec.ts

describe('Semester Lifecycle (e2e)', () => {
  it('should complete full semester lifecycle', async () => {
    // 1. Admin creates semester
    const semester = await request(app)
      .post('/api/semesters')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'HK252', name: 'Test Semester' });

    // 2. Instructor creates topics
    await request(app)
      .post('/api/topics')
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ semesterId: semester.body.id, titleVn: 'Test Topic' });

    // 3. Admin transitions to REGISTRATION
    await request(app)
      .patch(`/api/semesters/${semester.body.id}/transition`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ targetStatus: 'REGISTRATION' });

    // 4. Student applies
    const application = await request(app)
      .post('/api/registrations/apply')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ topicId: topic.id });

    expect(application.status).toBe(201);

    // 5. Continue through lifecycle...
  });

  it('should prevent actions outside valid phase', async () => {
    // Test that students cannot apply during PLANNING
    // Test that instructors cannot create topics during REGISTRATION
    // etc.
  });
});
```

### 10.3 E2E Test Scenarios

| Scenario | Steps | Expected Result |
|----------|-------|-----------------|
| **Instructor clones topics** | 1. Select previous semester topic<br>2. Click clone<br>3. Select target semester<br>4. Adjust slots<br>5. Confirm | New topic created in target semester |
| **Student applies in valid period** | 1. Browse topics for active semester<br>2. Click apply<br>3. Submit application | Application created with PENDING status |
| **Student cannot apply outside period** | 1. Try to apply when semester is in PLANNING | Error: Registration not open |
| **Admin transitions semester** | 1. Open semester management<br>2. Click transition<br>3. Confirm | Semester status changes, notifications sent |
| **Admin verifies for semester** | 1. Upload EDUSoft for specific semester<br>2. Process verification | Only that semester's registrations verified |

---

## Appendix A: Environment Variables Update

### Remove (After Migration)

```env
# REMOVE THESE - No longer needed
REGISTRATION_START_DATE=2024-02-01
REGISTRATION_END_DATE=2024-02-14
VERIFICATION_START_DATE=2024-02-15
```

### Keep (Still Required)

```env
# These remain unchanged
DATABASE_URL=...
JWT_SECRET=...
# ... other configs
```

---

## Appendix B: API Response Examples

### Semester List Response

```json
{
  "data": [
    {
      "id": "uuid-1",
      "code": "HK252",
      "name": "Học kỳ 2 năm 2025",
      "academicYear": "2024-2025",
      "status": "REGISTRATION",
      "registrationStartDate": "2025-02-01T00:00:00.000Z",
      "registrationEndDate": "2025-02-14T23:59:59.000Z",
      "maxApplicationsPerStudent": 3,
      "isActive": true,
      "_count": {
        "topics": 45,
        "verificationBatches": 0
      }
    },
    {
      "id": "uuid-2",
      "code": "HK251",
      "name": "Học kỳ 1 năm 2025",
      "academicYear": "2024-2025",
      "status": "EXECUTION",
      "isActive": false,
      "_count": {
        "topics": 42,
        "verificationBatches": 2
      }
    }
  ]
}
```

### Topic with Semester Response

```json
{
  "id": "topic-uuid",
  "topicCode": "HK252-DCLV-001",
  "titleVn": "Nghiên cứu Machine Learning",
  "titleEn": "Machine Learning Research",
  "maxStudents": 3,
  "currentStudents": 1,
  "status": "ACTIVE",
  "semester": {
    "id": "semester-uuid",
    "code": "HK252",
    "name": "Học kỳ 2 năm 2025",
    "status": "REGISTRATION",
    "registrationStartDate": "2025-02-01T00:00:00.000Z",
    "registrationEndDate": "2025-02-14T23:59:59.000Z"
  },
  "template": {
    "id": "template-uuid",
    "titleVn": "Nghiên cứu Machine Learning"
  },
  "instructor": {
    "id": "instructor-uuid",
    "fullName": "TS. Nguyễn Văn A",
    "email": "instructor@university.edu.vn"
  }
}
```

---

## Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | Dec 22, 2024 | System | Initial design document |

---

*End of Document*

