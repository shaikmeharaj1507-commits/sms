# 🎓 Edu Sync AI — Enterprise School & College Management System (SMS)

[![React](https://img.shields.io/badge/React-19.2.8-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-4.x-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB_Atlas-Cloud-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/atlas)
[![Vite](https://img.shields.io/badge/Vite-8.x-646CFF?logo=vite&logoColor=white)](https://vite.dev/)

A modern, full-stack, institutional-grade School and College ERP application built with **React 19**, **Node.js/Express**, and **MongoDB Atlas**. Designed with dedicated multi-role portals, real cloud database persistence, authentic PDF document & receipt generation, and fine-grained access control.

**Lead Developer:** **Shaik Meharaj**

---

## 📌 Table of Contents

- [Key Highlights](#-key-highlights)
- [Portals & Role-Based Modules](#-portals--role-based-modules)
  - [1. Institution Admin Portal](#1-institution-admin-portal)
  - [2. Teacher Portal](#2-teacher-portal)
  - [3. Student Portal](#3-student-portal)
  - [4. Parent & Guardian Portal](#4-parent--guardian-portal)
  - [5. Accountant Portal](#5-accountant-portal)
  - [6. Librarian Portal](#6-librarian-portal)
  - [7. Hostel Warden Portal](#7-hostel-warden-portal)
  - [8. Principal Executive Portal](#8-principal-executive-portal)
- [PDF Receipt & Certificate Engine](#-pdf-receipt--certificate-engine)
- [Tech Stack & Architecture](#-tech-stack--architecture)
- [Directory Structure](#-directory-structure)
- [Getting Started](#-getting-started)
  - [Prerequisites](#prerequisites)
  - [Backend Setup](#backend-setup)
  - [Frontend Setup](#frontend-setup)
- [Default Demonstration Accounts](#-default-demonstration-accounts)
- [REST API Reference](#-rest-api-reference)
- [Contributing & License](#-contributing--license)

---

## 🚀 Key Highlights

- **Zero Mock Data**: 100% of data across all portals (students, faculty, timetable slots, mess menus, fee invoices, books, outpasses, grievance tickets) is backed by MongoDB Atlas with full CRUD persistence.
- **Strict Role-Based Access Control (RBAC)**: Fine-grained JWT authentication with automatic permission boundaries on routes and UI navigation.
- **Dynamic Residency vs Commute Tailoring**:
  - Enrolled students and parents configure either **Hostel Resident** or **Day Scholar**.
  - Hostel residents exclusively see room allocations, warden contacts, mess menus, and gate passes.
  - Day scholars exclusively see bus fleet tracking, allocated route stops, pickup/drop times, and neighborhood commuter counts.
- **Official Institutional PDF Engine**: Downloads for fee receipts, library fine acknowledgments, and document vault credentials generate formatted PDF certificates with verification hashes and seal stamps using `jsPDF`.
- **Live Faculty Timetable & Class Allocations**: Administrators assign curriculum periods centrally, and teachers view their schedules dynamically.
- **Direct Parent-Teacher Messaging Desk**: Parents can select specific teachers and subjects for consultation, synchronized with student academic records.

---

## 🏛️ Portals & Role-Based Modules

### 1. Institution Admin Portal
Dedicated administrative command center featuring 16 modules:
- **Dashboard**: High-level institutional KPIs, treasury reserves, student enrollment, and faculty strength.
- **Student Management**: Enrolled student directory, profile editor, and admission onboarding.
- **Faculty & Staff**: Faculty roster, department allocations, and designation management.
- **Academic Management**: Class, section, and subject curricula rosters with CSV export.
- **Admissions**: Application review desk with status workflows (`Under Review`, `Approved`, `Rejected`).
- **Fees & Financial Overview**: Revenue analytics, collection rates, and cashier ledger.
- **Role & User Management**: User registry, role assignment, and access control audit logs.
- **Library Overview**: Catalog summary, active circulation stats, and overdue metrics.
- **Hostel Overview**: Residency occupancy, block capacities, and warden dispatch.
- **Transport Management**: Fleet status, driver rosters, and bus route assignments.
- **Communication & Announcements**: Institutional notice board publisher with target audience selection.
- **Events & Academic Calendar**: Semester timelines, exam schedules, and holiday planning.
- **Documents & Certificates**: Institutional credential vault and verification register.
- **Reports & Analytics**: Downloadable accreditation packs and student performance audits.
- **Complaints & Grievance Requests**: Multi-category ticket tracking and resolution workflow.
- **Institution Settings**: Academic year configurations, portal branding, and security toggles.

### 2. Teacher Portal
- **Lecture Schedule Matrix**: View assigned periods, room numbers, and subject curricula (read-only; admin-managed).
- **Assigned Class Students**: View students enrolled in assigned classes (e.g. `Grade 10 - Section A`).
- **Daily Attendance Marking**: Real-time batch attendance marking with present/absent analytics.
- **Assignments & Coursework**: Create and dispatch assignments with deadlines and instructions.
- **Parent Communication**: Reply to parent inquiries categorized by subject and student.

### 3. Student Portal
- **Dashboard**: Live attendance percentages, upcoming assignment deadlines, and enrolled class notices.
- **Profile Configuration**: Choose enrollment type (**Day Scholar** vs. **Hostel Resident**).
- **Exclusive Residency Services**:
  - *Hostel Resident*: Quarters, room number, bed allocation, warden contact, and curfew timings.
  - *Day Scholar*: Bus line, vehicle registration, driver contact, morning pickup, and evening drop.
- **Class Timetable**: Day-by-day lecture matrix for their enrolled grade and section.
- **Coursework & Submissions**: View assignment briefs and record submissions.
- **Fee Invoices & History**: View pending dues and download official PDF payment receipts.
- **Document Vault**: Download digitally verified academic certificates in PDF format.

### 4. Parent & Guardian Portal
- **Child Academic Progress**: Real-time attendance percentage, homework status, and marks.
- **Child Commute / Hostel Status**:
  - Displays child's allocated bus route (pickup time, stop, driver contact) or hostel room details.
- **Parent-Teacher Communication**: In-app message thread selection with specific subject teachers.
- **School Notices & Circulars**: Official administrative circulars published for parents.

### 5. Accountant Portal
- **Student Fee Management**: Assign standard or customized fee structures per grade.
- **Fee Structure Catalog**: Tuition, laboratory, sports, library, and development fee categories.
- **Cashier Payment Desk**: Record multi-mode transactions (Cash, UPI, Card, Bank Transfer).
- **Fee Receipts Repository**: Searchable receipt archive with instant PDF receipt generation.
- **Pending Fees & Defaulters**: Real-time collection aging and defaulter rosters.
- **Discounts & Scholarships**: Merit, sports, and need-based fee waivers.
- **Expenses & Outflows**: Institutional expenditure ledger with CSV export.
- **Refund Management**: Refund request processing and approvals.
- **Financial Reports**: Balance sheets, income statements, and statutory audits.
- **Transactions & Audit Trail**: Immutable transaction audit log with ledger verification.

### 6. Librarian Portal
- **Book Cataloging**: Searchable inventory by Title, Author, ISBN, and Accession Number.
- **Issue & Return Terminal**: Loan checkouts, auto-calculated return dates, and barcode tracking.
- **Overdue Tracking**: Real-time overdue alerts with daily penalty calculation.
- **Lost & Damaged Registers**: Record damage assessments and compensation charges.
- **Fine Management**: Settle circulation fines and issue official PDF payment receipts.
- **Reports & Analytics**: Circulation registries and catalog audit exports.

### 7. Hostel Warden Portal
- **Hostel Students Roster**: Registered resident directory with block and room mappings.
- **Rooms & Blocks Inventory**: Real-time occupancy tracking, bed capacities, and room additions.
- **Hostel Attendance Desk**: Evening curfew check-in and absence reporting.
- **Leave & Outpass Desk**: Issue and verify student gate passes with parent authorization.
- **Complaints & Maintenance**: Log plumbing, electrical, and facility repair tickets.
- **Visitor Management**: Visitor pass log with relationship and identification records.
- **Mess Management**: Weekly meal schedule planner (Breakfast, Lunch, Snacks, Dinner).
- **Hostel Announcements**: Publish curfew adjustments, room inspections, and emergency notices.

### 8. Principal Executive Portal
- **Executive KPI & Oversight**: Real-time enrollment, faculty strength, attendance percentage, and financial MIS summary (₹ INR).
- **Approvals & Leave Desk**: One-click approval or rejection of faculty and student leave requests.
- **Academic & Exam Oversight**: Live daily attendance logs, timetable matrix, examination outcomes, and admissions pipeline.
- **Circular Dispatch & Compliance**: Publish official circulars synced with the Notice Board and Academic Calendar, plus Audit Logs.

---

## 📄 PDF Receipt & Certificate Engine

All receipts and certificates are generated client-side using `jsPDF` without third-party external services:
- **Fee Invoices & Receipts**: Includes institution branding, receipt number, student roll, amount, payment mode, authorized signature lines, and central ledger verification hash.
- **Library Fine Receipts**: Official circulation fine acknowledgments with accession reference.
- **Document Vault**: Official institutional certificates (Transfer Certificate, Character Certificate, Bonafide Certificate) with cryptographic verification stamps.

---

## 🛠️ Tech Stack & Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                       CLIENT (Vite 8)                       │
│   React 19 • TypeScript • Tailwind CSS v4 • Lucide React    │
│   Axios Interceptors • React Router 7 • jsPDF Engine        │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTP / JSON (Proxy :5000)
┌──────────────────────────────▼──────────────────────────────┐
│                    SERVER (Express / Node)                  │
│   JWT Authentication • RBAC Middleware • CORS • Helmet       │
│   Central Error Handling • Morgan Logging                   │
└──────────────────────────────┬──────────────────────────────┘
                               │ Mongoose ODM
┌──────────────────────────────▼──────────────────────────────┐
│                  DATABASE (MongoDB Atlas)                   │
│   Persistent Cloud Cluster • Relational Referencing         │
│   Normalized Collections (Students, Teachers, Invoices...)   │
└─────────────────────────────────────────────────────────────┘
```

---

## 📁 Directory Structure

```text
sms/
├── client/                     # Frontend React + TypeScript application
│   ├── public/                 # Static assets and icons
│   ├── src/
│   │   ├── components/         # Reusable UI (ElevatedCard, PillButton, Badge, etc.)
│   │   │   ├── layout/         # Navbar, Sidebar, Layout wrappers
│   │   │   └── ui/             # Core design system primitives
│   │   ├── context/            # AuthContext (JWT session & user profile)
│   │   ├── pages/              # Portal pages organized by domain
│   │   │   ├── academics/      # Class and subject management
│   │   │   ├── admin/          # 16 Institution Admin portal modules
│   │   │   ├── admissions/     # Online admissions & application review
│   │   │   ├── assignments/    # Coursework & homework management
│   │   │   ├── attendance/     # Class attendance marking & reporting
│   │   │   ├── auth/           # Login, Register, Forgot Password
│   │   │   ├── communication/  # Notice board & parent-teacher messages
│   │   │   ├── dashboard/      # Role-specific dashboards (Admin, Teacher, etc.)
│   │   │   ├── documents/      # Vault and certificate downloads
│   │   │   ├── exams/          # Examinations & report cards
│   │   │   ├── faculty/        # Teacher allocations & staff roster
│   │   │   ├── finance/        # Accountant portal & fee management
│   │   │   ├── hostel/         # Warden portal, room inventory, mess
│   │   │   ├── library/        # Librarian circulation & catalog
│   │   │   ├── students/       # Student directory & profile
│   │   │   └── transport/      # Fleet tracking & bus routes
│   │   ├── services/           # Axios API service instance
│   │   ├── types/              # TypeScript interfaces and enum models
│   │   └── utils/              # PDF generation (receiptPdf.ts)
│   ├── package.json
│   └── vite.config.ts          # Vite configuration with IPv4 proxy
├── server/                     # Backend Node.js + Express API
│   ├── src/
│   │   ├── config/             # MongoDB connection (db.js)
│   │   ├── controllers/        # Domain controllers (Auth, Student, Finance...)
│   │   ├── middleware/         # Auth, RBAC, and error handlers
│   │   ├── models/             # 25+ Mongoose database schemas
│   │   ├── routes/             # Express API route endpoints
│   │   ├── utils/              # Seeding script and database health checks
│   │   └── server.js           # Server entry point
│   └── package.json
├── .gitignore
└── README.md
```

---

## ⚡ Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v18.0.0 or higher
- [npm](https://www.npmjs.com/) v9.0.0 or higher
- A [MongoDB Atlas](https://www.mongodb.com/atlas) database connection URI

---

### Backend Setup

1. **Navigate to the server directory**:
   ```bash
   cd server
   ```

2. **Install backend dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   Create a `.env` file in the `server` directory with your database and authentication configuration:
   ```env
   PORT=5000
   NODE_ENV=development
   MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/school_college_sms?retryWrites=true&w=majority
   JWT_ACCESS_SECRET=your_jwt_access_secret_key_here
   JWT_REFRESH_SECRET=your_jwt_refresh_secret_key_here
   CLIENT_URL=http://localhost:5173
   ```

4. **Seed the database (Optional)**:
   ```bash
   node src/utils/seed.js
   ```

5. **Start the API server**:
   ```bash
   npm run dev
   # or
   node src/server.js
   ```
   The backend server will start on `http://127.0.0.1:5000`.

---

### Frontend Setup

1. **Navigate to the client directory**:
   ```bash
   cd ../client
   ```

2. **Install frontend dependencies**:
   ```bash
   npm install
   ```

3. **Start the Vite development server**:
   ```bash
   npm run dev
   ```
   The frontend will be available at `http://localhost:5173`.

4. **Build for production**:
   ```bash
   npm run build
   ```

---

### Mobile App Setup (`mobile/` — React Native + Expo)

1. **Navigate to the mobile directory**:
   ```bash
   cd ../mobile
   ```

2. **Install mobile dependencies**:
   ```bash
   npm install
   ```

3. **Configure API URL (Optional)**:
   Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` (for Android emulator use `http://10.0.2.2:5000/api/v1`; for physical devices use your LAN IP or live Render URL; you can also configure the API URL directly on the mobile login screen).

4. **Start Expo**:
   ```bash
   npm start
   # or from repo root:
   npm run mobile
   ```
   Scan the QR code with **Expo Go** or press `a` / `i` for Android Emulator / iOS Simulator.

---

## 👥 Default Demonstration Accounts

You can test any role immediately by logging in with the default credentials below (password: `Password@123`):

| Role | Email | Password | Access Highlights |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `superadmin@eduos.com` | `Password@123` | System oversight, multi-institution control |
| **Institution Admin** | `admin@apexacademy.edu` | `Password@123` | Complete 16-module admin portal |
| **Principal** | `principal@apexacademy.edu` | `Password@123` | Academic approvals & institutional reports |
| **Teacher** | `sunita.rao@apexacademy.edu` | `Password@123` | Lecture schedule, attendance, assignments |
| **Student (Day Scholar)** | `aarav.sharma@apexacademy.edu` | `Password@123` | Bus Route 4 commute, coursework, receipts |
| **Student (Hostel)** | `rohan.gupta@apexacademy.edu` | `Password@123` | Tagore Hostel Room 204, mess, gate pass |
| **Parent** | `rajesh.sharma@apexacademy.edu` | `Password@123` | Child progress, teacher chat, bus tracking |
| **Accountant** | `finance@apexacademy.edu` | `Password@123` | Fee collections, PDF receipts, ledgers |
| **Librarian** | `library@apexacademy.edu` | `Password@123` | Circulation desk, book loans, fines |
| **Hostel Warden** | `warden@apexacademy.edu` | `Password@123` | Room beds, curfew attendance, gate passes |

---

## 📡 REST API Reference

| Endpoint | Method | Role Access | Description |
| :--- | :--- | :--- | :--- |
| `/api/v1/auth/login` | POST | Public | Authenticate user & issue JWT tokens |
| `/api/v1/auth/register` | POST | Public | Register new institutional account |
| `/api/v1/principal/dashboard` | GET | Principal / Super Admin | Aggregate live institutional KPIs, approvals, attendance & MIS summary |
| `/api/v1/students` | GET, POST | Admin / Teacher | List or register students |
| `/api/v1/students/me` | GET, PUT | Student / Parent | Fetch or update student profile |
| `/api/v1/teachers` | GET, POST | Admin | Manage faculty roster |
| `/api/v1/allocations` | GET, POST | Admin / Teacher | Class & subject assignments |
| `/api/v1/timetable` | GET | Authenticated | Fetch class/teacher timetable slots |
| `/api/v1/timetable` | POST, DELETE | Admin | Create or delete timetable periods |
| `/api/v1/attendance` | GET, POST | Teacher / Admin | Mark & view attendance records |
| `/api/v1/assignments` | GET, POST | Teacher / Student | Post coursework & submissions |
| `/api/v1/finance/invoices` | GET, POST | Accountant / Student | Fee invoices & payments |
| `/api/v1/finance/receipts` | GET | Accountant / Admin | Searchable fee receipt repository |
| `/api/v1/library/books` | GET, POST | Librarian / Admin | Book catalog & circulation |
| `/api/v1/hostel/rooms` | GET, POST | Warden / Admin | Room inventory & occupancy |
| `/api/v1/hostel/outpass` | GET, POST | Warden / Student | Student gate pass authorizations |
| `/api/v1/notices` | GET, POST | Admin / All | Public circulars & announcements |
| `/api/v1/communication/messages` | GET, POST | Parent / Teacher | Consultative messaging desk |

---

## 👨‍💻 Developer & Maintainer

- **Developer:** **Shaik Meharaj**
- **Platform:** **Edu Sync AI** — Enterprise School & College Management System
- **GitHub Repository:** [shaikmeharaj1507-commits/sms](https://github.com/shaikmeharaj1507-commits/sms)

---

## 📄 Contributing & License

Contributions, bug reports, and feature requests are welcome!
1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'feat: Add AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

This project is licensed under the **MIT License**.
