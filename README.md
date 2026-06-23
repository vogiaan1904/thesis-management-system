# CSE-HCMIU Thesis Management System

A full-stack web application for managing the end-to-end thesis lifecycle at the **School of Computer Science and Engineering, International University – VNU-HCM (HCMIU)**. It digitises everything from topic registration and student–instructor matching through EDUSoft verification, deliverable submission, digital signatures, grading, and defense councils.

> **Scope:** Built specifically for the CSE program (IT, CS, DS majors). The instruction language is English, and the entire codebase follows an English-only naming convention.

---

## Overview

The system is organised around **two independent workflows** that share infrastructure but never auto-connect — completing a pre-thesis does not create a thesis.

| Aspect | Pre-Thesis (student-initiated) | Thesis (instructor-initiated) |
|--------|--------------------------------|-------------------------------|
| **Initiated by** | Student applies to a published topic | Instructor creates a thesis and assigns students |
| **Topic browsing** | Yes — curated topic catalog | No — instructor defines the project directly |
| **Verification** | Application status against EDUSoft data | Inline enrollment status against EDUSoft data |
| **Work tracking** | Auto-created pre-thesis record on verification | Thesis record created by the instructor |
| **Digital signatures** | Not applicable | Student + instructor signatures |
| **Registration form** | Not applicable | Generated topic-registration DOCX |

Each workflow moves through a configurable **period lifecycle** (Planning → Registration → Review → Verification → Execution), with batch credit requirements, slot management, notifications, grading, and defense-council scheduling layered on top.

For the complete business rules, status flows, and permission matrix, see **[DOCUMENT.md](DOCUMENT.md)**.

---

## Key Features

### Student
- Browse available pre-thesis topics with real-time slot availability
- Submit applications with document uploads and track their status
- View instructor feedback and verification results
- Sign thesis registration forms digitally and submit deliverables

### Instructor
- Publish and manage pre-thesis topics
- Review, accept, or deny student applications (with automatic slot management)
- Create theses, assign students, and generate registration forms
- Sign forms digitally, grade as supervisor/reviewer, and sit on defense councils

### Admin
- Configure periods, batch credit requirements, and system limits
- Upload EDUSoft Excel exports and run batch verification against student credentials
- Resolve verification discrepancies and revoke invalid registrations
- Manage domains and domain groups (with optional AI auto-classification)
- Assign reviewers, compose defense councils, and oversee grading
- Generate reports and export documents

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | NestJS 10 · TypeScript · REST + WebSocket (Socket.io) |
| **Database** | PostgreSQL · Prisma ORM |
| **Auth** | JWT + Passport · Microsoft (Azure AD) OAuth · password auth |
| **Queue** | Bull + Redis (batch Excel processing) |
| **Object storage** | S3-compatible (Garage in dev, MinIO/Garage in prod) |
| **Email** | Nodemailer + Handlebars templates |
| **Files** | ExcelJS (verification), docxtemplater (DOCX generation) |
| **AI** | Google Gemini (optional domain auto-classification) |
| **Frontend** | React 18 · TypeScript · Vite · Tailwind CSS |
| **Data layer** | TanStack React Query · Axios · React Router |
| **Deploy** | Docker Compose · Ansible · Caddy / Nginx |

---

## Repository Structure

```
thesis-management-system/
├── client/                 # React 18 + Vite single-page app
│   └── src/
│       ├── pages/          # Route views by role (admin, instructor, student, common)
│       ├── components/     # Reusable UI components
│       ├── services/       # API clients
│       ├── hooks/          # React Query hooks
│       ├── contexts/       # Auth & global state
│       └── types/          # Shared TypeScript types
├── server/                 # NestJS REST + WebSocket API
│   ├── src/
│   │   ├── modules/        # Feature modules (see below)
│   │   ├── common/         # Guards, interceptors, decorators, filters
│   │   ├── infra/          # Prisma, storage, queue, mail infrastructure
│   │   └── shared/         # Cross-module providers
│   ├── prisma/             # Schema, migrations, seeds
│   └── templates/          # Email & DOCX document templates
├── deploy/                 # Docker, Ansible, Caddy/Nginx, runbooks
├── docker-compose.dev.yml  # Local dev stack (db, redis, storage, server, client)
├── DOCUMENT.md             # Business logic & domain documentation
└── server/API_DOC.md       # REST API reference
```

**Backend feature modules:** `auth`, `periods`, `domains`, `domain-groups`, `pre-thesis-topics`, `pre-thesis-topic-templates`, `pre-thesis-applications`, `pre-thesis`, `thesis`, `thesis-registration-forms`, `thesis-reviewers`, `thesis-grades`, `defense-councils`, `course-enrollments`, `verification-discrepancies`, `batch-requirements`, `instructors`, `notifications`, `reports`, `ai`, `bootstrap`.

---

## Getting Started

### Prerequisites

- **Node.js** 18.19+ (LTS)
- **Docker** & **Docker Compose** (recommended for local infrastructure)
- Or, for a fully manual setup: **PostgreSQL** 15+, **Redis** 7+, and an S3-compatible store

### Option A — Docker Compose (recommended)

Spins up PostgreSQL, Redis, Garage (S3), the API server, and the client together.

```bash
# From the repository root
cp server/.env.example server/.env
cp client/.env.example client/.env
docker compose -f docker-compose.dev.yml up --build
```

- API: http://localhost:3000/api
- Client: http://localhost:5173

### Option B — Manual setup

**1. Backend**

```bash
cd server
npm install
cp .env.example .env          # then edit DB, JWT, mail, storage, etc.
npm run prisma:generate
npm run db:reset              # push schema + seed demo data
npm run start:dev            # http://localhost:3000/api
```

**2. Frontend**

```bash
cd client
npm install
cp .env.example .env          # VITE_API_BASE_URL=http://localhost:3000/api
npm run dev                  # http://localhost:5173
```

> Run `npm run db:reset` in `server/` before a demo to get clean, consistent data.

### Environment variables

Every configurable value is documented inline in `server/.env.example` and `client/.env.example` — copy each to `.env` and adjust. Key groups on the server: database, JWT, email (SMTP), Redis, object storage, registration period dates, system limits, Microsoft OAuth, and the optional Gemini API key.

---

## Common Scripts

**Server** (run inside `server/`)

| Script | Description |
|--------|-------------|
| `npm run start:dev` | Start the API in watch mode |
| `npm run build` / `npm run start:prod` | Production build & run |
| `npm run test` / `npm run test:cov` | Unit tests / with coverage |
| `npm run prisma:studio` | Open the Prisma database GUI |
| `npm run db:reset` | Reset schema and reseed demo data |
| `npm run lint` / `npm run format` | Lint / format |

**Client** (run inside `client/`)

| Script | Description |
|--------|-------------|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Preview the production build |

---

## Documentation

| Document | Contents |
|----------|----------|
| [DOCUMENT.md](DOCUMENT.md) | Business logic, workflows, status flows, permissions |
| [server/API_DOC.md](server/API_DOC.md) | REST API endpoint reference |
| [deploy/DEPLOYMENT.md](deploy/DEPLOYMENT.md) | Deployment guide |
| [deploy/RUNBOOK-staging-cutover.md](deploy/RUNBOOK-staging-cutover.md) | Staging cutover runbook |
| [server/templates/documents/README.md](server/templates/documents/README.md) | DOCX template authoring guide |

---

## Deployment

Production deployment is automated with Docker and Ansible. Compose files, provisioning playbooks, reverse-proxy configs (Caddy/Nginx), and backup scripts live in [`deploy/`](deploy/). A CI workflow and a staging deploy workflow are defined in [`.github/workflows/`](.github/workflows/). See [deploy/DEPLOYMENT.md](deploy/DEPLOYMENT.md) for the full procedure.

---

## License

Academic project developed for the School of Computer Science and Engineering, HCMIU. Not licensed for redistribution without permission.
