# Pre-Thesis and Thesis Course Separation - Business Overview

## Executive Summary

This document outlines the architectural changes to support the CSE department's two-course workflow: **Pre-thesis** (topic browsing and application) and **Thesis** (manual project creation by instructors). The key change is separating the registration flow into two distinct phases with different verification requirements.

---

## Problem Statement

The current system was designed for a single thesis course, but the CSE department actually has two distinct courses:

1. **Pre-thesis Course** - Students research and explore topics
2. **Thesis Course** - Students complete full implementation projects

**Pain Points:**
- System auto-creates thesis from pre-thesis applications (incorrect)
- Department needs to verify against TWO separate enrollment lists (pre-thesis and thesis)
- Students in EDUSoft but not in TMS (and vice versa) cause verification issues
- No way to track discrepancies between TMS and EDUSoft data
- Excel data changes as students register/drop courses

---

## Current System Flow

1. Students browse topics → apply with project details
2. Instructors review → accept/deny
3. Admin uploads EDUSoft Excel → verifies registrations
4. **System auto-creates Thesis** from verified registrations
5. Students submit Phase 1/2 reports

**Issues:**
- Auto-thesis creation happens too early (should be thesis course, not pre-thesis)
- Single verification flow can't handle two course types
- No tracking of students who are in one system but not the other

---

## New System Flow

### Pre-Thesis Course (Semester N)

**Purpose:** Research and exploration phase

**Workflow:**
1. Students browse topics (same UI, simplified application)
2. Apply to topics (**NO project details required** - just motivation)
3. Instructors accept/deny
4. Admin uploads **Pre-thesis Excel** → verifies registrations
5. Students work on research during semester
6. Students submit report (not in TMS - handled separately)

**Key Changes:**
- Application simplified (no thesis title, goals, requirements)
- Verification checks credits and EDUSoft enrollment
- **NO auto-thesis creation**

### Thesis Course (Semester N+1, ~90% same instructor)

**Purpose:** Complete thesis implementation

**Workflow:**
1. **Instructors manually create thesis projects** with:
   - Student 1: ID, name (personal email/phone filled by student later)
   - Student 2: Optional for team projects
   - Project: Title, goals, requirements
   - Instructors: Main + co-advisors
2. System auto-creates Registration entities for verification tracking
3. Admin uploads **Thesis Excel** → verifies registrations
4. Students fill in personal contact info when viewing project
5. Students/instructors sign registration forms
6. Students submit Phase 1/2 reports

**Key Changes:**
- **NO topic browsing** - instructors create projects directly
- Instructor-driven project creation (not student applications)
- System creates registrations for verification purposes only
- Students see assigned project (not applied project)

---

## Dual Source of Truth Problem

**Critical Insight:** Both TMS data AND EDUSoft enrollment list are sources of truth.

### Discrepancy Cases

#### Case A: Student in EDUSoft ✓, NOT in TMS ✗

**Scenario:** Student registered for course in EDUSoft but has no application/project in TMS

**Reasons:**
- Student forgot to apply/didn't know about TMS
- Instructor forgot to create project
- Late registration after application deadline

**Actions:**
- System alerts department via Discrepancies Dashboard
- Department contacts student outside TMS
- If instructor agrees, instructor adds project
- Otherwise, student may need to drop course

#### Case B: Student in TMS ✓, NOT in EDUSoft ✗

**Scenario:** Student has application/project in TMS but not enrolled in EDUSoft course

**Reasons:**
- Student dropped the course
- Student failed to register in EDUSoft
- EDUSoft data exported before student registered

**Actions:**
- System flags registration as "NOT_ENROLLED_EDUSOFT"
- Department contacts student
- Student either enrolls in EDUSoft or gets removed from TMS

### Multiple Excel Uploads

**Problem:** Student enrollment changes over time (late registrations, drops)

**Solution:**
- Department can upload Excel multiple times
- System tracks upload history (batches)
- Each upload triggers new verification
- Discrepancies update based on latest data
- Admin can reprocess old batches if needed

---

## Database Architecture Changes

### New Entities

#### 1. CourseEnrollment
**Purpose:** Store EDUSoft Excel data for comparison

```
- id (primary key)
- periodId (which semester)
- courseType (PRE_THESIS | THESIS)
- studentId (from Excel)
- studentName (from Excel)
- credits (from Excel)
- major (IT, CS, DS)
- program (CQ, CN, B2, SN, VLVH, TX)
- batchId (which upload)
- createdAt
```

**Why needed:** To have EDUSoft data in database for efficient comparison with TMS data.

#### 2. EnrollmentBatch
**Purpose:** Track each Excel upload for history and reprocessing

```
- id (primary key)
- periodId
- courseType (PRE_THESIS | THESIS)
- fileName
- fileUrl (MinIO path)
- uploadedBy (admin user)
- uploadedAt
- totalStudents
- processedAt
- status (PENDING | PROCESSING | COMPLETED | FAILED)
```

**Why needed:** Track upload history, support reprocessing, monitor processing status.

#### 3. VerificationDiscrepancy
**Purpose:** Track mismatches between TMS and EDUSoft

```
- id (primary key)
- periodId
- courseType
- batchId (which upload found this)
- discrepancyType (STUDENT_IN_EDUSOFT_NOT_TMS | STUDENT_IN_TMS_NOT_EDUSOFT)
- studentId
- studentName
- relatedEntityId (Registration ID or Thesis ID if exists)
- status (PENDING | RESOLVED | IGNORED)
- resolution (admin notes)
- resolvedBy (admin user)
- resolvedAt
- createdAt
```

**Why needed:** Alert department to mismatches, track resolution status, maintain audit trail.

### Modified Entities

#### Registration

**Before:**
```
- topicId (required) → links to Topic
- thesisTitle, thesisGoals (required for all)
```

**After:**
```
- topicId (optional) → null for thesis registrations
- thesisId (optional) → links to Thesis for thesis registrations
- registrationType (PRE_THESIS_APPLICATION | THESIS_REGISTRATION)
- thesisTitle, thesisGoals (optional, only for pre-thesis)
```

**Why changed:** Support two types of registrations - pre-thesis applications (has topic) and thesis registrations (has thesis, created by instructor).

#### Thesis

**Before:**
```
- registrationId (1:1 with Registration)
- topicId → links to Topic
- teamMemberId (single student)
```

**After:**
```
- registrationId (removed) → now has multiple registrations
- topicId (removed) → thesis not linked to topics
- student1Id, student1Name, student1PersonalEmail, student1Phone (required)
- student2Id, student2Name, student2PersonalEmail, student2Phone (optional)
```

**Why changed:**
- Thesis created independently (not from registration)
- Support team projects with 2 students
- Track personal contact info for each student
- Each student has their own Registration for verification

---

## Business Rules Changes

### Pre-Thesis Course

**Application Rules:**
- Topics browsing and slot management remain the same
- Applications simplified - NO project details required
- Only motivation letter and credits claimed
- Instructor acceptance still decreases topic slots

**Verification Rules:**
- Check credits against batch requirements (same as before)
- Check EDUSoft enrollment (must be in pre-thesis Excel)
- **NO auto-thesis creation** (major change)
- Verified registrations just change status to VERIFIED

### Thesis Course

**Project Creation Rules:**
- **NO topic browsing** - instructors create directly
- Instructor creates thesis with:
  - Student 1 ID + name (required)
  - Student 2 ID + name (optional, for teams)
  - Project details (title, goals, requirements)
  - Co-advisors (optional)
- System auto-creates Registration(s):
  - One registration per student
  - Type = THESIS_REGISTRATION
  - Status = PENDING_VERIFICATION
  - No topicId

**Verification Rules:**
- Check credits against batch requirements
- Check EDUSoft enrollment (must be in thesis Excel)
- Verified registrations unlock thesis work for students
- Students can then:
  - Fill personal contact info
  - Sign registration forms
  - Submit Phase 1/2 reports

### Discrepancy Detection Rules

**Triggered after Excel upload:**
1. Compare CourseEnrollments (from Excel) with Registrations (from TMS)
2. Find students in Excel but not TMS → Create discrepancy (type A)
3. Find students in TMS but not Excel → Create discrepancy (type B), flag registration
4. Store all discrepancies for admin review

**Admin Resolution:**
- Mark as RESOLVED (with notes)
- Mark as IGNORED (if not important)
- Can reopen if needed
- Audit trail maintained

---

## User Workflows

### Student Workflow

#### Pre-Thesis Phase
1. Login → Browse Topics page
2. See banner: "These topics are for Pre-thesis course"
3. Click topic → See simplified application form
4. Fill motivation letter (optional), credits
5. Submit application
6. Wait for instructor acceptance
7. View application status in My Applications
8. If verified → Work on research (outside TMS)

#### Thesis Phase
1. Login → See "My Thesis" page
2. View project created by instructor:
   - Project title, goals, requirements
   - Instructor info
   - Co-advisors (if any)
   - Deadlines
3. Click "Edit Contact Info"
4. Fill personal email and phone
5. View registration form section
6. Sign registration form
7. Download signed form
8. Submit Phase 1 report before deadline
9. Submit Phase 2 report before deadline

### Instructor Workflow

#### Pre-Thesis Phase
1. Login → Create Topic (same as before)
2. Review Applications
3. Accept/Deny students
4. Topic slots managed automatically

#### Thesis Phase
1. Login → Navigate to "Create Thesis Project"
2. Fill form:
   - Select semester
   - Enter Student 1 ID and name
   - (Optional) Add Student 2 for team project
   - Enter project title
   - Enter goals and objectives
   - (Optional) Enter requirements
   - (Optional) Add co-advisors
3. Submit
4. System creates thesis + registrations
5. Wait for admin verification
6. Students can now see project
7. Navigate to "Student Theses" page
8. View all students with progress
9. Sign registration forms
10. Monitor Phase 1/2 submissions

### Admin Workflow

#### Setup Phase
1. Create semester/period
2. Configure batch requirements (credit rules)

#### Pre-Thesis Verification
1. Navigate to "Course Enrollments"
2. Select "Pre-thesis" course type
3. Select semester
4. Upload EDUSoft Excel file
5. System processes file (async)
6. Navigate to "Discrepancies" dashboard
7. Review discrepancies:
   - Students in EDUSoft not TMS → Contact students
   - Students in TMS not EDUSoft → Flag registrations
8. Mark discrepancies as resolved/ignored

#### Thesis Verification
1. Navigate to "Course Enrollments"
2. Select "Thesis" course type
3. Select semester
4. Upload EDUSoft Excel file
5. System processes file (async)
6. Navigate to "Discrepancies" dashboard
7. Review discrepancies (same as pre-thesis)

#### Continuous Monitoring
1. Students register/drop courses → Upload new Excel
2. System reprocesses verification
3. Discrepancies update
4. Admin reviews new discrepancies

---

## Key Architectural Decisions

### 1. Topics for Pre-Thesis Only

**Decision:** Topics are ONLY for pre-thesis browsing and application.

**Rationale:**
- Pre-thesis is exploration phase (browse topics)
- Thesis is execution phase (instructor assigns project)
- Most students continue with same instructor (~90%)
- Instructor creates specific project based on pre-thesis work

**Impact:**
- Topic browser shows pre-thesis banner
- Thesis projects not linked to topics
- Slot management only for pre-thesis

### 2. Instructor-Created Thesis Projects

**Decision:** Instructors manually create thesis projects with full details.

**Rationale:**
- Student and instructor already agreed on project (in pre-thesis)
- Instructor knows exact project scope and team composition
- More accurate than student self-reported applications
- Supports team projects cleanly

**Impact:**
- New "Create Thesis Project" page
- System auto-creates registrations for verification only
- Students see assigned project (not applied project)

### 3. Dual Verification Tracking

**Decision:** Track both TMS data and EDUSoft data, flag discrepancies.

**Rationale:**
- Both systems are sources of truth
- Mismatches happen frequently (late registrations, drops)
- Department needs visibility into mismatches
- Manual resolution required (can't auto-fix)

**Impact:**
- New CourseEnrollment and VerificationDiscrepancy entities
- Discrepancies dashboard for admin
- Resolution workflow (resolve/ignore)

### 4. Multiple Excel Upload Support

**Decision:** Support uploading Excel multiple times, track batches.

**Rationale:**
- Enrollment data changes throughout semester
- Department needs to reverify as data changes
- Historical tracking needed for audit
- Reprocessing support needed

**Impact:**
- EnrollmentBatch entity tracks uploads
- Batch history UI
- Reprocess functionality

### 5. Registration as Verification Unit

**Decision:** Keep Registration as verification unit for both pre-thesis and thesis.

**Rationale:**
- Consistent verification logic
- Single status tracking (PENDING, VERIFIED, etc.)
- Clean separation of concerns

**Impact:**
- Registration.registrationType distinguishes pre-thesis vs thesis
- Registration.topicId optional (null for thesis)
- Registration.thesisId links to manually created thesis

---

## Migration Strategy

### Phase 1: Database Changes
1. Add new tables (CourseEnrollment, EnrollmentBatch, VerificationDiscrepancy)
2. Add new enums (CourseType, RegistrationType, etc.)
3. Modify Registration (add thesisId, registrationType, make topicId optional)
4. Modify Thesis (remove topicId, add student contact fields)
5. Run migration
6. Set existing registrations to registrationType = PRE_THESIS_APPLICATION

### Phase 2: Server Implementation
1. Create CourseEnrollments module
2. Create VerificationDiscrepancies module
3. Update Thesis module (create-manual endpoint)
4. Update Registrations module (type handling)
5. Update Verification module (dual verification)

### Phase 3: Client Implementation
1. Create new types
2. Create new pages (CourseEnrollments, Discrepancies, CreateThesis, EditContact)
3. Update existing pages (banners, forms, filters)
4. Create new components
5. Update routing and navigation

### Phase 4: Testing
1. Test pre-thesis flow end-to-end
2. Test thesis flow end-to-end
3. Test discrepancy detection and resolution
4. Test edge cases

### Phase 5: Rollout
1. Deploy to staging
2. Admin training on new workflows
3. Instructor training on thesis creation
4. Student communication about changes
5. Deploy to production

---

## Success Metrics

### Functional Success
- ✅ Pre-thesis applications work without project details
- ✅ Instructors can create thesis projects manually
- ✅ System detects and displays discrepancies
- ✅ Admin can resolve discrepancies
- ✅ Multiple Excel uploads work correctly
- ✅ Both course types verify independently

### Operational Success
- ✅ Reduced manual verification effort for department
- ✅ Faster identification of enrollment mismatches
- ✅ Better audit trail of verification decisions
- ✅ Clearer separation of pre-thesis vs thesis

### User Experience Success
- ✅ Students understand two-phase workflow
- ✅ Instructors adopt thesis creation workflow
- ✅ Admin finds discrepancy dashboard helpful
- ✅ No confusion about topic browsing vs thesis projects

---

## Risks and Mitigations

### Risk 1: Instructors forget to create thesis projects

**Mitigation:**
- Email reminders at start of thesis semester
- Dashboard shows students needing projects
- Department monitors and follows up

### Risk 2: Students don't fill contact info

**Mitigation:**
- Required before signing registration form
- Reminder notifications
- Instructor can see status

### Risk 3: Excel upload timing issues

**Mitigation:**
- Support multiple uploads
- Historical tracking
- Reprocessing capability
- Clear instructions on timing

### Risk 4: Discrepancy overload

**Mitigation:**
- Filter by status, type, course type
- Bulk actions (if needed later)
- Clear resolution workflow
- Priority indicators

---

## Future Enhancements

### Phase 2 Potential Features

1. **Auto-notification system**
   - Email students with discrepancies
   - Notify instructors of missing projects
   - Alert department of unresolved discrepancies

2. **Batch operations**
   - Bulk resolve/ignore discrepancies
   - Bulk thesis project creation (CSV import)

3. **Analytics dashboard**
   - Enrollment trends
   - Discrepancy patterns
   - Verification completion rates

4. **Integration improvements**
   - Direct EDUSoft API integration (instead of Excel)
   - Auto-sync enrollment data
   - Real-time discrepancy detection

5. **Student self-service**
   - Student can see why their registration is flagged
   - Student can update contact info from discrepancy alert

---

## Glossary

**Pre-thesis Course:** First semester course where students explore topics and do initial research

**Thesis Course:** Second semester course where students complete full implementation project

**Registration:** Database entity tracking student application/enrollment and verification status

**Thesis:** Database entity tracking thesis execution (Phase 1/2 submissions, deadlines)

**CourseEnrollment:** Database entity storing EDUSoft Excel data for comparison

**EnrollmentBatch:** Database entity tracking each Excel upload

**VerificationDiscrepancy:** Database entity tracking mismatches between TMS and EDUSoft

**Discrepancy Type A:** Student in EDUSoft but not in TMS

**Discrepancy Type B:** Student in TMS but not in EDUSoft

**TMS:** Thesis Management System (this application)

**EDUSoft:** University enrollment system (external)

---

## Questions and Answers

**Q: Can a student work on thesis without being verified?**
A: No. Verification is required before students can submit Phase 1/2 reports and sign forms.

**Q: What if instructor creates thesis for wrong student?**
A: Instructor can delete and recreate. Admin can also manually fix discrepancies.

**Q: What if student drops course after verification?**
A: Next Excel upload will flag discrepancy (type B). Admin reviews and decides action.

**Q: Can students apply to multiple pre-thesis topics?**
A: Yes, same as before. Slot management applies.

**Q: Do students need to re-apply for thesis course?**
A: No. Instructor creates thesis project directly. Student just logs in and sees it.

**Q: What if Excel has wrong data?**
A: Admin can upload corrected Excel. System reprocesses. Discrepancies update.

**Q: Can admin bypass discrepancies?**
A: No. Discrepancies are informational. Admin marks as resolved/ignored but doesn't bypass verification.

**Q: What happens to old thesis data?**
A: Migration sets all existing registrations to PRE_THESIS_APPLICATION type. Old theses keep working.

---

**Document Version:** 1.0
**Last Updated:** January 23, 2026
**Author:** System Architect
**Status:** Approved for Implementation
