# 30-Day Institution Demo Trial and Tenant Security Plan

**Status:** Approved and implemented in the current working tree

**Scope:** Web, mobile, and server application changes. No production records were changed. The approved locked-data preservation policy is in effect: expiry locks access and retains institution data.

## 1. Current implementation checked

- New institution registration is handled in `server/src/controllers/authController.js`. It creates an institution in an inactive, `PENDING_PAYMENT` state and creates the initial Institution Administrator account. The current message and approval path refer to subscription payment verification.
- Other roles cannot register against an inactive institution. This is a useful starting point for ensuring that staff and student access opens only after Super Admin approval.
- `Institution` already stores a plan, billing cycle, subscription status, start/end dates, activation flag, and suspension reason. It does not have dedicated demo application, approval, fixed trial start/end, grace-end, or trial audit fields.
- `authMiddleware.js` rejects inactive institutions on protected requests and checks refresh-session validity. `featureMiddleware.js` resolves plan entitlements. A trial needs an explicit all-product-feature entitlement path on the server, with Super Admin-only functions still restricted by role.
- Institution selection is tenant-scoped through authenticated identity and tenant context. The generic Mongoose tenant plugin and bootstrap migration help, but they are not a substitute for route-level isolation checks or explicit handling of raw queries, aggregation, background jobs, and Super Admin tenant selection.
- Existing institution activation, suspension, subscription recording, and public institution lookup live in `institutionController.js`. They currently use general activation/subscription fields rather than a distinct demo lifecycle.
- I found no separate demo enrollment or trial lifecycle in the client/server paths checked. The landing page currently advertises monthly/yearly enrollment and joining an existing institution.
- The working tree already contains an unrelated change to `mobile/tsconfig.json`; it is outside this proposal and must be preserved during any later implementation.

## 2. Product behavior proposed

### Demo application and approval

1. Add a public **Request a 30-day demo** application for an institution. Collect institution identity/contact details and the proposed primary Institution Administrator credentials, validate them, and show a clear pending-review state.
2. Keep the institution and initial administrator unable to enter the school portal while approval is pending. The applicant may access only a status/next-steps experience. Do not allow other roles to join, register, or sign in to that institution yet.
3. Add a Super Admin queue with the institution details, duplicate checks, review notes, approve/reject actions, and an audit trail. Only a Super Admin action can approve or start a trial.
4. On approval, activate the institution and its approved initial administrator. Only then allow institution administrators to create/invite other roles and allow approved self-registered roles to sign in, subject to the existing account-approval rules.

### Trial, reminders, conversion, and expiry

1. On the server approval transaction, store immutable-by-client `trialApprovedAt`, `trialStartsAt`, `trialEndsAt`, `graceEndsAt`, and approving Super Admin identity. Use UTC server time. The full 30 days start when Super Admin approves, never when the applicant submits the form or from a client-supplied date.
2. Trial access enables all currently shipped product features and normal product quotas for the agreed demo policy. It never grants Super Admin permissions. Any external service that incurs separate costs should be identified before inclusion.
3. Show remaining time and upgrade instructions in the client, but treat that display as informational. The API remains the authority for every request.
4. Send idempotent reminders before expiry and throughout the 5-day grace period. Proposed schedule: 7 days, 3 days, and 1 day before trial end; on the end date; then once daily during grace. Use in-app notices and email where the mail delivery service is configured. Record delivery attempts so restarts do not duplicate messages.
5. Keep feature access available for the extra 5 grace days, while clearly marking the institution as overdue and prompting plan selection/contact. This best matches the requested extra 5 days. Grace does not restart or extend the original trial clock.
6. At the exact server-side `graceEndsAt`, transition to locked access unless a paid subscription has been validly activated. Apply the lifecycle gate centrally in authentication and refresh-token paths, so existing and new sessions cannot continue through an overlooked feature route. Revoke or invalidate existing refresh sessions for that institution on lock.
7. On confirmed paid-plan activation, atomically record the plan/payment, subscription period, actor, and transition; clear demo/grace lock state without deleting the historical trial audit. A user-selected plan or client payment claim alone must not unlock an institution.
8. Provide a Super Admin-only, audited manual unlock/suspension path with required reason, actor, timestamp, and explicit expiry or status semantics. Unlocking must not silently rewrite the original trial dates.

### Proposed lifecycle

`DEMO_PENDING_REVIEW` → `DEMO_ACTIVE` (30 days) → `DEMO_GRACE` (5 days) → `LOCKED`

From `DEMO_ACTIVE`, `DEMO_GRACE`, or `LOCKED`, a verified paid subscription may transition to `PAID_ACTIVE`. Rejection remains a distinct terminal review outcome until the applicant is informed or reapplies. A Super Admin may separately suspend an institution for operational or security reasons.

The lifecycle should be a dedicated status with validated transitions, not inferred from a mix of `isActive`, `billingCycle`, `subscriptionStatus`, and arbitrary date fields. Existing paid institutions should retain their current behavior during migration.

## 3. Important safety decision: tampering and deletion

Do **not** permanently erase school data automatically because a request appears to have changed trial dates or because the server suspects an extension attempt. A forged request, software defect, clock/configuration error, or compromised account could trigger a false positive and destroy legitimate school records. Automatic deletion also gives an attacker a denial-of-service mechanism.

Instead:

- Ignore/reject client-supplied trial dates and status changes; only narrowly authorized server-side Super Admin actions can change lifecycle state.
- On suspicious changes, preserve the authoritative dates, deny the attempted update, create a tamper-evident audit/security event, alert Super Admin, and optionally place the institution into a reversible security hold for review.
- At day 35, lock the tenant and all its roles at the central API gate. Preserve its data while locked.
- Offer Super Admin a deliberate institution deletion workflow, separate from trial expiry: show tenant identity and record counts, require elevated authentication and a typed institution code, take/verify a backup, audit the actor and reason, and apply a documented retention/cooling-off period before irreversible purge. Follow applicable contract and data-retention requirements.

## 4. Security and privacy requirements

- **Server authority:** Never accept `trialStartsAt`, `trialEndsAt`, `graceEndsAt`, lifecycle status, entitlement overrides, or tenant identity for normal users from request bodies or local storage. Derive tenant from the authenticated user. Validate every Super Admin tenant selection and action.
- **Central enforcement:** Enforce pending, active, grace, locked, suspended, and paid states consistently on login, API authentication, refresh, WebSocket/realtime subscriptions, file downloads, and background jobs. Define which non-portal endpoints remain available for upgrade, support, and application status.
- **Tenant isolation:** Audit all tenant-owned reads/writes, including Mongoose aggregation/raw collection usage, exports, PDFs, uploads, search, notifications, realtime channels, cron jobs, and admin dashboards. Add negative tests proving Institution A cannot read, mutate, export, or receive Institution B data. Prevent user-submitted institution IDs from overriding authenticated scope.
- **Database constraints:** Add appropriate tenant-scoped unique indexes (for example, institution plus the domain identifier), review indexes before migration, and avoid a global `syncIndexes()` operation that could drop production indexes unexpectedly. Run schema/index migrations with backups and explicit review.
- **Least privilege and secrets:** Use separate least-privilege database credentials per environment, private network/TLS connections, managed secrets, no credentials in client bundles/logs, and restrict production database access. Encrypt backups and restrict restore access.
- **Auditability:** Write append-only or tamper-evident security/audit events for application, approval/rejection, lifecycle transitions, date-change attempts, plan conversion, lock/unlock, and deletion. Keep actor, tenant, server timestamp, request/correlation ID, and before/after state without logging passwords, tokens, or sensitive student details.
- **Super Admin hardening:** Require MFA for Super Admin, short-lived/revocable sessions, rate limits and alerts for approval/unlock/delete actions, and re-authentication for destructive or sensitive operations.
- **Data minimization:** Do not expose pending institutions in public institution listings or join-code verification. Return only the applicant's permitted status data and keep other institutions' data out of all responses.
- **Operational reliability:** Use a durable scheduled job (plus an on-request state check as a fallback) for reminders and expiry. Make transitions idempotent, monitor scheduler health, and use server/database time in UTC. A client countdown is never the enforcement mechanism.

## 5. Implementation sequence after review

1. **Confirm policy and inspect delivery/payment integrations:** Decide grace access, applicant identity verification, notification channels, payment confirmation source, retention period, and any paid external services. Map all protected API, mobile, web, realtime, and file access paths.
2. **Model and migration:** Add explicit application/trial/grace lifecycle and audit data; retain legacy paid subscription fields for compatibility. Backfill no trial dates for existing paid institutions. Add safe, tenant-aware indexes and migration rollback notes.
3. **Backend state machine and security gate:** Implement validated Super Admin approve/reject, server-timestamped trial start, lifecycle evaluation, reminder scheduling, conversion, expiry locking, session revocation, and audit events. Ensure public signup/join and role registration respect pending/locked states.
4. **Tenant isolation review and tests:** Add tests for state transitions, forged date/status/tenant payloads, exact expiration boundaries, duplicate scheduler runs, session/refresh/realtime/file denial after lock, plan conversion, and cross-tenant data access.
5. **Web client:** Add demo application, pending-status screen, Super Admin review queue, institution trial/grace banner and plan conversion entry, and clear locked/upgrade/support experience. Keep displayed remaining time derived from server timestamps.
6. **Mobile client:** Add matching demo application/status and trial/grace/locked experiences if mobile supports public signup and institution login. Enforce through the API regardless of client behavior.
7. **Operational rollout:** Back up production data, deploy migrations first, pilot with a test institution, verify alerts and lock/unlock/upgrade paths, then enable public demo enrollment behind a feature flag. Monitor approval, reminder, expiry, and tenant-isolation events.

## 6. Acceptance criteria

- A submitted application remains pending and no school roles can access or join its portal before Super Admin approval.
- Only an authorized Super Admin approval starts the 30-day clock; client clock/date manipulation cannot alter it.
- Every supported role and all web/mobile/API/realtime/file entry points receive trial entitlements for the approved tenant only.
- Reminders are sent once per intended schedule point and show the correct remaining/grace days across time zones and service restarts.
- Access remains available for the agreed 5-day grace interval and is denied at/after the authoritative grace end unless paid access was confirmed.
- Payment conversion and Super Admin unlock are audited; neither rewrites historical trial start/end values.
- A lock blocks new login, existing access tokens, refresh, realtime, and tenant file/report access while keeping the data available to Super Admin.
- Cross-institution tests show no data, notification, logo, or entitlement leakage.
- Suspicious extension attempts are rejected and logged without automatically deleting data.
- Permanent deletion is an explicit, separately authorized, recoverable-then-reviewed workflow.

## 7. Approved policy choices and deferred policy

The following defaults were approved and used for implementation:

1. Keep full feature access during the 5-day grace period, then lock the tenant.
2. Include in-app reminders and email when configured, on the proposed schedule.
3. Require Super Admin confirmation of the payment before converting trial access to a paid plan, consistent with the current payment-verification flow.
4. Preserve locked institution data by default; deletion is an explicit Super Admin workflow, never an automatic response to suspected tampering.
The retention/cooling-off period remains a future policy choice. No permanent-purge feature is included until that period and applicable deletion requirements are defined.

## 8. Execution notes

- The recent Transport Manager, Exam Controller, Receptionist, Nurse, and Security roles and the PTM, Smart ID, Substitution, Assessment Plus, and Conduct/Merit suites were checked in the current branch. Trial entitlements use the server's current complete feature catalog, including those additions.
- No email sender/payment gateway is configured in the repository. Trial reminders are persisted as institution notices and emitted through the existing realtime event stream. Plan selection creates a real backend request for Super Admin payment instructions/verification; the client does not simulate a payment or mark a plan paid.
- The trial start/end/grace dates are server-generated at approval. The new lifecycle checks login, role registration, refresh, authenticated API requests, and realtime sessions. Data remains stored when access is locked.
- Type checking and build status are reported in the implementation handoff. Production database migration/backup and live Super Admin MFA configuration remain deployment requirements; no automated data purge or database credential changes were added.
