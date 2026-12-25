import React, { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  BookOpenCheck,
  Calendar,
  CheckSquare,
  FileText,
  IndianRupee,
  Library,
  Bus,
  Home,
  UserPlus,
  Bell,
  FileSearch,
  ShieldCheck,
  Settings,
  Building2,
  BarChart3,
  CalendarCheck,
  User,
  MessageSquare,
  Utensils,
  UserCheck,
  AlertCircle,
  AlertTriangle,
  CreditCard,
  Receipt,
  Award,
  Wallet,
  RotateCcw,
  Folders,
  Clock,
  Lock,
  QrCode,
  Medal,
  Repeat,
  Image as ImageIcon,
  ChevronDown,
} from 'lucide-react';
import type { UserRole } from '../../types';
import { getFeatureForPath, isFeatureEnabledForInstitution } from '../../utils/planEntitlements';

interface SidebarProps {
  role?: UserRole;
}

export const Sidebar: React.FC<SidebarProps> = ({ role = 'INSTITUTION_ADMIN' }) => {
  const { user, institution } = useAuth();
  const location = useLocation();
  const [institutionInfo, setInstitutionInfo] = useState<{ name: string; subtitle: string; logo?: string }>({
    name: institution?.name || 'Campus Institution',
    subtitle: institution?.academicYear ? `Session ${institution.academicYear}` : 'School & College System',
    logo: institution?.logo || '',
  });
  const [studentType, setStudentType] = useState<string>(() => {
    if (role === 'PARENT') return 'NONE';
    return '';
  });
  const [pendingParentApprovals, setPendingParentApprovals] = useState<number>(0);
  const [pendingAccountApprovals, setPendingAccountApprovals] = useState<number>(0);
  const [pendingLeavesCount, setPendingLeavesCount] = useState<number>(0);
  const [expandedAdminGroups, setExpandedAdminGroups] = useState<Record<string, boolean>>({
    'PLATFORM & GOVERNANCE': true,
    'ACADEMICS & PEOPLE': true,
    'FINANCE & RECORDS': true,
    'CAMPUS DESKS & OPS': true,
  });

  const isApprovalManager = role === 'PRINCIPAL' || role === 'INSTITUTION_ADMIN';

  const fetchPendingApprovals = async () => {
    if (!isApprovalManager) return;
    try {
      const [parentRes, usersRes, leavesRes] = await Promise.allSettled([
        API.get('/admin/parent-approvals'),
        API.get('/admin/users'),
        API.get('/leaves'),
      ]);
      if (parentRes.status === 'fulfilled') {
        const pending = Number(
          parentRes.value.data?.summary?.pending ?? parentRes.value.data?.pending?.length ?? 0
        );
        setPendingParentApprovals(pending);
      }
      if (usersRes.status === 'fulfilled') {
        const list: any[] = usersRes.value.data?.data || [];
        const pendingAccounts = list.filter(
          (u) =>
            u.accountApprovalStatus === 'PENDING' &&
            !['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PARENT'].includes(String(u.role || '').toUpperCase())
        ).length;
        setPendingAccountApprovals(pendingAccounts);
      }
      if (leavesRes.status === 'fulfilled') {
        const leaves: any[] = leavesRes.value.data?.leaves || leavesRes.value.data?.data || [];
        setPendingLeavesCount(leaves.filter((l) => l.status === 'PENDING_APPROVAL').length);
      }
    } catch {
      // ignore transient poll errors
    }
  };

  useEffect(() => {
    if (!isApprovalManager) return;
    fetchPendingApprovals();
    const onChanged = () => fetchPendingApprovals();
    window.addEventListener('eduos_parent_approvals_changed', onChanged);
    window.addEventListener('eduos_account_approvals_changed', onChanged);
    window.addEventListener('focus', onChanged);
    const poll = setInterval(fetchPendingApprovals, 20000);
    return () => {
      window.removeEventListener('eduos_parent_approvals_changed', onChanged);
      window.removeEventListener('eduos_account_approvals_changed', onChanged);
      window.removeEventListener('focus', onChanged);
      clearInterval(poll);
    };
  }, [isApprovalManager, role]);

  useRealtimeSync(['parent_approval_updated', 'account_approval_updated', 'leave_updated'], () => {
    if (isApprovalManager) {
      fetchPendingApprovals();
    }
  });

  useEffect(() => {
    if (institution?.name) {
      setInstitutionInfo({
        name: institution.name,
        subtitle: institution.academicYear ? `Session ${institution.academicYear}` : 'School & College System',
        logo: institution.logo || '',
      });
    }
  }, [institution]);

  useEffect(() => {
    if (role === 'SUPER_ADMIN') {
      setInstitutionInfo({
        name: 'Edu Sync AI Platform',
        subtitle: 'Super Admin Governance',
        logo: '',
      });
      return;
    }
    API.get('/admin/settings')
      .then((res) => {
        const s = res.data?.data;
        const b = res.data?.branding;
        if (b?.name || s?.institutionName) {
          setInstitutionInfo({
            name: b?.name || s?.institutionName,
            subtitle: (b?.academicYear || s?.academicYear) ? `Session ${b?.academicYear || s?.academicYear}` : 'School & College System',
            logo: b?.logo || s?.logo || '',
          });
        }
      })
      .catch(() => {});

    const handleSettingsUpdated = (e: any) => {
      const s = e.detail;
      if (s?.institutionName) {
        setInstitutionInfo({
          name: s.institutionName,
          subtitle: s.academicYear ? `Session ${s.academicYear}` : 'School & College System',
          logo: s.logo || '',
        });
      }
    };
    window.addEventListener('eduos_institution_settings_updated', handleSettingsUpdated);
    return () => {
      window.removeEventListener('eduos_institution_settings_updated', handleSettingsUpdated);
    };
  }, []);

  useEffect(() => {
    if (role === 'STUDENT' || role === 'PARENT') {
      const fetchStudentType = async () => {
        try {
          const res = await API.get('/students/me');
          if (role === 'PARENT' && (res.data?.awaitingApproval || !res.data?.student)) {
            setStudentType('NONE');
            localStorage.removeItem('eduos_student_type');
            return;
          }
          const type = res.data?.student?.studentType || '';
          setStudentType(type);
          if (type) localStorage.setItem('eduos_student_type', type);
          else localStorage.removeItem('eduos_student_type');
        } catch {}
      };
      fetchStudentType();

      const handleTypeUpdate = (e: any) => {
        if (e.detail?.studentType) {
          setStudentType(e.detail.studentType);
        } else if (e.detail?.student?.studentType) {
          setStudentType(e.detail.student.studentType);
        } else {
          fetchStudentType();
        }
      };
      const handleStorage = (e: StorageEvent) => {
        if (e.key === 'eduos_student_profile_sync_ts' || e.key === 'eduos_student_type') {
          fetchStudentType();
        }
      };
      window.addEventListener('eduos_student_type_changed', handleTypeUpdate);
      window.addEventListener('eduos_student_profile_updated', handleTypeUpdate);
      window.addEventListener('storage', handleStorage);
      window.addEventListener('focus', fetchStudentType);
      const timer = setInterval(fetchStudentType, 12000);
      return () => {
        window.removeEventListener('eduos_student_type_changed', handleTypeUpdate);
        window.removeEventListener('eduos_student_profile_updated', handleTypeUpdate);
        window.removeEventListener('storage', handleStorage);
        window.removeEventListener('focus', fetchStudentType);
        clearInterval(timer);
      };
    }
  }, [role, user?._id]);

  const getDashboardPath = () => {
    switch (role) {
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

  const superAdminNavItems = [
    { label: 'Platform Overview', path: '/dashboard/super-admin', icon: LayoutDashboard },
    { label: 'School Finance & P/L', path: '/super-admin/finance', icon: IndianRupee },
    { label: 'School-Wise Students', path: '/super-admin/students', icon: Users },
    { label: 'School-Wise Faculty', path: '/super-admin/faculty', icon: GraduationCap },
    { label: 'School-Wise Classes', path: '/super-admin/classes', icon: BookOpen },
    { label: 'School-Wise Admissions', path: '/super-admin/admissions', icon: UserPlus },
    { label: 'Overview Campus Images', path: '/super-admin/campus-images', icon: ImageIcon },
    { label: 'Platform Notice Board', path: '/super-admin/notices', icon: Bell },
    { label: 'Platform Settings', path: '/settings', icon: Settings },
  ];

  const navItems = [
    { label: 'Dashboard', path: getDashboardPath(), icon: LayoutDashboard, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT', 'ACCOUNTANT', 'LIBRARIAN', 'WARDEN', 'SECURITY'] },
    { label: 'School SOP & Rules', path: '/sop', icon: BookOpenCheck, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT', 'ACCOUNTANT', 'LIBRARIAN', 'WARDEN', 'SECURITY'] },
    { label: 'Students', path: '/students', icon: Users, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'] },
    { label: 'Faculty', path: '/faculty', icon: GraduationCap, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL'] },
    { label: 'Class Allocation', path: '/teacher/allocation', icon: GraduationCap, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'] },
    { label: 'Class Sections', path: '/academics/classes', icon: BookOpen, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'] },
    { label: 'Mark Attendance', path: '/attendance/mark', icon: CheckSquare, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'] },
    { label: 'My Attendance', path: '/attendance/report', icon: CheckSquare, roles: ['STUDENT', 'PARENT', 'TEACHER'] },
    { label: 'Timetable', path: '/timetable/class', icon: Calendar, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT'] },
    { label: 'Assignments', path: '/assignments', icon: FileText, roles: ['INSTITUTION_ADMIN', 'TEACHER', 'STUDENT'] },
    { label: 'Examinations', path: '/exams', icon: FileSearch, roles: ['INSTITUTION_ADMIN', 'TEACHER', 'STUDENT', 'PARENT'] },
    { label: 'Fees & Finance', path: '/finance/invoices', icon: IndianRupee, roles: ['INSTITUTION_ADMIN', 'STUDENT', 'PARENT'] },
    { label: 'Student Fee Management', path: '/finance/student-fees', icon: Users, roles: ['ACCOUNTANT'] },
    { label: 'Fee Structure', path: '/finance/fee-structure', icon: Building2, roles: ['ACCOUNTANT'] },
    { label: 'Fee Collection & Payments', path: '/finance/collect', icon: CreditCard, roles: ['ACCOUNTANT'] },
    { label: 'Fee Receipts', path: '/finance/receipts', icon: Receipt, roles: ['ACCOUNTANT'] },
    { label: 'Pending & Due Fees', path: '/finance/dues', icon: AlertCircle, roles: ['ACCOUNTANT'] },
    { label: 'Scholarships', path: '/finance/scholarships', icon: Award, roles: ['ACCOUNTANT'] },
    { label: 'Expenses', path: '/finance/expenses', icon: Wallet, roles: ['ACCOUNTANT'] },
    { label: 'Financial Reports', path: '/finance/reports', icon: BarChart3, roles: ['ACCOUNTANT'] },
    { label: 'Transactions & Audit', path: '/finance/transactions', icon: ShieldCheck, roles: ['ACCOUNTANT'] },
    { label: 'Library', path: '/library/books', icon: Library, roles: ['INSTITUTION_ADMIN', 'STUDENT'] },
    { label: 'Book Catalog', path: '/library/books', icon: Library, roles: ['LIBRARIAN'] },
    { label: 'Book Categories', path: '/library/categories', icon: Folders, roles: ['LIBRARIAN'] },
    { label: 'Issue & Return', path: '/library/issue-return', icon: RotateCcw, roles: ['LIBRARIAN'] },
    { label: 'Issued Books', path: '/library/issued', icon: BookOpen, roles: ['LIBRARIAN'] },
    { label: 'Overdue Books', path: '/library/overdue', icon: Clock, roles: ['LIBRARIAN'] },
    { label: 'Lost & Damaged', path: '/library/lost-damaged', icon: AlertTriangle, roles: ['LIBRARIAN'] },
    { label: 'Fine Management', path: '/library/fines', icon: IndianRupee, roles: ['LIBRARIAN'] },
    { label: 'Library Reports', path: '/library/analytics', icon: BarChart3, roles: ['LIBRARIAN'] },
    { label: 'Transport', path: '/transport/routes', icon: Bus, roles: ['INSTITUTION_ADMIN', 'STUDENT', 'PARENT'] },
    { label: 'Hostel', path: '/hostel/buildings', icon: Home, roles: ['INSTITUTION_ADMIN', 'STUDENT', 'PARENT'] },
    { label: 'Hostel Students', path: '/hostel/students', icon: Users, roles: ['WARDEN'] },
    { label: 'Rooms & Blocks', path: '/hostel/rooms', icon: Home, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN'] },
    { label: 'Hostel Attendance', path: '/hostel/attendance', icon: CheckSquare, roles: ['WARDEN'] },
    { label: 'Leave & Outpass', path: '/hostel/outpass', icon: CalendarCheck, roles: ['WARDEN', 'SECURITY'] },
    { label: 'Student Leave Requests', path: '/leave/requests', icon: CalendarCheck, roles: ['WARDEN'] },
    { label: 'Complaints', path: '/hostel/complaints', icon: AlertCircle, roles: ['WARDEN'] },
    { label: 'Visitors', path: '/hostel/visitors', icon: UserCheck, roles: ['WARDEN'] },
    { label: 'Mess Management', path: '/hostel/mess', icon: Utensils, roles: ['WARDEN'] },
    { label: 'Announcements', path: '/hostel/announcements', icon: Bell, roles: ['WARDEN'] },
    { label: 'Hostel Reports', path: '/hostel/reports', icon: BarChart3, roles: ['WARDEN'] },
    { label: 'Admissions', path: '/admissions/applications', icon: UserPlus, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL'] },
    { label: 'Notice Board', path: '/communication/notices', icon: Bell, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT', 'ACCOUNTANT', 'LIBRARIAN', 'WARDEN', 'SECURITY'] },
    { label: 'Platform Admin Notices', path: '/communication/platform-notices', icon: ShieldCheck, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL'] },
    { label: 'Academic Calendar', path: '/events', icon: Calendar, roles: ['PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT'] },
    { label: 'Parent Communication', path: '/communication/messages', icon: MessageSquare, roles: ['INSTITUTION_ADMIN', 'TEACHER', 'PARENT'] },
    { label: 'PTM Scheduler', path: '/ptm', icon: CalendarCheck, roles: ['TEACHER', 'PARENT'] },
    { label: 'Official Report Cards', path: '/assessments', icon: Award, roles: ['TEACHER', 'STUDENT', 'PARENT'] },
    { label: 'Proxy Cover Desk', path: '/substitutions', icon: Repeat, roles: ['TEACHER', 'STUDENT'] },
    { label: 'Merit & Conduct Ledger', path: '/conduct', icon: Medal, roles: ['TEACHER', 'WARDEN', 'STUDENT', 'PARENT'] },
    { label: 'Digital Smart ID', path: '/smart-id', icon: QrCode, roles: ['TEACHER', 'STUDENT', 'PARENT', 'ACCOUNTANT', 'LIBRARIAN', 'WARDEN', 'SECURITY'] },
    { label: 'Leave Requests', path: '/leave/requests', icon: CalendarCheck, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'WARDEN', 'SECURITY'] },
    { label: 'Parent Approvals', path: '/approvals/parents', icon: UserCheck, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL'] },
    { label: 'Reports & Analytics', path: '/reports/analytics', icon: BarChart3, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL'] },
    { label: 'Audit Logs', path: '/audit-logs', icon: ShieldCheck, roles: ['INSTITUTION_ADMIN'] },
    { label: 'Settings', path: '/settings', icon: Settings, roles: ['INSTITUTION_ADMIN'] },
  ];

  const transportManagerNavItems = [
    { label: 'Transport & Fleet Ops', path: '/dashboard/transport', icon: Bus },
    { label: 'Schedule Bus Trips', path: '/dashboard/transport?section=trips', icon: Calendar },
    { label: 'Fleet Buses & Routes', path: '/dashboard/transport?section=fleet', icon: Settings },
    { label: 'Fuel & Maintenance Cost', path: '/dashboard/transport?section=fuel', icon: IndianRupee },
  ];

  const examControllerNavItems = [
    { label: 'Exam Controller Desk', path: '/dashboard/exam-controller', icon: FileSearch },
    { label: 'Classes / Students', path: '/exam-controller/classes', icon: Users },
    { label: 'Examinations', path: '/exams', icon: BookOpen },
    { label: 'Exam Results', path: '/exams/results', icon: Award },
  ];

  const receptionistNavItems = [
    { label: 'Front Desk & Reception', path: '/dashboard/reception', icon: LayoutDashboard },
    { label: 'Visitor Check-In & Pass', path: '/dashboard/reception?section=visitors', icon: UserCheck },
    { label: 'Walk-In Inquiry Leads', path: '/dashboard/reception?section=inquiries', icon: UserPlus },
  ];

  const nurseNavItems = [
    { label: 'Campus Nurse Clinic', path: '/dashboard/nurse', icon: LayoutDashboard },
    { label: 'Student & Incident Details', path: '/dashboard/nurse?section=student-incident', icon: Users },
    { label: 'Issue Classification', path: '/dashboard/nurse?section=classification', icon: AlertCircle },
    { label: 'Medical Action & Status', path: '/dashboard/nurse?section=medical-action', icon: CheckSquare },
    { label: 'Parent Communication', path: '/dashboard/nurse?section=parent-comm', icon: MessageSquare },
    { label: 'Live Clinic Incident Log', path: '/dashboard/nurse?section=clinic-log', icon: FileText },
  ];

  const institutionAdminNavGroups: Array<{
    group: string;
    items: Array<{ label: string; path: string; icon: React.ComponentType<{ className?: string }> }>;
  }> = [
    {
      group: 'PLATFORM & GOVERNANCE',
      items: [
        { label: 'Dashboard', path: '/dashboard/admin', icon: LayoutDashboard },
        { label: 'Gate Security Desk', path: '/dashboard/security', icon: Lock },
        { label: 'Super Admin Alerts', path: '/communication/platform-notices', icon: ShieldCheck },
        { label: 'Institution Settings', path: '/admin/settings', icon: Settings },
        { label: 'Role & User Management', path: '/admin/users', icon: ShieldCheck },
        { label: 'School SOP & Rules', path: '/sop', icon: BookOpenCheck },
      ],
    },
    {
      group: 'ACADEMICS & PEOPLE',
      items: [
        { label: 'Student Management', path: '/admin/students', icon: Users },
        { label: 'Faculty & Staff', path: '/admin/faculty', icon: GraduationCap },
        { label: 'Academic Management', path: '/admin/academics', icon: BookOpen },
        { label: 'Class Sections', path: '/academics/classes', icon: GraduationCap },
        { label: 'Timetable Matrix', path: '/timetable/class', icon: Calendar },
        { label: 'Admissions', path: '/admin/admissions', icon: UserPlus },
        { label: 'Exam Controller Desk', path: '/dashboard/exam-controller', icon: FileSearch },
        { label: 'Official Report Cards', path: '/assessments', icon: Award },
      ],
    },
    {
      group: 'FINANCE & RECORDS',
      items: [
        { label: 'Fees & Financial Overview', path: '/admin/finance', icon: IndianRupee },
        { label: 'Library Overview', path: '/admin/library', icon: Library },
        { label: 'Hostel Overview', path: '/admin/hostel', icon: Home },
        { label: 'Merit & Conduct Ledger', path: '/conduct', icon: Medal },
        { label: 'Reports & Analytics', path: '/admin/reports', icon: BarChart3 },
      ],
    },
    {
      group: 'CAMPUS DESKS & OPS',
      items: [
        { label: 'Front Desk & Reception', path: '/dashboard/reception', icon: UserPlus },
        { label: 'Parent Approvals', path: '/approvals/parents', icon: UserCheck },
        { label: 'Transport & Fleet Ops', path: '/dashboard/transport', icon: Bus },
        { label: 'Substitution & Proxy Desk', path: '/substitutions', icon: Repeat },
        { label: 'Campus Nurse Clinic', path: '/dashboard/nurse', icon: AlertCircle },
        { label: 'Digital Smart ID & Verify', path: '/smart-id', icon: QrCode },
        { label: 'PTM Slot Scheduler', path: '/ptm', icon: CalendarCheck },
        { label: 'School Notice Board', path: '/admin/communication', icon: Bell },
        { label: 'Events & Academic Calendar', path: '/admin/events', icon: Calendar },
      ],
    },
  ];

  const institutionAdminNavItems = institutionAdminNavGroups.flatMap((g) => g.items);

  const principalNavItems = [
    { label: 'Dashboard', path: '/dashboard/principal', icon: LayoutDashboard },
    { label: 'Approvals & Leave Desk', path: '/leave/requests', icon: CalendarCheck },
    { label: 'Parent Approvals', path: '/approvals/parents', icon: UserCheck },
    { label: 'Transport & Fleet Ops', path: '/dashboard/transport', icon: Bus },
    { label: 'Exam Controller Desk', path: '/dashboard/exam-controller', icon: FileSearch },
    { label: 'Front Desk & Reception', path: '/dashboard/reception', icon: UserPlus },
    { label: 'Campus Nurse Clinic', path: '/dashboard/nurse', icon: AlertCircle },
    { label: 'Gate Security Desk', path: '/dashboard/security', icon: Lock },
    { label: 'PTM Slot Scheduler', path: '/ptm', icon: CalendarCheck },
    { label: 'Digital Smart ID & Verify', path: '/smart-id', icon: QrCode },
    { label: 'Substitution & Proxy Desk', path: '/substitutions', icon: Repeat },
    { label: 'Official Report Cards', path: '/assessments', icon: Award },
    { label: 'Merit & Conduct Ledger', path: '/conduct', icon: Medal },
    { label: 'Students Directory', path: '/students', icon: Users },
    { label: 'Faculty Directory', path: '/faculty', icon: GraduationCap },
    { label: 'Class Allocation', path: '/teacher/allocation', icon: UserCheck },
    { label: 'Class Sections', path: '/academics/classes', icon: BookOpen },
    { label: 'Daily Attendance Logs', path: '/attendance/report', icon: CheckSquare },
    { label: 'Timetable Matrix', path: '/timetable/class', icon: Calendar },
    { label: 'Examinations & Results', path: '/exams', icon: FileSearch },
    { label: 'Admissions Oversight', path: '/admissions/applications', icon: UserPlus },
    { label: 'Financial Summary (MIS)', path: '/finance/reports', icon: IndianRupee },
    { label: 'Notice Board & Circulars', path: '/communication/notices', icon: Bell },
    { label: 'Super Admin Alerts', path: '/communication/platform-notices', icon: ShieldCheck },
    { label: 'Academic Calendar', path: '/events', icon: Calendar },
    { label: 'Reports & Analytics', path: '/reports/analytics', icon: BarChart3 },
    { label: 'Institution Settings', path: '/settings', icon: Settings },
  ];

  const isStudentOrParent = role === 'STUDENT' || role === 'PARENT';

  const filteredNavItems = role === 'SUPER_ADMIN'
    ? superAdminNavItems
    : role === 'INSTITUTION_ADMIN'
    ? institutionAdminNavItems
    : role === 'PRINCIPAL'
    ? principalNavItems
    : role === 'TRANSPORT_MANAGER'
    ? transportManagerNavItems
    : role === 'EXAM_CONTROLLER'
    ? examControllerNavItems
    : role === 'RECEPTIONIST'
    ? receptionistNavItems
    : role === 'NURSE'
    ? nurseNavItems
    : navItems.filter((item) => {
        if (!item.roles.includes(role)) return false;

        // Strict rule:
        // If student/parent chooses Hostel: show Hostel, do NOT show Transport.
        // If student/parent chooses Day Scholar: show Transport, do NOT show Hostel.
        if (isStudentOrParent) {
          if (!['Hostel', 'Day Scholar'].includes(studentType)) {
            if (item.label === 'Transport' || item.label === 'Hostel') return false;
          } else if (studentType === 'Hostel') {
            if (item.label === 'Transport') return false;
          } else {
            // Day Scholar (default)
            if (item.label === 'Hostel') return false;
          }
        }

        return true;
      });

  const GROUP_ORDER = [
    'PLATFORM & GOVERNANCE',
    'ACADEMICS & PEOPLE',
    'FINANCE & RECORDS',
    'CAMPUS DESKS & OPS',
  ] as const;

  const getGroupForNavItem = (item: { label: string; path: string }): (typeof GROUP_ORDER)[number] => {
    const { path, label } = item;
    const lower = label.toLowerCase();

    // 1. PLATFORM & GOVERNANCE
    if (
      path === '/dashboard/super-admin' ||
      path === '/dashboard/admin' ||
      path === '/dashboard/principal' ||
      path === '/dashboard/teacher' ||
      path === '/dashboard/student' ||
      path === '/dashboard/parent' ||
      path === '/dashboard/accountant' ||
      path === '/dashboard/librarian' ||
      path === '/dashboard/hostel' ||
      path === '/dashboard/security' ||
      lower === 'dashboard' ||
      lower === 'platform overview' ||
      lower === 'gate security desk' ||
      path.includes('platform-notices') ||
      path === '/super-admin/notices' ||
      lower.includes('super admin alerts') ||
      path.includes('/settings') ||
      lower.includes('settings') ||
      path === '/admin/users' ||
      path === '/sop'
    ) {
      return 'PLATFORM & GOVERNANCE';
    }

    // 2. ACADEMICS & PEOPLE
    if (
      path.includes('/students') ||
      path.includes('/faculty') ||
      path === '/admin/academics' ||
      path === '/teacher/allocation' ||
      path === '/academics/classes' ||
      path === '/super-admin/classes' ||
      path === '/exam-controller/classes' ||
      path.startsWith('/timetable') ||
      path.startsWith('/attendance') ||
      path.includes('/admissions') ||
      path === '/dashboard/exam-controller' ||
      path.startsWith('/exams') ||
      path === '/assignments' ||
      path === '/assessments'
    ) {
      return 'ACADEMICS & PEOPLE';
    }

    // 3. FINANCE & RECORDS
    if (
      path.includes('finance') ||
      path.includes('library') ||
      path.includes('hostel') ||
      path === '/conduct' ||
      path.includes('reports') ||
      path === '/audit-logs'
    ) {
      return 'FINANCE & RECORDS';
    }

    // 4. CAMPUS DESKS & OPS
    return 'CAMPUS DESKS & OPS';
  };

  const activeNavGroups = role === 'INSTITUTION_ADMIN'
    ? institutionAdminNavGroups
    : GROUP_ORDER.map((group) => ({
        group,
        items: filteredNavItems.filter((item) => getGroupForNavItem(item) === group),
      })).filter((section) => section.items.length > 0);

  return (
    <aside className="w-64 bg-white border-r border-slate-200/80 flex flex-col justify-between h-screen sticky top-0 shadow-xs z-20">
      <div>
        {/* Brand Header */}
        <div className="h-16 px-6 flex items-center gap-3 border-b border-slate-100">
          <img
            src="/logo.png?v=2"
            alt="Edu Sync AI Logo"
            className="w-9 h-9 rounded-2xl object-contain bg-white p-0.5 shadow-md shadow-emerald-500/20 border border-slate-200/70 shrink-0"
          />
          <div>
            <h1 className="text-base font-black text-slate-900 tracking-tight leading-none">Edu Sync AI</h1>
            <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest mt-1">Campus ERP</p>
          </div>
        </div>

        {/* Grouped Navigation Menu (All Roles) */}
        <nav className="p-3 space-y-4 overflow-y-auto max-h-[calc(100vh-8.5rem)]">
          {activeNavGroups.map((section) => {
            const isOpen = expandedAdminGroups[section.group] !== false;
            return (
              <div key={section.group} className="space-y-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedAdminGroups((prev) => ({ ...prev, [section.group]: !isOpen }))
                  }
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-100/90 border border-slate-200/80 flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
                >
                  <span>{section.group}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#078653] transition-transform duration-150 ${
                      isOpen ? 'rotate-0' : '-rotate-90'
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="space-y-0.5 pl-0.5">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const requiredFeature = role !== 'SUPER_ADMIN' ? getFeatureForPath(item.path) : null;
                      const isLocked =
                        role !== 'SUPER_ADMIN' &&
                        !isFeatureEnabledForInstitution(institution?.entitlements?.enabledFeatures, requiredFeature);

                      return (
                        <NavLink
                          key={item.path}
                          to={item.path}
                          end={item.path.startsWith('/dashboard') || item.path === '/attendance/report'}
                          className={({ isActive }) => {
                            const hasQuery = item.path.includes('?');
                            const isSectionActive = hasQuery
                              ? `${location.pathname}${location.search}` === item.path
                              : isActive && (!location.search || !item.path.startsWith('/dashboard'));
                            return `group relative flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-[13px] transition-colors ${
                              isSectionActive
                                ? 'bg-[#D1FAE5]/85 text-[#047857] font-bold'
                                : isLocked
                                ? 'text-slate-500 font-medium hover:bg-slate-50 hover:text-slate-700'
                                : 'text-slate-800 font-semibold hover:bg-[#ECFDF5]/60 hover:text-[#047857]'
                            }`;
                          }}
                        >
                          {({ isActive }) => {
                            const hasQuery = item.path.includes('?');
                            const isSectionActive = hasQuery
                              ? `${location.pathname}${location.search}` === item.path
                              : isActive && (!location.search || !item.path.startsWith('/dashboard'));
                            return (
                              <>
                                {isSectionActive && (
                                  <span
                                    aria-hidden="true"
                                    className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r bg-[#059669]"
                                  />
                                )}
                                <Icon
                                  className={`w-4 h-4 shrink-0 ${
                                    isSectionActive
                                      ? 'text-[#059669]'
                                      : isLocked
                                      ? 'text-slate-400'
                                      : 'text-[#078653] group-hover:text-[#047857]'
                                  }`}
                                />
                                <span className="truncate flex-1">{item.label}</span>
                                {isLocked && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200/80 text-[9px] font-semibold text-amber-700 shrink-0">
                                    <Lock className="w-2.5 h-2.5" />
                                    Pro
                                  </span>
                                )}
                                {!isLocked && item.path === '/approvals/parents' && pendingParentApprovals > 0 && (
                                  <span className="ml-auto inline-flex items-center justify-center min-w-[18px] h-4 px-1.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                    {pendingParentApprovals}
                                  </span>
                                )}
                                {!isLocked && item.path === '/admin/users' && pendingAccountApprovals > 0 && (
                                  <span className="ml-auto inline-flex items-center justify-center min-w-[18px] h-4 px-1.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                    {pendingAccountApprovals}
                                  </span>
                                )}
                                {!isLocked && item.path === '/leave/requests' && isApprovalManager && pendingLeavesCount > 0 && (
                                  <span className="ml-auto inline-flex items-center justify-center min-w-[18px] h-4 px-1.5 rounded-full text-[10px] font-semibold bg-[#ECFDF5] text-[#047857] border border-emerald-200">
                                    {pendingLeavesCount}
                                  </span>
                                )}
                              </>
                            );
                          }}
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Footer Institution Pill */}
      <div className="p-4 border-t border-slate-100">
        <NavLink to="/profile" className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/60 flex items-center gap-3 hover:bg-slate-100/80 transition-colors">
          {institutionInfo.logo ? (
            <img
              src={institutionInfo.logo}
              alt={institutionInfo.name}
              className="w-7 h-7 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0"
            />
          ) : (
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0"></div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold text-slate-800 leading-tight truncate">{institutionInfo.name}</p>
            <p className="text-[9px] font-semibold text-slate-400 truncate">{institutionInfo.subtitle}</p>
          </div>
          <User className="w-3.5 h-3.5 text-slate-400" />
        </NavLink>
      </div>
    </aside>
  );
};
