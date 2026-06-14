# Thesis Registration System API Documentation

## Base URL

```
http://localhost:3000/api
```

## Authentication

Most endpoints require JWT Bearer token authentication.

```
Authorization: Bearer <access_token>
```

---

## BREAKING CHANGES (v2.0) - IMPLEMENTATION COMPLETE ✅

> **Important**: This version introduces complete separation of Pre-Thesis and Thesis workflows.
> All endpoint paths have been renamed for clarity.

### Implementation Status

**✅ COMPLETED** - The pre-thesis/thesis separation has been fully implemented:
- Database schema migrated
- All modules created/updated
- API endpoints functional
- Documentation updated

### Summary of Changes

| Old Endpoint | New Endpoint | Status | Notes |
|--------------|--------------|--------|-------|
| `/topics/*` | `/pre-thesis-topics/*` | ✅ Complete | Topics are now pre-thesis only |
| `/topic-templates/*` | `/pre-thesis-topic-templates/*` | ✅ Complete | Templates renamed |
| `/registrations/*` | `/pre-thesis-applications/*` | ✅ Complete | For pre-thesis applications |
| `/registration-forms/*` | `/thesis-registration-forms/:thesisId/*` | ✅ Complete | Thesis signature forms (keyed by thesisId) |
| `/verification/upload` | `/course-enrollments/upload` | ✅ Complete | Supports both PRE_THESIS and THESIS |
| - | `/thesis/admin/*-enrollment*` | ✅ Complete | Thesis enrollment verification (on ThesisController) |
| `/thesis/*` | `/thesis/*` | ✅ Updated | Now creates ThesisEnrollment records |
| `/periods/*` | `/periods/*` | ✅ Updated | Statistics support new models |

### Architecture Changes

**Pre-Thesis Flow (Student-Initiated):**
```
1. Browse PreThesisTopics
2. Submit PreThesisApplication
3. Instructor reviews → INSTRUCTOR_ACCEPTED/DENIED
4. Admin verifies against EDUSoft (PRE_THESIS course) → VERIFIED
5. Complete pre-thesis course
```

**Thesis Flow (Instructor-Initiated):**
```
1. Instructor creates Thesis (assigns students)
2. System creates ThesisEnrollment records → PENDING_VERIFICATION
3. Admin verifies against EDUSoft (THESIS course) → VERIFIED
4. Students execute thesis (submissions, defense)
5. Thesis marked COMPLETED
```

### Data Model Separation

| Concept | Pre-Thesis | Thesis |
|---------|-----------|--------|
| **Topic Browsing** | PreThesisTopic | No topics (instructor creates directly) |
| **Student Action** | Apply (PreThesisApplication) | None (assigned by instructor) |
| **Instructor Action** | Review applications | Create thesis & assign students |
| **Verification Record** | PreThesisApplication (status: VERIFIED) | ThesisEnrollment (status: VERIFIED) |
| **Status Enum** | PreThesisApplicationStatus | ThesisEnrollmentStatus |
| **EDUSoft Course** | PRE_THESIS | THESIS |

---

## 1. Authentication Endpoints

### 1.1 Login (password — dev/staging only)

**POST** `/auth/login`

Returns **403** in production (`PASSWORD_AUTH_ENABLED=false`). Use Microsoft OAuth instead.

**Request Body:**

```json
{
  "email": "string",
  "password": "string"
}
```

**Response (200):**

```json
{
  "access_token": "string",
  "user": {
    "id": "string",
    "userId": "string",
    "fullName": "string",
    "email": "string",
    "role": "STUDENT" | "INSTRUCTOR" | "ADMIN",
    "major": "string | null",
    "program": "string | null"
  }
}
```

### 1.2 Get Profile

**GET** `/auth/profile`

**Headers:** `Authorization: Bearer <token>`

### 1.3 Auth methods status

**GET** `/auth/oauth/status`

**Response (200):**

```json
{
  "passwordAuthEnabled": false,
  "microsoft": {
    "enabled": true,
    "studentDomain": "student.hcmiu.edu.vn",
    "instructorDomain": "hcmiu.edu.vn"
  }
}
```

Use this from the frontend to decide whether to render the password form and which domains to mention in the Microsoft OAuth helper text.

### 1.4 Microsoft OAuth

**GET** `/auth/microsoft` — initiates the OAuth flow (redirects to Microsoft).

**GET** `/auth/microsoft/callback` — handles the redirect from Microsoft; on success redirects to `FRONTEND_CALLBACK_URL?token=<jwt>&user=<json>`.

Role assignment on OAuth (resolved server-side in `AuthService.findOrCreateOAuthUser`):

| Email matches | Resulting role |
|---|---|
| `ADMIN_EMAILS` (whitelist, non-empty) | `ADMIN` (promotes existing user; demotes existing `ADMIN`s not on the list) |
| `@<MICROSOFT_INSTRUCTOR_DOMAIN>` | `INSTRUCTOR` — rejected if `INSTRUCTOR_REQUIRE_PRE_REGISTRATION=true` and no User row exists |
| `@<MICROSOFT_STUDENT_DOMAIN>` | `STUDENT` (auto-provisioned) |
| anything else | 401 |

Admin self-provisioning via `POST /auth/register` was removed. Provision admins via `ADMIN_EMAILS`, instructors via `POST /instructors/pre-register`.

---

## 2. Periods Endpoints

### 2.1 Get All Periods

**GET** `/periods`

**Response (200):**

```json
[
  {
    "id": "string",
    "code": "string",
    "name": "string",
    "academicYear": "string",
    "status": "PLANNING" | "REGISTRATION" | "REVIEW" | "VERIFICATION" | "EXECUTION" | "ARCHIVED",
    "isCurrent": "boolean",
    "registrationStartDate": "string (ISO 8601)",
    "registrationEndDate": "string (ISO 8601)",
    "reviewDeadline": "string (ISO 8601)",
    "verificationDate": "string (ISO 8601)",
    "phase1Deadline": "string (ISO 8601)",
    "phase2Deadline": "string (ISO 8601)",
    "maxApplicationsPerStudent": "number"
  }
]
```

### 2.2 Create Period

**POST** `/periods`

**Headers:** `Authorization: Bearer <token>` (Admin only)

### 2.3 Update Period Status

**PATCH** `/periods/:id/transition`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Request Body:**

```json
{
  "targetStatus": "PLANNING" | "REGISTRATION" | "REVIEW" | "VERIFICATION" | "EXECUTION" | "ARCHIVED"
}
```

### 2.4 Activate Period

**POST** `/periods/:id/activate`

### 2.5 Archive Period

**POST** `/periods/:id/archive`

---

## 3. Pre-Thesis Topics Endpoints (RENAMED)

> **Changed from**: `/topics/*`
> **Changed to**: `/pre-thesis-topics/*`

### 3.1 Create Pre-Thesis Topic

**POST** `/pre-thesis-topics`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

**Request Body:**

```json
{
  "titleVn": "string",
  "titleEn": "string (optional)",
  "description": "string",
  "topicType": "DCLV" | "DACN" | "DAMHKTMT" | "LVTN" | "DATN",
  "phase1Requirements": "string (optional)",
  "phase2Requirements": "string (optional)",
  "maxStudents": "number",
  "programTypes": ["string"],
  "prerequisites": "string (optional)",
  "references": [
    {
      "text": "string",
      "url": "string"
    }
  ],
  "extraInstructors": [
    {
      "name": "string",
      "title": "string (optional)",
      "email": "string (optional)",
      "phone": "string (optional)",
      "company": "string (optional)",
      "position": "string (optional)",
      "university": "string (optional)",
      "department": "string (optional)",
      "specialization": "string (optional)"
    }
  ],
  "periodId": "string",
  "templateId": "string (optional)"
}
```

### 3.2 Get Pre-Thesis Topics for Period

**GET** `/pre-thesis-topics/period/:periodId`

**Query Parameters:**

```
status: "ACTIVE" | "INACTIVE" | "FULL" (optional)
topicType: "DCLV" | "DACN" | "DAMHKTMT" | "LVTN" | "DATN" (optional)
```

**Response (200):**

```json
[
  {
    "id": "string",
    "topicCode": "string",
    "topicType": "string",
    "titleVn": "string",
    "titleEn": "string | null",
    "description": "string",
    "phase1Requirements": "string | null",
    "phase2Requirements": "string | null",
    "maxStudents": "number",
    "currentStudents": "number",
    "programTypes": ["string"],
    "prerequisites": "string | null",
    "references": "object | null",
    "extraInstructors": "object | null",
    "status": "ACTIVE" | "INACTIVE" | "FULL",
    "instructor": {
      "id": "string",
      "userId": "string",
      "fullName": "string",
      "email": "string"
    }
  }
]
```

### 3.3 Get Pre-Thesis Topic by ID

**GET** `/pre-thesis-topics/:id`

### 3.4 Update Pre-Thesis Topic

**PUT** `/pre-thesis-topics/:id`

**Headers:** `Authorization: Bearer <token>` (Instructor - own topics only)

### 3.5 Delete Pre-Thesis Topic

**DELETE** `/pre-thesis-topics/:id`

**Headers:** `Authorization: Bearer <token>` (Instructor - own topics only)

### 3.6 Get My Pre-Thesis Topics

**GET** `/pre-thesis-topics/my`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

---

## 4. Pre-Thesis Topic Templates Endpoints (RENAMED)

> **Changed from**: `/topic-templates/*`
> **Changed to**: `/pre-thesis-topic-templates/*`

### 4.1 Create Template

**POST** `/pre-thesis-topic-templates`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

**Request Body:** Same as Create Pre-Thesis Topic, without periodId

### 4.2 Get My Templates

**GET** `/pre-thesis-topic-templates/my`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

### 4.3 Clone Template to Period

**POST** `/pre-thesis-topic-templates/:id/clone/:periodId`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

### 4.4 Get Template by ID

**GET** `/pre-thesis-topic-templates/:id`

### 4.5 Update Template

**PUT** `/pre-thesis-topic-templates/:id`

### 4.6 Delete Template

**DELETE** `/pre-thesis-topic-templates/:id`

---

## 5. Pre-Thesis Applications Endpoints (RENAMED)

> **Changed from**: `/registrations/*`
> **Changed to**: `/pre-thesis-applications/*`
> **Purpose**: Student applications for pre-thesis topics

### 5.1 Apply for Pre-Thesis Topic

**POST** `/pre-thesis-applications/apply`

**Headers:** `Authorization: Bearer <token>` (Student only)

**Request Body:**

```json
{
  "topicId": "string",
  "motivationLetter": "string (optional)"
}
```

**Response (201):**

```json
{
  "id": "string",
  "studentId": "string",
  "topicId": "string",
  "periodId": "string",
  "status": "PENDING_INSTRUCTOR_REVIEW",
  "motivationLetter": "string | null",
  "createdAt": "string (ISO 8601)",
  "student": {
    "id": "string",
    "userId": "string",
    "fullName": "string",
    "email": "string",
    "program": "string"
  },
  "topic": {
    "id": "string",
    "topicCode": "string",
    "titleVn": "string",
    "titleEn": "string | null",
    "instructor": {
      "id": "string",
      "userId": "string",
      "fullName": "string",
      "email": "string"
    }
  }
}
```

**Error Responses:**
- **400** Registration period is closed or topic is full
- **404** Topic not found
- **409** Already applied to this topic

### 5.2 Get Student Applications

**GET** `/pre-thesis-applications/student`

**Headers:** `Authorization: Bearer <token>` (Student only)

**Query Parameters:**

```
status: "PENDING_INSTRUCTOR_REVIEW" | "INSTRUCTOR_ACCEPTED" | "INSTRUCTOR_DENIED" | "VERIFIED" | "INVALID_CREDITS" | "NOT_ENROLLED_EDUSOFT" | "ADMIN_REVOKED" (optional)
periodId: string (optional)
```

**Response (200):**

```json
[
  {
    "id": "string",
    "studentId": "string",
    "topicId": "string",
    "periodId": "string",
    "status": "PENDING_INSTRUCTOR_REVIEW",
    "motivationLetter": "string | null",
    "instructorComment": "string | null",
    "createdAt": "string (ISO 8601)",
    "reviewedAt": "string (ISO 8601) | null",
    "topic": {
      "id": "string",
      "topicCode": "string",
      "titleVn": "string",
      "titleEn": "string | null",
      "description": "string",
      "instructor": {
        "id": "string",
        "userId": "string",
        "fullName": "string",
        "email": "string"
      }
    }
  }
]
```

### 5.3 Update Application (Student)

**PATCH** `/pre-thesis-applications/:id`

**Headers:** `Authorization: Bearer <token>` (Student only)

**Request Body:**

```json
{
  "motivationLetter": "string (optional)"
}
```

**Notes:**
- Can only update applications with status `PENDING_INSTRUCTOR_REVIEW`

**Response (200):** Returns updated application with topic and instructor details

**Error Responses:**
- **400** Cannot update this application (already reviewed)
- **403** Not authorized to update this application
- **404** Application not found

### 5.4 Withdraw Application (Student)

**DELETE** `/pre-thesis-applications/:id`

**Headers:** `Authorization: Bearer <token>` (Student only)

**Notes:**
- Can only withdraw applications with status `PENDING_INSTRUCTOR_REVIEW` or `INSTRUCTOR_DENIED`

**Response (200):**

```json
{
  "message": "Application withdrawn successfully"
}
```

**Error Responses:**
- **400** Cannot withdraw this application
- **403** Not authorized to withdraw this application
- **404** Application not found

### 5.5 Get Instructor Applications

**GET** `/pre-thesis-applications/instructor`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

**Query Parameters:**

```
status: "PENDING_INSTRUCTOR_REVIEW" | "INSTRUCTOR_ACCEPTED" | "INSTRUCTOR_DENIED" | "VERIFIED" | "INVALID_CREDITS" | "NOT_ENROLLED_EDUSOFT" | "ADMIN_REVOKED" (optional)
periodId: string (optional)
page: number (optional, default: 1)
limit: number (optional, default: 10, max: 100)
```

**Use Cases:**

```javascript
// Get pending applications for review (first page)
GET /pre-thesis-applications/instructor?status=PENDING_INSTRUCTOR_REVIEW

// Get accepted/verified students with pagination
GET /pre-thesis-applications/instructor?status=INSTRUCTOR_ACCEPTED&page=2&limit=20

// Get all applications for a specific period
GET /pre-thesis-applications/instructor?periodId=abc123&page=1&limit=50

// Get all applications (no filters, default pagination)
GET /pre-thesis-applications/instructor
```

**Response (200):**

```json
{
  "data": [
    {
      "id": "string",
      "studentId": "string",
      "topicId": "string",
      "periodId": "string",
      "status": "PENDING_INSTRUCTOR_REVIEW",
      "motivationLetter": "string | null",
      "instructorComment": "string | null",
      "createdAt": "string (ISO 8601)",
      "reviewedAt": "string (ISO 8601) | null",
      "student": {
        "id": "string",
        "userId": "string",
        "fullName": "string",
        "email": "string",
        "program": "string",
        "major": "string"
      },
      "topic": {
        "id": "string",
        "topicCode": "string",
        "titleVn": "string",
        "titleEn": "string | null"
      }
    }
  ],
  "meta": {
    "total": "number",
    "page": "number",
    "limit": "number",
    "totalPages": "number"
  }
}
```

### 5.6 Review Application (Instructor)

**POST** `/pre-thesis-applications/review`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

**Request Body:**

```json
{
  "applicationId": "string",
  "decision": "ACCEPT" | "REJECT",
  "comment": "string (optional)"
}
```

**Notes:**
- Can only review applications with status `PENDING_INSTRUCTOR_REVIEW`
- When accepting: increments topic's `currentStudents` count, may set topic status to `FULL`
- When accepting: checks if student already has an accepted application for the same period

**Response (200):** Returns updated application with student and topic details

**Error Responses:**
- **400** Application already reviewed / Topic is full / Student already has accepted application
- **403** Not authorized to review this application
- **404** Application not found

### 5.7 Get All Applications (Admin)

**GET** `/pre-thesis-applications`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Query Parameters:**

```
status: "PENDING_INSTRUCTOR_REVIEW" | "INSTRUCTOR_ACCEPTED" | "INSTRUCTOR_DENIED" | "VERIFIED" | "INVALID_CREDITS" | "NOT_ENROLLED_EDUSOFT" | "ADMIN_REVOKED" (optional)
periodId: string (optional)
page: number (optional, default: 1)
limit: number (optional, default: 10, max: 100)
```

**Notes:**
- If no status filter is provided, defaults to showing only applications with statuses: `INSTRUCTOR_ACCEPTED`, `VERIFIED`, `INVALID_CREDITS`, `NOT_ENROLLED_EDUSOFT`, `ADMIN_REVOKED` (excludes pending and denied)

**Response (200):**

```json
{
  "data": [
    {
      "id": "string",
      "studentId": "string",
      "topicId": "string",
      "periodId": "string",
      "status": "INSTRUCTOR_ACCEPTED",
      "motivationLetter": "string | null",
      "instructorComment": "string | null",
      "createdAt": "string (ISO 8601)",
      "reviewedAt": "string (ISO 8601) | null",
      "student": {
        "id": "string",
        "userId": "string",
        "fullName": "string",
        "email": "string",
        "program": "string",
        "major": "string"
      },
      "topic": {
        "id": "string",
        "topicCode": "string",
        "titleVn": "string",
        "titleEn": "string | null",
        "instructor": {
          "id": "string",
          "userId": "string",
          "fullName": "string",
          "email": "string"
        }
      }
    }
  ],
  "meta": {
    "total": "number",
    "page": "number",
    "limit": "number",
    "totalPages": "number"
  }
}
```

---

## 6. Thesis Registration Form Endpoints (Signatures)

> **Purpose**: Digital signature workflow for thesis registration forms. Thesis-only feature (NOT for pre-thesis).
> **Controller path**: `/thesis-registration-forms`
> **Keyed by**: `thesisId` (NOT application or enrollment ID)

### 6.1 Upload Student 1 Signature

**POST** `/thesis-registration-forms/:thesisId/student1-signature`

**Headers:**
- `Authorization: Bearer <token>` (Student only — must be `student1Id` of the thesis)
- `Content-Type: multipart/form-data`

**Request Body (Form Data):**

```
signature: PNG file (max 2MB)
```

### 6.2 Upload Student 2 Signature

**POST** `/thesis-registration-forms/:thesisId/student2-signature`

**Headers:**
- `Authorization: Bearer <token>` (Student only — must be `student2Id` of the thesis)
- `Content-Type: multipart/form-data`

### 6.3 Upload Instructor Signature

**POST** `/thesis-registration-forms/:thesisId/instructor-signature`

**Headers:**
- `Authorization: Bearer <token>` (Instructor only — must be `instructorId` of the thesis)
- `Content-Type: multipart/form-data`

### 6.4 Get Signature Status

**GET** `/thesis-registration-forms/:thesisId/status`

**Response (200):**

```json
{
  "student1Signed": "boolean",
  "student2Signed": "boolean",
  "instructorSigned": "boolean",
  "student1SignedAt": "string (ISO 8601) | null",
  "student2SignedAt": "string (ISO 8601) | null",
  "instructorSignedAt": "string (ISO 8601) | null",
  "hasSecondStudent": "boolean",
  "allSigned": "boolean"
}
```

**`allSigned` logic:**
- Solo project (no student 2): `student1Signed && instructorSigned`
- Team project: `student1Signed && student2Signed && instructorSigned`

### 6.5 Download Base Form (No Signatures)

**GET** `/thesis-registration-forms/:thesisId/download/base`

**Response:** DOCX file download (unsigned)

### 6.6 Download Signed Form

**GET** `/thesis-registration-forms/:thesisId/download/signed`

**Response:** DOCX file download with whatever signatures currently exist embedded as images

### 6.7 Delete Student 1 Signature

**DELETE** `/thesis-registration-forms/:thesisId/student1-signature`

**Headers:** `Authorization: Bearer <token>` (Student only — must be `student1Id`)

### 6.8 Delete Student 2 Signature

**DELETE** `/thesis-registration-forms/:thesisId/student2-signature`

**Headers:** `Authorization: Bearer <token>` (Student only — must be `student2Id`)

### 6.9 Delete Instructor Signature

**DELETE** `/thesis-registration-forms/:thesisId/instructor-signature`

**Headers:** `Authorization: Bearer <token>` (Instructor only — must be `instructorId`)

---

## 7. Thesis Endpoints (Updated)

### 7.1 Create Thesis (Instructor)

**POST** `/thesis`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

**Request Body:**

```json
{
  "periodId": "string",
  "student1Id": "string",
  "student1Name": "string",
  "student2Id": "string (optional)",
  "student2Name": "string (optional)",
  "thesisTitle": "string",
  "goals": "string",
  "agreedRequirements": "string (optional)",
  "extraInstructors": "array (optional)"
}
```

**Response (201):**

```json
{
  "id": "string",
  "thesisTitle": "string",
  "goals": "string",
  "status": "IN_PROGRESS",
  "student1": {
    "id": "string",
    "userId": "string",
    "fullName": "string"
  },
  "student2": null | {
    "id": "string",
    "userId": "string",
    "fullName": "string"
  },
  "instructor": {
    "id": "string",
    "userId": "string",
    "fullName": "string"
  },
  "enrollments": [
    {
      "id": "string",
      "studentId": "string",
      "status": "PENDING_VERIFICATION"
    }
  ]
}
```

> **Note**: Creating a thesis automatically creates `ThesisEnrollment` records for each student with status `PENDING_VERIFICATION`. These enrollments must be verified by admin before thesis execution.

### 7.2 Get My Thesis (Student)

**GET** `/thesis/my`

**Headers:** `Authorization: Bearer <token>` (Student only)

**Query Parameters:**

```
periodId: string (optional)
```

### 7.3 Get Thesis by ID

**GET** `/thesis/:id`

**Headers:** `Authorization: Bearer <token>` (Thesis member or Admin)

### 7.4 Update Thesis

**PATCH** `/thesis/:id`

**Headers:** `Authorization: Bearer <token>` (Thesis member only)

**Request Body:**

```json
{
  "thesisTitle": "string (optional)",
  "goals": "string (optional)",
  "agreedRequirements": "string (optional)",
  "notes": "string (optional)",
  "extraInstructors": "array (optional)",
  "student1PersonalEmail": "string (optional)",
  "student1Phone": "string (optional)",
  "student2PersonalEmail": "string (optional)",
  "student2Phone": "string (optional)"
}
```

### 7.5 Submit Report/Repository

**POST** `/thesis/:id/submit`

**Headers:**
- `Authorization: Bearer <token>` (Student only)
- `Content-Type: multipart/form-data`

**Request Body (Form Data):**

```
file: PDF or DOCX file (max 50MB, required for REPORT type)
type: "REPORT" | "REPOSITORY"
phase: 1 | 2
repositoryUrl: string (required for REPOSITORY type)
repositoryName: string (optional)
description: string (optional)
```

### 7.6 Get Submissions

**GET** `/thesis/:id/submissions`

**Query Parameters:**

```
phase: 1 | 2 (optional)
```

### 7.7 Delete Submission

**DELETE** `/thesis/:id/submissions/:submissionId`

**Headers:** `Authorization: Bearer <token>` (Student only, before deadline)

### 7.8 Get My Student Theses (Instructor)

**GET** `/thesis/instructor/my-students`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

**Query Parameters:**

```
periodId: string (optional)
status: "IN_PROGRESS" | "PHASE1_SUBMITTED" | "PHASE2_SUBMITTED" | "COMPLETED" (optional)
```

### 7.9 Get All Theses (Admin)

**GET** `/thesis/admin/all`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Query Parameters:**

```
periodId: string (optional)
status: "IN_PROGRESS" | "PHASE1_SUBMITTED" | "PHASE2_SUBMITTED" | "COMPLETED" (optional)
search: string (optional)
page: number (optional)
limit: number (optional)
```

### 7.10 Mark Thesis Completed (Admin)

**POST** `/thesis/admin/:id/complete`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Preconditions:**
- Thesis status MUST be `DEFENSE_SCHEDULED`. Any other source status (`IN_PROGRESS`, `SUBMITTED`, `PHASE1_GRADING`, `ELIGIBLE_FOR_DEFENSE`, `NOT_ELIGIBLE`, `FAILED`, `DROPPED`, `COMPLETED`) returns `400 Bad Request`.
- Period status must not be `ARCHIVED`.

**Purpose:** Admin force-finalize after defense session when the Phase 2 auto-calc didn't fire (e.g., a council member never submitted). Normal pipeline completion is automatic via `checkPhase2Completion` once all council grades are in.

### 7.11 Get Thesis Statistics

**GET** `/thesis/admin/stats`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Query Parameters:**

```
periodId: string (required)
```

---

## 8. Thesis Enrollment Verification (Admin, on ThesisController)

> **Purpose**: Admin-side verification of students enrolled in thesis course. These endpoints live under `/thesis/admin/*` because `ThesisEnrollment` was removed — verification fields (`enrollmentStatus`, `enrollmentAdminComment`, `enrollmentVerifiedBy`, `enrollmentVerifiedAt`, `creditsVerified`) now live directly on the `Thesis` model.

### 8.1 Get Enrollment Statistics

**GET** `/thesis/admin/enrollment-stats`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Query Parameters:**

```
periodId: string (required)
```

**Response (200):**

```json
{
  "total": "number",
  "pendingVerification": "number",
  "verified": "number",
  "notEnrolled": "number",
  "invalidCredits": "number",
  "pendingCreditUpdate": "number",
  "revoked": "number"
}
```

### 8.2 Verify/Override Single Thesis Enrollment

**POST** `/thesis/admin/:id/verify-enrollment`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Request Body:**

```json
{
  "status": "VERIFIED" | "NOT_ENROLLED_EDUSOFT" | "INVALID_CREDITS" | "PENDING_CREDIT_UPDATE",
  "adminComment": "string (optional)",
  "creditsVerified": "number (optional)"
}
```

### 8.3 Revoke Thesis Enrollment

**POST** `/thesis/admin/:id/revoke-enrollment`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Request Body:**

```json
{
  "comment": "string (optional)"
}
```

### 8.4 Bulk Revoke Thesis Enrollments

**POST** `/thesis/admin/bulk-revoke-enrollment`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Request Body:**

```json
{
  "thesisIds": ["string"],
  "comment": "string (optional)"
}
```

**Response (200):**

```json
{
  "succeeded": ["string"],
  "failed": [{ "id": "string", "reason": "string" }]
}
```

> **Note**: To list theses with their `enrollmentStatus`, use `GET /thesis/admin/all` with the `enrollmentStatus` query parameter. Previously separate `/thesis-enrollments` endpoints have been removed.

---

## 9. Course Enrollments Endpoints (UPDATED)

> **Purpose**: Separate verification endpoints for pre-thesis and thesis EDUSoft enrollment data.
> **Important**: Pre-thesis and Thesis are **completely separate workflows** with NO relation between them.

### 9.1 Upload EDUSoft Excel for Pre-Thesis Verification

**POST** `/course-enrollments/pre-thesis/upload`

**Headers:**
- `Authorization: Bearer <token>` (Admin only)
- `Content-Type: multipart/form-data`

**Request Body (Form Data):**

```
file: Excel file (.xlsx, .xls)
periodId: string
```

**What it does:**
- Verifies `PreThesisApplication` records with status `INSTRUCTOR_ACCEPTED`
- Updates status to `VERIFIED`, `NOT_ENROLLED_EDUSOFT`, or `INVALID_CREDITS`
- **NO thesis creation** - pre-thesis is a standalone workflow

### 9.2 Upload EDUSoft Excel for Thesis Verification

**POST** `/course-enrollments/thesis/upload`

**Headers:**
- `Authorization: Bearer <token>` (Admin only)
- `Content-Type: multipart/form-data`

**Request Body (Form Data):**

```
file: Excel file (.xlsx, .xls)
periodId: string
```

**What it does:**
- Verifies `ThesisEnrollment` records with status `PENDING_VERIFICATION`
- Updates status to `VERIFIED`, `NOT_ENROLLED_EDUSOFT`, or `INVALID_CREDITS`
- Thesis already exists (created by instructor via `POST /thesis`)

**Expected Excel Format (same for both endpoints):**

| No. | Student ID | Full name | Date of birth | Class | Credits |
|-----|------------|-----------|---------------|-------|---------|
| 1 | ITITIU20001 | Nguyen Van A | 01/01/2002 | IT2020 | 120 |

**Response (200):**

```json
{
  "batchId": "string",
  "message": "Excel file uploaded successfully. Processing started."
}
```

### 9.3 Get Enrollment Batches

**GET** `/course-enrollments/batches`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Query Parameters:**

```
periodId: string (optional)
courseType: "PRE_THESIS" | "THESIS" (optional)
page: number (optional, default: 1)
limit: number (optional, default: 10, max: 100)
```

**Response (200):**

```json
{
  "data": [
    {
      "id": "string",
      "periodId": "string",
      "courseType": "PRE_THESIS" | "THESIS",
      "fileName": "string",
      "uploadedAt": "string (ISO 8601)",
      "totalStudents": "number",
      "status": "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED",
      "uploader": {
        "id": "string",
        "fullName": "string"
      }
    }
  ],
  "meta": {
    "total": "number",
    "page": "number",
    "limit": "number",
    "totalPages": "number"
  }
}
```

### 9.4 Get Enrollments from Batch

**GET** `/course-enrollments`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Query Parameters:**

```
periodId: string (optional)
courseType: "PRE_THESIS" | "THESIS" (optional)
batchId: string (optional)
```

---

## 10. Batch Requirements Endpoints

### 10.1 Create Batch Requirement

**POST** `/batch-requirements`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Request Body:**

```json
{
  "batchYear": "number",
  "major": "string",
  "totalRequiredCredits": "number",
  "thesisCourseCredits": "number (default: 10)",
  "minimumPercentage": "number (default: 0.9)",
  "curriculumVersion": "string (optional)",
  "notes": "string (optional)"
}
```

### 10.2 Get All Batch Requirements

**GET** `/batch-requirements`

**Query Parameters:**

```
batchYear: number (optional)
major: string (optional)
```

### 10.3 Lookup Batch Requirement

**GET** `/batch-requirements/lookup`

**Query Parameters:**

```
batchYear: number (required)
major: string (required)
```

### 10.4 Update Batch Requirement

**PUT** `/batch-requirements/:id`

### 10.5 Delete Batch Requirement

**DELETE** `/batch-requirements/:id`

---

## 11. Verification Discrepancies Endpoints

### 11.1 Get All Discrepancies

**GET** `/verification-discrepancies`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Query Parameters:**

```
periodId: string (optional)
courseType: "PRE_THESIS" | "THESIS" (optional)
status: "PENDING" | "RESOLVED" | "IGNORED" (optional)
discrepancyType: "STUDENT_IN_EDUSOFT_NOT_TMS" | "STUDENT_IN_TMS_NOT_EDUSOFT" (optional)
```

### 11.2 Get Discrepancy Statistics

**GET** `/verification-discrepancies/statistics`

**Query Parameters:**

```
periodId: string (required)
```

### 11.3 Resolve Discrepancy

**PUT** `/verification-discrepancies/:id/resolve`

**Request Body:**

```json
{
  "resolution": "string",
  "action": "RESOLVE | IGNORE | REMOVE_APPLICATION | GRANT_EXEMPTION | AWAITING_STUDENT (optional)"
}
```

### 11.4 Ignore Discrepancy

**PUT** `/verification-discrepancies/:id/ignore`

### 11.5 Add Note (Awaiting Student)

**PUT** `/verification-discrepancies/:id/add-note`

**Request Body:**

```json
{
  "note": "string"
}
```

### 11.6 Bulk Action

**POST** `/verification-discrepancies/bulk-action`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Request Body:**

```json
{
  "ids": ["string"],
  "action": "RESOLVE | IGNORE | REMOVE_APPLICATION | GRANT_EXEMPTION | AWAITING_STUDENT",
  "resolution": "string (optional)"
}
```

---

## 12. Defense Councils Endpoints

> **Purpose**: Admin creates defense councils with instructor members, assigns theses for Phase 2 (UV) grading.
> **Auth**: All endpoints require JWT. All endpoints Admin-only except `GET /:id` (Admin or Instructor).

### 12.1 Create Defense Council

**POST** `/defense-councils`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Request Body:**

```json
{
  "periodId": "string (UUID)",
  "name": "string",
  "members": [
    {
      "userId": "string (UUID — instructor user ID)",
      "role": "CHAIR" | "MEMBER" | "SECRETARY",
      "position": 1
    }
  ]
}
```

**Validation Rules:**
- `members` array: 3–4 items
- Exactly 1 `CHAIR`, exactly 1 `SECRETARY`, 1–2 `MEMBER`
- Each member must have a unique `position` (1–4)
- No duplicate `userId` values
- All members must be active instructors

**Response (201):**

```json
{
  "id": "string",
  "periodId": "string",
  "name": "string",
  "createdAt": "string (ISO 8601)",
  "members": [
    {
      "id": "string",
      "userId": "string",
      "role": "CHAIR",
      "position": 1,
      "user": {
        "id": "string",
        "userId": "string",
        "fullName": "string",
        "academicTitle": "string | null"
      }
    }
  ]
}
```

**Error Responses:**
- **400** Invalid composition (wrong CHAIR/SECRETARY count, duplicate positions/users, non-instructor member)
- **404** Period not found

### 12.2 List Councils by Period

**GET** `/defense-councils`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Query Parameters:**

```
periodId: string (required)
```

**Response (200):**

```json
[
  {
    "id": "string",
    "periodId": "string",
    "name": "string",
    "createdAt": "string (ISO 8601)",
    "members": [
      {
        "id": "string",
        "userId": "string",
        "role": "CHAIR",
        "position": 1,
        "user": {
          "id": "string",
          "fullName": "string",
          "academicTitle": "string | null"
        }
      }
    ],
    "_count": {
      "theses": "number"
    }
  }
]
```

### 12.3 Suggest Council Members

**GET** `/defense-councils/suggestions`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Query Parameters:**

```
periodId: string (required)
```

**Response (200):**

```json
[
  {
    "id": "string (user UUID)",
    "userId": "string (display ID)",
    "fullName": "string",
    "email": "string",
    "academicTitle": "string | null",
    "domains": [{ "id": "string", "name": "string" }],
    "domainCoverageCount": 2,
    "currentCouncilCount": 1,
    "score": 1.5
  }
]
```

**Notes:**
- Ranks all active instructors by domain overlap with eligible theses in the period
- Higher domain coverage = higher score; more existing council memberships = lower score
- Composite score = domainCoverageCount - (currentCouncilCount * 0.5)

---

### 12.4 Get Council Detail

**GET** `/defense-councils/:id`

**Headers:** `Authorization: Bearer <token>` (Admin or Instructor)

**Response (200):**

```json
{
  "id": "string",
  "periodId": "string",
  "name": "string",
  "createdAt": "string (ISO 8601)",
  "members": [
    {
      "id": "string",
      "userId": "string",
      "role": "CHAIR",
      "position": 1,
      "user": {
        "id": "string",
        "userId": "string",
        "fullName": "string",
        "email": "string",
        "academicTitle": "string | null"
      }
    }
  ],
  "theses": [
    {
      "id": "string",
      "thesisId": "string",
      "thesis": {
        "id": "string",
        "thesisTitle": "string",
        "status": "DEFENSE_SCHEDULED",
        "finalGrade": "number | null",
        "student1UserId": "string",
        "student1Name": "string",
        "student2UserId": "string | null",
        "student2Name": "string | null",
        "instructor": {
          "fullName": "string",
          "academicTitle": "string | null"
        },
        "reviewer": {
          "reviewer": {
            "fullName": "string",
            "academicTitle": "string | null"
          }
        }
      }
    }
  ]
}
```

**Error Responses:**
- **404** Defense council not found

### 12.4 Assign Theses to Council

**POST** `/defense-councils/:id/assign-theses`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Request Body:**

```json
{
  "thesisIds": ["string (UUID)"]
}
```

**Notes:**
- Only theses with status `ELIGIBLE_FOR_DEFENSE` can be assigned
- Each thesis can belong to at most one council
- Assigning transitions thesis status to `DEFENSE_SCHEDULED`
- Emits `THESIS_ASSIGNED_TO_COUNCIL` notification to students, supervisor, and council members

**Response (200):**

```json
{
  "message": "3 theses assigned to council"
}
```

**Error Responses:**
- **400** Thesis status is not `ELIGIBLE_FOR_DEFENSE`
- **404** Council or thesis not found
- **409** Thesis already assigned to a council

### 12.5 Remove Thesis from Council

**DELETE** `/defense-councils/:id/theses/:thesisId`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Notes:**
- Blocked if any UV grades have been submitted for this thesis
- Removing reverts thesis status to `ELIGIBLE_FOR_DEFENSE`

**Response (200):**

```json
{
  "message": "Thesis removed from council"
}
```

**Error Responses:**
- **400** Cannot remove — council grades already submitted
- **404** Thesis is not assigned to this council

### 12.6 Replace Council Member

**PATCH** `/defense-councils/:id/members/:memberId/replace`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Request Body:**

```json
{
  "newUserId": "string (UUID)"
}
```

**Notes:**
- Replaces an existing council member with a new instructor
- Deletes all of the old member's council grades (and criteria) for theses in this council
- Reverts any COMPLETED/FAILED theses back to `DEFENSE_SCHEDULED` and clears `finalGrade`
- New member must be an `INSTRUCTOR` and not already in the council
- Preserves the member's position and role (CHAIR/MEMBER/SECRETARY)

**Response (200):** Full council object with updated members and theses

**Error Responses:**
- **400** New user is same as current / not an instructor
- **404** Council or member not found
- **409** New instructor is already a member of this council

### 12.7 Delete Council

**DELETE** `/defense-councils/:id`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Notes:**
- Blocked if any UV grades have been submitted for any thesis in the council
- Deleting reverts all assigned theses to `ELIGIBLE_FOR_DEFENSE`
- Cascade-deletes council members and thesis assignments

**Response (200):**

```json
{
  "message": "Council deleted"
}
```

**Error Responses:**
- **400** Cannot delete — grades already submitted
- **404** Defense council not found

### 12.8 Save Committee Draft

**POST** `/defense-councils/draft`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Request Body:**

```json
{
  "periodId": "string (UUID)",
  "data": [ /* array of DraftCommittee objects */ ],
  "config": {}
}
```

**Notes:**
- Upserts a single draft per period (1-per-period constraint at DB level)
- Overwrites any existing SAVED draft for this period

**Response (201):** The saved `SuggestionDraft` object.

---

### 12.9 Get Committee Draft

**GET** `/defense-councils/draft?periodId=<uuid>`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Notes:**
- Returns the SAVED draft with staleness warnings and `canApply` flag
- `warnings`: array of messages for theses that moved to a terminal/invalid state
- `canApply`: false if any draft thesis is still in PHASE1_GRADING or if warnings exist
- Returns `null` (200) if no draft exists

**Response (200):** `SuggestionDraft & { warnings: string[], canApply: boolean }` or `null`.

---

### 12.10 Delete Committee Draft

**DELETE** `/defense-councils/draft?periodId=<uuid>`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Response (200):** `{ "deleted": true }`

---

### 12.11 Check Generation Feasibility

**POST** `/defense-councils/check-feasibility`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Request Body:** Same shape as `POST /defense-councils/generate` (`GenerateCouncilsDto`).

**Notes:**
- Pre-flight validation: returns whether `generate` would succeed *without* producing a draft.
- Layer 1 (cardinality): rejects immediately when sum of chair `maxCouncils` is below the minimum number of councils needed (`ceil(eligibleTheses / maxThesesPerCouncil)`).
- Layer 2 (matching): runs clustering and bipartite chair matching; rejects when no feasible chair assignment exists (chair supervises in every eligible cluster, councils full of mandatory reviewers leaving no chair seat, etc.).
- Frontend invokes this when the admin clicks "Validate" so config mistakes (cap too low, no eligible chair) surface before "Generate".

**Response (200):**
```json
{
  "feasible": true | false,
  "reasons": ["string", "..."],
  "councilEstimate": number,
  "eligibleThesesCount": number
}
```

**Error Responses:**
- **404** No committee draft found for this period

---

### 12.11 Save Reviewer Plan Draft

**POST** `/thesis-reviewers/draft`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Request Body:**

```json
{
  "periodId": "string (UUID)",
  "data": { /* ReviewerPlan object */ },
  "config": {}
}
```

**Notes:**
- Upserts a single draft per period (1-per-period constraint at DB level)
- Overwrites any existing SAVED draft

**Response (201):** The saved `SuggestionDraft` object.

---

### 12.12 Get Reviewer Plan Draft

**GET** `/thesis-reviewers/draft?periodId=<uuid>`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Notes:**
- Returns draft with `warnings` array — each entry names a thesis that moved past SUBMITTED
- Returns `null` (200) if no draft exists

**Response (200):** `SuggestionDraft & { warnings: string[] }` or `null`.

---

### 12.13 Delete Reviewer Plan Draft

**DELETE** `/thesis-reviewers/draft?periodId=<uuid>`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Response (200):** `{ "deleted": true }`

**Error Responses:**
- **404** No reviewer plan draft found for this period

---

### 12.14 Replace Reviewer

**PATCH** `/thesis-reviewers/:thesisId/replace`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Request Body:**

```json
{
  "newReviewerId": "string (UUID)"
}
```

**Notes:**
- Replaces the assigned reviewer for a thesis
- Deletes the old reviewer's grade (if exists)
- Reverts thesis from `ELIGIBLE_FOR_DEFENSE` or `NOT_ELIGIBLE` back to `PHASE1_GRADING`
- New reviewer must be an `INSTRUCTOR` and cannot be the thesis supervisor
- Blocked if thesis has progressed beyond Phase 1 (DEFENSE_SCHEDULED or later)

**Response (200):**

```json
{
  "message": "Reviewer replaced successfully"
}
```

**Error Responses:**
- **400** Thesis beyond Phase 1 / new reviewer is supervisor / same reviewer
- **404** No reviewer assigned / thesis not found

### 12.9 Generate Reviewer Plan (Reviewer-Centric)

**POST** `/thesis-reviewers/generate-plan`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Request Body:**

```json
{
  "periodId": "string (UUID)",
  "maxReviewLoad": 5,
  "balanceWeight": 1
}
```

**Notes:**
- Computes the **optimal** assignment via min-cost max-flow (a min-cost bipartite b-matching / transportation problem). Maximizes total domain match and balances load globally — and assigns every thesis that can be assigned, rather than the previous first-come greedy.
- Considers **all active instructors** as potential reviewers (not just supervisors)
- `maxReviewLoad` is optional — default: adaptive `ceil(theses/instructors) + 2`. Enforced as a hard per-reviewer cap (`existingWorkload + newAssignments ≤ maxReviewLoad`).
- `balanceWeight` is optional (default 1, range 0-10) — load penalty per assignment. Modeled as an increasing (convex) marginal cost, so higher values spread assignments toward less-loaded instructors.
- Objective (minimized as flow cost): `−Σ(3·tieredDomainScore) + Σ balanceWeight·load`. Tiered domain score = exact match 1.0, same-group 0.5. The reviewer≠supervisor constraint is enforced structurally (forbidden pairs are excluded from the matching).
- Output is **grouped by reviewer** — admin sees "who reviews what" at a glance
- Returns a preview plan — does NOT create any assignments. Use `apply-plan` to confirm.

**Response (201):**

```json
{
  "summary": {
    "totalTheses": 12,
    "totalReviewers": 5,
    "totalInstructors": 10,
    "averageLoad": 2.4,
    "maxReviewLoad": 5,
    "warnings": []
  },
  "reviewerGroups": [
    {
      "reviewer": {
        "id": "uuid",
        "fullName": "Dr. Nguyen Van A",
        "academicTitle": "TS.",
        "domains": [{ "id": "uuid", "name": "AI" }]
      },
      "currentWorkload": 1,
      "newAssignments": 3,
      "theses": [
        {
          "id": "uuid",
          "thesisTitle": "CNN-based Detection...",
          "studentName": "Student A",
          "supervisor": { "id": "uuid", "fullName": "Dr. B" },
          "domainMatchCount": 2,
          "domains": [{ "id": "uuid", "name": "AI" }]
        }
      ]
    }
  ],
  "unassigned": [
    {
      "thesisId": "uuid",
      "thesisTitle": "...",
      "supervisorId": "uuid",
      "reason": "All eligible reviewers have reached maxReviewLoad"
    }
  ]
}
```

**Error Responses:**
- **400** No SUBMITTED theses without reviewers in the period

### 12.10 Apply Reviewer Plan

**POST** `/thesis-reviewers/apply-plan`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Request Body:**

```json
{
  "periodId": "string (UUID)",
  "assignments": [
    { "thesisId": "string (UUID)", "reviewerId": "string (UUID)" }
  ]
}
```

**Notes:**
- Applies a reviewed reviewer plan (from `generate-plan` or manually constructed)
- Each assignment is validated: thesis must be SUBMITTED, no existing reviewer, reviewer != supervisor, reviewer is active instructor
- Partial success is allowed — returns succeeded/failed arrays
- Successfully assigned theses transition to `PHASE1_GRADING`
- Emits `REVIEWER_ASSIGNED` notification for each successful assignment

**Response (201):**

```json
{
  "succeeded": ["thesis-uuid-1", "thesis-uuid-2"],
  "failed": [
    { "id": "thesis-uuid-3", "reason": "Thesis already has a reviewer assigned" }
  ]
}
```

**Error Responses:**
- **400** Invalid request body (empty assignments array, invalid UUIDs)

---

## 13. Data Models & Enums

### UserRole

```
STUDENT | INSTRUCTOR | ADMIN
```

### PeriodStatus

```
PLANNING | REGISTRATION | REVIEW | VERIFICATION | EXECUTION | ARCHIVED
```

### TopicStatus

```
ACTIVE | INACTIVE | FULL
```

### TopicType

```
DCLV | DACN | DAMHKTMT | LVTN | DATN
```

### PreThesisApplicationStatus

```
PENDING_INSTRUCTOR_REVIEW    # Student applied
INSTRUCTOR_ACCEPTED          # Instructor approved
INSTRUCTOR_DENIED            # Instructor rejected
VERIFIED                     # Verified against EDUSoft
INVALID_CREDITS              # Insufficient credits
NOT_ENROLLED_EDUSOFT         # Not enrolled in pre-thesis course
ADMIN_REVOKED                # Manually revoked by admin
```

### ThesisEnrollmentStatus (NEW)

```
PENDING_VERIFICATION    # Waiting for admin verification
VERIFIED                # Student confirmed enrolled in thesis course
NOT_ENROLLED_EDUSOFT    # Student not found in EDUSoft
INVALID_CREDITS         # Student doesn't meet credit requirements
ADMIN_REVOKED           # Admin manually revoked
```

### ThesisStatus

```
IN_PROGRESS          # Thesis work started
SUBMITTED            # Submitted to department (admin confirms)
PHASE1_GRADING       # Reviewer assigned, HD/PB grading in progress
ELIGIBLE_FOR_DEFENSE # Phase 1 avg >= 50, can proceed to defense
NOT_ELIGIBLE         # Phase 1 avg < 50, cannot defend (terminal)
DEFENSE_SCHEDULED    # Assigned to a defense council
COMPLETED            # All grades in, final avg >= 50
FAILED               # Final avg < 50 (terminal)
DROPPED              # Supervisor marked during progress check (terminal)
```

### SubmissionType

```
REPORT | REPOSITORY
```

### CourseType

```
PRE_THESIS | THESIS
```

### BatchStatus

```
PENDING | PROCESSING | COMPLETED | FAILED
```

### DiscrepancyType

```
STUDENT_IN_EDUSOFT_NOT_TMS | STUDENT_IN_TMS_NOT_EDUSOFT
```

### DiscrepancyStatus

```
PENDING | RESOLVED | IGNORED
```

### DiscrepancyAction

```
RESOLVE              # Simple resolve with note (Type A default)
IGNORE               # Mark as not important (Type A)
REMOVE_APPLICATION   # Revoke linked application/enrollment (Type B)
GRANT_EXEMPTION      # Revert linked entity to pre-verification status (Type B)
AWAITING_STUDENT     # Admin contacted student, waiting for action (Type B)
```

### CouncilRole

```
CHAIR      # Council chairperson (exactly 1 per council)
MEMBER     # Council member (1-3 per council; councils are 3-5 members total)
SECRETARY  # Council secretary (exactly 1 per council)
```

### GradeType

```
SUPERVISOR  # Supervisor grade — Phase 1, uses 7-criteria rubric
REVIEWER    # Reviewer grade — Phase 1, uses 7-criteria rubric
COUNCIL     # Council member grade — Phase 2, uses 7-criteria rubric (1 per council member)
```

### Grading Criteria (7 criteria, total = 100)

All grade types (SUPERVISOR, REVIEWER, COUNCIL) use the same 7 criteria.

| # | Max | Criteria |
|---|-----|----------|
| 1 | 15 | Research problem understanding & literature review |
| 2 | 10 | Problem formulation & realistic constraints |
| 3 | 20 | Methods, tools & instrumentation |
| 4 | 20 | Results meet/exceed objectives |
| 5 | 10 | Evaluation of validity/reliability |
| 6 | 10 | Significance & applicability |
| 7 | 15 | Oral presentation & defense |

Grade submission body (same for all three endpoints):
```json
{
  "thesisId": "uuid",
  "criteria": [
    { "criterionIndex": 1, "score": 14 },
    { "criterionIndex": 2, "score": 9 },
    { "criterionIndex": 3, "score": 18 },
    { "criterionIndex": 4, "score": 18 },
    { "criterionIndex": 5, "score": 8 },
    { "criterionIndex": 6, "score": 8 },
    { "criterionIndex": 7, "score": 15 }
  ],
  "comment": "optional"
}
```

`GET /thesis-grades/grading-criteria` returns the criteria definitions array (used by all grade types).

### Grade Exports

**Phase 1 Grade Summary (XLSX)**
```
GET /thesis-grades/export/phase1-summary?periodId=uuid
Auth: ADMIN
Response: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
```
Exports all theses in the period with supervisor/reviewer grades. Ungraded theses get grade=0.

**Supervisor Grade Form (DOCX)**
```
GET /thesis-grades/export/supervisor-form/:thesisId
Auth: INSTRUCTOR (must be supervisor of the thesis)
Response: application/vnd.openxmlformats-officedocument.wordprocessingml.document
```

**Reviewer Grade Form (DOCX)**
```
GET /thesis-grades/export/reviewer-form/:thesisId
Auth: INSTRUCTOR (must be reviewer of the thesis)
Response: application/vnd.openxmlformats-officedocument.wordprocessingml.document
```

**Committee Grade Summary (XLSX)**
```
GET /defense-councils/:id/export/grade-summary
Auth: ADMIN, INSTRUCTOR
Response: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
```
Exports grade summary for all theses in a committee with member grades and averages.

**Committee Member Grade Sheet (XLSX)**
```
GET /defense-councils/:id/export/member-grade
Auth: INSTRUCTOR (must be a member of the committee)
Response: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
```
Multi-sheet XLSX with one sheet per thesis containing 7-criteria evaluation form for the requesting member.

---

## 14. Error Responses

### Standard Error Format

```json
{
  "statusCode": "number",
  "message": "string or array",
  "error": "string"
}
```

### Common Status Codes

- **400** Bad Request - Invalid input data
- **401** Unauthorized - Missing/invalid token
- **403** Forbidden - Insufficient permissions
- **404** Not Found - Resource not found
- **409** Conflict - Duplicate data
- **422** Unprocessable Entity - Validation failed
- **500** Internal Server Error

---

## 15. Business Logic Notes

### Pre-Thesis Flow

```
1. Student browses pre-thesis topics
2. Student submits application with optional motivation letter
3. Instructor reviews and accepts/rejects
4. Admin uploads EDUSoft data (PRE_THESIS course)
5. System verifies applications against enrollment
6. Application status updated to VERIFIED or NOT_ENROLLED_EDUSOFT
```

### Thesis Flow

```
1. Instructor creates thesis with student assignments
2. System creates ThesisEnrollment records (PENDING_VERIFICATION)
3. Admin uploads EDUSoft data (THESIS course)
4. System verifies enrollments against enrollment
5. Enrollment status updated to VERIFIED or NOT_ENROLLED_EDUSOFT
6. Students execute thesis (submit reports)
```

### Credit Verification Formula

```
minimumCredits = Math.ceil((totalRequiredCredits - thesisCourseCredits) × minimumPercentage)

Example: 2019 IT batch
- totalRequiredCredits: 126
- thesisCourseCredits: 10
- minimumPercentage: 0.9
- Result: Math.ceil((126 - 10) × 0.9) = 105 credits required
```

### Student ID Format

```
DDMMPPYYYY
DD = Department (IT)
MM = Major (IT, CS, DS, CE, NE)
PP = Program (CQ, CN, B2, etc.)
YYYY = Year (19 = 2019 batch)

Example: ITITCQ19001 = IT Dept, IT Major, CQ Program, 2019 batch
```

### Slot Management (Pre-Thesis Topics)

- Slots decrease when instructor accepts student application
- Topics marked FULL when currentStudents >= maxStudents
- Slots increase when application is revoked
- Only applies to pre-thesis topics (thesis has no slots)

---

## 16. File Upload Limits

### Thesis Reports

- **Max Size:** 50MB
- **Formats:** PDF, DOCX
- **Storage:** MinIO bucket `thesis-reports`

### Signature Images

- **Max Size:** 2MB
- **Format:** PNG only
- **Storage:** MinIO bucket `thesis-registration-forms`

### EDUSoft Excel

- **Max Size:** 10MB
- **Formats:** XLSX, XLS
- **Columns:** No., Student ID, Full name, Date of birth, Class, Credits

---

## 17. Migration Guide for Frontend

### Endpoint Mapping

```javascript
// OLD → NEW

// Topics
'/topics' → '/pre-thesis-topics'
'/topics/:id' → '/pre-thesis-topics/:id'
'/topics/period/:periodId' → '/pre-thesis-topics/period/:periodId'

// Topic Templates
'/topic-templates' → '/pre-thesis-topic-templates'
'/topic-templates/my' → '/pre-thesis-topic-templates/my'
'/topic-templates/:id/clone/:periodId' → '/pre-thesis-topic-templates/:id/clone/:periodId'

// Registrations → Pre-Thesis Applications
'/registrations/apply' → '/pre-thesis-applications/apply'
'/registrations/my' → '/pre-thesis-applications/student'
'/registrations/instructor/pending' → '/pre-thesis-applications/instructor?status=PENDING_INSTRUCTOR_REVIEW'
'/registrations/instructor/my-students' → '/pre-thesis-applications/instructor?status=INSTRUCTOR_ACCEPTED'
'/registrations/:id/review' → '/pre-thesis-applications/review' (POST with applicationId in body)
'/registrations/:id' → '/pre-thesis-applications/:id' (PATCH to update, DELETE to withdraw)
'/registrations' → '/pre-thesis-applications'

// Registration Forms → Thesis Registration Forms (keyed by thesisId, separate student1/student2 signatures)
'/registration-forms/:id/...' → '/thesis-registration-forms/:thesisId/...'

// Verification → Course Enrollments (SEPARATE ENDPOINTS)
'/verification/upload' → '/course-enrollments/pre-thesis/upload' (for PRE_THESIS)
'/verification/upload' → '/course-enrollments/thesis/upload' (for THESIS)
'/verification/batches' → '/course-enrollments/batches'

// Thesis Endpoints (mostly same, minor changes)
'/thesis/my-thesis' → '/thesis/my'
'/thesis/:id/info' → '/thesis/:id' (PATCH)
'/thesis/instructor/students' → '/thesis/instructor/my-students'

// Thesis Enrollment Verification (moved to ThesisController)
'/thesis/admin/enrollment-stats'           (admin enrollment stats for a period)
'/thesis/admin/:id/verify-enrollment'      (verify/override a single thesis enrollment)
'/thesis/admin/:id/revoke-enrollment'      (revoke a single thesis enrollment)
'/thesis/admin/bulk-revoke-enrollment'     (bulk revoke thesis enrollments)
// Removed: /thesis-enrollments/* endpoints (ThesisEnrollment model removed — fields now on Thesis)
```

### Request Body Changes

```javascript
// Pre-Thesis Application Apply - SIMPLIFIED (removed thesis fields)
// OLD: { topicId, thesisTitle, thesisGoals, thesisRequirements, teamMember2Id, ... }
// NEW:
{ topicId: '...', motivationLetter: '...' }

// Pre-Thesis Application Review - CHANGED ENDPOINT AND BODY
// OLD: POST /pre-thesis-applications/:id/review with { action: 'ACCEPT' | 'DENY', comment }
// NEW: POST /pre-thesis-applications/review with:
{ applicationId: '...', decision: 'ACCEPT' | 'REJECT', comment: '...' }

// Course Enrollment Upload - NOW SEPARATE ENDPOINTS (no courseType in body)
// Use /course-enrollments/pre-thesis/upload for pre-thesis verification
// Use /course-enrollments/thesis/upload for thesis verification
{ periodId: '...', file: ... }
```

---

_Last Updated: April 2, 2026_
_API Version: 2.3_
