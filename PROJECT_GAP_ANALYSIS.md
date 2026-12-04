# Project Gap Analysis: Edu Sync AI SMS

**Initial review date:** 2026-12-04
**Implementation review date:** 2026-12-05
**Scope:** Web client (`client/`), Expo mobile app (`mobile/`), Express/Mongoose API (`server/`), and the supplied PRD/README.  
**Review mode:** Static source and configuration review. The original findings below are the baseline; an implementation status and remaining gaps follow. No automated test suite was run. The web production build and mobile TypeScript check completed successfully; server JavaScript syntax checks and `git diff --check` passed.
**Working-tree note:** This workspace had extensive pre-existing/uncommitted tenant, auth, model, and route work. The implementation was applied on top of that work; no unrelated working-tree changes were discarded.

## Implementation status (2026-12-05)

The following baseline findings have been addressed in the current working tree:

- Restricted browser CORS to configured origins, enabled the client-type header, and documented optional additional production origins.
- Added auth request validation and rate limits; introduced persisted, hashed refresh sessions with rotation and revocation; moved web refresh tokens into HttpOnly cookies; and added logout/session checks to protected requests and realtime streams.
- Required authentication for previously exposed academic, assignment, attendance, admission, library, notice, transport, and timetable API reads; added web role route guards.
- Added tenant-context enforcement on writes and blocked estimated collection counts where tenant scoping would otherwise be bypassed.
- Scoped teacher attendance, student roster, assignment and exam access; restricted student/parent document, fee, refund, hostel and leave workflows to their own linked records where applicable.
- Reconciled the README's unsafe default demo-password guidance with the seed script behavior.
- Restricted grievance listing to administrative roles and now derive grievance author identity and priority from the signed-in account.
- Corrected student role routing for attendance, fees, library, transport, and hostel; made student and parent timetable reads use their linked enrollment instead of client-supplied classes.
- Made student enrollment fields (student ID, class, section, roll number, residency, bus, and hostel allocation) institution-managed, removed default Day Scholar assignment for new/self-created profiles, and hid transport or hostel until the corresponding residency type is known.
- Reworked the student timetable and leave request views, isolated marksheet printing to the marksheet, and removed Documents & Vault from student navigation while denying student/parent document reads.
- Updated mobile profile and dashboards to reflect official enrollment as read-only, display pending enrollment without assuming Day Scholar, fix student hostel resident lookup, and remove the student vault entry.

These are source changes only. Runtime behavior against real tenant data, old JWTs, simultaneous browser sessions, and deployed CORS/cookie settings still needs review and verification. Expo lint could not run because the repository has no ESLint configuration and auto-configuration could not reach its endpoint. Remaining material gaps include:

| Area | Remaining gap / decision |
|---|---|
| Tenant data migration | Existing documents need a reviewed tenant backfill, duplicate/index audit, and rollout plan. Legacy records without `institutionId` can disappear from tenant-scoped views or need explicit migration handling. |
| Super Admin scope | A Super Admin can still perform broad unscoped operations in code paths that do not call `requireTenantId`; require explicit target institution for all tenant mutations and review every global query. |
| API access policy | Some controllers and routes still need a complete role/ownership audit, including institution-wide search, admission creation/readback, communications recipient lookup, transport access, and all mutation IDs. |
| Data integrity | Payment posting and invoice updates are not transactional/idempotent; admissions conversion is not atomic; receipt uniqueness and concurrent updates need durable constraints. |
| Documents and uploads | Files remain stored in MongoDB/base64; secure object storage, MIME/content validation, download authorization, retention, and real file hashing remain open. |
| Product workflows | Push/email/SMS delivery, online payment/reconciliation, college program/semester/course structure, exam scheduling/rooms, and mobile/web feature parity remain incomplete or require product decisions. |
| Scale and operations | Pagination, persistence-backed multi-instance realtime, readiness/monitoring, backup/restore validation, API documentation, CI, and web bundle chunking are still needed. |
| Accessibility and UX | Keyboard/screen-reader, reduced-motion, contrast, and systematic empty/error/loading behavior review remains outstanding. |

The remaining table identifies open decisions and work that still requires prioritization; it is not a claim that those features are already implemented.

## Executive assessment

The project has a broad collection of real screens, API controllers, and MongoDB models. It is beyond a starter scaffold, but the README's claim of a complete, secure, multi-tenant enterprise system is ahead of what the source currently guarantees. The largest launch blockers are server-side access control and tenant isolation, authentication/session hardening, and lack of automated verification. Several domains have CRUD foundations but lack complete workflows or durable integrations. The mobile app is a separate subset, not feature parity with the web portal.

**Recommended release posture:** Do not expose production tenant data until the critical access-control and isolation findings below are fixed and verified. Prioritize the P0 security findings first, then authentication/data integrity, core workflow completion, and operational quality.

## Findings that need immediate attention

### P0 — Cross-tenant data exposure and mutation risk

- Many controllers query collections without explicitly applying `institutionId`; examples include transport routes/vehicles/students, notices, admissions, assignments/submissions, library catalog, and documents. The current uncommitted server work adds a Mongoose tenant plugin and AsyncLocalStorage context, but the plugin only scopes queries that execute inside `protect`-established context. Public GET routes execute outside that context, and Super Admin requests without a selected institution intentionally have no tenant filter. Writes and aggregates also need careful verification for bypasses and correct institution assignment. The boundary is not yet uniformly guaranteed. Examples: `server/src/utils/tenantPlugin.js`, `authMiddleware.js`, and the paired controllers.
- Several sensitive GET routes are public at router level and some return full records. Examples: `GET /transport/routes`, `/transport/vehicles`, `/library/books`, `/notices`, `/admissions`, `/assignments`, and `GET /attendance`. Because controllers also use unscoped queries, this is a confirmed exposure path, not just missing UI gating. See `server/src/routes/{transport,library,notice,admission,assignment,attendance}Routes.js` and the paired controllers.
- `GET /documents` is authenticated but filters only the `STUDENT` role. Other roles—including parent—receive an empty query (`{}`) and thus all vault documents. Document create/delete use `findById`/`findByIdAndDelete` without institution scoping. See `server/src/controllers/documentController.js`.
- `GET /assignments/:id` returns the assignment and every submission; it is not protected and has no role/tenant scoping. This can expose students' submitted work and feedback. See `server/src/routes/assignmentRoutes.js` and `assignmentController.js`.
- The CORS callback in `server/src/server.js` returns `callback(null, true)` for every origin after the localhost/configured-origin checks, effectively allowing arbitrary browser origins. Credentialed CORS plus bearer/session behavior should be deliberately constrained.

### P0 — Authentication and role boundary inconsistencies

- The web `ProtectedRoute` checks only that a user exists, then renders every registered page for every role. Server API checks are the real boundary, but several APIs above are open and page-level hiding is also absent. See `client/src/App.tsx`.
- Admission GET is unprotected and returns applicant/guardian details; admission creation is also unprotected by design, but there is no demonstrated public-vs-admin separation or application ownership/readback control. Status/delete role lists include legacy `ADMIN`, while the User model enum lists `INSTITUTION_ADMIN` instead; role policy is inconsistent. See `server/src/routes/admissionRoutes.js`, `server/src/models/User.js`.
- Transport dashboard/route/vehicle GETs and book/category GETs do not require `protect`. Notice GET is described as authenticated but does not require it. Attendance root GET and assignment list/detail GETs are similarly open. Public access should be intentional and data-minimized, not accidental.
- `server/package.json` includes `express-rate-limit`, but no rate-limit middleware use was found. Login, registration, forgot/reset password, and refresh endpoints therefore lack an evident brute-force/abuse limit. The server also uses long-lived JSON body limits and does not show a common schema-validation layer despite `zod` being installed.

## Client (web) gaps

- Route access is authentication-only. There is no role/permission gate in `ProtectedRoute`, and direct URLs can render finance, user administration, records, or audit pages for unrelated signed-in roles. API authorization must still be fixed independently.
- The client stores access and refresh tokens in `localStorage` (`client/src/services/api.ts`, `AuthContext.tsx`). This increases exposure to script injection compared with an HttpOnly-cookie session. The refresh interceptor has no shared refresh queue, so concurrent 401s can trigger multiple rotations; it also does not persist a rotated refresh token from the response.
- The UI consists of many substantial pages, but route aliases often map multiple named modules to the same generic page (for example library categories/issued/overdue/fines/analytics all map to `LibraryPage`). Several advertised modules may therefore be navigation labels rather than distinct end-to-end workflows. Confirm each role's task flows and distinguish genuinely implemented actions from summaries/placeholders.
- Generic template `client/README.md` does not describe this product, setup, environment, or user flows; root README is the more useful but appears to overstate guarantees and should be reconciled after product decisions.
- No app-level error boundary or API contract/type generation is evident from the reviewed setup. `client/src/types/index.ts` is manually maintained alongside a separate mobile types file, creating drift risk.

## Mobile app gaps

- The mobile app is intentionally Expo-based and has many module screens, but excludes Super Admin and Institution Admin roles (`mobile/src/types/index.ts` / auth context). It is not full parity with all nine web roles.
- Screens are largely one-file-per-module; verify full lifecycle coverage and deep-link/back/navigation, role-specific visibility, and offline/error/empty handling before treating module presence as completion. Mobile uses TanStack Query, but no persisted query cache/offline data strategy was identified.
- No push-notification registration/delivery integration was found. The product PRD calls out notification events and the README calls mobile a broad operational client; this remains a material gap for assignments, fee reminders, attendance, leave, and announcements.
- No in-app file upload/storage client or attachment workflow is evident for assignments/admissions/documents. The app has PDF generation/sharing, which is not equivalent to secure document upload/download.
- SecureStore token storage and token refresh exist, which is a positive foundation. Confirm refresh token rotation and session revocation server-side; server persistence/revocation behavior was not established in this review.

## Server/API and data model gaps

- Security is inconsistent across route files: some routers apply `router.use(protect)`, others protect only selected methods, and others leave read routes open. A central route inventory and explicit public/private policy are needed. Authentication is not enough; each controller must filter by tenant and record ownership.
- Tenant ownership is not consistently populated or used. The current working tree includes `tenantScope.js`, `tenantContext.js`, and `tenantPlugin.js`; these uncommitted cross-cutting changes are not yet validated end-to-end. Registration creates student/teacher profile documents with institution IDs, but other flows (e.g. admission enrollment, transport, library, attendance queries) do not reliably set/query tenant IDs explicitly. Backfill and enforce tenant IDs with compound indexes and safe migration semantics, then verify public route behavior, Super Admin selection, bulk operations, and all model query methods.
- The current model set supports core school operations, but the PRD's configurable college hierarchy (program → semester → course → section), separate parent entity/relationships, fine-grained permissions, notification delivery records, storage metadata, exam schedule/room allocations, and payment/reconciliation provider records are not evident. Some can be deferred by explicit product choice; they should not be represented as delivered.
- Documents are stored as `fileData` strings in MongoDB (`VaultDocument.js`) rather than object storage. The hash is generated from random text and labeled `SHA256`, not computed as a cryptographic digest of the file/content. This does not provide tamper evidence. Add file-type/size validation, safe private storage, signed access URLs, per-record authorization, and real content hashing before treating this as a secure vault.
- Admission approval creates a Student record without institutionId and with a synthetic email; it does not demonstrate account provisioning, required enrollment fields, or atomic coordination between admission and student creation. Student roll number is set blank in this code path. See `server/src/controllers/admissionController.js`.
- Fees have invoice/payment/expense/refund models and manual collection screens, but no online gateway integration or reconciliation was found. The PRD explicitly positions gateway as future; keep the boundary explicit and verify payment posting/refund state transitions, idempotency, and immutable ledger rules.
- Realtime uses process-local EventEmitter/SSE (`server/src/utils/realtimeEvents.js`, `realtimeRoutes.js`, communication controller). Events are lost on restart and will not fan out across multiple server instances. The SSE token is accepted as a query parameter, which can leak through logs/history; use header-based auth where client support allows, and deploy a shared broker if horizontal scaling is required.
- List endpoints commonly fetch entire collections without pagination or bounded result limits. Examples include students, users, books, issues, admissions, assignments, notices, and messages. This will become a performance and availability issue at institutional scale; add consistent pagination/filter/sort and indexes.
- Validation is mostly controller-local required-field checks. There is no common request schema middleware or API specification (OpenAPI) evident. Add consistent validation, response envelopes, status/error contracts, and API docs.
- The README advertises demo credentials and claims zero mock data. Publicly documenting reusable default passwords is unsafe if those accounts exist in a deployed environment; verify seed behavior, remove live credentials, and require unique setup credentials. The seed script currently says it creates no dummy records.

## Core workflow completeness by domain

| Domain | Present foundation | Main gaps / verification needed |
|---|---|---|
| Auth / users | Login, registration, refresh endpoint, forgot/reset flows, role enum, user management | Rate limiting, email verification/delivery, secure session revocation/rotation, consistent role list, least-privilege route policy, account lockout and audit coverage |
| Students / faculty | Profiles, roster and allocation screens/models | Bulk import/export and validation, full profile history/documents, reliable user-to-record linking and tenant scoping |
| Academics / timetable | Classes, subjects, departments, allocations, timetable | College structure, academic-year lifecycle, conflict detection/room availability, edit/update lifecycle and constraints |
| Attendance / leave | Class attendance, student views, leave requests and approvals | Tenant/teacher assignment scoping, duplicate/concurrency behavior, faculty attendance and balance rules, alert delivery |
| Assignments | Create/list/submit/grade models and screens | Secure attachment storage, due-date and resubmission rules, teacher assignment scope, private submissions and pagination |
| Exams / results | Exam/result models and portal views | Exam schedule/rooms, subject-level marks validation, grade calculation/publishing and report-card completeness |
| Finance | Fee structure, assignment, collection, receipts, dues, scholarships, refunds, expenses | Gateway/reconciliation (future), transaction idempotency, approval separation, ledger integrity, student/parent-only access controls |
| Library | Catalog/category/circulation/fines and incident endpoints | Reservations/renewal policy, copy-level inventory, borrower scope, public read exposure and history/audit consistency |
| Transport | Routes/vehicles and student route fields | Driver entity/role, route-stop assignment and capacity enforcement, parent/student visibility boundaries; live GPS is explicitly future |
| Hostel | Rooms/allocations/attendance/outpass/complaints/visitors/mess/reports | Parent approval workflow, role ownership, tenant constraints, emergency/contact workflows and data privacy |
| Admissions | Application creation/status and accepted-student creation | Applicant upload/review/verification, public application tracking, tenant-safe conversion and atomic complete enrollment |
| Communication | Notice, messages, SSE | Notification inbox/read states and delivery channels, audience enforcement, tenant-safe message queries, persistence-backed multi-instance realtime |
| Documents | Vault listing/create/delete and client PDF generation/upload UI | Private object storage, validation, ownership checks, non-fake hash, audit on reads/downloads, retention policy |
| Reports / audit | Analytics and audit log models/pages | Consistent event coverage, tenant-scoped exports, CSV/PDF output completeness, audit immutability/actor metadata and pagination |
| Platform / SaaS | Institution model/routes/settings and tenant context groundwork | Subscription/plan lifecycle absent, robust tenant scoping across every query/write, provisioning workflow and cross-tenant regression tests |

## Product-level omissions relative to the PRD

The PRD is a broad blueprint and explicitly defers several advanced items. The current implementation does not show production delivery for email verification, cloud file storage, payment gateway/reconciliation, push/email/SMS notifications, PWA/offline behavior, global command search, or comprehensive accessibility/reduced-motion support. College-specific program/course/semester structures are especially important because the PRD promises both schools and colleges. Decide which belong in the first release and mark the rest as future scope rather than claiming full completion.

## Operational and quality gaps

- No automated test suite or CI workflow was found in the repository inventory. This review did not run checks. Add API authorization/tenant-isolation tests first, followed by workflow and client tests, plus lint/type/build CI.
- No formal migrations or tenant backfill plan is evident. New tenant constraints require a staged backfill and duplicate/index audit, especially with already existing data.
- No deployment health/readiness, graceful shutdown, structured request correlation, centralized error monitoring, backup/restore validation, or documented secret rotation procedure was confirmed. A `/health` endpoint exists, but it reports HTTP 200 even when MongoDB is disconnected; production readiness should distinguish liveness from readiness.
- Deployment docs exist, but environment-variable parity and release pipeline behavior should be validated against the three applications. Mobile production builds and API environment profiles are not documented as a release checklist.
- Accessibility, keyboard-only navigation, contrast, screen-reader labels, reduced-motion support, and responsive/table overflow behavior need a systematic pass rather than relying on visual presence.

## Suggested remediation order

1. **Access containment:** inventory every API endpoint; require authentication by default; allowlist intentional public endpoints; enforce tenant and ownership filters in every read/write; close the document and assignment-submission exposure paths; restrict CORS.
2. **Auth hardening:** add rate limits, input validation, role consistency, secure refresh rotation/revocation, session invalidation, and safer web token handling.
3. **Data integrity:** tenant-ID backfill, compound unique indexes, atomic admission conversion, attendance/payment idempotency and invariants, secure file storage/hash implementation.
4. **Core product decisions:** agree first-release web/mobile roles and modules; complete only the workflows that are in scope; explicitly label gateway/GPS/notification features that remain deferred.
5. **Scale and operations:** pagination/indexes, API contract docs, monitoring, database readiness/backup procedures, deployment checklists.
6. **Verification:** add automated tests for tenant isolation and role ownership before refactoring broad controllers, then end-to-end tests for admissions, attendance, assignments, fees/refunds, and mobile auth/navigation.

## Review boundary

This is a source-level gap analysis, not a runtime security audit. No database, deployed environment, production account, UI session, or external provider configuration was inspected. Claims above distinguish confirmed code paths from items that need product/runtime verification. No implementation changes were made; this file is the sole new artifact for review.

