import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/layout/Layout';
import { FeatureGate } from './components/ui/FeatureGate';

// Module 1: Auth Views
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { DemoRequestPage } from './pages/auth/DemoRequestPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { LandingShowcasePage } from './pages/landing/LandingShowcasePage';
import { ProfilePage } from './pages/profile/ProfilePage';
import { SopPage } from './pages/sop/SopPage';

// Module 2: Dashboard Views (All 9 Roles)
import { SuperAdminDashboard } from './pages/dashboard/SuperAdminDashboard';
import { AdminDashboard } from './pages/dashboard/AdminDashboard';
import { PrincipalDashboard } from './pages/dashboard/PrincipalDashboard';
import { TeacherDashboard } from './pages/dashboard/TeacherDashboard';
import { StudentDashboard } from './pages/dashboard/StudentDashboard';
import { ParentDashboard } from './pages/dashboard/ParentDashboard';
import { AccountantDashboard } from './pages/dashboard/AccountantDashboard';
import { LibrarianDashboard } from './pages/dashboard/LibrarianDashboard';
import { HostelDashboard } from './pages/dashboard/HostelDashboard';
import { TransportManagerDashboard } from './pages/dashboard/TransportManagerDashboard';
import { ExamControllerDashboard } from './pages/dashboard/ExamControllerDashboard';
import { ReceptionistDashboard } from './pages/dashboard/ReceptionistDashboard';
import { NurseDashboard } from './pages/dashboard/NurseDashboard';
import { SecurityDashboard } from './pages/dashboard/SecurityDashboard';

// Module 3: Student & Faculty Views
import { StudentListPage } from './pages/students/StudentListPage';
import { StudentRegisterPage } from './pages/students/StudentRegisterPage';
import { StudentProfilePage } from './pages/students/StudentProfilePage';
import { FacultyListPage } from './pages/faculty/FacultyListPage';
import { FacultyRegisterPage } from './pages/faculty/FacultyRegisterPage';
import { TeacherAllocationPage } from './pages/faculty/TeacherAllocationPage';

// Module 4: Academics Views
import { ClassListPage } from './pages/academics/ClassListPage';
import { SubjectListPage } from './pages/academics/SubjectListPage';
import { DepartmentListPage } from './pages/academics/DepartmentListPage';

// Module 5: Attendance & Timetable Views
import { MarkAttendancePage } from './pages/attendance/MarkAttendancePage';
import { AttendanceReportPage } from './pages/attendance/AttendanceReportPage';
import { TimetablePage } from './pages/timetable/TimetablePage';
import { TimetableSchedulePage } from './pages/timetable/TimetableSchedulePage';

// Module 6: Assignments & Examinations Views
import { AssignmentListPage } from './pages/assignments/AssignmentListPage';
import { AssignmentDetailPage } from './pages/assignments/AssignmentDetailPage';
import { ExamListPage } from './pages/exams/ExamListPage';
import { ExamResultsPage } from './pages/exams/ExamResultsPage';
import { ExamControllerClassesPage } from './pages/exams/ExamControllerClassesPage';

// Module 7: Finance & Fees Views
import { FeeInvoicesPage } from './pages/finance/FeeInvoicesPage';
import { FeeStructurePage } from './pages/finance/FeeStructurePage';
import { ExpensesPage } from './pages/finance/ExpensesPage';
import { StudentFeeManagementPage } from './pages/finance/StudentFeeManagementPage';
import { FeeCollectionPage } from './pages/finance/FeeCollectionPage';
import { FeeReceiptsPage } from './pages/finance/FeeReceiptsPage';
import { PendingFeesPage } from './pages/finance/PendingFeesPage';
import { DiscountsScholarshipsPage } from './pages/finance/DiscountsScholarshipsPage';
import { RefundManagementPage } from './pages/finance/RefundManagementPage';
import { FinancialReportsPage } from './pages/finance/FinancialReportsPage';
import { TransactionsAuditPage } from './pages/finance/TransactionsAuditPage';
import { FinanceNotificationsPage } from './pages/finance/FinanceNotificationsPage';

// Module 8: Library Views
import { LibraryPage } from './pages/library/LibraryPage';
import { LibraryCirculationPage } from './pages/library/LibraryCirculationPage';

// Module 9: Transport & Hostel Views
import { TransportPage } from './pages/transport/TransportPage';
import { HostelPage } from './pages/hostel/HostelPage';
import { HostelAllocationPage } from './pages/hostel/HostelAllocationPage';
import { HostelStudentsPage } from './pages/hostel/HostelStudentsPage';
import { HostelRoomsPage } from './pages/hostel/HostelRoomsPage';
import { HostelAttendancePage } from './pages/hostel/HostelAttendancePage';
import { HostelOutpassPage } from './pages/hostel/HostelOutpassPage';
import { HostelComplaintsPage } from './pages/hostel/HostelComplaintsPage';
import { HostelVisitorsPage } from './pages/hostel/HostelVisitorsPage';
import { HostelMessPage } from './pages/hostel/HostelMessPage';
import { HostelAnnouncementsPage } from './pages/hostel/HostelAnnouncementsPage';
import { HostelReportsPage } from './pages/hostel/HostelReportsPage';

// Module 10: Communication, Admissions, Leaves Views
import { NoticeBoardPage } from './pages/communication/NoticeBoardPage';
import { MessagesPage } from './pages/communication/MessagesPage';
import { AdmissionsPage } from './pages/admissions/AdmissionsPage';
import { AdmissionsApplicationFormPage } from './pages/admissions/AdmissionsApplicationFormPage';
import { LeaveRequestsPage } from './pages/leave/LeaveRequestsPage';
import { ParentApprovalsPage } from './pages/approvals/ParentApprovalsPage';

// Module 11: Documents, Analytics & Operations Views
import { DocumentsPage } from './pages/documents/DocumentsPage';
import { ReportsAnalyticsPage } from './pages/reports/ReportsAnalyticsPage';
import { AuditLogsPage } from './pages/audit/AuditLogsPage';
import { SettingsPage } from './pages/settings/SettingsPage';

// Module 12: Dedicated Institution Admin Views
import { AcademicManagementPage } from './pages/admin/AcademicManagementPage';
import { AdminFinanceOverviewPage } from './pages/admin/AdminFinanceOverviewPage';
import { RoleUserManagementPage } from './pages/admin/RoleUserManagementPage';
import { AdminLibraryOverviewPage } from './pages/admin/AdminLibraryOverviewPage';
import { AdminHostelOverviewPage } from './pages/admin/AdminHostelOverviewPage';
import { EventsCalendarPage } from './pages/admin/EventsCalendarPage';
import { AdminComplaintsPage } from './pages/admin/AdminComplaintsPage';
import { InstitutionSettingsPage } from './pages/admin/InstitutionSettingsPage';
import { SuperAdminFinancePage } from './pages/superadmin/SuperAdminFinancePage';
import {
  SuperAdminStudentsPage,
  SuperAdminFacultyPage,
  SuperAdminClassesPage,
  SuperAdminAdmissionsPage,
} from './pages/superadmin/SuperAdminDirectoryPages';
import { SuperAdminCampusImagesPage } from './pages/superadmin/SuperAdminCampusImagesPage';
import { PlatformNoticeBoardPage } from './pages/superadmin/PlatformNoticeBoardPage';
import { PtmSchedulerPage } from './pages/operations/PtmSchedulerPage';
import { SmartIdPage } from './pages/operations/SmartIdPage';
import { SubstitutionDeskPage } from './pages/operations/SubstitutionDeskPage';
import { AssessmentsPlusPage } from './pages/academics/AssessmentsPlusPage';
import { ConductMeritPage } from './pages/academics/ConductMeritPage';
import { ProductDevicePreview } from './components/landing/ProductDevicePreview';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#F7FAF8] via-white to-[#DCFCE7] px-4 py-5">
        <div className="w-full max-w-xl text-center space-y-2">
          <div className="mx-auto grid h-9 w-9 place-items-center rounded-xl border-2 border-emerald-500 bg-white shadow-sm"><img src="/logo.png" alt="" className="h-6 w-6 object-contain" /></div>
          <p className="text-xs font-bold text-slate-600">Loading Edu Sync AI Platform...</p>
          <ProductDevicePreview compact />
          <div className="flex flex-col items-center gap-1">
            <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-400">Powered by</span>
            <img
              src="/superlink-watermark.png"
              alt="Superlink IT Services"
              className="h-12 w-12 rounded-full object-contain bg-white p-1 shadow-sm border border-slate-200/70"
            />
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const pathRoleRules: Array<[string, string[]]> = [
    ['/dashboard/super-admin', ['SUPER_ADMIN']],
    ['/super-admin', ['SUPER_ADMIN']],
    ['/dashboard/admin', ['INSTITUTION_ADMIN']],
    ['/dashboard/principal', ['PRINCIPAL']],
    ['/dashboard/teacher', ['TEACHER']],
    ['/dashboard/student', ['STUDENT']],
    ['/dashboard/parent', ['PARENT']],
    ['/dashboard/accountant', ['ACCOUNTANT']],
    ['/dashboard/librarian', ['LIBRARIAN']],
    ['/dashboard/hostel', ['WARDEN']],
    ['/dashboard/transport', ['TRANSPORT_MANAGER', 'INSTITUTION_ADMIN', 'PRINCIPAL']],
    ['/dashboard/exam-controller', ['EXAM_CONTROLLER', 'INSTITUTION_ADMIN', 'PRINCIPAL']],
    ['/exam-controller/classes', ['EXAM_CONTROLLER', 'INSTITUTION_ADMIN', 'PRINCIPAL']],
    ['/dashboard/reception', ['RECEPTIONIST', 'INSTITUTION_ADMIN', 'PRINCIPAL']],
    ['/dashboard/nurse', ['NURSE', 'INSTITUTION_ADMIN', 'PRINCIPAL']],
    ['/dashboard/security', ['SECURITY', 'INSTITUTION_ADMIN', 'PRINCIPAL']],
    ['/communication/platform-notices', ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL']],
    ['/approvals/parents', ['INSTITUTION_ADMIN', 'PRINCIPAL']],
    ['/leave/requests', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'WARDEN', 'SECURITY']],
    ['/attendance/report', ['STUDENT', 'PARENT', 'TEACHER', 'INSTITUTION_ADMIN', 'PRINCIPAL']],
    ['/attendance/reports', ['STUDENT', 'PARENT', 'TEACHER', 'INSTITUTION_ADMIN', 'PRINCIPAL']],
    ['/finance/invoices', ['STUDENT', 'PARENT', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ACCOUNTANT']],
    ['/library/books', ['STUDENT', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'LIBRARIAN']],
    ['/transport/routes', ['STUDENT', 'PARENT', 'INSTITUTION_ADMIN', 'PRINCIPAL']],
    ['/hostel/buildings', ['STUDENT', 'PARENT', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN']],
    ['/hostel/outpass', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN', 'SECURITY']],
    ['/admin', ['INSTITUTION_ADMIN', 'PRINCIPAL']],
    ['/audit-logs', ['INSTITUTION_ADMIN', 'PRINCIPAL']],
    ['/settings', ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL']],
    ['/reports', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'ACCOUNTANT']],
    ['/finance', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'ACCOUNTANT']],
    ['/students', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'ACCOUNTANT', 'LIBRARIAN', 'WARDEN']],
    ['/faculty', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER']],
    ['/academics', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER']],
    ['/attendance', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER']],
    ['/assignments', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT']],
    ['/exams', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT', 'EXAM_CONTROLLER']],
    ['/library', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'LIBRARIAN']],
    ['/transport', ['INSTITUTION_ADMIN', 'PRINCIPAL']],
    ['/hostel', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN']],
    ['/communication/messages', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT']],
    ['/communication/notices', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT', 'ACCOUNTANT', 'LIBRARIAN', 'WARDEN', 'SECURITY']],
    ['/events', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT']],
    ['/admissions/applications', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'RECEPTIONIST']],
    ['/documents', ['INSTITUTION_ADMIN', 'PRINCIPAL']],
    ['/ptm', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'RECEPTIONIST', 'PARENT']],
    ['/smart-id', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT', 'ACCOUNTANT', 'LIBRARIAN', 'WARDEN', 'SECURITY']],
    ['/substitutions', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT']],
    ['/assessments', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'EXAM_CONTROLLER', 'STUDENT', 'PARENT']],
    ['/conduct', ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'WARDEN', 'STUDENT', 'PARENT']],
  ];
  const pathRule = pathRoleRules.find(([prefix]) => location.pathname === prefix || location.pathname.startsWith(`${prefix}/`));
  if (pathRule && !pathRule[1].includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return (
    <Layout user={user} onLogout={logout}>
      <FeatureGate>{children}</FeatureGate>
    </Layout>
  );
};

export const AppContent: React.FC = () => {
  const { user } = useAuth();

  const getDefaultRedirect = () => {
    if (!user) return '/login';
    switch (user.role) {
      case 'SUPER_ADMIN': return '/dashboard/super-admin';
      case 'INSTITUTION_ADMIN': return '/dashboard/admin';
      case 'PRINCIPAL': return '/dashboard/principal';
      case 'TEACHER': return '/dashboard/teacher';
      case 'STUDENT': return '/dashboard/student';
      case 'PARENT': return '/dashboard/parent';
      case 'ACCOUNTANT': return '/dashboard/accountant';
      case 'LIBRARIAN': return '/dashboard/librarian';
      case 'WARDEN': return '/dashboard/hostel';
      case 'TRANSPORT_MANAGER': return '/dashboard/transport';
      case 'EXAM_CONTROLLER': return '/dashboard/exam-controller';
      case 'RECEPTIONIST': return '/dashboard/reception';
      case 'NURSE': return '/dashboard/nurse';
      case 'SECURITY': return '/dashboard/security';
      default: return '/dashboard/admin';
    }
  };

  return (
    <Routes>
      {/* Public Landing / Splash / Multi-Page Showcase */}
      <Route path="/" element={user ? <Navigate to={getDefaultRedirect()} replace /> : <LandingShowcasePage />} />
      <Route path="/explore" element={<LandingShowcasePage />} />

      {/* Public Auth Routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/demo-request" element={<DemoRequestPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* User Profile & Security */}
      <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
      <Route path="/sop" element={<ProtectedRoute><SopPage /></ProtectedRoute>} />

      {/* Role Dashboards (9 distinct role-specific views) */}
      <Route path="/dashboard/super-admin" element={<ProtectedRoute><SuperAdminDashboard /></ProtectedRoute>} />
      <Route path="/dashboard/admin" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
      <Route path="/dashboard/principal" element={<ProtectedRoute><PrincipalDashboard /></ProtectedRoute>} />
      <Route path="/dashboard/teacher" element={<ProtectedRoute><TeacherDashboard /></ProtectedRoute>} />
      <Route path="/dashboard/student" element={<ProtectedRoute><StudentDashboard /></ProtectedRoute>} />
      <Route path="/dashboard/parent" element={<ProtectedRoute><ParentDashboard /></ProtectedRoute>} />
      <Route path="/dashboard/accountant" element={<ProtectedRoute><AccountantDashboard /></ProtectedRoute>} />
      <Route path="/dashboard/librarian" element={<ProtectedRoute><LibrarianDashboard /></ProtectedRoute>} />
      <Route path="/dashboard/hostel" element={<ProtectedRoute><HostelDashboard /></ProtectedRoute>} />
      <Route path="/dashboard/transport" element={<ProtectedRoute><TransportManagerDashboard /></ProtectedRoute>} />
      <Route path="/dashboard/exam-controller" element={<ProtectedRoute><ExamControllerDashboard /></ProtectedRoute>} />
      <Route path="/dashboard/reception" element={<ProtectedRoute><ReceptionistDashboard /></ProtectedRoute>} />
      <Route path="/dashboard/nurse" element={<ProtectedRoute><NurseDashboard /></ProtectedRoute>} />
      <Route path="/dashboard/security" element={<ProtectedRoute><SecurityDashboard /></ProtectedRoute>} />

      {/* Module 3: Students & Faculty */}
      <Route path="/students" element={<ProtectedRoute><StudentListPage /></ProtectedRoute>} />
      <Route path="/students/register" element={<ProtectedRoute><StudentRegisterPage /></ProtectedRoute>} />
      <Route path="/students/:id" element={<ProtectedRoute><StudentProfilePage /></ProtectedRoute>} />
      <Route path="/faculty" element={<ProtectedRoute><FacultyListPage /></ProtectedRoute>} />
      <Route path="/faculty/new" element={<ProtectedRoute><FacultyRegisterPage /></ProtectedRoute>} />
      <Route path="/faculty/register" element={<ProtectedRoute><FacultyRegisterPage /></ProtectedRoute>} />
      <Route path="/teacher/allocation" element={<ProtectedRoute><TeacherAllocationPage /></ProtectedRoute>} />
      <Route path="/faculty/allocation" element={<ProtectedRoute><TeacherAllocationPage /></ProtectedRoute>} />

      {/* Module 4: Academics */}
      <Route path="/academics/classes" element={<ProtectedRoute><ClassListPage /></ProtectedRoute>} />
      <Route path="/academics/subjects" element={<ProtectedRoute><SubjectListPage /></ProtectedRoute>} />
      <Route path="/academics/departments" element={<ProtectedRoute><DepartmentListPage /></ProtectedRoute>} />

      {/* Module 5: Attendance & Timetable */}
      <Route path="/attendance/mark" element={<ProtectedRoute><MarkAttendancePage /></ProtectedRoute>} />
      <Route path="/attendance/report" element={<ProtectedRoute><AttendanceReportPage /></ProtectedRoute>} />
      <Route path="/attendance/reports" element={<ProtectedRoute><AttendanceReportPage /></ProtectedRoute>} />
      <Route path="/timetable/class" element={<ProtectedRoute><TimetablePage /></ProtectedRoute>} />
      <Route path="/timetable/schedule" element={<ProtectedRoute><TimetableSchedulePage /></ProtectedRoute>} />

      {/* Module 6: Assignments & Exams */}
      <Route path="/assignments" element={<ProtectedRoute><AssignmentListPage /></ProtectedRoute>} />
      <Route path="/assignments/:id" element={<ProtectedRoute><AssignmentDetailPage /></ProtectedRoute>} />
      <Route path="/exams" element={<ProtectedRoute><ExamListPage /></ProtectedRoute>} />
      <Route path="/exams/results" element={<ProtectedRoute><ExamResultsPage /></ProtectedRoute>} />
      <Route path="/exam-controller/classes" element={<ProtectedRoute><ExamControllerClassesPage /></ProtectedRoute>} />

      {/* Module 7: Finance & Fees */}
      <Route path="/finance/invoices" element={<ProtectedRoute><FeeInvoicesPage /></ProtectedRoute>} />
      <Route path="/finance/student-fees" element={<ProtectedRoute><StudentFeeManagementPage /></ProtectedRoute>} />
      <Route path="/finance/fee-structure" element={<ProtectedRoute><FeeStructurePage /></ProtectedRoute>} />
      <Route path="/finance/collect" element={<ProtectedRoute><FeeCollectionPage /></ProtectedRoute>} />
      <Route path="/finance/receipts" element={<ProtectedRoute><FeeReceiptsPage /></ProtectedRoute>} />
      <Route path="/finance/dues" element={<ProtectedRoute><PendingFeesPage /></ProtectedRoute>} />
      <Route path="/finance/scholarships" element={<ProtectedRoute><DiscountsScholarshipsPage /></ProtectedRoute>} />
      <Route path="/finance/expenses" element={<ProtectedRoute><ExpensesPage /></ProtectedRoute>} />
      <Route path="/finance/refunds" element={<ProtectedRoute><RefundManagementPage /></ProtectedRoute>} />
      <Route path="/finance/reports" element={<ProtectedRoute><FinancialReportsPage /></ProtectedRoute>} />
      <Route path="/finance/transactions" element={<ProtectedRoute><TransactionsAuditPage /></ProtectedRoute>} />
      <Route path="/finance/notifications" element={<ProtectedRoute><FinanceNotificationsPage /></ProtectedRoute>} />

      {/* Module 8: Library */}
      <Route path="/library" element={<ProtectedRoute><LibraryPage /></ProtectedRoute>} />
      <Route path="/library/books" element={<ProtectedRoute><LibraryPage /></ProtectedRoute>} />
      <Route path="/library/issue-return" element={<ProtectedRoute><LibraryCirculationPage /></ProtectedRoute>} />
      <Route path="/library/categories" element={<ProtectedRoute><LibraryPage /></ProtectedRoute>} />
      <Route path="/library/issued" element={<ProtectedRoute><LibraryPage /></ProtectedRoute>} />
      <Route path="/library/overdue" element={<ProtectedRoute><LibraryPage /></ProtectedRoute>} />
      <Route path="/library/lost-damaged" element={<ProtectedRoute><LibraryPage /></ProtectedRoute>} />
      <Route path="/library/fines" element={<ProtectedRoute><LibraryPage /></ProtectedRoute>} />
      <Route path="/library/analytics" element={<ProtectedRoute><LibraryPage /></ProtectedRoute>} />

      {/* Module 9: Transport & Hostel */}
      <Route path="/transport/routes" element={<ProtectedRoute><TransportPage /></ProtectedRoute>} />
      <Route path="/hostel/buildings" element={<ProtectedRoute><HostelPage /></ProtectedRoute>} />
      <Route path="/hostel/allocations" element={<ProtectedRoute><HostelAllocationPage /></ProtectedRoute>} />
      <Route path="/hostel/students" element={<ProtectedRoute><HostelStudentsPage /></ProtectedRoute>} />
      <Route path="/hostel/rooms" element={<ProtectedRoute><HostelRoomsPage /></ProtectedRoute>} />
      <Route path="/hostel/attendance" element={<ProtectedRoute><HostelAttendancePage /></ProtectedRoute>} />
      <Route path="/hostel/outpass" element={<ProtectedRoute><HostelOutpassPage /></ProtectedRoute>} />
      <Route path="/hostel/complaints" element={<ProtectedRoute><HostelComplaintsPage /></ProtectedRoute>} />
      <Route path="/hostel/visitors" element={<ProtectedRoute><HostelVisitorsPage /></ProtectedRoute>} />
      <Route path="/hostel/mess" element={<ProtectedRoute><HostelMessPage /></ProtectedRoute>} />
      <Route path="/hostel/announcements" element={<ProtectedRoute><HostelAnnouncementsPage /></ProtectedRoute>} />
      <Route path="/hostel/reports" element={<ProtectedRoute><HostelReportsPage /></ProtectedRoute>} />

      {/* Super Admin Governance & Read-Only School-Wise Routes */}
      <Route path="/super-admin/finance" element={<ProtectedRoute><SuperAdminFinancePage /></ProtectedRoute>} />
      <Route path="/super-admin/students" element={<ProtectedRoute><SuperAdminStudentsPage /></ProtectedRoute>} />
      <Route path="/super-admin/faculty" element={<ProtectedRoute><SuperAdminFacultyPage /></ProtectedRoute>} />
      <Route path="/super-admin/classes" element={<ProtectedRoute><SuperAdminClassesPage /></ProtectedRoute>} />
      <Route path="/super-admin/admissions" element={<ProtectedRoute><SuperAdminAdmissionsPage /></ProtectedRoute>} />
      <Route path="/super-admin/campus-images" element={<ProtectedRoute><SuperAdminCampusImagesPage /></ProtectedRoute>} />
      <Route path="/super-admin/notices" element={<ProtectedRoute><PlatformNoticeBoardPage /></ProtectedRoute>} />

      {/* Module 10: Communication, Admissions, Leaves */}
      <Route path="/communication/notices" element={<ProtectedRoute><NoticeBoardPage /></ProtectedRoute>} />
      <Route path="/communication/platform-notices" element={<ProtectedRoute><PlatformNoticeBoardPage /></ProtectedRoute>} />
      <Route path="/events" element={<ProtectedRoute><EventsCalendarPage /></ProtectedRoute>} />
      <Route path="/communication/messages" element={<ProtectedRoute><MessagesPage /></ProtectedRoute>} />
      <Route path="/admissions/applications" element={<ProtectedRoute><AdmissionsPage /></ProtectedRoute>} />
      <Route path="/admissions/apply" element={<ProtectedRoute><AdmissionsApplicationFormPage /></ProtectedRoute>} />
      <Route path="/leave/requests" element={<ProtectedRoute><LeaveRequestsPage /></ProtectedRoute>} />
      <Route path="/approvals/parents" element={<ProtectedRoute><ParentApprovalsPage /></ProtectedRoute>} />

      {/* Module 11: Documents, Analytics & Operations */}
      <Route path="/documents" element={<ProtectedRoute><DocumentsPage /></ProtectedRoute>} />
      <Route path="/reports/analytics" element={<ProtectedRoute><ReportsAnalyticsPage /></ProtectedRoute>} />
      <Route path="/audit-logs" element={<ProtectedRoute><AuditLogsPage /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

      {/* Module 12: Dedicated Institution Admin Portal Routes */}
      <Route path="/admin/students" element={<ProtectedRoute><StudentListPage /></ProtectedRoute>} />
      <Route path="/admin/faculty" element={<ProtectedRoute><FacultyListPage /></ProtectedRoute>} />
      <Route path="/admin/academics" element={<ProtectedRoute><AcademicManagementPage /></ProtectedRoute>} />
      <Route path="/admin/admissions" element={<ProtectedRoute><AdmissionsPage /></ProtectedRoute>} />
      <Route path="/admin/finance" element={<ProtectedRoute><AdminFinanceOverviewPage /></ProtectedRoute>} />
      <Route path="/admin/users" element={<ProtectedRoute><RoleUserManagementPage /></ProtectedRoute>} />
      <Route path="/admin/library" element={<ProtectedRoute><AdminLibraryOverviewPage /></ProtectedRoute>} />
      <Route path="/admin/hostel" element={<ProtectedRoute><AdminHostelOverviewPage /></ProtectedRoute>} />
      <Route path="/admin/transport" element={<ProtectedRoute><TransportPage /></ProtectedRoute>} />
      <Route path="/admin/communication" element={<ProtectedRoute><NoticeBoardPage /></ProtectedRoute>} />
      <Route path="/admin/events" element={<ProtectedRoute><EventsCalendarPage /></ProtectedRoute>} />
      <Route path="/admin/documents" element={<ProtectedRoute><DocumentsPage /></ProtectedRoute>} />
      <Route path="/admin/reports" element={<ProtectedRoute><ReportsAnalyticsPage /></ProtectedRoute>} />
      <Route path="/admin/complaints" element={<ProtectedRoute><AdminComplaintsPage /></ProtectedRoute>} />
      <Route path="/admin/settings" element={<ProtectedRoute><InstitutionSettingsPage /></ProtectedRoute>} />

      {/* Module 13: Real-Time Campus Expansion Features */}
      <Route path="/ptm" element={<ProtectedRoute><PtmSchedulerPage /></ProtectedRoute>} />
      <Route path="/smart-id" element={<ProtectedRoute><SmartIdPage /></ProtectedRoute>} />
      <Route path="/substitutions" element={<ProtectedRoute><SubstitutionDeskPage /></ProtectedRoute>} />
      <Route path="/assessments" element={<ProtectedRoute><AssessmentsPlusPage /></ProtectedRoute>} />
      <Route path="/conduct" element={<ProtectedRoute><ConductMeritPage /></ProtectedRoute>} />

      {/* Fallback Redirection */}
      <Route path="*" element={<Navigate to={getDefaultRedirect()} replace />} />
    </Routes>
  );
};

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
