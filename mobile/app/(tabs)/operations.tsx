import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  Bus,
  Calendar,
  CalendarCheck,
  CheckSquare,
  CreditCard,
  FileText,
  Home,
  Library,
  Receipt,
  Utensils,
} from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { ScreenShell } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { Colors, Radii } from '../../src/theme/tokens';

export default function OperationsTab() {
  const { user, studentType } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const role = user?.role || 'STUDENT';

  const getOperations = () => {
    if (role === 'STUDENT' || role === 'PARENT') {
      if (studentType === 'Hostel') {
        return {
          title: 'Hostel Residency',
          subtitle: 'Room, outpass & weekly mess menu',
          items: [
            {
              title: 'My Hostel Room & Block',
              subtitle: 'Warden contact, bed capacity & announcements',
              route: '/(modules)/hostel?tab=rooms',
              icon: <Home size={20} color={Colors.blueBrand} />,
            },
            {
              title: 'Gate Pass & Outpass',
              subtitle: 'Apply for leave/outpass and track approval',
              route: '/(modules)/hostel?tab=outpass',
              icon: <CalendarCheck size={20} color={Colors.emeraldBrand} />,
            },
            {
              title: 'Weekly Mess Menu',
              subtitle: 'Breakfast, lunch, snacks & dinner schedule',
              route: '/(modules)/hostel?tab=mess',
              icon: <Utensils size={20} color={Colors.amberBrand} />,
            },
            {
              title: 'Fees & Receipts',
              subtitle: 'Invoices & shareable PDF receipts',
              route: '/(modules)/finance',
              icon: <Receipt size={20} color={Colors.indigoBrand} />,
            },
          ],
        };
      }
      if (studentType !== 'Day Scholar') {
        return {
          title: 'Campus Services',
          subtitle: 'Enrollment type is not available yet',
          items: [{
            title: 'Fees & Receipts',
            subtitle: 'Invoices & shareable PDF receipts',
            route: '/(modules)/finance',
            icon: <Receipt size={20} color={Colors.indigoBrand} />,
          }],
        };
      }
      return {
        title: 'Campus Transport',
        subtitle: 'Day Scholar bus routes & timings',
        items: [
          {
            title: 'Bus Routes & Stops',
            subtitle: 'Morning pickup, evening drop & driver contact',
            route: '/(modules)/transport',
            icon: <Bus size={20} color={Colors.emeraldBrand} />,
          },
          {
            title: 'Fees & Receipts',
            subtitle: 'Invoices & shareable PDF receipts',
            route: '/(modules)/finance',
            icon: <Receipt size={20} color={Colors.indigoBrand} />,
          },
        ],
      };
    }

    if (role === 'ACCOUNTANT') {
      return {
        title: 'Cashier & Receipts',
        subtitle: 'Record payments & generate PDF receipts',
        items: [
          {
            title: 'Collect Fee Payment',
            subtitle: 'Cash, UPI, Card & Bank Transfer desk',
            route: '/(modules)/finance?tab=collect',
            icon: <CreditCard size={20} color={Colors.emeraldBrand} />,
          },
          {
            title: 'Receipts Repository',
            subtitle: 'Download & share official PDF receipts',
            route: '/(modules)/finance?tab=receipts',
            icon: <Receipt size={20} color={Colors.blueBrand} />,
          },
        ],
      };
    }

    if (role === 'LIBRARIAN') {
      return {
        title: 'Circulation Desk',
        subtitle: 'Issue, renew & return books',
        items: [
          {
            title: 'Issue & Return Books',
            subtitle: 'Checkout titles & process returns',
            route: '/(modules)/library?tab=circulation',
            icon: <Library size={20} color={Colors.emeraldBrand} />,
          },
          {
            title: 'Fines & Overdue',
            subtitle: 'Collect or waive circulation fines',
            route: '/(modules)/library?tab=fines',
            icon: <Receipt size={20} color={Colors.amberBrand} />,
          },
        ],
      };
    }

    if (role === 'WARDEN') {
      return {
        title: 'Hostel Operations',
        subtitle: 'Curfew attendance, outpass & mess',
        items: [
          {
            title: 'Night Curfew Attendance',
            subtitle: 'Mark resident check-ins & absences',
            route: '/(modules)/hostel?tab=attendance',
            icon: <CheckSquare size={20} color={Colors.emeraldBrand} />,
          },
          {
            title: 'Outpass Approvals',
            subtitle: 'Approve or reject student gate passes',
            route: '/(modules)/hostel?tab=outpass',
            icon: <CalendarCheck size={20} color={Colors.blueBrand} />,
          },
          {
            title: 'Mess & Complaints',
            subtitle: 'Meal schedule, visitors & repair tickets',
            route: '/(modules)/hostel?tab=mess',
            icon: <Utensils size={20} color={Colors.amberBrand} />,
          },
        ],
      };
    }

    if (role === 'TEACHER') {
      return {
        title: 'Coursework & Leaves',
        subtitle: 'Assignments, exams & leave desk',
        items: [
          {
            title: 'Assignments & Grading',
            subtitle: 'Post homework & review submissions',
            route: '/(modules)/assignments',
            icon: <FileText size={20} color={Colors.emeraldBrand} />,
          },
          {
            title: 'Leave Requests',
            subtitle: 'Apply for leave & review student leaves',
            route: '/(modules)/leaves',
            icon: <CalendarCheck size={20} color={Colors.blueBrand} />,
          },
        ],
      };
    }

    if (role === 'TRANSPORT_MANAGER') {
      return {
        title: 'Fleet Operations',
        subtitle: 'Live bus routes, maintenance & staff leave',
        items: [
          {
            title: 'Transport Routes',
            subtitle: 'Active bus routes, drivers & student riders',
            route: '/(modules)/transport',
            icon: <Bus size={20} color={Colors.emeraldBrand} />,
          },
          {
            title: 'Apply for Staff Leave',
            subtitle: 'Submit leave request to Principal / Admin',
            route: '/(modules)/leaves',
            icon: <CalendarCheck size={20} color={Colors.amberBrand} />,
          },
        ],
      };
    }

    if (role === 'EXAM_CONTROLLER') {
      return {
        title: 'Examination Operations',
        subtitle: 'Schedules, result publishing & staff leave',
        items: [
          {
            title: 'Exams & Results',
            subtitle: 'Inspect marks & exam records',
            route: '/(modules)/exams',
            icon: <FileText size={20} color={Colors.amberBrand} />,
          },
          {
            title: 'Timetable Overview',
            subtitle: 'Check class schedules before slot allocation',
            route: '/(modules)/timetable',
            icon: <Calendar size={20} color={Colors.blueBrand} />,
          },
          {
            title: 'Apply for Staff Leave',
            subtitle: 'Submit leave request to Principal / Admin',
            route: '/(modules)/leaves',
            icon: <CalendarCheck size={20} color={Colors.emeraldBrand} />,
          },
        ],
      };
    }

    if (role === 'RECEPTIONIST') {
      return {
        title: 'Front Desk Operations',
        subtitle: 'Admissions, visitors & staff leave',
        items: [
          {
            title: 'Admissions & Inquiries',
            subtitle: 'Review converted applications',
            route: '/(modules)/admissions',
            icon: <FileText size={20} color={Colors.indigoBrand} />,
          },
          {
            title: 'Apply for Staff Leave',
            subtitle: 'Submit leave request to Principal / Admin',
            route: '/(modules)/leaves',
            icon: <CalendarCheck size={20} color={Colors.amberBrand} />,
          },
        ],
      };
    }

    if (role === 'NURSE') {
      return {
        title: 'Clinic Operations',
        subtitle: 'Infirmary care, parent alerts & staff leave',
        items: [
          {
            title: 'Clinic Queue & Visits',
            subtitle: 'Open infirmary console on Dashboard',
            route: '/(tabs)/dashboard',
            icon: <CheckSquare size={20} color={Colors.emeraldBrand} />,
          },
          {
            title: 'Apply for Staff Leave',
            subtitle: 'Submit leave request to Principal / Admin',
            route: '/(modules)/leaves',
            icon: <CalendarCheck size={20} color={Colors.amberBrand} />,
          },
        ],
      };
    }

    if (role === 'SECURITY') {
      return {
        title: 'Gate & Outpass Ops',
        subtitle: 'Hostel outpasses, leaves & gate security',
        items: [
          {
            title: 'Hostel Outpasses',
            subtitle: 'Inspect active student outpasses',
            route: '/(modules)/hostel?tab=outpass',
            icon: <Home size={20} color={Colors.indigoBrand} />,
          },
          {
            title: 'Leave Requests',
            subtitle: 'Verify approved day-leave records',
            route: '/(modules)/leaves',
            icon: <CalendarCheck size={20} color={Colors.amberBrand} />,
          },
        ],
      };
    }

    // Principal Campus Operations
    return {
      title: 'Campus Operations',
      subtitle: 'Timetable, finance, hostel, transport & library',
      items: [
        {
          title: 'Timetable Manager',
          subtitle: 'Create & inspect class lecture periods',
          route: '/(modules)/timetable',
          icon: <Calendar size={20} color={Colors.blueBrand} />,
        },
        {
          title: 'Finance Overview',
          subtitle: 'Invoices, collections, receipts & dues',
          route: '/(modules)/finance',
          icon: <CreditCard size={20} color={Colors.emeraldBrand} />,
        },
        {
          title: 'Library, Hostel & Transport',
          subtitle: 'Campus infrastructure portals',
          route: '/(modules)/hostel',
          icon: <Home size={20} color={Colors.indigoBrand} />,
        },
        {
          title: 'Leave Approvals',
          subtitle: 'Review staff & student leave requests',
          route: '/(modules)/leaves',
          icon: <CalendarCheck size={20} color={Colors.amberBrand} />,
        },
      ],
    };
  };

  const config = getOperations();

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
