import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Calendar,
  CheckSquare,
  FileSearch,
  FileText,
  GraduationCap,
  Users,
} from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { ScreenShell } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { Colors, Radii } from '../../src/theme/tokens';

interface HubItem {
  title: string;
  subtitle: string;
  route: string;
  icon: React.ReactNode;
}

export default function AcademicsTab() {
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const role = user?.role || 'STUDENT';

  const getItems = (): { title: string; subtitle: string; items: HubItem[] } => {
    if (role === 'ACCOUNTANT') {
      return {
        title: 'Invoices & Fee Ledgers',
        subtitle: 'Student billing & pending dues',
        items: [
          {
            title: 'Student Fee Ledgers',
            subtitle: 'View invoices, paid amounts & assign plans',
            route: '/(modules)/finance?tab=invoices',
            icon: <FileText size={20} color={Colors.blueBrand} />,
          },
          {
            title: 'Pending & Due Fees',
            subtitle: 'Defaulters list & reminders',
            route: '/(modules)/finance?tab=dues',
            icon: <CheckSquare size={20} color={Colors.amberBrand} />,
          },
          {
            title: 'Fee Structures & Expenses',
            subtitle: 'View class fee plans and expenses',
            route: '/(modules)/finance?tab=structures',
            icon: <BookOpen size={20} color={Colors.emeraldBrand} />,
          },
        ],
      };
    }

    if (role === 'LIBRARIAN') {
      return {
        title: 'Library Catalog',
        subtitle: 'Search books, ISBN & copies',
        items: [
          {
            title: 'Book Inventory',
            subtitle: 'Browse, add or remove catalog titles',
            route: '/(modules)/library?tab=catalog',
            icon: <BookOpen size={20} color={Colors.blueBrand} />,
          },
          {
            title: 'Overdue & Fines',
            subtitle: 'Track overdue loans and collect fines',
            route: '/(modules)/library?tab=fines',
            icon: <FileSearch size={20} color={Colors.amberBrand} />,
          },
        ],
      };
    }

    if (role === 'WARDEN') {
      return {
        title: 'Rooms & Residents',
        subtitle: 'Hostel inventory & student beds',
        items: [
          {
            title: 'Rooms & Blocks',
            subtitle: 'Room capacity, occupancy & allocations',
            route: '/(modules)/hostel?tab=rooms',
            icon: <Users size={20} color={Colors.emeraldBrand} />,
          },
          {
            title: 'Hostel Residents',
            subtitle: 'Active student allocations & checkout',
            route: '/(modules)/hostel?tab=residents',
            icon: <GraduationCap size={20} color={Colors.blueBrand} />,
          },
        ],
      };
    }

    if (role === 'TRANSPORT_MANAGER') {
      return {
        title: 'Fleet & Routes',
        subtitle: 'Bus routes, boarding & student transport directory',
        items: [
          {
            title: 'Transport Routes & Vehicles',
            subtitle: 'Manage routes, vehicles & stops',
            route: '/(modules)/transport',
            icon: <Users size={20} color={Colors.emeraldBrand} />,
          },
          {
            title: 'Student Directory',
            subtitle: 'Verify rider addresses & guardian phones',
            route: '/(modules)/students',
            icon: <GraduationCap size={20} color={Colors.blueBrand} />,
          },
          {
            title: 'Live Trip & Fuel Console',
            subtitle: 'Start trips, update checkpoints & log maintenance',
            route: '/(tabs)/dashboard',
            icon: <CheckSquare size={20} color={Colors.indigoBrand} />,
          },
        ],
      };
    }

    if (role === 'EXAM_CONTROLLER') {
      return {
        title: 'Exam Control',
        subtitle: 'Exam halls, timetable & result moderation',
        items: [
          {
            title: 'Exams & Result Publishing',
            subtitle: 'Inspect marks, schedules & publish results',
            route: '/(modules)/exams',
            icon: <FileSearch size={20} color={Colors.amberBrand} />,
          },
          {
            title: 'Classes & Subjects',
            subtitle: 'Review active grades, sections & subjects',
            route: '/(modules)/academics',
            icon: <BookOpen size={20} color={Colors.indigoBrand} />,
          },
          {
            title: 'Student Candidates',
            subtitle: 'Check enrolled students across classes',
            route: '/(modules)/students',
            icon: <Users size={20} color={Colors.emeraldBrand} />,
          },
          {
            title: 'Exam Desk & Slots',
            subtitle: 'Assign exam halls & batch publish from desk',
            route: '/(tabs)/dashboard',
            icon: <Calendar size={20} color={Colors.blueBrand} />,
          },
        ],
      };
    }

    if (role === 'RECEPTIONIST') {
      return {
        title: 'Front Desk & Admissions',
        subtitle: 'Visitor check-in, inquiries & admissions',
        items: [
          {
            title: 'Admissions Registry',
            subtitle: 'Track inquiries converted to applications',
            route: '/(modules)/admissions',
            icon: <FileText size={20} color={Colors.indigoBrand} />,
          },
          {
            title: 'Student Directory',
            subtitle: 'Look up parents, classes & emergency contacts',
            route: '/(modules)/students',
            icon: <Users size={20} color={Colors.emeraldBrand} />,
          },
          {
            title: 'Visitor & Inquiry Console',
            subtitle: 'Issue badges & log walk-in inquiries',
            route: '/(tabs)/dashboard',
            icon: <CheckSquare size={20} color={Colors.blueBrand} />,
          },
        ],
      };
    }

    if (role === 'NURSE') {
      return {
        title: 'Campus Clinic',
        subtitle: 'Student health records & infirmary care',
        items: [
          {
            title: 'Infirmary & Health Profiles',
            subtitle: 'Allergies, vitals, visits & parent pickup alerts',
            route: '/(tabs)/dashboard',
            icon: <CheckSquare size={20} color={Colors.emeraldBrand} />,
          },
          {
            title: 'Student Directory',
            subtitle: 'Verify student class & guardian phone numbers',
            route: '/(modules)/students',
            icon: <Users size={20} color={Colors.blueBrand} />,
          },
        ],
      };
    }

    if (role === 'SECURITY') {
      return {
        title: 'Campus Gate & Passes',
        subtitle: 'Leave passes, hostel outpasses & visitor badges',
        items: [
          {
            title: 'Gate Scanner & Pass Log',
            subtitle: 'Verify leave, outpass & visitor badges live',
            route: '/(tabs)/dashboard',
            icon: <CheckSquare size={20} color={Colors.emeraldBrand} />,
          },
          {
            title: 'Student Directory',
            subtitle: 'Confirm student IDs & guardian details',
            route: '/(modules)/students',
            icon: <Users size={20} color={Colors.blueBrand} />,
          },
        ],
      };
    }

    if (role === 'PRINCIPAL') {
      return {
        title: 'People & Directories',
        subtitle: 'Students, faculty & admissions',
        items: [
          {
            title: 'Student Directory',
            subtitle: 'Search, register, and view student profiles',
            route: '/(modules)/students',
            icon: <Users size={20} color={Colors.emeraldBrand} />,
          },
          {
            title: 'Faculty & Staff',
            subtitle: 'Manage teachers & subject allocations',
            route: '/(modules)/faculty',
            icon: <GraduationCap size={20} color={Colors.blueBrand} />,
          },
          {
            title: 'Admissions Desk',
            subtitle: 'Review & approve student applications',
            route: '/(modules)/admissions',
            icon: <FileText size={20} color={Colors.indigoBrand} />,
          },
          {
            title: 'Classes, Subjects & Departments',
            subtitle: 'Academic curriculum & sections',
            route: '/(modules)/academics',
            icon: <BookOpen size={20} color={Colors.amberBrand} />,
          },
        ],
      };
    }

    // Teacher, Student, Parent
    return {
      title: role === 'TEACHER' ? 'Classes & Teaching' : 'Academic Hub',
      subtitle: 'Timetable, attendance, assignments & exams',
      items: [
        {
          title: role === 'TEACHER' ? 'Mark Class Attendance' : 'My Attendance Report',
          subtitle: role === 'TEACHER' ? 'Record daily present/absent/late' : 'Live attendance history & %',
          route: '/(modules)/attendance',
          icon: <CheckSquare size={20} color={Colors.emeraldBrand} />,
        },
        {
          title: 'Class Timetable',
          subtitle: 'Day-by-day lecture schedule',
          route: '/(modules)/timetable',
          icon: <Calendar size={20} color={Colors.blueBrand} />,
        },
        {
          title: 'Assignments & Coursework',
          subtitle: role === 'TEACHER' ? 'Create tasks & grade submissions' : 'View briefs & submit work',
          route: '/(modules)/assignments',
          icon: <FileText size={20} color={Colors.indigoBrand} />,
        },
        {
          title: 'Exams & Results',
          subtitle: 'Exam dates & published marksheets',
          route: '/(modules)/exams',
          icon: <FileSearch size={20} color={Colors.amberBrand} />,
        },
        ...(role === 'TEACHER'
          ? [
              {
                title: 'Class Students',
                subtitle: 'View enrolled students & profiles',
                route: '/(modules)/students',
                icon: <Users size={20} color={Colors.emeraldDeep} />,
              },
            ]
          : []),
      ],
    };
  };

  const config = getItems();

  return (
    <ScreenShell
      title={config.title}
      subtitle={config.subtitle}
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true);
        await queryClient.invalidateQueries();
        setRefreshing(false);
      }}
    >
      <ElevatedCard>
        <View style={styles.list}>
          {config.items.map((item) => (
            <TouchableOpacity
              key={item.route + item.title}
              onPress={() => router.push(item.route as never)}
              style={styles.row}
              activeOpacity={0.75}
            >
              <View style={styles.iconBox}>{item.icon}</View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{item.title}</Text>
                <Text style={styles.rowSub}>{item.subtitle}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ElevatedCard>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    minHeight: 60,
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontSize: 14, fontWeight: '800', color: Colors.textPrimary },
  rowSub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
});
