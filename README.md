# Credenza

**Showcase Your Skills. Build Your Future.**

Credenza is a free portfolio platform for students, applicants, graduates, and early-career professionals. Portfolios are free to create and share; verification is the premium service, delivered by Credenza for independent applicants or by subscribed partner universities. Recruiters subscribe to find verified talent.

## Features

- **Authentication:** Sign up and sign in with bcrypt-hashed passwords and JWTs in HttpOnly cookies.
- **Portfolio templates:** Switch between Canvas and Index layouts.
- **Free portfolio:** Manage a profile, projects, skills, certification uploads, public sharing, and Canvas or Index templates.
- **Verification:** Request project or certification review through Credenza Verified or an active partner university.
- **Subscriptions:** Annual university and recruiter plans, plus monthly and annual independent-applicant verification plans.
- **Recruiter workspace:** Subscription-gated candidate search, skill and verification filters, and saved candidates.
- **Responsive interface:** Layouts and navigation adapt to mobile, tablet, and desktop.
- **Security:** CSRF and origin checks, input validation, ownership and role checks, parameterized SQL queries, rate limits, and production HTTPS enforcement.
- **Audit logging:** Record authentication events, portfolio edits, contact submissions, and template changes.
- **Contact form:** Validate, rate-limit, audit, and store messages in PostgreSQL.

## Business Model

| Audience | Plan | Price | Entitlements |
| --- | --- | --- | --- |
| All portfolio owners | Free Portfolio | Free | Portfolio, public URL, profile, skills, projects, certification uploads, Canvas and Index; no verification |
| Independent applicants | Credenza Verified | ₱99/month or ₱999/year | Admin-reviewed project and certification verification, badge, recruiter priority, reviewer notes, history |
| Universities | Starter / Professional / Enterprise | ₱25,000/year / ₱50,000/year / Negotiable | Institution dashboard, reviewer queue and accounts, verified institution badge, project/certification review, analytics, employability reports; enrolled students verify at no extra cost |
| Recruiters | Basic / Professional / Enterprise | ₱15,000/year / ₱35,000/year / Negotiable | Candidate search, skill and verification filters, saved candidates, comparison, verified projects, recruiter analytics, and talent pipeline |

Credenza's primary revenue sources are university subscriptions, recruiter subscriptions, and Credenza Verified. AI portfolio review, QR sharing, premium analytics, enterprise integrations, LMS integrations, and CHED integrations are future opportunities, not current features. Subscription activation is currently admin-reviewed after payment confirmation outside the platform; automated checkout is not configured.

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

Use two Vercel projects from the same Git repository:

> `vercel.json` at the repository root is for a frontend-only deployment. It does not create or connect a backend service. The backend must be deployed as its own Vercel project with `backend` as the Root Directory.

1. **Frontend project:** Set the Root Directory to `frontend`. Vercel detects Vite; the build command is `npm run build` and the output directory is `dist`.
2. **API project:** Set the Root Directory to `backend`. Vercel detects the Express app exported from `src/app.js` and deploys it as a Node.js function.
3. **Database:** Provision managed PostgreSQL 16+ (for example, through a Vercel Marketplace integration). Use its pooled connection string and place the database in a region close to the API project.
4. **Domains:** Assign the frontend a domain such as `credenza.example` and the API a sibling subdomain such as `api.credenza.example`. Keeping them under the same registrable domain lets the API's `SameSite=Lax` HttpOnly cookies work for credentialed browser requests. Avoid relying on separate default `*.vercel.app` domains for authentication cookies.
5. **Frontend environment:** Set `VITE_API_BASE_URL` to `https://api.credenza.example/api` in the Vercel frontend project's Production and Preview environments as appropriate. Vite embeds `VITE_` values at build time; redeploy after changing them.
6. **API environment:** Set `NODE_ENV=production`, `DATABASE_URL`, `DATABASE_POOL_MAX=3`, `CLIENT_ORIGINS=https://credenza.example`, and separate high-entropy `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values in the Vercel API project's environment settings. Add every allowed frontend origin explicitly.
7. **Migrations:** Run `npm run migrate` and `npm run seed` from a trusted local/CI environment with the production database URL before deploying the API. Do not run migrations on every serverless function startup.

The local API uses a larger Knex pool; the production pool defaults to three connections per warm function instance to reduce connection pressure. Confirm the database provider's pooler limits before increasing it. Contact submissions are stored in PostgreSQL but are not emailed until a delivery provider is configured.

Vercel references: [Vite](https://vercel.com/docs/frameworks/frontend/vite) and [Express](https://vercel.com/docs/frameworks/backend/express).
