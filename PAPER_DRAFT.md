# Credenza: A Verification-Centered Digital Portfolio Platform

## Abstract

Credenza is a digital portfolio platform designed to help students, applicants, graduates, and early-career professionals present their skills, projects, certifications, and achievements. Portfolio creation and public sharing are free. The currently offered prototype plan is Credenza Verified, which enables admin-reviewed evidence verification for independent applicants. University and recruiter subscription plans remain in the catalog and product previews as future business models marked Coming Soon; new sign-ups for these plans are disabled. The system is implemented as a React and Vite frontend, an Express API, and a PostgreSQL database managed through Knex migrations. It includes role-based access, planned university sponsorship memberships, certification and project evidence workflows, reviewer history, and planned recruiter pipeline tools. Production deployment uses the Vercel project `credenza` for the frontend and a separate Vercel API project backed by Neon PostgreSQL. Credenza Verified subscriptions activate immediately without payment and expire after 30 days monthly or 365 days annually; admins can inspect status and expiry. Automated payment collection and recurring billing are not implemented. Existing automated validation covers backend security behavior and frontend lint/build, but the platform has not yet been evaluated through a user study or measured employment outcomes.

**Keywords:** digital portfolio, credential verification, employability, university partnership, recruiter access, subscription platform

## 1. Introduction

Students and early-career professionals need to communicate capability using evidence that employers can inspect. A conventional portfolio can organize biographies, skills, and work samples, but its existence alone does not establish that the submitted work or credentials have been reviewed. Credenza addresses this distinction by treating portfolio presentation as a free foundational service and verification as its premium value proposition.

The platform serves students and independent applicants today, with universities and recruiters represented as planned audiences. Students can share a free portfolio. Independent applicants can request Credenza Verified for admin-reviewed evidence. University-sponsored verification and paid recruiter access are future offerings; their plans and feature previews are retained but are not open for sign-up. The intended outcome is a clearer link between demonstrated work, institutional review, and candidate discovery. This paper describes the system design and planned business model; it does not claim measured improvements in hiring or employment outcomes.

## 2. Objectives and Scope

Credenza is designed to:

1. Provide every portfolio owner with free profile, skills, projects, certification uploads, templates, and public sharing.
2. Restrict new verification requests to active Credenza Verified subscribers or students sponsored by an active university subscription.
3. Maintain review status, reviewer notes, and verification history for projects and certifications.
4. Preserve a planned university model for scoped student enrollment and review workflows, marked Coming Soon.
5. Preserve a planned recruiter model for candidate search, verification filters, saved candidates, comparison, and pipeline management, marked Coming Soon.

The current implementation does not process payments directly. Credenza Verified auto-activates in prototype mode for a fixed period without payment, while university and recruiter subscriptions are marked Coming Soon and cannot be requested. AI portfolio review, QR sharing, premium standalone analytics, enterprise integrations, LMS integrations, and CHED integrations are future opportunities rather than current capabilities.

## 3. System Design

### 3.1 User Roles

The API supports student, applicant, mentor, university, recruiter, and administrator roles, with a legacy user role retained for compatibility. Student and applicant accounts are created through public registration. University and recruiter accounts are provisioned for organizational use. Mentor and university users can review evidence only when they have an active reviewer membership in a subscribed university organization. Recruiter endpoints require an active recruiter subscription, except for administrators performing platform operations.

### 3.2 Architecture

The client is a React 19 single-page application built with Vite. It provides public portfolio pages, profile editing, subscription information, Coming Soon previews for university and recruiter plans, provisioned organization workspaces, and an administrator console. An Express 5 API validates requests and enforces authentication, authorization, CSRF protections, and ownership rules. PostgreSQL stores accounts, portfolio content, certifications, organizations, memberships, subscription plans, subscription records, requests, reviewer decisions, and audit events. Knex migrations version the schema.

The `subscription_plans` table is the authoritative plan catalog. Prices are stored as integer minor currency units in PHP centavos. A subscription belongs to either an individual account or an organization. Organization memberships connect student accounts and reviewer accounts to university organizations, allowing the API to resolve sponsored verification access. Project and certification verification requests share a review-history model and carry a review channel and optional organization reference.

### 3.3 Portfolio and Verification Workflows

All account holders can create and share a portfolio using Canvas or Index templates. They can add profile details, skills, projects, and certification records without purchasing a verification plan. Uploaded certification evidence is stored separately from public portfolio metadata; the public view exposes credential information and verification status, not the uploaded evidence file.

For an independent applicant, an active Credenza Verified subscription enables a request for project or certification review. The request enters the administrator review queue. A reviewer can approve or reject it and record notes. Approval updates the evidence status and contributes to the applicant's verification history. Active Credenza Verified subscribers may display a Credenza Verified badge and receive priority ordering in recruiter results.

The planned university workflow is for an authorized university reviewer to enroll an existing student account, after which student project or certification evidence would be routed to that institution. Reviewers would record decisions and notes, with approved evidence receiving an institution verification status. The workflow is planned as: university subscription, student evidence submission, university review, and verified status issuance. New university subscriptions are currently marked Coming Soon and cannot be requested.

### 3.4 Subscription Model

| Audience | Plan | Price | Availability and main entitlements |
| --- | --- | --- | --- |
| All portfolio owners | Free Portfolio | Free | Portfolio creation, public URL, profile and skills management, projects, certification uploads, Canvas and Index templates; no verification benefits |
| Independent applicants | Credenza Verified | ₱99/month or ₱999/year | Project and certification verification requests, admin review, Credenza Verified badge, priority recruiter visibility, reviewer feedback, and verification history |
| Universities | Starter / Professional / Enterprise | ₱25,000/year / ₱50,000/year / Negotiable | Coming Soon; planned institution dashboard, student queue, reviewer accounts, institution badge, project/certification review, analytics, employability reports, and sponsored student verification |
| Recruiters | Basic / Professional / Enterprise | ₱15,000/year / ₱35,000/year / Negotiable | Coming Soon; planned candidate search, skill/verification filters, saved candidates, comparison, verified projects, analytics, and talent pipeline |

The currently offered paid plan is Credenza Verified. University and recruiter subscriptions are planned future revenue sources. Portfolio hosting is not the paid product; credibility, review, and access to verified talent are the intended monetized services.

## 4. Implementation and Deployment

The frontend and API are deployed as separate Vercel projects. The frontend proxies `/api` requests to the API deployment, and the API connects to a managed Neon PostgreSQL database. The production database schema is managed by Knex migrations rather than being modified during serverless function startup. Authentication uses short-lived access and rotating refresh JWTs in HttpOnly cookies. Mutating API requests require a CSRF token, and role checks and organization membership checks are performed server-side.

Credenza Verified activation is currently prototype automation, not an automated payment integration. An independent applicant submits a plan request and receives immediate access for 30 days monthly or 365 days annually. The admin console records the subscriber and expiry; entitlement checks stop access after the period ends. University and recruiter plan requests are rejected as Coming Soon, while their catalog and feature descriptions remain available. No payment is captured by the API, and automated billing or renewals should not be inferred from the subscription records.

## 5. Evaluation Status

The implementation has been checked with the backend automated test suite, backend lint, frontend lint, and a production frontend build. The backend test suite contains seven tests covering CSRF validation, cookie behavior, refresh-token claims, and registration request validation. Production smoke checks confirmed that the API health endpoint returns HTTP 200 and that the subscription plan endpoint returns the configured plan catalog. The production migration status reported no pending migrations after deployment.

These checks establish basic implementation and deployment integrity, not product efficacy. No usability study, institution pilot, recruiter study, security penetration test, or employment-outcome analysis is included in this evaluation. Future evaluation should measure submission completion, reviewer turnaround, agreement between reviewers, recruiter search utility, and user-reported trust in verified evidence.

## 6. Limitations and Future Work

The principal operational limitation is the absence of integrated payment checkout, webhook signature verification, subscription renewal handling, and automated cancellation. Prototype Credenza Verified activation grants time-limited access but does not represent a paid subscription. University and recruiter subscriptions are future offerings: new requests are disabled, although plan details and implementation structures are retained. The platform also does not yet include AI portfolio review, QR portfolio sharing, enterprise integrations, LMS integrations, or CHED integrations. Those items require separate design, implementation, and validation before being represented as available services.

A future evaluation should also assess evidence privacy, file retention, review fairness, and the reliability of institution membership data. These areas are important because the platform's central value proposition depends on user trust in the review process.

## 7. Conclusion

Credenza implements a verification-centered portfolio model in which portfolio creation and public sharing remain free and Credenza Verified is the currently offered paid plan. University-sponsored review and recruiter access are preserved as Coming Soon business models. The deployed implementation includes evidence submission, role- and membership-scoped review structures, plan availability controls, and an administrator activation queue. Automated billing and empirical evaluation remain future work.
