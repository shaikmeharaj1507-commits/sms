<div align="center">

<img src="./client/public/logo.png" alt="Edu Sync AI Logo" width="96" height="96" />

# Edu Sync AI — Multi-Tenant School & College ERP Platform

**Enterprise Institutional Management Suite • Web + Mobile Companion + Real-Time SSE Backend**

<p>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19.2.8-064E3B?style=for-the-badge&logo=react&logoColor=34D399" alt="React 19" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.x%2F6.x-065F46?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="https://expo.dev/"><img src="https://img.shields.io/badge/Expo_RN-0.88.1-047857?style=for-the-badge&logo=expo&logoColor=white" alt="Expo React Native" /></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-Express_4-115E59?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js Express" /></a>
  <a href="https://www.mongodb.com/atlas"><img src="https://img.shields.io/badge/MongoDB-Atlas_%2B_Mongoose_8-064E3B?style=for-the-badge&logo=mongodb&logoColor=47A248" alt="MongoDB Atlas" /></a>
  <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-v4-0F766E?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind CSS v4" /></a>
</p>

<p>
  <a href="#-core-platform-pillars">Pillars</a> •
  <a href="#-14-dedicated-role-portals">14 Role Portals</a> •
  <a href="#-real-time-campus-expansion-suites">Expansion Suites</a> •
  <a href="#-subscription-plans--30-day-demo-trial">Pricing &amp; Trial</a> •
  <a href="#-getting-started">Setup</a> •
  <a href="#-rest-api-endpoints">API Reference</a> •
  <a href="#-contributors--maintainers">Contributors</a>
</p>

<img src="./client/public/superlink-watermark.png" alt="Built by Superlink IT Services" height="44" />

</div>

---

## 🌟 Overview

**Edu Sync AI** is a full-stack, **multi-tenant** School and College ERP platform spanning a **React 19 Web Portal**, a **React Native / Expo Mobile Companion App** (with Liquid Glass navigation), and an **Express + MongoDB Atlas Backend** powered by Server-Sent Events (**SSE**).

Every school operates inside an isolated database tenant boundary (`institutionId`), configurable grade bounds (`1-5`, `5-10`, or `1-10`), dynamic subscription entitlements (`Starter`, `Growth`, `Enterprise`, plus a **30-Day Super-Admin-Approved Demo Trial**), and **14 distinct institutional roles** — with **zero mock or dummy seed data** in dashboards.

---

## 🚀 Core Platform Pillars

- **Strict Multi-Tenant Data Isolation**: Global Mongoose `tenantPlugin` automatically scopes institutional collections to the authenticated tenant `institutionId`, backed by tenant-verified JWT + rotating `RefreshSession` tokens.
- **Zero Mock Data Across All Portals**: Every KPI, ledger, attendance sheet, PTM slot, substitution cover, infirmary visit, visitor badge, quiz attempt, and report card reads and persists live records in MongoDB Atlas.
- **Real-Time SSE Event Bus**: Dedicated `/api/v1/realtime` Server-Sent Events stream pushes instant UI updates (`ptm_updated`, `smart_id_updated`, `substitution_updated`, `quiz_updated`, `conduct_updated`, `transport_updated`, `exam_updated`, `visitor_updated`, `health_updated`, `gate_updated`, `plans_updated`, and approval alerts) scoped strictly by role and tenant — keeping internal school events isolated from `SUPER_ADMIN`.
- **30-Day Demo Trial & Subscription Entitlements**: Interactive public multi-page showcase with real-time pricing calculator, monthly/yearly tier switching, `FeatureGate` UI locks, student/staff quota controls, and automated 30-day demo lifecycle (`PENDING_REVIEW` → `ACTIVE` → `GRACE` → `LOCKED` / `PAID_ACTIVE`).
- **Cryptographic Smart IDs & Official PDFs**: `HMAC-SHA256` signed digital campus passes (`EDU:...`), plus client-side `jsPDF` generation for custom school-branded Fee Receipts, Document Vault Certificates, Official Progress Report Cards, and Super Admin Billing Exports (`PDF` / `CSV` / `XLSX`).
- **Expo Mobile App with Liquid Glass Navigation**: Cross-platform Android & iOS companion featuring `expo-blur` Liquid Glass bottom tab bar animations, `expo-secure-store` session persistence, server URL configuration, and automated GitHub Actions Android APK builds.

---

## 🏛️ 14 Dedicated Role Portals

### Platform & Institutional Leadership

| Role Key | Scope & Key Capabilities | Platforms |
| :--- | :--- | :--- |
| `SUPER_ADMIN` | SaaS platform oversight: approve 30-day demos, verify paid school onboarding, edit Starter/Growth/Enterprise pricing packages in real time, grant student/staff quota extensions or custom feature unlocks, read-only school-wise directories & Profit/Loss analytics with PDF/CSV/Excel invoices, and bi-directional Platform Notice Board (strictly isolated from editing school-internal settings or viewing school-internal alerts). | Web |
| `INSTITUTION_ADMIN` | Full tenant command center: institutional branding/settings/principal details, class sections (`1-5` / `5-10` / `1-10`), role & user approvals, parent account approvals, admissions, finance overview, quota extension requests, and all enabled campus suites. | Web |
| `PRINCIPAL` | Executive KPIs, daily attendance & academic oversight, staff/student leave approvals, parent approvals, timetable/substitutions, SOP editing, exam oversight, and operational analytics. | Web + Mobile |

### Academic & Student/Guardian Roles

| Role Key | Scope & Key Capabilities | Platforms |
| :--- | :--- | :--- |
| `TEACHER` | Class & subject timetable, batch attendance marking, coursework/assignments, online quizzes, PTM slot hosting, merit/conduct logging, proxy cover acknowledgements, and parent messaging. | Web + Mobile |
| `STUDENT` | Dynamic **Day Scholar** vs. **Hostel Resident** workspace, attendance report, timetable & today's proxy covers, timed online quizzes, downloadable Report Card PDFs, Digital Smart ID pass, merit/conduct points, fee invoices, library, outpasses, and complaints. | Web + Mobile |
| `PARENT` | Strict `INSTITUTION_ADMIN`-approved child linkage: academic progress, attendance, live bus trip tracking (`getMyTrip`), urgent clinic pickup alerts (`health/my-child`), PTM slot booking, conduct acknowledgements, fee invoices, and teacher messaging. | Web + Mobile |

### Operations, Finance & Campus Specialist Roles

| Role Key | Feature Gate | Real-Time Capabilities | Platforms |
| :--- | :--- | :--- | :--- |
| `ACCOUNTANT` | `FINANCE_BASIC` / `FINANCE_ADVANCED` | Fee structures, multi-mode cashier payments, custom school-logo PDF receipts, defaulters aging, scholarships, expenses, refunds & ledger audit trail. | Web + Mobile |
| `LIBRARIAN` | `LIBRARY` | Book catalog, categories, checkout/return terminal, overdue fines, lost/damaged registers & Smart ID book check. | Web + Mobile |
| `WARDEN` | `HOSTEL` | Hostel rooms & blocks, student allocations, evening attendance, outpass approvals, mess menu planner, complaints & hostel visitors. | Web + Mobile |
| `TRANSPORT_MANAGER` | `TRANSPORT` | Route & fleet registry, live daily bus trips (`MORNING_PICKUP` / `EVENING_DROP`), checkpoint updates, rider boarding logs & fuel/service logs. | Web + Mobile |
| `EXAM_CONTROLLER` | `EXAM_SUITE` | Exam hall/invigilator scheduling, seat ranges, marks moderation & batch result publishing (`ResultPublicationBatch`) for student/parent report cards. | Web + Mobile |
| `RECEPTIONIST` | `FRONT_DESK` | Live visitor badge check-in/out, today's confirmed PTM parent queue & walk-in inquiry capture with 1-click `Admission` conversion respecting school `gradeRange`. | Web + Mobile |
| `NURSE` | `CAMPUS_CLINIC` | Student medical/allergy profiles, infirmary visit logging, vitals & instant `PARENT_PICKUP_REQUIRED` / hospital referral real-time alerts. | Web + Mobile |
| `SECURITY` | `GATE_SECURITY` | Live verification across approved `LeaveRequest`, `HostelOutpass` (`APPROVED` → `OUT` → `RETURNED`), `CampusVisitor` badges & cryptographic Smart ID scans. | Web + Mobile |

---

## ✨ Real-Time Campus Expansion Suites

| Suite | Feature Key | Database Collections | Highlight |
| :--- | :--- | :--- | :--- |
| **PTM Slot Scheduler** | `PTM_SUITE` | `PtmSession`, `PtmSlot` | Atomic conditional slot locking (`409` conflict guard), online/in-person links & outcome notes. |
| **Digital Smart IDs** | `SMART_ID_CARDS` | `SmartIdCredential` | Revocable `HMAC-SHA256` tokens (`EDU:...`), SVG QR pass + 1-scan Gate/Clinic/Library context. |
| **Teacher Substitution Desk** | `SUBSTITUTION_DESK` | `TeacherSubstitution` | Matches approved `LeaveRequest` dates against `Timetable` to surface strictly free teachers. |
| **Online Quizzes & Report Cards** | `ASSESSMENT_PLUS` | `OnlineQuiz`, `QuizAttempt` | Strips student answer keys, grades server-side & exports `jsPDF` institution-branded Report Cards. |
| **Merit & Conduct Ledger** | `CONDUCT_MERIT` | `ConductRecord` | Live MongoDB House leaderboard aggregations, positive merits/warnings & parent acknowledgement flow. |

---

## 💳 Subscription Plans & 30-Day Demo Trial

Schools can onboard either via **Direct Paid Package Selection** (Monthly / Yearly real-time calculator on the Showcase Landing Page) or via **Request 30-Day Demo** (`/demo` on Web & Mobile):

- **Starter School** (`STARTER`): `CORE_ACADEMICS`, `FINANCE_BASIC`, `SUBSTITUTION_DESK`, `CONDUCT_MERIT`
- **Growth Campus** (`GROWTH`): Starter + `FINANCE_ADVANCED`, `LIBRARY`, `HOSTEL`, `TRANSPORT`, `EXAM_SUITE`, `FRONT_DESK`, `CAMPUS_CLINIC`, `PTM_SUITE`, `SMART_ID_CARDS`, `ASSESSMENT_PLUS`, `DOCUMENTS_VAULT`
- **Enterprise Multi-Campus** (`ENTERPRISE`): All modules unlocked including `GATE_SECURITY`, `REPORTS_ANALYTICS`, and `AUDIT_LOGS`
- **30-Day Demo Lifecycle**: `PENDING_REVIEW` → `ACTIVE` (30 days full product features unlocked on Super Admin approval) → `GRACE` (5 days reminder phase) → `LOCKED` (data preserved until subscription activation).

### Demo application: account creation and review

The `/demo` application is available in both the web client and mobile app. It creates a **pending application**, not an immediately usable school portal:

1. Enter the institution name and unique institution code, institution type, grade range, optional contact information, and the proposed first administrator's name, email, and password.
2. Review the current privacy notice and demo terms. The applicant must accept the notice, accept the trial terms, and confirm authority to apply for the institution.
3. The backend validates and normalizes the request, records the accepted policy version and server timestamp, then creates the institution and inactive administrator account for Super Admin review. The administrator can sign in only after approval.
4. Super Admin approval starts the 30-day trial. The trial is followed by a five-day grace period; after that, the tenant is locked with its data preserved until an authorized subscription activation or Super Admin unlock.

The institution code must be 3–50 characters and use letters, digits, or hyphens (beginning with a letter or digit); it is stored in uppercase. Institution and administrator names must contain at least two characters. Administrator email must be valid, and the password must be 8–128 characters. Optional contact fields may be left blank. Duplicate institution codes and administrator emails are rejected. Demo submissions are rate-limited to five per hour per client IP.

If the application is rejected by validation, the web and mobile clients show the specific field and reason returned by the API. If details look correct but submission still fails, check that the institution code is unused and that the administrator email is not already registered. The API returns HTTP `400` for invalid fields, `409` for duplicate institution codes or administrator emails, and `429` when the submission rate limit is reached. The current policy text and version are served by `GET /api/v1/institutions/demo-terms`; the application is submitted to `POST /api/v1/institutions/demo-requests`.

---

## 🛠️ Tech Stack & Architecture

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                   CLIENTS (Web + Mobile Companion)                         │
│  Web (client/): React 19 • TypeScript • Vite 8 • Tailwind v4 • jsPDF/XLSX │
│  Mobile (mobile/): Expo ~58 • RN 0.88 • Expo Router • TanStack Query       │
└───────────────────────────────────┬────────────────────────────────────────┘
                                    │ HTTPS / JSON + SSE (/api/v1/realtime)
┌───────────────────────────────────▼────────────────────────────────────────┐
│                       API SERVER (server/)                                 │
│  Node.js • Express 4 • JWT + RefreshSession • Helmet • CORS • Multer       │
│  Global Mongoose tenantPlugin • FeatureGate Middleware • Rate Limiting     │
└───────────────────────────────────┬────────────────────────────────────────┘
                                    │ Mongoose ODM
┌───────────────────────────────────▼────────────────────────────────────────┐
│                    CLOUD DATABASE (MongoDB Atlas)                          │
│  Tenant-Indexed Collections (Institution, User, Student, Finance, Exams,   │
│  Transport, Hostel, FrontDesk, Health, Gate, PTM, SmartID, Quiz, Conduct)  │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 📁 Directory Structure

```text
sms/
├── client/                                # Web App (React 19 + TypeScript + Vite 8)
│   ├── public/                            # logo.png, superlink-watermark.png, favicons
│   ├── src/
│   │   ├── components/                    # Layout, Liquid/Clean Navbar & Sidebar, FeatureGate, UI primitives
│   │   ├── context/                       # AuthContext (JWT, institution branding & entitlements)
│   │   ├── hooks/                         # useRealtimeSync (SSE client hook)
│   │   ├── pages/                         # 14 Role Dashboards + Landing + Demo + All Domain Portals
│   │   │   ├── academics/                 # Classes, Subjects, Quizzes/Report Cards, Conduct/Merit
│   │   │   ├── admin/                     # Admin management, Quota requests, Users, Events, Settings
│   │   │   ├── auth/                      # Login, Register (School Admin / Role / Parent), Demo Request
│   │   │   ├── dashboard/                 # Role-specific dashboards (including Transport, Exam, Nurse, Gate...)
│   │   │   ├── operations/                # PTM Scheduler, Smart ID Verifier, Substitution Desk
│   │   │   ├── superadmin/                # Platform Notice Board & School-Wise Finance/Directories
│   │   │   └── ...                        # Admissions, Attendance, Finance, Hostel, Library, Transport
│   │   └── utils/                         # planEntitlements, gradeConfig, receiptPdf, export helpers
│   ├── vercel.json
│   └── package.json
├── mobile/                                # Mobile App (Expo ~58 + React Native 0.88 + Expo Router)
│   ├── app/
│   │   ├── (auth)/                        # Login, Register, Demo Trial Request screens
│   │   ├── (tabs)/                        # Liquid Glass Tab Bar (Dashboard, Academics, Operations, More)
│   │   └── (modules)/                     # PTM, Smart ID, Substitutions, Quizzes, Conduct, Finance, Gate...
│   ├── src/
│   │   ├── components/                    # Role Dashboards, DemoTrialNotice, LiquidGlassTabBar, UI kit
│   │   ├── context/                       # AuthContext (SecureStore session persistence), Toast, Confirm
│   │   └── services/                      # Configurable API client + LAN/Production endpoint persistence
│   ├── app.json
│   ├── eas.json
│   └── package.json
├── server/                                # Backend API (Node.js + Express 4 + Mongoose 8)
│   ├── src/
│   │   ├── config/                        # MongoDB connection
│   │   ├── controllers/                   # Auth, Institutions, Plans, SuperAdmin, PTM, SmartID, FrontDesk...
│   │   ├── middleware/                    # authMiddleware, featureMiddleware, errorHandler, requireDb
│   │   ├── models/                        # 50+ multi-tenant Mongoose schemas
│   │   ├── routes/                        # 29 Express routers mounted on /api/v1/* and /*
│   │   ├── scripts/                       # Multi-tenant migration helper (migrateMultiTenant.js)
│   │   ├── utils/                         # tenantPlugin, planEntitlements, demoTrial, realtimeEvents, auditLogger
│   │   └── server.js                      # Server bootstrap
│   ├── .env.example
│   └── package.json
├── .github/workflows/mobile-android-apk.yml
├── BACKEND_RENDER_DEPLOYMENT.md
├── FRONTEND_VERCEL_DEPLOYMENT.md
├── render.yaml
├── start-all.js
├── package.json
└── README.md
```

---

## ⚡ Getting Started

### Prerequisites

- **Node.js** v18+ & **npm** v9+
- A **MongoDB Atlas** (or local MongoDB) connection URI
- *(Optional for mobile device testing)* **Expo Go** or Android Emulator / EAS / GitHub Actions APK build

### 1. Backend Configuration (`server/`)

```bash
cd server
npm install
```

Copy `server/.env.example` to `server/.env` and configure:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/school_college_sms?retryWrites=true&w=majority
JWT_ACCESS_SECRET=replace_with_strong_access_secret_at_least_32_chars
JWT_REFRESH_SECRET=replace_with_strong_refresh_secret_at_least_32_chars
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
CLIENT_URLS=
ALLOW_STAFF_SELF_REGISTER=false
```

> **Note:** On the first `SUPER_ADMIN` registration via `/register`, an initial Platform Super Admin can be created directly; subsequent Super Admin registrations require `SUPER_ADMIN_SETUP_KEY`.

### 2. Install & Run Everything Together (Recommended)

From the repository root (`sms/`):

```bash
npm --prefix client install
npm --prefix mobile install
npm run dev
```

`start-all.js` launches the Express backend (`http://127.0.0.1:5000`) and Vite frontend (`http://localhost:5173`) concurrently.

Or run workspaces individually:

```bash
npm run server            # Express API in dev mode
npm run client            # Vite React Web dev server
npm run mobile            # Expo Metro bundler
npm run build             # Typecheck & production Vite build (client/)
npm run mobile:typecheck  # Expo mobile TypeScript check (mobile/)
npm run check-db          # Verify MongoDB connectivity (server/)
```

### 3. Mobile API URL Setup (`mobile/`)

Copy `mobile/.env.example` to `mobile/.env` and set `EXPO_PUBLIC_API_URL` (e.g., `http://10.0.2.2:5000/api/v1` on Android Emulator, your LAN IP for physical devices, or your deployed Render HTTPS URL). You can also switch the API Server URL live inside the Mobile Login screen.

---

## 📡 REST API Endpoints

All routes are mounted under `/api/v1/<group>` (and mirrored at `/<group>` for clients configured without the `/api/v1` prefix):

| Route Group | Primary Purpose |
| :--- | :--- |
| `/api/v1/auth` | Login, role/school registration, token refresh (`RefreshSession`), password reset |
| `/api/v1/institutions` & `/api/v1/plans` | School onboarding, 30-day demo application, settings, live pricing packages |
| `/api/v1/super-admin` & `/api/v1/platform-notices` | SaaS tenant governance, quota/feature unlocks, read-only MIS & bi-directional platform alerts |
| `/api/v1/realtime` | Tenant- & role-scoped Server-Sent Events (`SSE`) live sync |
| `/api/v1/students`, `/teachers`, `/academics`, `/allocations` | Student/Faculty directories, grade-range class sections & teacher allocations |
| `/api/v1/attendance`, `/timetable`, `/assignments` | Batch attendance, period schedules & coursework submissions |
| `/api/v1/exams`, `/assessments`, `/substitutions` | Exam slots, batch result publishing, timed online quizzes, Report Card PDFs & proxy desk |
| `/api/v1/ptm`, `/smart-id`, `/conduct` | Atomic PTM scheduling, HMAC Smart ID verification & merit/conduct house leaderboard |
| `/api/v1/front-desk`, `/health`, `/gate` | Reception visitors & admission inquiries, campus clinic/infirmary & gate pass logs |
| `/api/v1/finance`, `/library`, `/hostel`, `/transport` | Invoices/receipts/expenses, book circulation, hostel rooms/mess/outpass & live bus trips |
| `/api/v1/admissions`, `/leaves`, `/notices`, `/communication`, `/documents`, `/sop`, `/principal`, `/admin` | Admissions, leave approvals, circulars, parent-teacher messaging, vault, SOPs & admin tools |

---

## ☁️ Deployment & CI/CD

- **Backend (Render)**: Configured via [render.yaml](./render.yaml) with guide in [BACKEND_RENDER_DEPLOYMENT.md](./BACKEND_RENDER_DEPLOYMENT.md) (`healthCheckPath: /health`).
- **Frontend (Vercel)**: Configured via [client/vercel.json](./client/vercel.json) with guide in [FRONTEND_VERCEL_DEPLOYMENT.md](./FRONTEND_VERCEL_DEPLOYMENT.md).
- **Mobile Android APK (GitHub Actions)**: Automated build workflow at [.github/workflows/mobile-android-apk.yml](./.github/workflows/mobile-android-apk.yml).

---

## 👥 Contributors & Maintainers

<table>
  <tr>
    <td align="center">
      <a href="https://github.com/Masthan008">
        <img src="https://github.com/Masthan008.png" width="88" alt="Masthan Valli (@Masthan008)" /><br />
        <sub><b>Masthan Valli</b></sub>
      </a><br />
      <sub>GitHub: <a href="https://github.com/Masthan008">@Masthan008</a></sub><br />
      <sub>Multi-Tenant SaaS Architecture, 5 Specialist Campus Roles, 5 Real-Time Expansion Suites, Mobile Liquid Glass App, 30-Day Demo &amp; Pricing Engine</sub>
    </td>
    <td align="center">
      <a href="https://github.com/shaikmeharaj1507-commits">
        <img src="https://github.com/shaikmeharaj1507-commits.png" width="88" alt="Shaik Meharaj (@shaikmeharaj1507-commits)" /><br />
        <sub><b>Shaik Meharaj</b></sub>
      </a><br />
      <sub>GitHub: <a href="https://github.com/shaikmeharaj1507-commits">@shaikmeharaj1507-commits</a></sub><br />
      <sub>Lead Developer &amp; Repository Maintainer — Core SMS Platform, Role Portals, PDF Receipt Engine &amp; Foundation</sub>
    </td>
  </tr>
</table>

- **Contributor:** **Masthan Valli** — GitHub Profile: [https://github.com/Masthan008](https://github.com/Masthan008)
- **Lead Developer / Repository Owner:** **Shaik Meharaj** — Repository: [shaikmeharaj1507-commits/sms](https://github.com/shaikmeharaj1507-commits/sms)

---

## 📄 Contributing & License

Contributions, bug reports, and feature enhancements are welcome:

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes cleanly (`git commit -m 'Add your feature'`)
4. Push to your branch (`git push origin feature/your-feature`)
5. Open a Pull Request

Licensed under the **MIT License** (see [mobile/LICENSE](./mobile/LICENSE)).
