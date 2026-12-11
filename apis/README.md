# Credenza REST API Contract

The React app uses `VITE_API_BASE_URL` (defaults to `/api`). Vite proxies this prefix to the Express server on port 4000 during development.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/security/csrf` | Set the CSRF cookie and return `{ "csrfToken": "..." }` |
| GET | `/api/auth/session` | Return the current `{ "user", "profile" }`, or `401` |
| POST | `/api/register` | Create a user-role account and set auth cookies |
| POST | `/api/login` | Authenticate and set auth cookies |
| POST | `/api/logout` | Revoke the current refresh token and clear auth/CSRF cookies |
| GET | `/api/templates` | List active portfolio templates |
| POST | `/api/user/template` | Assign a template to the authenticated user |
| GET | `/api/projects/:userId` | List a public portfolio's projects |
| POST | `/api/projects` | Create a project for the authenticated user |
| PUT / DELETE | `/api/projects/:id` | Update or delete an owned project |
| GET | `/api/skills/:userId` | List a public portfolio's skills |
| POST | `/api/skills` | Create a skill for the authenticated user |
| PUT / DELETE | `/api/skills/:id` | Update or delete an owned skill |
| PUT | `/api/profile` | Validate and atomically save profile, projects, skills, and template |
| GET | `/api/subscriptions/plans` | List active plans, features, and signup availability (`availableForSignup`) |
| GET | `/api/subscriptions/me` | Return free portfolio, individual subscription, university sponsorship, and recruiter access |
| POST | `/api/subscriptions/requests` | Activate a prototype Credenza Verified plan for 30/365 days; university/recruiter plans return `409` while Coming Soon |
| GET | `/api/certifications` | List the authenticated user's certification records and uploaded evidence |
| POST | `/api/certifications` | Add a certification with a credential link or PDF/image evidence upload |
| PUT / DELETE | `/api/certifications/:id` | Update or remove a draft certification |
| POST | `/api/certifications/:id/verification` | Request paid or university-sponsored certification verification |
| GET | `/api/verification/history` | List the authenticated user's verification outcomes, reviewers, and notes |
| GET | `/api/university/students` | List students sponsored by the reviewer's subscribed university |
| POST | `/api/university/students` | Enroll an existing student account under the reviewer's university subscription |
| GET | `/api/university/reviewers` | List active reviewers for the subscribed university |
| POST | `/api/university/reviewers` | Add an existing university/mentor account as a reviewer |
| GET | `/api/university/analytics` | Return student, pending review, and verified evidence indicators |
| GET | `/api/university/verification-requests` | List pending submissions for the reviewer's active university organization |
| POST | `/api/university/verification-requests/:id/review` | Approve or reject a sponsored student's project/certification evidence with notes |
| GET | `/api/recruiters/candidates` | Search candidates (active recruiter subscription required) |
| GET | `/api/recruiters/saved-candidates` | List saved candidates (active recruiter subscription required) |
| POST / DELETE | `/api/recruiters/candidates/:id/save` | Save or remove a candidate (active recruiter subscription required) |
| PATCH | `/api/recruiters/candidates/:id/stage` | Move a saved candidate through an active recruiter subscription's talent pipeline |
| GET | `/api/admin/subscription-requests` | List pending plan activations (admin only) |
| POST | `/api/admin/subscription-requests/:id/review` | Approve/reject a plan request after off-platform payment confirmation |
| POST | `/api/admin/verification-requests/:id/review` | Review independent-applicant verification evidence (admin only) |
| POST | `/api/contact` | Validate, rate-limit, audit, and store a contact message |
| GET | `/api/admin/audit-logs` | List audit events (admin role only) |

All requests include cookies. The client sends the in-memory CSRF token in `X-CSRF-Token` on state-changing requests and refreshes it once after a `403`. The server stores only hashes of rotating refresh JWTs, and never returns bearer tokens to JavaScript.

The session response shape is `{ "user": { "id", "displayName", "email", "role" }, "profile": { "displayName", "headline", "bio", "location", "photoUrl", "template", "projects": [], "skills": [] } }`. Profile updates return `{ "profile": { ... } }`.

All portfolio editing remains free. Verification mutations require an active Credenza Verified subscription or an active student membership under a subscribed university. In prototype mode, Credenza Verified requests activate immediately for 30 days monthly or 365 days annually, without payment; access is denied after `current_period_end`, while the admin subscription history remains. University/recruiter plan details and endpoints remain in the catalog for planning, but new organization sign-ups are marked Coming Soon and blocked by the plan availability gate. No payment is captured by these endpoints.

Contact submissions are stored in PostgreSQL; no email delivery provider is configured. For cross-origin deployments, allow credentials only from configured `CLIENT_ORIGINS`. Validate authorization, CSRF, rate limits, and every submitted field on the server; client-side checks are for feedback, not a security boundary.