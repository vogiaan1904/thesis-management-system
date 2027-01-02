# CSE-HCMIU Thesis Management System

A full-stack web application for managing the end-to-end thesis lifecycle at the **School of Computer Science and Engineering, International University – VNU-HCM (HCMIU)**. It digitises everything from topic registration and student–instructor matching through EDUSoft verification, deliverable submission, digital signatures, grading, and defense councils.

> **Scope:** Built specifically for the CSE program (IT, CS, DS majors). The instruction language is English, and the entire codebase follows an English-only naming convention.

**New maintainers start here:** read [Handover Notes](#handover-notes) before the first deployment — several values must be replaced for your own environment.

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

## Architecture

![System architecture](assets/system-architecture.png)

The whole application runs as a single Docker Compose stack on one VPS. Caddy terminates TLS and is the only container exposed to the internet.

| Component | Role |
|-----------|------|
| **tms-caddy** | Reverse proxy and automatic TLS. Routes `/api`, `/socket.io`, and `/api-docs` to the server; everything else to the client. |
| **tms-client** | React single-page app, built to static assets and served by Nginx. |
| **tms-server** | NestJS API. Holds all business logic, REST endpoints, and the WebSocket gateway. |
| **PostgreSQL** | Primary datastore, accessed through Prisma. |
| **Redis** | Backing store for Bull job queues (batch EDUSoft Excel processing). |
| **Garage** | S3-compatible object storage for signatures, reports, and uploaded spreadsheets. |

Two external services are optional and degrade gracefully when unconfigured:

- **Microsoft Entra ID** (formerly Azure AD) — OAuth 2.0 sign-in for students and instructors. Password auth remains available as a fallback via `PASSWORD_AUTH_ENABLED`.
- **Google Gemini** — auto-classifies newly created domains into domain groups. Without an API key, classification is simply skipped and admins assign groups manually.

Inside the server, cross-cutting concerns are split out: Prisma for data access, Bull for queued work, `@nestjs/schedule` for cron tasks, Socket.IO for live notification pushes, and docxtemplater/ExcelJS for document generation.

Deployment is image-based. GitHub Actions builds the client and server images, publishes them to GHCR, and Ansible pulls and restarts the stack on the target host. See [infra/DEPLOYMENT.md](infra/DEPLOYMENT.md).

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
| **Backend** | NestJS 10 · TypeScript · REST + WebSocket (Socket.IO 4) |
| **Database** | PostgreSQL 15 · Prisma 5 |
| **Auth** | JWT + Passport · Microsoft Entra ID OAuth 2.0 · optional password auth |
| **Queue** | Bull 4 + Redis 7 (batch Excel processing) |
| **Object storage** | S3-compatible via the MinIO client (Garage in both dev and production) |
| **Email** | Nodemailer + Handlebars templates |
| **Files** | ExcelJS (verification), docxtemplater (DOCX generation) |
| **AI** | Google Gemini (optional domain auto-classification) |
| **API docs** | Swagger — served at `/api-docs` outside production |
| **Frontend** | React 18 · TypeScript · Vite 7 · Tailwind CSS 3 |
| **Data layer** | TanStack React Query 5 · Axios · React Router 6 |
| **Deploy** | Docker Compose · Ansible · Caddy · Nginx · GitHub Actions · GHCR |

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
├── infra/                  # Docker, Ansible, Caddy/Nginx, runbooks
├── assets/                 # Diagrams and images used by the documentation
├── docker-compose.dev.yml  # Local dev stack (db, redis, storage, server, client)
├── DOCUMENT.md             # Business logic & domain documentation
└── server/API_DOC.md       # REST API reference
```

**Backend feature modules:** `auth`, `periods`, `domains`, `domain-groups`, `pre-thesis-topics`, `pre-thesis-topic-templates`, `pre-thesis-applications`, `pre-thesis`, `thesis`, `thesis-registration-forms`, `thesis-reviewers`, `thesis-grades`, `defense-councils`, `course-enrollments`, `verification-discrepancies`, `batch-requirements`, `instructors`, `notifications`, `reports`, `ai`, `bootstrap`.

---

## Getting Started

### Prerequisites

- **Node.js** 22 LTS — CI builds and tests on 22
- **Docker** and **Docker Compose** (recommended for local infrastructure)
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
- API docs: http://localhost:3000/api-docs
- Client: http://localhost:5173

### Option B — Manual setup

**1. Backend**

```bash
cd server
npm install
cp .env.example .env          # then edit DB, JWT, mail, storage, etc.
npm run prisma:generate
npm run db:reset              # push schema + seed demo data
npm run start:dev             # http://localhost:3000/api
```

**2. Frontend**

```bash
cd client
npm install
cp .env.example .env          # VITE_API_BASE_URL=http://localhost:3000/api
npm run dev                   # http://localhost:5173
```

> Run `npm run db:reset` in `server/` before a demo to get clean, consistent data.

### Seed accounts

`npm run db:reset` creates one admin, 23 instructors, and a demo student. Passwords come from the environment and default to development-only values:

| Variable | Default | Applies to |
|----------|---------|------------|
| `SEED_ADMIN_PASSWORD` | `admin123` | `admin@example.com` |
| `SEED_INSTRUCTOR_PASSWORD` | `instructor123` | `instructor01@example.com` to `instructor23@example.com` |
| `SEED_STUDENT_PASSWORD` | `student123` | `student@example.com` |

The seed prints the accounts it created when it finishes. **Set real values in `.env` before seeding anything reachable from the internet.**

Bulk student fixtures are seeded separately from `server/prisma/sql/`, after the main seed. All people, IDs, emails, and thesis titles in them are fictional and produced by `server/prisma/generate-seed-sql.js`.

### Environment variables

Every configurable value is documented inline in `server/.env.example` and `client/.env.example` — copy each to `.env` and adjust. Key groups on the server: database, JWT, email (SMTP), Redis, object storage, registration period dates, system limits, Microsoft OAuth, seed passwords, and the optional Gemini API key.

---

## Common Scripts

**Server** (run inside `server/`)

| Script | Description |
|--------|-------------|
| `npm run start:dev` | Start the API in watch mode |
| `npm run build` / `npm run start:prod` | Production build and run |
| `npm run test` / `npm run test:cov` | Unit tests / with coverage |
| `npm run prisma:studio` | Open the Prisma database GUI |
| `npm run db:reset` | Reset schema and reseed demo data |
| `npm run prisma:seed:staging` | Seed the staging dataset instead of the demo one |
| `npm run lint` / `npm run format` | Lint / format |

**Client** (run inside `client/`)

| Script | Description |
|--------|-------------|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Preview the production build |

---

## Development Workflow

### Branches

| Branch | Purpose |
|--------|---------|
| `main` | Released, deployable code. Default branch. |
| `staging` | Pre-production verification; deployed by the staging workflow. |
| `dev` | Integration branch for day-to-day work. |

Feature work branches off `dev` and merges back via pull request. Delete feature branches once merged.

### Testing

The backend has unit tests for services, business rules, and status transitions, and end-to-end tests for login, roles, and the EDUSoft import. See [`server/CLAUDE.md`](server/CLAUDE.md) for the end-to-end setup.

```bash
cd server && npm test
```

CI runs lint, type-check, tests, and a Docker build for both applications on every push and pull request. Keep it green — the deployment workflow builds from the same images.

### Conventions

Project-specific rules live in [`.claude/`](.claude/) and apply to human and AI contributors alike. The most important is [English-only naming](.claude/rules/english-only-naming.md): all identifiers, enum values, database columns, API fields, UI labels, log output, and comments must be in English.

The single documented exception is the EDUSoft Excel header aliases in `CourseEnrollmentsService`, which must accept Vietnamese input headers because EDUSoft exports them that way. Grade export documents are likewise generated with Vietnamese headings because they are official university forms.

Database changes are made by editing `server/prisma/schema.prisma` and running the Prisma CLI. Do not hand-write migration SQL.

---

## Documentation

| Document | Contents |
|----------|----------|
| [DOCUMENT.md](DOCUMENT.md) | Business logic, workflows, status flows, permissions |
| [server/API_DOC.md](server/API_DOC.md) | REST API endpoint reference |
| [infra/DEPLOYMENT.md](infra/DEPLOYMENT.md) | Deployment guide |
| [infra/RUNBOOK-staging-cutover.md](infra/RUNBOOK-staging-cutover.md) | Staging cutover runbook |
| [server/templates/documents/README.md](server/templates/documents/README.md) | DOCX template authoring guide |
| [CLAUDE.md](CLAUDE.md) | Repository orientation for AI coding assistants |

---

## Deployment

Production deployment is automated with Docker and Ansible. Compose files, provisioning playbooks, reverse-proxy configs (Caddy/Nginx), and backup scripts live in [`infra/`](infra/). The CI and staging deploy workflows are defined in [`.github/workflows/`](.github/workflows/). See [infra/DEPLOYMENT.md](infra/DEPLOYMENT.md) for the full procedure.

---

## Handover Notes

This repository was handed over to the School of Computer Science and Engineering for ongoing development and maintenance. Environment-specific values were replaced with placeholders and must be filled in before the first deployment.

**Replace every `CHANGE_ME` before deploying:**

| Location | What to set |
|----------|-------------|
| `infra/ansible/inventory.ini` | Uncomment `tms-staging` and set the real host IP |
| `infra/ansible/group_vars/staging/vars.yml` | Domain, ACME email, `github_repository`, deploy SSH public key, `admin_emails` |

The staging deploy runs `ansible-playbook --limit staging`, which reads its target from `inventory.ini`. Until that host line is uncommented the `[staging]` group is empty and the deploy job will match no hosts, so fill in the inventory first.

**Secrets are not in the repository.** Create the Ansible vault from its template, then encrypt it — it is gitignored and must stay out of version control:

```bash
cd infra/ansible/group_vars/staging
cp vault.yml.example vault.yml    # fill in real values
ansible-vault encrypt vault.yml
```

**GitHub repository secrets you need to create.** The repository was handed over with **no secrets configured** — all previous values were deleted because they belonged to the original author's infrastructure. Add these under **Settings → Secrets and variables → Actions** before re-enabling the deploy workflow:

| Secret to add | Value |
|---------------|-------|
| `STAGING_SSH_KEY` | Private half of the `deploy_ssh_public_key` you put in `vars.yml` |
| `STAGING_HOST` | Deploy host address, used to seed `known_hosts` before Ansible connects |
| `ANSIBLE_VAULT_PASSWORD` | The password you chose when running `ansible-vault encrypt` above |

Until all three exist, the deploy workflow will fail at its SSH step even if you re-enable it.

Pushing to `staging` triggers the deploy; `main` is not wired to an automatic deployment.

> **The Deploy Staging workflow is currently disabled.** It was turned off at handover because it pointed at the original author's staging host, which is being decommissioned — every run would fail at the SSH step. Once you have provisioned your own host and set the secrets above, re-enable it:
>
> ```bash
> gh workflow enable "Deploy Staging"
> ```
>
> Or use the Actions tab: select **Deploy Staging**, then **Enable workflow**. The CI workflow is unaffected and still runs on pull requests and pushes to `main`.

**Also review:**

- `MICROSOFT_TENANT_ID`, client ID, and client secret must point at your own Entra ID app registration, with redirect URIs matching your domain.
- `admin_emails` determines who receives the ADMIN role on first login. Set it before anyone signs in.
- Seed data is fictional. Never commit real student or staff data; keep source files outside this repository (`docs/` is public). Register real instructors through the admin instructor pre-registration feature, not through a seed file.

---

## License

Academic project developed for the School of Computer Science and Engineering, HCMIU. Not licensed for redistribution without permission.
