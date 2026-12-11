# Credenza

**Tagline:** Showcase Your Skills. Build Your Future.

Credenza is a free digital portfolio platform for students, applicants, graduates, and early-career professionals. Credenza Verified is the currently offered paid plan for independent applicants. University and recruiter subscription models remain in the catalog and product previews as future offerings marked Coming Soon.

## Project Overview

Credenza helps users present their biography, skills, projects, certifications, and achievements in a shareable portfolio. Portfolio creation and sharing remain free. Credenza Verified provides admin-reviewed evidence verification for independent applicants. University-sponsored verification and paid recruiter access are planned offerings and are not currently open for new sign-ups.

## Paper Draft

The academic-style system overview, subscription model, implementation status, evaluation scope, and limitations are documented in [PAPER_DRAFT.md](PAPER_DRAFT.md). It is based on the implemented and deployed system and does not claim unmeasured hiring or employment outcomes.

## Primary Users

- Students and applicants
- Mentors
- Universities
- Recruiters
- Administrators

## Core Features

### Public Website

- About, Universities, Recruiters, audience-based Pricing, and Contact sections
- Animated and responsive hero experience
- Public shareable portfolio routes
- Canvas and Index portfolio layouts

### Portfolio Dashboard

- Editable display name, headline, biography, location, and contact email
- Uploadable profile photo
- Uploadable project screenshots
- Project, skill, and verification management
- Certification uploads and verification history
- Canvas and Index template selection
- Public portfolio share link

### Verification Ecosystem

- Pending verification requests
- Admin-reviewed independent applicant requests
- University or institution verification level
- Project and certification verification status
- Reviewer notes and audit logging
- Student verification privileges sponsored by an active university subscription

### Recruiter Workspace (Coming Soon)

- Subscription-gated candidate access
- Candidate search
- Skill, location, and verification filters
- Candidate saving
- Saved-candidate list
- Verified project visibility and Credenza Verified priority ranking

### University Workspace (Coming Soon)

- Subscription-gated institution dashboard
- Verification queue
- Student enrollment by account email
- Institution-level review actions
- Project evidence review
- Institution verification badges

### Admin Workspace

- Registered account monitoring
- Search by name, email, or role
- Account metrics
- Project, skill, verification, and audit totals
- Account suspend, archive, restore, role change, and delete actions

## Technology Stack

### Frontend

- React 19
- Vite
- JavaScript
- CSS Grid and Flexbox
- Browser File API
- Credentialed same-origin API client

### Backend

- Node.js
- Express 5
- Express Validator
- Knex.js
- PostgreSQL
- JWT authentication in HttpOnly cookies
- CSRF protection
- Rate limiting
- Helmet and CORS controls

### Database

- PostgreSQL/Neon
- Knex migrations and seeds
- Parameterized queries
- `subscription_plans` is the authoritative PHP-priced catalog; amounts are stored in centavos (`amount_minor`)
- `subscriptions` belong to one user or one organization; organization memberships provide university-sponsored student entitlements
- `subscription_requests` record manual activation review; `certifications` and generalized `verification_requests` preserve evidence and reviewer history

### Deployment

- One Vercel project builds the frontend and serves the Express API function
- Neon managed PostgreSQL
- Same-origin `/api` routing

## Repository Structure

```text
Credenza/
├── backend/
│   ├── api/
│   ├── src/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── middleware/
│   │   └── utils/
│   └── test/
├── frontend/
│   └── src/
│       ├── api/
│       ├── components/
│       └── utils/
├── db/
│   ├── migrations/
│   └── seeds/
├── apis/
├── security/
├── docker-compose.yml
└── vercel.json
```

## Authentication

Credenza supports:

- Student or Applicant registration
- Sign-in and sign-out
- Short-lived access JWT cookies
- Rotating refresh JWT cookies
- HttpOnly and Secure cookies in production
- CSRF double-submit protection
- Role-based server authorization
- Suspended and archived account access blocking

## Account Roles

- `student`
- `applicant`
- `mentor`
- `university`
- `recruiter`
- `admin`
- Legacy `user` compatibility

University and recruiter accounts are provisioned as `university` and `recruiter`; `mentor` accounts may act as university reviewers only when they have an active reviewer membership in a subscribed institution.

## Shareable Portfolios

Public portfolios use:

```text
https://credenza-studio.vercel.app/portfolio/<user-id>
```

The public route is read-only and does not expose edit or verification actions.

## Revenue Model

### Free Portfolio

Every account can create and manage a portfolio at no cost, including public sharing, profile and skills management, projects, certification uploads, Canvas and Index templates, and a public portfolio URL. The free tier does not include verification.

### Credenza Verified

Independent applicants, graduates, freelancers, and professionals can request admin-reviewed project and certification verification for ₱99/month or ₱999/year. Active subscribers receive the Credenza Verified badge, verified portfolio status, priority recruiter visibility, reviewer feedback, and verification history.

### Planned University Subscriptions (Coming Soon)

Planned annual pricing is Starter ₱25,000, Professional ₱50,000, or Enterprise at negotiated pricing. The planned subscription includes an institution dashboard, reviewer accounts, student verification queue, project and certification review, analytics, and employability reports. Enrolled students are intended to receive verification privileges at no additional cost. These plans remain visible for planning but are marked Coming Soon and cannot currently be requested.

Planned university verification flow: subscription → student submits evidence → university reviews submission → verified badge issued.

### Planned Recruiter Subscriptions (Coming Soon)

Planned annual pricing is Basic Recruiter ₱15,000, Professional Recruiter ₱35,000, or Enterprise Recruiter at negotiated pricing. Planned features include candidate search, skill and verification filters, saved candidates, candidate comparison, verified project visibility, recruiter analytics, and talent pipeline management. These plans remain documented and visible as Coming Soon; new subscription requests are disabled.

### Current and Planned Revenue

The current paid plan is Credenza Verified for independent applicants at ₱99/month or ₱999/year. University subscriptions and recruiter subscriptions are future revenue models and are not currently available for sign-up.

Future opportunities include AI portfolio review, QR portfolio sharing, premium analytics, enterprise integrations, LMS integrations, and CHED integrations. These are roadmap items, not current plan entitlements.

### Subscription Operations

The database stores the catalog, plan sign-up availability, account or organization subscriptions, organization memberships, and subscription history. In prototype mode, Credenza Verified activates immediately without payment for 30 days monthly or 365 days annually. The admin console displays each prototype subscriber, status, and expiry; verification access expires automatically. University and recruiter plan requests are rejected as Coming Soon; existing active entitlements continue to work. No payment is captured, and production billing is not integrated.

## Public Contact

The public website contact form accepts and stores messages. Default public recipient:

```text
2320633@ub.edu.ph
```

Portfolio contact blocks use the portfolio owner's public contact email, with login email as fallback.

External email inbox delivery requires a provider such as Resend or SendGrid.

## API Summary

- `GET /api/auth/session`
- `POST /api/register`
- `POST /api/login`
- `POST /api/logout`
- `GET /api/portfolio/:userId`
- `PUT /api/profile`
- `POST /api/projects/:id/verification`
- `GET /api/subscriptions/plans`
- `GET /api/subscriptions/me`
- `POST /api/subscriptions/requests`
- `GET /api/certifications`
- `POST /api/certifications`
- `POST /api/certifications/:id/verification`
- `GET /api/verification/history`
- `GET /api/university/verification-requests`
- `GET /api/university/students`
- `POST /api/university/students`
- `GET /api/university/reviewers`
- `POST /api/university/reviewers`
- `GET /api/university/analytics`
- `POST /api/university/verification-requests/:id/review`
- `GET /api/recruiters/candidates`
- `GET /api/recruiters/saved-candidates`
- `POST /api/recruiters/candidates/:id/save`
- `DELETE /api/recruiters/candidates/:id/save`
- `PATCH /api/recruiters/candidates/:id/stage`
- `GET /api/admin/overview`
- `GET /api/admin/audit-logs`
- `POST /api/admin/accounts/:id/status`
- `POST /api/admin/accounts/:id/role`
- `GET /api/admin/subscription-requests`
- `POST /api/admin/subscription-requests/:id/review`
- `POST /api/admin/verification-requests/:id/review`
- `DELETE /api/admin/accounts/:id`
- `POST /api/contact`

## Local Setup

### Requirements

- Node.js 22.12 or newer
- npm
- PostgreSQL 16+ or Neon

### Database

Configure `DATABASE_URL` and run:

```powershell
Set-Location backend
npm ci
npm run migrate
npm run seed
npm run seed:test
```

### Backend

```powershell
Set-Location backend
npm ci
npm run dev
```

### Frontend

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open:

```text
http://localhost:5173
```

## Required Environment Variables

### Backend

```text
NODE_ENV=development
DATABASE_URL=<postgresql connection string>
DATABASE_POOL_MAX=10
CLIENT_ORIGINS=http://localhost:5173
JWT_ACCESS_SECRET=<32+ character secret>
JWT_REFRESH_SECRET=<different 32+ character secret>
```

### Frontend

```text
VITE_API_BASE_URL=/api
```

## Test Accounts

Password for all test accounts:

```text
CredenzaTest123!
```

| Role | Email |
|---|---|
| Student | student@test.credenza.local |
| Applicant | applicant@test.credenza.local |
| Mentor | mentor@test.credenza.local |
| University | university@test.credenza.local |
| Recruiter | recruiter@test.credenza.local |
| Admin | admin@test.credenza.local |

## Validation

```powershell
Set-Location backend
npm run lint
npm test

Set-Location ../frontend
npm run lint
npm run build
```

## Live Deployment

- Application and API: https://credenza-studio.vercel.app
- API base path: `/api`
- Database: Neon PostgreSQL

## Current MVP Status

Implemented:

- Authentication and role dashboards
- Portfolio editing and public sharing
- Profile/project/skill uploads
- Canvas and Index layouts
- Verification request workflow
- Recruiter search and saved candidates
- University/mentor review workspaces
- Admin account and audit monitoring
- Account suspension, archive, restore, role, and delete actions
- Public contact routing

Not implemented yet:

- Real payment checkout and billing provider
- Subscription enforcement
- QR portfolio sharing
- AI portfolio review
- LMS or CHED integration
- Email delivery provider
