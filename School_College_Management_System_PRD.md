# School & College Management System — Product Requirements Document (PRD)

**Project Type:** Full-stack Web Application / SaaS-style Education Management Platform  
**Primary Stack:** MERN — MongoDB, Express.js, React.js, Node.js  
**Design Direction:** Modern Light Theme, Green + Blue visual system, pill-shaped controls, elevated/3D-rendered cards, rich motion and micro-interactions  
**Development Environment:** Antigravity  
**Document Version:** 1.0  
**Status:** Product definition / implementation blueprint

---

## 1. Executive Summary

The School & College Management System is a professional, scalable education-management platform designed to centralize academic, administrative, financial, communication, student, faculty, examination, attendance, library, transport, hostel, and reporting workflows in one web application.

The product should feel like a modern SaaS platform rather than a traditional institutional CRUD application.

The system will use:

- **MongoDB** for persistent data
- **Express.js** for backend APIs
- **React.js** for the web frontend
- **Node.js** for server-side runtime
- **JWT + refresh-token based authentication** for secure sessions
- **Cloud/object storage** for documents and media
- **REST APIs** for frontend/backend communication
- **Role-Based Access Control (RBAC)** for permissions
- **Git/GitHub** for source control
- **Antigravity** as the AI-assisted development environment

The product will support both school and college workflows through a configurable institution model rather than maintaining two unrelated applications.

---

# 2. Product Vision

Create a unified education operating system where:

> Students, parents, faculty, administrators, accountants, librarians, transport teams, hostel teams, and management can perform their daily institutional activities from one secure, responsive, intelligent platform.

The application should be:

- Professional
- Fast
- Responsive
- Accessible
- Secure
- Modular
- Scalable
- Data-driven
- Easy to navigate
- Visually distinctive
- Maintainable by developers
- Suitable for future SaaS deployment

---

# 3. Product Goals

## Primary Goals

1. Digitize institutional operations.
2. Reduce manual administrative work.
3. Provide role-specific dashboards.
4. Centralize student and faculty information.
5. Automate attendance and academic workflows.
6. Manage fees and payments.
7. Manage examinations and results.
8. Improve parent/student communication.
9. Provide actionable analytics.
10. Maintain auditability and security.
11. Support multiple departments and academic structures.
12. Create a foundation that can scale into a multi-institution SaaS.

## Non-Goals for Initial Release

The first release should not attempt to build every advanced feature simultaneously.

Do not initially implement:

- Complex AI tutoring
- Fully autonomous decision-making
- Advanced biometric hardware integration
- Real-time GPS hardware infrastructure
- Complete accounting ERP functionality
- Unverified third-party payment integrations
- Overly complex microservices

These can become future modules.

---

# 4. Target Users

## 4.1 Super Admin

Controls platform-level configuration and institutions.

Capabilities:

- Institution management
- Subscription/tenant management
- Platform analytics
- User administration
- System configuration
- Audit monitoring

## 4.2 Institution Admin / Principal

Controls the institution.

Capabilities:

- Students
- Faculty
- Departments
- Classes
- Courses
- Attendance
- Exams
- Fees
- Reports
- Notices
- Settings

## 4.3 Teacher / Faculty

Capabilities:

- Assigned classes
- Attendance
- Assignments
- Exams
- Marks
- Student performance
- Timetable
- Announcements

## 4.4 Student

Capabilities:

- Dashboard
- Attendance
- Timetable
- Assignments
- Exams
- Results
- Fees
- Notices
- Documents
- Profile

## 4.5 Parent / Guardian

Capabilities:

- Child profiles
- Attendance
- Academic progress
- Fees
- Notices
- Teacher communication
- Transport information

## 4.6 Accountant

Capabilities:

- Fee structures
- Invoices
- Payments
- Receipts
- Discounts
- Dues
- Financial reports

## 4.7 Librarian

Capabilities:

- Books
- Members
- Issue/return
- Reservations
- Fines
- Inventory

## 4.8 Transport Manager

Capabilities:

- Vehicles
- Routes
- Drivers
- Students
- Stops
- Transport assignments

## 4.9 Hostel/Warden

Primarily for college/institution configurations.

Capabilities:

- Hostels
- Rooms
- Beds
- Allocations
- Visitors
- Complaints
- Hostel fees

---

# 5. Product Architecture

```text
                    USER
                     |
              React Web Client
                     |
          API / Authentication Layer
                     |
                 Express.js
                     |
                  Node.js
                     |
       +-------------+-------------+
       |             |             |
   MongoDB       File Storage   External APIs
       |
   Application Data
```

Frontend:

- React
- React Router
- TypeScript
- Tailwind CSS
- Component system
- Motion/animation library
- Charting library
- Form validation
- API client

Backend:

- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT
- RBAC
- Validation
- Logging
- Error handling
- API documentation

---

# 6. UI/UX Design System

## 6.1 Visual Direction

The application must use a **premium light SaaS interface**.

Primary visual language:

- Light backgrounds
- Green + blue brand combination
- White surfaces
- Soft gradients
- Subtle glass effects where appropriate
- Pill-shaped controls
- Rounded containers
- Elevated cards
- 3D-inspired cards
- Depth through shadows and gradients
- Smooth transitions
- Modern typography
- High-quality data visualization

The interface must not look like a generic admin template.

---

## 6.2 Color System

Suggested foundation:

### Primary Green
- Deep Green: `#166534`
- Brand Green: `#22C55E`
- Soft Green: `#DCFCE7`

### Primary Blue
- Deep Blue: `#1D4ED8`
- Brand Blue: `#3B82F6`
- Soft Blue: `#DBEAFE`

### Neutral
- Background: `#F7FAF8`
- Surface: `#FFFFFF`
- Text Primary: `#172033`
- Text Secondary: `#64748B`
- Border: `#E2E8F0`

### Accent

Use restrained accent colors for:

- Warning
- Error
- Success
- Information
- Pending states

The exact palette can be refined during the Figma design phase.

---

# 7. Component Design

All UI components must be reusable.

Required component families:

- Buttons
- Pill buttons
- Icon buttons
- Inputs
- Search fields
- Selects
- Multi-selects
- Date pickers
- Time pickers
- Cards
- 3D/elevated cards
- Stat cards
- Tables
- Data grids
- Tabs
- Badges
- Avatars
- Dropdowns
- Modals
- Drawers
- Tooltips
- Toasts
- Alerts
- Empty states
- Loading skeletons
- Progress indicators
- Charts
- Timelines
- Stepper components
- Breadcrumbs
- Pagination
- File upload
- Command/search palette

---

# 8. Animation & Interaction System

The design should use rich animation, but animation must serve usability.

## Required Motion

- Page transitions
- Sidebar transitions
- Card entrance animations
- Hover elevation
- Button micro-interactions
- Modal transitions
- Dropdown animations
- Chart entrance animations
- Skeleton loading
- Progress animations
- Number/count animations
- Toast animations
- Table row transitions
- Drag-and-drop feedback

## 3D Card Direction

3D effects can include:

- Layered shadows
- Perspective hover
- Soft depth
- Gradient surfaces
- Floating elements
- Subtle parallax

Avoid excessive motion that makes dashboards difficult to use.

Provide support for reduced-motion preferences.

---

# 9. Responsive Design

The application must work across:

- Desktop
- Laptop
- Tablet
- Mobile browser

Breakpoints and layouts should be designed intentionally rather than simply shrinking desktop screens.

Important mobile behaviors:

- Collapsible navigation
- Bottom actions where appropriate
- Responsive tables
- Horizontal table scrolling when necessary
- Touch-friendly controls
- Mobile-friendly forms
- Bottom sheets
- Responsive cards

---

# 10. Main Application Modules

## Module 1 — Authentication

Features:

- Login
- Logout
- Forgot password
- Reset password
- Email verification
- Session management
- Refresh tokens
- Role-based routing
- Account lock/rate limiting
- Secure password storage

---

# Module 2 — Dashboard

Each role receives a different dashboard.

### Admin Dashboard

Show:

- Total students
- Faculty
- Attendance
- Fees
- Pending tasks
- Upcoming exams
- Recent admissions
- Notices
- Academic analytics
- Activity feed

### Teacher Dashboard

Show:

- Today's classes
- Attendance tasks
- Assignments
- Upcoming exams
- Pending evaluations
- Student alerts

### Student Dashboard

Show:

- Today's timetable
- Attendance
- Assignments
- Upcoming exams
- Recent results
- Fee status
- Notices

### Parent Dashboard

Show:

- Child attendance
- Academic performance
- Fee status
- Notices
- Upcoming activities

---

# Module 3 — Student Management

Features:

- Student registration
- Student ID
- Profile
- Personal details
- Guardian details
- Contact information
- Academic information
- Documents
- Class assignment
- Section assignment
- Status
- Search
- Filters
- Bulk import
- Bulk export

Student profile sections:

- Overview
- Attendance
- Academics
- Fees
- Assignments
- Documents
- Activity history

---

# Module 4 — Faculty Management

Features:

- Faculty profiles
- Departments
- Subjects
- Qualifications
- Experience
- Assigned classes
- Timetable
- Attendance
- Leave
- Performance records
- Documents

---

# Module 5 — Academic Structure

The system should support both school and college structures.

School:

```text
Academic Year
  -> Grade
      -> Section
          -> Subjects
```

College:

```text
Academic Year
  -> Program
      -> Department
          -> Semester
              -> Course
                  -> Section
```

Configurable structures should avoid hardcoding school-only assumptions.

---

# Module 6 — Attendance

Features:

- Daily attendance
- Subject attendance
- Class attendance
- Student attendance
- Faculty attendance
- Attendance history
- Leave management
- Attendance reports
- Attendance percentage
- Alerts for low attendance

Future options:

- QR attendance
- Biometric integration
- Device integration

---

# Module 7 — Timetable

Features:

- Class timetable
- Faculty timetable
- Room allocation
- Subject schedule
- Period management
- Conflict detection
- Weekly view
- Daily view

Visual timetable should use a calendar/grid interface.

---

# Module 8 — Assignments

Features:

- Create assignment
- Attach files
- Set deadline
- Assign class/section
- Student submission
- Teacher evaluation
- Grades
- Feedback
- Submission status

---

# Module 9 — Examinations

Features:

- Exam creation
- Exam types
- Subjects
- Exam schedules
- Room allocation
- Marks entry
- Grade calculation
- Result publishing
- Report cards
- Performance analytics

---

# Module 10 — Fees & Finance

Features:

- Fee categories
- Fee structures
- Student fee assignment
- Discounts
- Scholarships
- Invoices
- Payments
- Receipts
- Pending fees
- Payment history
- Financial reports

Future:

- Online payment gateway
- Automated payment reminders
- Reconciliation

---

# Module 11 — Library

Features:

- Book catalog
- Categories
- Authors
- Publishers
- ISBN
- Copies
- Issue
- Return
- Renewal
- Reservations
- Fines
- Inventory

---

# Module 12 — Communication

Features:

- Announcements
- Notifications
- Internal messages
- Teacher-parent communication
- Student communication
- Targeted announcements
- Scheduled announcements

Channels can later include:

- Email
- Push notifications
- SMS/WhatsApp through approved integrations

---

# Module 13 — Documents

Features:

- Student documents
- Faculty documents
- Certificates
- ID documents
- Assignment files
- Report cards
- Fee receipts
- Institutional documents

Requirements:

- File type validation
- Size limits
- Access control
- Secure URLs
- Audit history

---

# Module 14 — Transport

Features:

- Vehicle management
- Driver management
- Routes
- Stops
- Student allocation
- Transport fees
- Route assignments

Future:

- GPS tracking
- Live bus location
- Parent alerts

---

# Module 15 — Hostel

For college configurations.

Features:

- Hostel buildings
- Rooms
- Beds
- Student allocation
- Vacancies
- Hostel fees
- Complaints
- Visitor records
- Warden management

---

# Module 16 — Admissions

Features:

- Admission application
- Application form
- Document upload
- Application status
- Verification
- Approval
- Student creation
- Admission analytics

---

# Module 17 — Leave Management

Features:

- Student leave
- Faculty leave
- Leave requests
- Approval workflow
- Leave balances
- Leave history

---

# Module 18 — Reports & Analytics

Reports:

- Student report
- Attendance report
- Academic report
- Exam report
- Fee report
- Faculty report
- Library report
- Transport report
- Hostel report
- Admissions report

Analytics:

- Trend charts
- Class comparisons
- Attendance trends
- Academic performance
- Fee collection
- Enrollment trends

Reports should support:

- Filters
- Date ranges
- Export
- PDF
- CSV/Excel-compatible export

---

# Module 19 — User & Role Management

Features:

- Users
- Roles
- Permissions
- Role assignment
- Account status
- Session management

RBAC example:

```text
SUPER_ADMIN
INSTITUTION_ADMIN
PRINCIPAL
TEACHER
STUDENT
PARENT
ACCOUNTANT
LIBRARIAN
TRANSPORT_MANAGER
WARDEN
```

Permissions should be granular.

Example:

```text
students.view
students.create
students.update
students.delete
attendance.view
attendance.create
attendance.update
fees.view
fees.create
fees.refund
reports.export
```

---

# Module 20 — Audit Logs

Track sensitive operations:

- Login
- Logout
- Student creation
- Student update
- Fee changes
- Mark changes
- Permission changes
- Account changes
- Document access
- Data exports

Each event should capture:

- Actor
- Action
- Resource
- Timestamp
- IP/device metadata where legally and technically appropriate
- Before/after values where appropriate

---

# 11. Database Design

MongoDB collections should be modular.

Core collections:

```text
users
roles
permissions
institutions
academicYears
departments
programs
classes
sections
subjects
courses
students
parents
teachers
staff
attendance
leaveRequests
timetables
assignments
submissions
exams
examSchedules
marks
grades
feeStructures
studentFees
payments
invoices
books
libraryTransactions
announcements
notifications
messages
documents
vehicles
routes
hostels
rooms
admissions
auditLogs
settings
```

Use references between entities carefully.

Indexes should be created for frequently queried fields such as:

- student ID
- email
- institution ID
- class ID
- section ID
- teacher ID
- academic year
- attendance date
- payment date

---

# 12. Backend Requirements

Express API should use a layered architecture:

```text
Routes
  ↓
Controllers
  ↓
Services
  ↓
Repositories / Models
  ↓
MongoDB
```

Additional layers:

- Middleware
- Authentication
- Authorization
- Validation
- Error handling
- Logging

API conventions:

- RESTful routes
- Consistent HTTP status codes
- Pagination
- Filtering
- Sorting
- Search
- Validation
- Standard error responses

Example:

```text
GET    /api/students
POST   /api/students
GET    /api/students/:id
PATCH  /api/students/:id
DELETE /api/students/:id
```

---

# 13. Security Requirements

Security is a first-class requirement.

Implement:

- Password hashing
- JWT authentication
- Refresh token rotation
- RBAC
- Input validation
- Sanitization
- Rate limiting
- CORS configuration
- Secure HTTP headers
- Secure cookies where applicable
- File upload validation
- API authorization
- MongoDB query safety
- Audit logging
- Session invalidation
- Sensitive data protection
- Environment variable management

Never expose:

- Database credentials
- JWT secrets
- API secrets
- Private storage keys

Do not place secrets in frontend code.

---

# 14. Accessibility

The UI should target modern accessibility practices.

Requirements:

- Keyboard navigation
- Focus states
- Semantic HTML
- Accessible labels
- Sufficient contrast
- Screen-reader-friendly controls
- Reduced-motion support
- Error messages understandable without color alone

---

# 15. Performance Requirements

Despite rich animations, the application must remain responsive.

Requirements:

- Lazy-load heavy modules
- Code splitting
- Optimized images
- Pagination for large datasets
- Debounced search
- Cached frequently used data
- Efficient database queries
- Avoid unnecessary re-renders
- Skeleton loading
- Optimized charts
- Virtualized large lists where required

Animation should never block core functionality.

---

# 16. Notifications

Notification architecture should support:

```text
Application Event
      ↓
Notification Service
      ↓
In-App Notification
      ↓
Optional Email / Push / SMS
```

Examples:

- Low attendance
- New assignment
- Fee due
- Exam schedule
- Result published
- Announcement
- Leave approval

---

# 17. Search

Global search should eventually support:

- Students
- Teachers
- Classes
- Courses
- Books
- Invoices
- Announcements

A command-palette style interface can provide a professional experience.

Example:

```text
Search anything...

> Student: Rahul
> Class: CSE-A
> Invoice: INV-1042
> Assignment: Mathematics
```

---

# 18. Error & Empty States

Every module must have designed states for:

- Loading
- Empty data
- Network failure
- Permission denied
- Invalid form
- Server error
- Not found
- Successful action

Never leave users staring at blank screens.

---

# 19. Mobile & PWA Direction

The initial product is web-first.

A future Progressive Web App can provide:

- Installable experience
- Offline caching for selected data
- Push notifications
- Mobile shortcuts

---

# 20. Future Intelligence Layer

AI should be treated as an optional later layer, not a dependency for core operations.

Potential future features:

- Academic performance insights
- Attendance risk alerts
- Natural-language report generation
- Smart timetable suggestions
- FAQ assistant
- Document classification
- Administrative analytics

AI must not autonomously make high-impact decisions about students.

---

# 21. Development Phases

A complete project should be divided into **18 major phases**.

## Phase 1 — Product Foundation

- Finalize requirements
- Define user roles
- Define institution model
- Define terminology
- Define navigation
- Establish coding conventions

## Phase 2 — UX Research & Information Architecture

- User journeys
- Sitemap
- Navigation hierarchy
- Role-based workflows
- Data relationships

## Phase 3 — Figma Design System

Create:

- Color system
- Typography
- Spacing
- Buttons
- Pill controls
- Cards
- 3D cards
- Tables
- Forms
- Modals
- Navigation
- Charts
- Empty states
- Loading states
- Responsive rules

## Phase 4 — Complete UI/UX

Design major screens for:

- Authentication
- Admin
- Students
- Teachers
- Academics
- Attendance
- Exams
- Fees
- Library
- Communication
- Reports
- Settings
- Transport
- Hostel
- Admissions

## Phase 5 — React Frontend Foundation

- React setup
- TypeScript
- Routing
- Layout
- Component system
- Theme
- Animation system
- Responsive architecture

## Phase 6 — Node/Express Backend Foundation

- Express setup
- API structure
- Environment configuration
- Error handling
- Logging
- Validation
- Security middleware

## Phase 7 — MongoDB Architecture

- MongoDB connection
- Mongoose schemas
- Relationships
- Indexes
- Seed data
- Migration strategy

## Phase 8 — Authentication & RBAC

- Registration
- Login
- JWT
- Refresh tokens
- Password reset
- Role management
- Permissions
- Protected routes

## Phase 9 — Institution & Academic Setup

- Institution
- Academic year
- Departments
- Classes
- Sections
- Subjects
- Programs
- Courses

## Phase 10 — Student & Faculty Management

- Student CRUD
- Faculty CRUD
- Profiles
- Documents
- Search
- Filters
- Import/export

## Phase 11 — Attendance & Timetable

- Attendance
- Leave
- Timetable
- Conflict detection
- Analytics

## Phase 12 — Assignments & Academics

- Assignments
- Submissions
- Exams
- Marks
- Grades
- Results

## Phase 13 — Fees & Finance

- Fee structures
- Student fees
- Invoices
- Payments
- Receipts
- Reports

## Phase 14 — Library, Transport & Hostel

Build each module independently with its own:

- UI
- API
- Database models
- Permissions
- Reports

## Phase 15 — Communication & Notifications

- Announcements
- Messages
- In-app notifications
- Email integration architecture

## Phase 16 — Reports & Analytics

- Dashboard analytics
- Reports
- Export
- Charts
- PDF generation

## Phase 17 — Security, Testing & Optimization

- Security testing
- API testing
- UI testing
- Role testing
- Performance testing
- Accessibility testing
- Animation optimization
- Database optimization

## Phase 18 — Deployment & Production Readiness

- Production environment
- Database deployment
- Frontend deployment
- Backend deployment
- Domain
- HTTPS
- Monitoring
- Backups
- Logging
- Documentation

---

# 22. Antigravity Development Rules

Because Antigravity is being used for development, prompts should be treated as controlled implementation instructions rather than asking the AI to generate the entire application at once.

## Rule 1

Never generate the entire application in one prompt.

## Rule 2

Complete one phase before starting the next.

## Rule 3

Before modifying existing code, inspect the existing architecture.

## Rule 4

Do not overwrite working modules unnecessarily.

## Rule 5

Maintain a clear folder structure.

## Rule 6

Reuse components instead of generating duplicate UI.

## Rule 7

Do not create fake backend functionality and present it as completed.

## Rule 8

Do not hardcode production secrets.

## Rule 9

Every feature should have:

```text
UI
API
Database
Validation
Authorization
Error handling
Loading state
Empty state
Success state
```

## Rule 10

After every significant module:

```text
Implement
→ Test
→ Fix
→ Refactor
→ Commit
→ Continue
```

---

# 23. Recommended React Structure

```text
src/
├── app/
├── components/
│   ├── ui/
│   ├── layout/
│   ├── dashboard/
│   ├── students/
│   ├── attendance/
│   ├── academics/
│   └── finance/
├── pages/
├── features/
├── hooks/
├── services/
├── api/
├── utils/
├── types/
├── constants/
├── assets/
└── styles/
```

---

# 24. Recommended Backend Structure

```text
server/
├── config/
├── controllers/
├── models/
├── routes/
├── services/
├── middleware/
├── validators/
├── utils/
├── jobs/
├── logs/
├── tests/
└── server.js
```

---

# 25. Environment Configuration

Frontend:

```text
VITE_API_BASE_URL
```

Backend:

```text
PORT
MONGODB_URI
JWT_ACCESS_SECRET
JWT_REFRESH_SECRET
CLIENT_URL
STORAGE_PROVIDER
STORAGE_KEY
STORAGE_SECRET
```

All secrets must remain outside source control.

---

# 26. Testing Strategy

## Frontend

Test:

- Components
- Forms
- Navigation
- Role-based rendering
- Responsive behavior

## Backend

Test:

- Authentication
- Authorization
- CRUD APIs
- Validation
- Error handling
- Database operations

## Integration

Test complete workflows:

```text
Admin creates student
        ↓
Student receives account
        ↓
Student assigned to class
        ↓
Teacher marks attendance
        ↓
Student sees attendance
        ↓
Admin sees analytics
```

---

# 27. Definition of Done

A feature is not complete merely because the screen exists.

A module is complete when:

- UI is implemented
- Responsive design works
- API is implemented
- Database model exists
- Validation exists
- Authentication is enforced
- Authorization is enforced
- Loading state exists
- Empty state exists
- Error state exists
- Success state exists
- Tests are performed
- No critical console errors remain
- No secrets are exposed
- Documentation is updated

---

# 28. MVP Scope

For the first functional version, build:

1. Authentication
2. Role management
3. Admin dashboard
4. Student management
5. Faculty management
6. Classes/subjects
7. Attendance
8. Timetable
9. Assignments
10. Exams/marks
11. Fees
12. Announcements
13. Notifications
14. Reports
15. Settings
16. Audit logs

After this works reliably, add:

- Library
- Transport
- Hostel
- Admissions
- Advanced analytics
- Integrations
- AI features

---

# 29. Quality Bar

The final application should resemble a modern commercial SaaS product.

It should avoid:

- Generic Bootstrap-looking dashboards
- Random gradients
- Excessive neon colors
- Unnecessary icons
- Huge text
- Poor spacing
- Inconsistent buttons
- Unstructured tables
- Fake analytics
- Placeholder content in production screens
- Excessive animation that harms usability
- Duplicate components
- Monolithic code
- Hardcoded data

It should emphasize:

- Clear hierarchy
- Consistent spacing
- Premium light UI
- Green/blue identity
- Meaningful motion
- High-quality forms
- Data clarity
- Responsive behavior
- Strong accessibility
- Security
- Maintainability

---

# 30. Final Product Experience

The final flow should feel like:

```text
LOGIN
  ↓
ROLE-BASED DASHBOARD
  ↓
GLOBAL SEARCH
  ↓
MODULE NAVIGATION
  ↓
DATA + ACTIONS
  ↓
ANALYTICS
  ↓
REPORTS
```

Every major interaction should have:

```text
User Action
    ↓
Validation
    ↓
API Request
    ↓
Authorization
    ↓
Database Operation
    ↓
Response
    ↓
UI Update
    ↓
Notification / Audit Log
```

---

# 31. Project Success Criteria

The project is successful when:

- A school or college can configure its academic structure.
- Administrators can manage students and faculty.
- Teachers can manage academic workflows.
- Students and parents can view relevant information.
- Attendance can be recorded and analyzed.
- Exams and results can be managed.
- Fees can be tracked.
- Communication can be centralized.
- Reports can be generated.
- Permissions prevent unauthorized access.
- Important actions are auditable.
- The UI remains responsive despite rich animation.
- The codebase is modular enough for future development.
- The system can evolve toward multi-institution SaaS architecture.

---

# 32. Implementation Principle

This project should be developed as a **real software product**, not as a collection of disconnected demo pages.

The development sequence should always follow:

**Plan → Design → Model → Implement → Connect → Test → Secure → Optimize → Document**

The visual design can be ambitious, including 3D-inspired cards, rich animations, gradients, pill controls, micro-interactions and polished dashboards, while the underlying architecture remains simple, predictable and maintainable.

**Final technology direction:**

> **Figma → React + TypeScript + Tailwind CSS → Node.js + Express.js → MongoDB/Mongoose → REST APIs → Git/GitHub → Deployment**

This PRD is the master product specification. Individual Antigravity prompts should be generated from each phase only after the previous phase has been verified.
