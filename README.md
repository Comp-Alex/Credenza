# Credenza

**Showcase Your Skills. Build Your Future.**

Credenza is a free portfolio platform for students, applicants, graduates, and early-career professionals. Portfolios are free to create and share. Credenza Verified is the currently offered paid plan for independent applicants; university and recruiter subscription models are planned and marked Coming Soon.

## Features

- **Authentication:** Sign up and sign in with bcrypt-hashed passwords and JWTs in HttpOnly cookies.
- **Portfolio templates:** Switch between Canvas and Index layouts.
- **Free portfolio:** Manage a profile, projects, skills, certification uploads, public sharing, and Canvas or Index templates.
- **Verification:** Independent applicants can request project or certification review through Credenza Verified; partner-university verification is planned.
- **Subscriptions:** Credenza Verified is currently available. University and recruiter tiers are retained as Coming Soon plans.
- **Recruiter workspace:** Candidate search, comparison, and pipeline features are planned and not open for new recruiter subscriptions.
- **Responsive interface:** Layouts and navigation adapt to mobile, tablet, and desktop.
- **Security:** CSRF and origin checks, input validation, ownership and role checks, parameterized SQL queries, rate limits, and production HTTPS enforcement.
- **Audit logging:** Record authentication events, portfolio edits, contact submissions, and template changes.
- **Contact form:** Validate, rate-limit, audit, and store messages in PostgreSQL.

## Business Model

| Audience | Plan | Price | Entitlements |
| --- | --- | --- | --- |
| All portfolio owners | Free Portfolio | Free | Portfolio, public URL, profile, skills, projects, certification uploads, Canvas and Index; no verification |
| Independent applicants | Credenza Verified | ₱99/month or ₱999/year | Admin-reviewed project and certification verification, badge, recruiter priority, reviewer notes, history |
| Universities (Coming Soon) | Starter / Professional / Enterprise | ₱25,000/year / ₱50,000/year / Negotiable | Planned institution dashboard, reviewer queue and accounts, verified institution badge, project/certification review, analytics, employability reports; enrolled students planned to verify at no extra cost |
| Recruiters (Coming Soon) | Basic / Professional / Enterprise | ₱15,000/year / ₱35,000/year / Negotiable | Planned candidate search, skill and verification filters, saved candidates, comparison, verified projects, recruiter analytics, and talent pipeline |

The current prototype plan is Credenza Verified at ₱99/month or ₱999/year. Prototype subscriptions activate immediately without collecting payment and expire after 30 or 365 days, respectively; administrators can see subscription status and expiry. University and recruiter subscriptions remain visible as Coming Soon and new requests are disabled. AI portfolio review, QR sharing, premium analytics, enterprise integrations, LMS integrations, and CHED integrations are future opportunities. No automated billing or payment collection is configured.

## Tech Stack

- **Frontend:** React 19, Vite, JavaScript, CSS Grid and Flexbox.
- **Backend:** Node.js 22.12+ and Express 5.
- **Database:** PostgreSQL 16+.
- **ORM/query layer:** Knex.js migrations and parameterized queries.
- **Authentication:** bcrypt, short-lived access JWTs, rotating refresh JWTs, and HttpOnly cookies.
- **Deployment:** Vercel-ready frontend and Express entry point; managed PostgreSQL and production environment variables are configured separately.

## Project Structure

```text
Credenza/
├── apis/                  # REST API contract
├── backend/               # Express application and backend setup guide
│   └── src/
│       ├── config/        # Environment configuration
│       ├── db/            # Knex connection
│       ├── middleware/    # Auth, CSRF, validation, and errors
│       ├── routes/        # Auth, portfolio, contact, and admin routes
│       ├── services/      # Database-backed application services
│       └── utils/         # Cookies, tokens, audit, and errors
├── db/
│   ├── migrations/        # PostgreSQL schema migrations
│   └── seeds/             # Starter template records
├── frontend/
│   └── src/
│       ├── api/           # Credentialed API client
│       ├── components/    # Auth, dashboard, templates, and portfolio blocks
│       └── utils/         # Frontend validation helpers
├── security/              # Security notes
└── docker-compose.yml     # Local PostgreSQL service
```

## Requirements

- Node.js 22.12 or newer and npm.
- Docker Desktop with Compose, or a PostgreSQL 16+ server.

## Local Setup

From the repository root, start PostgreSQL:

```powershell
docker compose up -d db
```

Configure and start the backend:

```powershell
Set-Location backend
Copy-Item .env.example .env
```

Edit `backend/.env` and replace `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` with different, randomly generated secrets of at least 32 characters. The database password in the Compose file is for local development only.

```powershell
npm ci
npm run migrate
npm run seed
npm run dev
```

The API listens on `http://localhost:4000`; check `http://localhost:4000/health`.

In a second terminal, start the React app:

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` requests to the backend on port 4000.

## Validation

Backend checks:

```powershell
Set-Location backend
npm test
npm run lint
```

Frontend checks:

```powershell
Set-Location frontend
npm run lint
npm run build
```

## API and Security

The API routes and request/response shapes are documented in [apis/README.md](apis/README.md). Backend configuration and endpoints are described in [backend/README.md](backend/README.md); security controls are summarized in [security/README.md](security/README.md).

Auth cookies are HttpOnly; the React app never reads JWTs. Mutating API requests require a signed CSRF token. The backend validates and authorizes all input independently of frontend checks. Contact messages are stored in the database; email delivery is not configured yet.

## Deploying to Vercel

Deploy the repository as one Vercel project using the repository root as its Root Directory. The root `vercel.json` installs both lockfile-managed packages, builds the Vite frontend into `frontend/dist`, and serves the Express app through `api/index.js`; frontend API calls use the same-origin `/api` path.

1. **Project settings:** Set Root Directory to `.` (the repository root), install command to `npm ci --prefix backend && npm ci --prefix frontend`, build command to `npm run build --prefix frontend`, and output directory to `frontend/dist`.
2. **Database:** Use managed PostgreSQL 16+ and a pooled connection string. Keep the database in a region close to the Vercel function.
3. **Environment:** Configure `NODE_ENV=production`, `DATABASE_URL`, `DATABASE_POOL_MAX=3`, `CLIENT_ORIGINS` with the exact production site origin, and distinct high-entropy `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`. Set `VITE_API_BASE_URL=/api` (or leave it unset) so the browser uses the same deployment for API requests.
4. **Migrations:** Run `npm run migrate` and `npm run seed` from a trusted local/CI environment with the production database URL before deploying schema-dependent changes. Do not run migrations on every serverless function startup.

The local API uses a larger Knex pool; the production pool defaults to three connections per warm function instance to reduce connection pressure. Confirm the database provider's pooler limits before increasing it. Contact submissions are stored in PostgreSQL but are not emailed until a delivery provider is configured.

Vercel references: [Vite](https://vercel.com/docs/frameworks/frontend/vite) and [Express](https://vercel.com/docs/frameworks/backend/express).
