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

## 1. Authentication Endpoints

### 1.1 Login

**POST** `/auth/login`

**Request Body:**

```json
{
  "userId": "string", // Student/Instructor ID
  "password": "string" // Plain text password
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

### 1.2 Register

**POST** `/auth/register`

**Request Body:**

```json
{
  "userId": "string",
  "password": "string",
  "fullName": "string",
  "email": "string",
  "role": "STUDENT" | "INSTRUCTOR",
  "major": "string (optional, for students)",
  "program": "string (optional, for students)"
}
```

**Response (201):** Same as login response

### 1.3 Get Profile

**GET** `/auth/profile`

**Headers:** `Authorization: Bearer <token>`

**Response (200):** Same as login user object

---

## 2. Periods/Semesters Endpoints

### 2.1 Get All Periods

**GET** `/periods`

**Response (200):**

```json
[
  {
    "id": "string",
    "code": "string",         // HK251, HK252
    "name": "string",
    "academicYear": "string", // 2024-2025
    "status": "PLANNING" | "REGISTRATION" | "REVIEW" | "VERIFICATION" | "EXECUTION" | "ARCHIVED",
    "isActive": "boolean",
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

**Request Body:**

```json
{
  "code": "string",
  "name": "string",
  "academicYear": "string",
  "registrationStartDate": "string (ISO 8601)",
  "registrationEndDate": "string (ISO 8601)",
  "reviewDeadline": "string (ISO 8601)",
  "verificationDate": "string (ISO 8601)",
  "phase1Deadline": "string (ISO 8601)",
  "phase2Deadline": "string (ISO 8601)",
  "maxApplicationsPerStudent": "number"
}
```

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

**Headers:** `Authorization: Bearer <token>` (Admin only)

### 2.5 Archive Period

**POST** `/periods/:id/archive`

**Headers:** `Authorization: Bearer <token>` (Admin only)

---

## 3. Topics Endpoints

### 3.1 Create Topic

**POST** `/topics`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

**Request Body:**

```json
{
  "titleVn": "string",
  "titleEn": "string (optional)",
  "description": "string",
  "phase1Requirements": "string (optional)",
  "phase2Requirements": "string (optional)",
  "maxStudents": "number",
  "programTypes": ["string"], // ['CQ', 'CN', 'B2']
  "prerequisites": "string (optional)",
  "references": [
    // Optional
    {
      "text": "string",
      "url": "string"
    }
  ],
  "extraInstructors": [
    // Optional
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
  "periodId": "string (optional)",
  "templateId": "string (optional)"
}
```

### 3.2 Get Topics for Period

**GET** `/topics/period/:periodId`

**Query Parameters:**

```
status: "ACTIVE" | "INACTIVE" | "FULL" (optional)
topicType: "DCLV" | "ĐACN" | "ĐAMHKTMT" | "LVTN" | "ĐATN" (optional)
```

### 3.3 Get Topic by ID

**GET** `/topics/:id`

**Response (200):**

```json
{
  "id": "string",
  "topicCode": "string",        // HK251-DCLV-010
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
  },
  "registrations": [
    {
      "id": "string",
      "student": {
        "userId": "string",
        "fullName": "string"
      },
      "status": "string",
      "thesisTitle": "string | null"
    }
  ]
}
```

---

## 4. Topic Templates Endpoints

### 4.1 Create Template

**POST** `/topic-templates`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

**Request Body:** Same as Create Topic, without periodId

### 4.2 Get My Templates

**GET** `/topic-templates/my`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

### 4.3 Clone Template to Period

**POST** `/topic-templates/:id/clone/:periodId`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

---

## 5. Registrations Endpoints

### 5.1 Apply for Topic

**POST** `/registrations/apply`

**Headers:** `Authorization: Bearer <token>` (Student only)

**Request Body:**

```json
{
  "topicId": "string",
  "thesisTitle": "string", // Required: Specific thesis project title
  "thesisGoals": "string", // Required: Project objectives
  "thesisRequirements": "string (optional)", // Agreed deliverables
  "teamMember2Id": "string (optional)", // Partner student ID
  "teamMember2Name": "string (optional)", // Partner name
  "creditsClaimed": "number (optional)", // Self-reported credits
  "motivationLetter": "string (optional)"
}
```

### 5.2 Get My Applications

**GET** `/registrations/my`

**Headers:** `Authorization: Bearer <token>` (Student only)

**Query Parameters:**

```
semesterId: string (optional)
```

### 5.3 Get Applications for My Topics

**GET** `/registrations/instructor/pending`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

### 5.4 Review Application

**POST** `/registrations/:id/review`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

**Request Body:**

```json
{
  "action": "ACCEPT" | "DENY",
  "comment": "string (optional)"
}
```

### 5.5 Get All Registrations

**GET** `/registrations`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Query Parameters:**

```
status: "INSTRUCTOR_ACCEPTED" | "VERIFIED" | "INVALID_CREDITS" | "NOT_ENROLLED_EDUSOFT" | "ADMIN_REVOKED" (optional)
semesterId: string (optional)
```

---

## 6. Batch Requirements Endpoints

### 6.1 Create Batch Requirement

**POST** `/batch-requirements`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Request Body:**

```json
{
  "batchYear": "number", // 2018, 2019, 2021
  "major": "string", // ITITIT, ITITCS, ITITDS, ITICE, ITINE
  "program": "string", // CQ, CN, B2, SN, VLVH, TX, or '*'
  "totalRequiredCredits": "number", // Total credits needed to graduate
  "thesisCourseCredits": "number (default: 10)",
  "minimumPercentage": "number (default: 0.9)",
  "curriculumVersion": "string (optional)",
  "notes": "string (optional)"
}
```

### 6.2 Get All Batch Requirements

**GET** `/batch-requirements`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Query Parameters:**

```
batchYear: number (optional)
major: string (optional)
```

### 6.3 Lookup Batch Requirement

**GET** `/batch-requirements/lookup`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Query Parameters:**

```
batchYear: number (required)
major: string (required)
```

### 6.4 Update Batch Requirement

**PUT** `/batch-requirements/:id`

**Headers:** `Authorization: Bearer <token>` (Admin only)

### 6.5 Delete Batch Requirement

**DELETE** `/batch-requirements/:id`

**Headers:** `Authorization: Bearer <token>` (Admin only)

---

## 7. Verification Endpoints

### 7.1 Upload EDUSoft Excel

**POST** `/verification/upload`

**Headers:**

- `Authorization: Bearer <token>` (Admin only)
- `Content-Type: multipart/form-data`

**Request Body (Form Data):**

```
file: Excel file (.xlsx, .xls) - EDUSoft export
semesterId: string
```

**Expected Excel Format:**
| No. | Student ID | Full name | Date of birth | Class | Credits |
|-----|------------|-----------|---------------|-------|---------|
| 1 | ITITIU20001 | Nguyen Van A | 01/01/2002 | IT2020 | 120 |

**Response (200):**

```json
{
  "batchId": "string",
  "results": {
    "total": "number",
    "verified": "number",
    "invalidCredits": "number",
    "notEnrolled": "number"
  }
}
```

### 7.2 Get Verification History

**GET** `/verification/batches`

**Headers:** `Authorization: Bearer <token>` (Admin only)

---

## 8. Thesis Endpoints

### 8.1 Create Thesis

**POST** `/thesis`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

**Request Body:**

```json
{
  "periodId": "string",
  "student1Id": "string",        // Student ID (e.g., ITCSIU22241)
  "student1Name": "string",
  "student2Id": "string (optional)",
  "student2Name": "string (optional)",
  "thesisTitle": "string",
  "goals": "string (optional)",
  "agreedRequirements": "string (optional)",
  "extraInstructors": "array (optional)"
}
```

**Response (201):**

```json
{
  "id": "string",
  "thesisTitle": "string",
  "student1": { "userId": "string", "fullName": "string" },
  "student2": { "userId": "string", "fullName": "string" } | null,
  "instructor": { "userId": "string", "fullName": "string" },
  "registrations": []
}
```

### 8.2 Get My Thesis

**GET** `/thesis/my-thesis`

**Headers:** `Authorization: Bearer <token>` (Student only)

**Query Parameters:**

```
semesterId: string (optional)
```

### 8.3 Update Thesis Information

**PATCH** `/thesis/:id/info`

**Headers:** `Authorization: Bearer <token>` (Student or Instructor - must be a member of the thesis)

**Request Body:**

```json
{
  // All thesis members (students and main instructor) can update all fields:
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

**Authorization Rules:**
- **Thesis members** (student1, student2, or main instructor) can update ALL fields
- Users who are NOT members of the thesis will receive 403 Forbidden
- At least one field must be provided in the request body

### 8.4 Submit Report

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

### 8.5 Get Submissions

**GET** `/thesis/:id/submissions`

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**

```
phase: 1 | 2 (optional)
```

**Response (200):**

```json
[
  {
    "id": "string",
    "type": "REPORT" | "REPOSITORY",
    "phase": 1 | 2,
    "fileName": "string",
    "repositoryUrl": "string",
    "submittedAt": "string (ISO 8601)"
  }
]
```

### 8.6 Get Student Theses (Instructor)

**GET** `/thesis/instructor/students`

**Headers:** `Authorization: Bearer <token>` (Instructor only)

**Query Parameters:**

```
semesterId: string (optional)
status: "IN_PROGRESS" | "PHASE1_SUBMITTED" | "PHASE2_SUBMITTED" | "COMPLETED" (optional)
```

### 8.7 Get All Theses (Admin)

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

### 8.8 Mark Thesis Completed

**POST** `/thesis/admin/:id/complete`

**Headers:** `Authorization: Bearer <token>` (Admin only)

---

## 9. Documents Endpoints

### 9.1 Generate Topic Registration Form

**GET** `/documents/registration/:registrationId/topic-registration-form`

**Headers:** `Authorization: Bearer <token>` (Student: own only, Admin/Instructor: any)

**Response:** DOCX file download

### 9.2 List Document Templates

**GET** `/documents/templates`

**Headers:** `Authorization: Bearer <token>` (Admin only)

**Response (200):**

```json
{
  "templates": ["string"]
}
```

---

## 10. Data Models & Enums

### UserRole

```
STUDENT | INSTRUCTOR | ADMIN
```

### SemesterStatus

```
PLANNING | REGISTRATION | REVIEW | VERIFICATION | EXECUTION | ARCHIVED
```

### TopicStatus

```
ACTIVE | INACTIVE | FULL
```

### TopicType

```
DCLV | ĐACN | ĐAMHKTMT | LVTN | ĐATN
```

### RegistrationStatus

```
PENDING_INSTRUCTOR_REVIEW    # Student applied
INSTRUCTOR_ACCEPTED          # Instructor approved
INSTRUCTOR_DENIED           # Instructor rejected
VERIFIED                    # Verified against EDUSoft - eligible for thesis
INVALID_CREDITS            # Insufficient credits
NOT_ENROLLED_EDUSOFT       # Not registered for thesis on EDUSoft
ADMIN_REVOKED              # Manually revoked by admin
```

### ThesisStatus

```
IN_PROGRESS | PHASE1_SUBMITTED | PHASE2_SUBMITTED | COMPLETED
```

### SubmissionType

```
REPORT | REPOSITORY
```

---

## 11. Error Responses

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

## 12. Business Logic Notes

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

Example: ITITCQ19001 = IT Department, IT Major, CQ Program, 2019 batch
```

### Registration Flow

```
1. Student applies with thesis project details
2. Instructor reviews and accepts/denies
3. Admin uploads EDUSoft data for verification
4. System validates credits against batch requirements
5. Verified students get thesis auto-created
6. Students submit reports through phases
```

### Slot Management

- Slots decrease when instructor accepts student
- Topics marked FULL when currentStudents >= maxStudents
- Slots increase when registration is revoked
- Real-time slot updates across system

---

## 13. File Upload Limits

### Thesis Reports

- **Max Size:** 50MB
- **Formats:** PDF, DOCX
- **Location:** `uploads/thesis/`

### EDUSoft Excel

- **Max Size:** 10MB
- **Formats:** XLSX, XLS
- **Columns:** No., Student ID, Full name, Date of birth, Class, Credits

### Document Templates

- **Format:** DOCX only
- **Location:** `templates/documents/`
- **Naming:** `topic-registration.docx`

---

_Last Updated: January 2026_
