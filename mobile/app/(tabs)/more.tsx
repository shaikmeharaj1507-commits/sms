import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AlertCircle,
  Award,
  BookOpen,
  BookOpenCheck,
  Building2,
  Bus,
  Calendar,
  CalendarCheck,
  CheckSquare,
  FileSearch,
  FileText,
  GraduationCap,
  Home,
  IndianRupee,
  Library,
  LogOut,
  QrCode,
  Repeat,
  User,
  UserPlus,
  Users,
} from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { useConfirm } from '../../src/context/ConfirmContext';
import { ScreenShell } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { Badge } from '../../src/components/ui/StatCard';
import { Colors, Radii } from '../../src/theme/tokens';
import { formatRoleLabel } from '../../src/utils/formatters';
import type { MobileUserRole } from '../../src/types';

interface ModuleLink {
  label: string;
  route: string;
  roles: MobileUserRole[];
  icon: React.ReactNode;
  residencyFilter?: 'Day Scholar' | 'Hostel';
}

export default function MoreTab() {
  const { user, studentType, logout } = useAuth();
  const { confirm } = useConfirm();
  const router = useRouter();

  const role = user?.role || 'STUDENT';
  const ALL_MOBILE_ROLES: MobileUserRole[] = [
    'PRINCIPAL',
    'TEACHER',
    'STUDENT',
    'PARENT',
    'ACCOUNTANT',
    'LIBRARIAN',
    'WARDEN',
    'TRANSPORT_MANAGER',
    'EXAM_CONTROLLER',
    'RECEPTIONIST',
    'NURSE',
    'SECURITY',
  ];

  const links: ModuleLink[] = [
    {
      label: 'School SOP & Rules',
      route: '/(modules)/sop',
      roles: ALL_MOBILE_ROLES,
      icon: <BookOpenCheck size={18} color={Colors.emeraldBrand} />,
    },
    {
      label: 'My Profile & Residency',
      route: '/(modules)/profile',
      roles: ALL_MOBILE_ROLES,
      icon: <User size={18} color={Colors.emeraldBrand} />,
    },
    {
      label: 'Students',
      route: '/(modules)/students',
      roles: ['PRINCIPAL', 'TEACHER', 'EXAM_CONTROLLER', 'RECEPTIONIST', 'NURSE', 'TRANSPORT_MANAGER', 'SECURITY'],
      icon: <Users size={18} color={Colors.emeraldBrand} />,
    },
    {
      label: 'Faculty & Allocations',
      route: '/(modules)/faculty',
      roles: ['PRINCIPAL', 'TEACHER'],
      icon: <GraduationCap size={18} color={Colors.blueBrand} />,
    },
    {
      label: 'Classes & Subjects',
      route: '/(modules)/academics',
      roles: ['PRINCIPAL', 'TEACHER', 'EXAM_CONTROLLER'],
      icon: <BookOpen size={18} color={Colors.indigoBrand} />,
    },
    {
      label: 'Attendance',
      route: '/(modules)/attendance',
      roles: ['PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT'],
      icon: <CheckSquare size={18} color={Colors.emeraldBrand} />,
    },
    {
      label: 'Timetable',
      route: '/(modules)/timetable',
      roles: ['PRINCIPAL', 'TEACHER', 'EXAM_CONTROLLER', 'STUDENT', 'PARENT'],
      icon: <Calendar size={18} color={Colors.blueBrand} />,
    },
    {
      label: 'Assignments',
      route: '/(modules)/assignments',
      roles: ['PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT'],
      icon: <FileText size={18} color={Colors.indigoBrand} />,
    },
    {
      label: 'Exams & Results',
      route: '/(modules)/exams',
      roles: ['PRINCIPAL', 'TEACHER', 'EXAM_CONTROLLER', 'STUDENT', 'PARENT'],
      icon: <FileSearch size={18} color={Colors.amberBrand} />,
    },
    {
      label: 'Fees & Finance',
      route: '/(modules)/finance',
      roles: ['PRINCIPAL', 'ACCOUNTANT', 'STUDENT', 'PARENT'],
      icon: <IndianRupee size={18} color={Colors.emeraldBrand} />,
    },
    {
      label: 'Library',
      route: '/(modules)/library',
      roles: ['PRINCIPAL', 'LIBRARIAN', 'STUDENT'],
      icon: <Library size={18} color={Colors.blueBrand} />,
    },
    {
      label: 'Transport Routes',
      route: '/(modules)/transport',
      roles: ['PRINCIPAL', 'TRANSPORT_MANAGER', 'STUDENT', 'PARENT'],
      residencyFilter: 'Day Scholar',
      icon: <Bus size={18} color={Colors.emeraldBrand} />,
    },
    {
      label: 'Hostel & Mess',
      route: '/(modules)/hostel',
      roles: ['PRINCIPAL', 'WARDEN', 'SECURITY', 'STUDENT', 'PARENT'],
      residencyFilter: 'Hostel',
      icon: <Home size={18} color={Colors.blueBrand} />,
    },
    {
      label: 'Admissions',
      route: '/(modules)/admissions',
      roles: ['PRINCIPAL', 'RECEPTIONIST'],
      icon: <UserPlus size={18} color={Colors.indigoBrand} />,
    },
    {
      label: 'Leave Requests',
      route: '/(modules)/leaves',
      roles: ['PRINCIPAL', 'TEACHER', 'STUDENT', 'WARDEN', 'LIBRARIAN', 'ACCOUNTANT', 'TRANSPORT_MANAGER', 'EXAM_CONTROLLER', 'RECEPTIONIST', 'NURSE', 'SECURITY'],
      icon: <CalendarCheck size={18} color={Colors.amberBrand} />,
    },
    {
      label: 'Academic Calendar',
      route: '/(modules)/events',
      roles: ALL_MOBILE_ROLES,
      icon: <Calendar size={18} color={Colors.blueBrand} />,
    },
    {
      label: 'Complaints & Support',
      route: '/(modules)/complaints',
      roles: ALL_MOBILE_ROLES,
      icon: <AlertCircle size={18} color={Colors.amberBrand} />,
    },
    {
      label: 'Digital Smart ID & Verify',
      route: '/(modules)/smart-id',
      roles: ALL_MOBILE_ROLES,
      icon: <QrCode size={18} color={Colors.emeraldBrand} />,
    },
    {
      label: 'PTM Scheduler',
      route: '/(modules)/ptm',
      roles: ['PRINCIPAL', 'TEACHER', 'RECEPTIONIST', 'PARENT'],
      icon: <CalendarCheck size={18} color={Colors.blueBrand} />,
    },
    {
      label: 'Substitution & Proxy Desk',
      route: '/(modules)/substitutions',
      roles: ['PRINCIPAL', 'TEACHER', 'STUDENT'],
      icon: <Repeat size={18} color={Colors.indigoBrand} />,
    },
    {
      label: 'Online Quizzes & Results',
      route: '/(modules)/assessments',
      roles: ['PRINCIPAL', 'TEACHER', 'EXAM_CONTROLLER', 'STUDENT', 'PARENT'],
      icon: <Award size={18} color={Colors.amberBrand} />,
    },
    {
      label: 'Merit & Conduct Ledger',
      route: '/(modules)/conduct',
      roles: ['PRINCIPAL', 'TEACHER', 'WARDEN', 'STUDENT', 'PARENT'],
      icon: <Award size={18} color={Colors.emeraldBrand} />,
    },
  ];

  const isStudentOrParent = role === 'STUDENT' || role === 'PARENT';
  const visibleLinks = links.filter((item) => {
    if (!item.roles.includes(role as MobileUserRole)) return false;
    if (isStudentOrParent && item.residencyFilter) {
      return item.residencyFilter === studentType;
    }
    return true;
  });

  const handleSignOut = async () => {
    const ok = await confirm({
      title: 'Sign Out',
      message: 'Are you sure you want to sign out of Edu Sync AI?',
      confirmLabel: 'Sign Out',
      destructive: true,
    });
    if (ok) {
      await logout();
      router.replace('/(auth)/login');
    }
  };

  return (
    <ScreenShell title="All Modules" subtitle={`${formatRoleLabel(role)} Workspace`}>
      <ElevatedCard>
        <View style={styles.accountRow}>
          <View style={styles.avatar}>
            <Building2 size={20} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>{user?.name}</Text>
            <Text style={styles.userEmail}>{user?.email}</Text>
          </View>
          <Badge label={formatRoleLabel(role)} tone="green" />
        </View>
      </ElevatedCard>

      <View style={styles.grid}>
        {visibleLinks.map((item) => (
          <TouchableOpacity
            key={item.route}
            onPress={() => router.push(item.route as never)}
            style={styles.tile}
            activeOpacity={0.78}
          >
            <View style={styles.tileIcon}>{item.icon}</View>
            <Text style={styles.tileLabel} numberOfLines={2}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <PillButton
        label="Sign Out"
        variant="danger"
        size="lg"
        icon={<LogOut size={16} color="#FFFFFF" />}
        onPress={handleSignOut}
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: Radii.pill,
    backgroundColor: Colors.emeraldBrand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: { fontSize: 15, fontWeight: '900', color: Colors.textPrimary },
  userEmail: { fontSize: 12, color: Colors.textSecondary, marginTop: 1 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tile: {
    width: '48.4%',
    minHeight: 84,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 13,
    justifyContent: 'space-between',
  },
  tileIcon: {
    width: 34,
    height: 34,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  tileLabel: { fontSize: 13, fontWeight: '800', color: Colors.textPrimary, lineHeight: 17 },
});
