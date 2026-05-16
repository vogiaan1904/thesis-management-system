# Thesis Management System - CSE HCMIU

A comprehensive digital thesis management system for the School of Computer Science and Engineering - HCMIU, with role-based interfaces for students, instructors, and administrators.

**System Scope**: CSE-HCMIU specific system for CSE majors only (IT, CS, DS).

## Features

### Student Portal
- Browse available thesis topics with real-time slot availability
- Submit applications with document uploads
- Track application status
- View instructor feedback

### Instructor Portal
- View and manage thesis topics
- Review student applications
- Accept or deny applications (automatically manages slot availability)
- Add notes and feedback for students

### Admin Portal
- Upload EDUSoft Excel data for verification
- Run batch verification of student credentials
- View all registrations with status breakdown
- Revoke invalid registrations
- Dashboard with comprehensive statistics
- Manage semesters and system configuration

## Tech Stack

- **Frontend**: React 18 + TypeScript
- **Styling**: Tailwind CSS
- **Routing**: React Router v6
- **Icons**: Lucide React
- **Build Tool**: Vite

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

### Demo Login

After backend seeding, use these CSE-HCMIU accounts for testing:

**Students:**
- ITCSIU22999@student.hcmiu.edu.vn (IT major)
- ITITDS22242@student.hcmiu.edu.vn (DS major)
- ITITCS22243@student.hcmiu.edu.vn (CS major)

**Instructors:**
- nguyen.van.a@hcmiu.edu.vn
- tran.thi.b@hcmiu.edu.vn
- le.van.c@hcmiu.edu.vn

**Administrator:**
- admin.cse@hcmiu.edu.vn

## Project Structure

```
src/
├── components/           # Reusable UI components
│   ├── common/          # Shared components (Layout, Button, Modal, etc.)
│   ├── student/         # Student-specific components
│   ├── instructor/      # Instructor-specific components
│   └── admin/           # Admin-specific components
├── pages/               # Page components
│   ├── student/         # Student pages
│   ├── instructor/      # Instructor pages
│   └── admin/           # Admin pages
├── services/            # API services and mock data
├── contexts/            # React contexts (Auth)
├── types/               # TypeScript type definitions
├── hooks/               # Custom React hooks
└── utils/               # Utility functions
```

## Registration Flow

1. **Student Application** (Week 0-2)
   - Students browse topics and submit applications
   - Upload transcript and self-report credits
   - Status: `PENDING_INSTRUCTOR_REVIEW`

2. **Instructor Review** (Week 0-2)
   - Instructors review applications
   - Accept → Status: `INSTRUCTOR_ACCEPTED`, slot reserved
   - Deny → Status: `INSTRUCTOR_DENIED`

3. **Admin Verification** (After Week 2)
   - Upload EDUSoft Excel file
   - Run automated verification
   - Status changes to:
     - `VERIFIED` - All checks passed
     - `INVALID_CREDITS` - Credits mismatch
     - `NOT_ENROLLED_EDUSOFT` - Not in thesis course
   - Manual intervention for invalid cases

## Status Types

- `PENDING_INSTRUCTOR_REVIEW` - Awaiting instructor decision
- `INSTRUCTOR_ACCEPTED` - Accepted by instructor
- `INSTRUCTOR_DENIED` - Denied by instructor
- `VERIFIED` - Admin verified
- `INVALID_CREDITS` - Credits verification failed
- `NOT_ENROLLED_EDUSOFT` - Not enrolled in EDUSoft
- `ADMIN_REVOKED` - Revoked by admin

## Development Notes

- CSE-HCMIU specific system for Computer Science majors (IT, CS, DS)
- Connects to NestJS backend via `src/services/api.ts`
- Uses React Query for data management
- JWT authentication with role-based access control
- Production-ready login with CSE-HCMIU branding

## Future Enhancements

- Real backend API integration
- File upload with cloud storage
- Email notifications
- Advanced filtering and search
- Export reports to PDF/Excel
- Audit trail logging
- Mobile responsive improvements
- Real-time updates with WebSockets


### Model

Topic Model Structure
Core Fields:

Topic Identification

Topic Code: Format like SEM1-2526-DCLV-010 (Semester-Type-Number)
Topic Type: GD1-DCLV, GD1-ĐACN, GD1-ĐAMHKTMT, LVTN, ĐATN
Title (Vietnamese and possibly English)
Created Date/Time
Last Updated Date/Time


Instructor Information

Name with Title (ThS., TS., PGS., etc.)
Employee ID (e.g., 003282)
Email address
Department/Faculty


Topic Configuration

Maximum Students: Number (e.g., 3)
Current Students: Number enrolled
Status: Active/Inactive/Full
Program Types: Array of allowed programs (CQ/CN/B2/SN/VLVH/TX)
Department: Computer Science, Software Engineering, etc.


Topic Content

Description: Detailed text about the research problem
Requirements:

Phase 1 Requirements (for preliminary research)
Phase 2 Requirements (for thesis implementation)


References: Array of academic papers/resources
Prerequisites: Skills or courses required