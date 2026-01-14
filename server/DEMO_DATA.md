# Demo Data Guide

This guide provides an overview of the seeded demo data for the Thesis Management System. Use this reference to understand available test accounts, their data, and appropriate use cases for testing.

**Quick Start:** Before each demo, run `npm run db:reset` to restore clean demo data. See [DATABASE_MANAGEMENT.md](./DATABASE_MANAGEMENT.md) for details.

---

## Test Accounts

### Administrator
- **Email:** `admin@university.edu.vn`
- **Password:** `admin123`
- **User ID:** `ADMIN001`
- **Full Name:** Nguyen Thi Admin
- **Department:** IT Administration
- **Use Case:** 
  - System-wide administration
  - Managing semesters
  - Viewing all data across departments

---

### Department Officer
- **Email:** `department@university.edu.vn`
- **Password:** `dept123`
- **User ID:** `DEPT001`
- **Full Name:** Tran Van Department
- **Department:** Computer Science
- **Use Case:**
  - Verifying student registrations
  - Managing department-level operations
  - Reviewing instructor-approved applications

---

### Instructors

#### Instructor 1
- **Email:** `instructor1@university.edu.vn`
- **Password:** `instructor123`
- **User ID:** `INST001`
- **Full Name:** TS. Nguyen Van A
- **Department:** Computer Science
- **Active Topics:** 4 topics in HK252 (3 available, 1 with student)
- **Topic Templates:** 4 templates created
- **Use Case:**
  - Creating and managing topics
  - Reviewing student applications
  - Managing active thesis projects
  - Has one completed thesis from previous semester

#### Instructor 2
- **Email:** `instructor2@university.edu.vn`
- **Password:** `instructor123`
- **User ID:** `INST002`
- **Full Name:** PGS. Tran Thi B
- **Department:** Computer Science
- **Active Topics:** 1 topic in HK252 (AI Healthcare)
- **Topic Templates:** 1 template created
- **Use Case:**
  - Managing specialized topics (AI/Healthcare)
  - Reviewing applications with strict prerequisites
  - Has denied one application (Student 4)

---

### Students

#### Student 1 (Microsoft OAuth User - NOT SEEDED)
- **Email:** `ITCSIU22999@student.hcmiu.edu.vn`
- **Authentication:** Microsoft OAuth (Azure AD)
- **User ID:** `ITCSIU22999`
- **Full Name:** VO GIA AN
- **Program:** CQ (Computer Science)
- **Status:** Not seeded - will be created on first Microsoft OAuth login
- **Use Case:**
  - Testing Microsoft OAuth authentication flow
  - First-time user registration via OAuth
  - Can apply for topics after OAuth login
  - Topic HK252-LVTN-001 is available for this student

**Note:** This user is intentionally NOT included in the seed data to test OAuth login flow.

#### Student 2 (Multiple Registrations)
- **Email:** `student2@student.hcmiu.edu.vn`
- **Password:** `student123`
- **User ID:** `ITITIU20002`
- **Full Name:** Pham Thi Minh
- **Program:** CN (Information Technology)
- **Current Semester Status:**
  - INSTRUCTOR_ACCEPTED for HK252-DATN-001 (Web System)
  - Waiting for department verification
- **Previous Semester:**
  - COMPLETED thesis in HK251 (HK251-LVTN-001)
  - Has 3 thesis submissions (2 phase 1, 1 phase 2)
- **Use Case:**
  - Testing completed thesis data
  - Viewing historical submissions
  - Testing instructor-accepted but pending verification status

#### Student 3 (Pending Review)
- **Email:** `student3@student.hcmiu.edu.vn`
- **Password:** `student123`
- **User ID:** `ITITIU21003`
- **Full Name:** Le Van Hung
- **Program:** CQ (Information Technology)
- **Credits Claimed:** 110
- **Status:** PENDING_INSTRUCTOR_REVIEW
- **Topic:** HK252-DACN-001 (IoT System)
- **Use Case:**
  - Testing pending application view
  - Waiting for instructor review
  - Can apply for additional topics (within limit)

#### Student 4 (Denied Application)
- **Email:** `student4@student.hcmiu.edu.vn`
- **Password:** `student123`
- **User ID:** `ITITIU21004`
- **Full Name:** Hoang Thi Lan
- **Program:** CN (Computer Science)
- **Credits Claimed:** 100
- **Status:** INSTRUCTOR_DENIED
- **Topic:** HK252-LVTN-002 (AI Healthcare)
- **Denial Reason:** Missing prerequisite (Deep Learning course)
- **Use Case:**
  - Testing denied application workflow
  - Viewing instructor feedback
  - Can apply for other suitable topics

---

## Semesters

### HK251 (Execution Phase)
- **Name:** Học kỳ 1 năm 2025
- **Academic Year:** 2024-2025
- **Status:** EXECUTION
- **Active:** No
- **Topics:** 1 topic (FULL)
- **Use Case:**
  - Viewing historical data
  - Reviewing thesis execution and submissions
  - Reference for previous semester workflows

### HK252 (Current/Active)
- **Name:** Học kỳ 2 năm 2025
- **Academic Year:** 2024-2025
- **Status:** REGISTRATION
- **Active:** Yes
- **Registration Period:** 7 days ago to 7 days from now
- **Topics:** 5 active topics
- **Max Applications per Student:** 3
- **Use Case:**
  - Primary testing semester
  - Active registration workflows
  - Topic browsing and application

### HK261 (Future)
- **Name:** Học kỳ 1 năm 2026
- **Academic Year:** 2025-2026
- **Status:** PLANNING
- **Active:** No
- **Use Case:**
  - Testing future semester planning
  - Template creation for upcoming semester
  - Administrative preparation workflows

---

## Topics Overview

### HK252-LVTN-001 (Machine Learning)
- **Type:** LVTN (Thesis)
- **Instructor:** TS. Nguyen Van A
- **Status:** ACTIVE
- **Capacity:** 2 students (0/2 filled)
- **Program Types:** CQ, CN
- **Available For:** ITCSIU22999 (OAuth user) to register

### HK252-DATN-001 (Web System)
- **Type:** DATN (Capstone Project)
- **Instructor:** TS. Nguyen Van A
- **Status:** ACTIVE
- **Capacity:** 3 students (0/3 filled)
- **Program Types:** CQ, CN, B2
- **Pending:** Student 2 (INSTRUCTOR_ACCEPTED)

### HK252-DACN-001 (IoT System)
- **Type:** DACN (Course Project)
- **Instructor:** TS. Nguyen Van A
- **Status:** ACTIVE
- **Capacity:** 2 students (0/2 filled)
- **Program Types:** CQ, CN
- **Pending:** Student 3 (PENDING_INSTRUCTOR_REVIEW)

### HK252-DCLV-001 (Mobile App)
- **Type:** DCLV (Research Topic)
- **Instructor:** TS. Nguyen Van A
- **Status:** ACTIVE
- **Capacity:** 2 students (0/2 filled)
- **Program Types:** CQ, CN, B2
- **Applications:** None

### HK252-LVTN-002 (AI Healthcare)
- **Type:** LVTN (Thesis)
- **Instructor:** PGS. Tran Thi B
- **Status:** ACTIVE
- **Capacity:** 1 student (0/1 filled)
- **Program Types:** CQ only
- **Prerequisites:** Deep Learning, Computer Vision
- **Denied:** Student 4 (missing prerequisites)

### HK251-LVTN-001 (Thesis Management System)
- **Type:** LVTN (Thesis)
- **Instructor:** TS. Nguyen Van A
- **Status:** FULL
- **Capacity:** 2 students (1/2 filled)
- **Completed:** Student 2 (with submissions)

---

## Topic Templates

5 reusable topic templates are available for instructors:

1. **Machine Learning Research** (LVTN) - Instructor 1
2. **Enterprise Web System** (DATN) - Instructor 1
3. **IoT Monitoring System** (DACN) - Instructor 1
4. **Mobile Application** (DCLV) - Instructor 1
5. **AI Healthcare** (LVTN) - Instructor 2

---

## Registration Status Summary

| Student | Topic Code | Status | Notes |
|---------|-----------|--------|-------|
| Student 2 | HK252-DATN-001 | INSTRUCTOR_ACCEPTED | Pending dept verification |
| Student 3 | HK252-DACN-001 | PENDING_INSTRUCTOR_REVIEW | Waiting for instructor |
| Student 4 | HK252-LVTN-002 | INSTRUCTOR_DENIED | Missing prerequisites |
| Student 2 | HK251-LVTN-001 | VERIFIED (Completed) | Thesis completed |

---

## Thesis Submissions

### Student 2 - HK251-LVTN-001 (Completed Thesis)
- **Phase 1 Report:** BaoCao_GiaiDoan1.pdf (submitted 2024-11-10)
- **Phase 1 Repository:** GitHub repo with source code (submitted 2024-11-12)
- **Phase 2 Report:** BaoCao_CuoiKy.pdf (submitted 2024-12-20)
- **Completion Date:** 2024-12-28

---

## Testing Scenarios

### Student Registration Flow
- **Use:** Student 3 or Student 4
- **Action:** Browse available topics, submit applications
- **Expected:** Application appears in instructor's review queue

### Instructor Review
- **Use:** Instructor 1
- **Action:** Review pending application from Student 3
- **Expected:** Can accept/deny with comments

### Department Verification
- **Use:** Department Officer
- **Action:** Verify Student 2's instructor-accepted application
- **Expected:** Credits validation and final approval

### Microsoft OAuth Login
- **Use:** ITCSIU22999 (not seeded)
- **Action:** Login using Microsoft OAuth
- **Expected:** User created automatically, can then apply for topics

### Historical Data Review
- **Use:** Student 2
- **Action:** View completed thesis and submissions
- **Expected:** Access to past semester data

### Topic Creation
- **Use:** Instructor 1 or Instructor 2
- **Action:** Create new topics from templates or from scratch
- **Expected:** Topics available for current/future semesters

### Prerequisites Validation
- **Use:** Student 4
- **Action:** Attempt to apply for topics with strict prerequisites
- **Expected:** System validates eligibility

---

## Quick Reference

### Default Passwords
- **Admin:** admin123
- **Department:** dept123
- **Instructors:** instructor123
- **Students:** student123
- **ITCSIU22999:** Uses Microsoft OAuth (no password)

### Active Semester
- **Code:** HK252
- **Registration:** Currently open (7 days remaining)

### Available Topics
- 5 topics with available slots in HK252
- All topics currently have capacity

### System State
- 0 active theses (ITCSIU22999 can create one after OAuth login)
- 1 completed thesis (Student 2)
- 3 registrations in various review stages
- 5 topic templates ready for reuse

---

## Notes

- All timestamps are relative to the seed execution date
- Registration period for HK252 is set dynamically (±7 days from seed date)
- **ITCSIU22999 (VO GIA AN) is NOT seeded** - uses Microsoft OAuth authentication
  - User will be created automatically on first OAuth login
  - Can then apply for topics (HK252-LVTN-001 is available)
- Student 2 has both historical (completed) and current (pending) data
- Student 3 and 4 are available for testing new application workflows
- Instructor 1 has the most active topics and registrations to review
- Instructor 2 can be used for specialized/restricted topic scenarios

