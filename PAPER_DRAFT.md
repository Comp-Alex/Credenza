# Credenza: A Verification-Centered Digital Portfolio Platform

## Abstract

Credenza is a digital portfolio platform designed to help students, applicants, graduates, and early-career professionals present their skills, projects, certifications, and achievements. Unlike portfolio services that primarily monetize hosting or presentation features, Credenza separates portfolio creation from evidence verification: portfolio creation and public sharing are free, while verification services and recruiter access are subscription products. Independent applicants may request review through Credenza Verified; students enrolled by a subscribing university may use that institution's review workflow without an additional student fee. Recruiters with an active subscription can search candidate profiles and inspect verified evidence. The system is implemented as a React and Vite frontend, an Express API, and a PostgreSQL database managed through Knex migrations. It includes role-based access, university sponsorship memberships, certification and project evidence workflows, reviewer history, and recruiter pipeline tools. Production deployment uses separate Vercel frontend and API projects backed by Neon PostgreSQL. At the time of writing, subscription activation follows external payment confirmation and administrator review; automated checkout and recurring payment processing are not implemented. Existing automated validation covers backend security behavior and frontend lint/build, but the platform has not yet been evaluated through a user study or measured employment outcomes.

**Keywords:** digital portfolio, credential verification, employability, university partnership, recruiter access, subscription platform

## 1. Introduction

Students and early-career professionals need to communicate capability using evidence that employers can inspect. A conventional portfolio can organize biographies, skills, and work samples, but its existence alone does not establish that the submitted work or credentials have been reviewed. Credenza addresses this distinction by treating portfolio presentation as a free foundational service and verification as its premium value proposition.

The platform serves four primary groups: students, independent applicants, universities, and recruiters. Students can share a portfolio and receive verification through a subscribed partner university. Independent applicants can purchase Credenza Verified for admin-reviewed evidence. Universities receive tools to enroll students and review submissions, while recruiters subscribe to search and manage access to candidate information. The intended outcome is a clearer link between demonstrated work, institutional review, and candidate discovery. This paper describes the system design and business model; it does not claim measured improvements in hiring or employment outcomes.

## 2. Objectives and Scope

Credenza is designed to:

1. Provide every portfolio owner with free profile, skills, projects, certification uploads, templates, and public sharing.
2. Restrict new verification requests to active Credenza Verified subscribers or students sponsored by an active university subscription.
3. Maintain review status, reviewer notes, and verification history for projects and certifications.
4. Provide subscribed institutions with scoped student enrollment and review workflows.
5. Provide subscribed recruiters with candidate search, verification filters, saved candidates, comparison, and pipeline management.

The current implementation does not process payments directly. Subscription requests are reviewed by an administrator after payment is confirmed outside the platform. AI portfolio review, QR sharing, premium standalone analytics, enterprise integrations, LMS integrations, and CHED integrations are future opportunities rather than current capabilities.

## 3. System Design

### 3.1 User Roles

The API supports student, applicant, mentor, university, recruiter, and administrator roles, with a legacy user role retained for compatibility. Student and applicant accounts are created through public registration. University and recruiter accounts are provisioned for organizational use. Mentor and university users can review evidence only when they have an active reviewer membership in a subscribed university organization. Recruiter endpoints require an active recruiter subscription, except for administrators performing platform operations.

### 3.2 Architecture

The client is a React 19 single-page application built with Vite. It provides public portfolio pages, profile editing, subscription information, university review tools, recruiter workspaces, and an administrator console. An Express 5 API validates requests and enforces authentication, authorization, CSRF protections, and ownership rules. PostgreSQL stores accounts, portfolio content, certifications, organizations, memberships, subscription plans, subscription records, requests, reviewer decisions, and audit events. Knex migrations version the schema.

The `subscription_plans` table is the authoritative plan catalog. Prices are stored as integer minor currency units in PHP centavos. A subscription belongs to either an individual account or an organization. Organization memberships connect student accounts and reviewer accounts to university organizations, allowing the API to resolve sponsored verification access. Project and certification verification requests share a review-history model and carry a review channel and optional organization reference.

### 3.3 Portfolio and Verification Workflows

All account holders can create and share a portfolio using Canvas or Index templates. They can add profile details, skills, projects, and certification records without purchasing a verification plan. Uploaded certification evidence is stored separately from public portfolio metadata; the public view exposes credential information and verification status, not the uploaded evidence file.

For an independent applicant, an active Credenza Verified subscription enables a request for project or certification review. The request enters the administrator review queue. A reviewer can approve or reject it and record notes. Approval updates the evidence status and contributes to the applicant's verification history. Active Credenza Verified subscribers may display a Credenza Verified badge and receive priority ordering in recruiter results.

For a student covered by an active university subscription, an authorized university reviewer enrolls the student's existing account. The student submits project or certification evidence, which is routed to the subscribed institution. An authorized reviewer records a decision and notes; approved evidence receives an institution verification status. The workflow is therefore: university subscription, student evidence submission, university review, and verified status issuance.

### 3.4 Subscription Model

| Audience | Plan | Price | Main entitlements |
| --- | --- | --- | --- |
| All portfolio owners | Free Portfolio | Free | Portfolio creation, public URL, profile and skills management, projects, certification uploads, Canvas and Index templates; no verification benefits |
| Independent applicants | Credenza Verified | ₱99/month or ₱999/year | Project and certification verification requests, admin review, Credenza Verified badge, priority recruiter visibility, reviewer feedback, and verification history |
| Universities | Starter / Professional / Enterprise | ₱25,000/year / ₱50,000/year / Negotiable | Institution dashboard, student queue, reviewer accounts, institution badge, project and certification review, verification analytics, and employability reports; enrolled students receive verification privileges at no extra cost |
| Recruiters | Basic / Professional / Enterprise | ₱15,000/year / ₱35,000/year / Negotiable | Candidate search, skill and verification filters, saved candidates, candidate comparison, verified project visibility, recruiter analytics, and talent pipeline management |

The primary revenue sources are university subscriptions, recruiter subscriptions, and Credenza Verified subscriptions. Portfolio hosting is not the paid product; credibility, review, and access to verified talent are the intended monetized services.

## 4. Implementation and Deployment

The frontend and API are deployed as separate Vercel projects. The frontend proxies `/api` requests to the API deployment, and the API connects to a managed Neon PostgreSQL database. The production database schema is managed by Knex migrations rather than being modified during serverless function startup. Authentication uses short-lived access and rotating refresh JWTs in HttpOnly cookies. Mutating API requests require a CSRF token, and role checks and organization membership checks are performed server-side.

Subscription activation is currently an operational workflow, not an automated payment integration. A user or organization submits a plan request; an administrator confirms payment outside Credenza and activates the subscription. No payment is captured by the API, and automated billing or renewals should not be inferred from the subscription records.

## 5. Evaluation Status

The implementation has been checked with the backend automated test suite, backend lint, frontend lint, and a production frontend build. The backend test suite contains seven tests covering CSRF validation, cookie behavior, refresh-token claims, and registration request validation. Production smoke checks confirmed that the API health endpoint returns HTTP 200 and that the subscription plan endpoint returns the configured plan catalog. The production migration status reported no pending migrations after deployment.

These checks establish basic implementation and deployment integrity, not product efficacy. No usability study, institution pilot, recruiter study, security penetration test, or employment-outcome analysis is included in this evaluation. Future evaluation should measure submission completion, reviewer turnaround, agreement between reviewers, recruiter search utility, and user-reported trust in verified evidence.

## 6. Limitations and Future Work

The principal operational limitation is the absence of integrated payment checkout, webhook signature verification, subscription renewal handling, and automated cancellation. Activation currently depends on administrator review after off-platform payment. University and recruiter access therefore demonstrates entitlement enforcement, not an end-to-end billing lifecycle. The platform also does not yet include AI portfolio review, QR portfolio sharing, enterprise integrations, LMS integrations, or CHED integrations. Those items require separate design, implementation, and validation before being represented as available services.

A future evaluation should also assess evidence privacy, file retention, review fairness, and the reliability of institution membership data. These areas are important because the platform's central value proposition depends on user trust in the review process.

## 7. Conclusion

Credenza implements a verification-centered portfolio model in which portfolio creation and public sharing remain free while verification and recruiter access are subscription services. Its design combines individual verification, university-sponsored student review, and subscription-gated recruiter discovery. The deployed implementation includes evidence submission, role- and membership-scoped review, subscription entitlements, recruiter workflows, and an administrator activation queue. The current system is operationally deployed, but automated billing and empirical evaluation remain future work.
