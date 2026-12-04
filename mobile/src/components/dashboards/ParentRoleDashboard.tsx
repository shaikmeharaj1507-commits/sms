import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Award, Bus, FileText, Home, MessageSquare } from 'lucide-react-native';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ElevatedCard } from '../ui/ElevatedCard';
import { StatCard, Badge } from '../ui/StatCard';
import { PillButton } from '../ui/PillButton';
import { Colors, Radii } from '../../theme/tokens';
import type { StudentRecord } from '../../types';

export const ParentRoleDashboard: React.FC = () => {
  const { user, setStudentTypeMode } = useAuth();
  const router = useRouter();

  const { data, isLoading } = useQuery({
    queryKey: ['parent-dashboard', user?._id],
    queryFn: async () => {
      const stuRes = await API.get('/students/me');
      const student: StudentRecord | null = stuRes.data?.student || null;
      const awaitingApproval = Boolean(stuRes.data?.awaitingApproval) || !student;
      if (awaitingApproval || !student) {
        return {
          awaitingApproval: true,
          student: null,
          assignmentsCount: 0,
          submissionsCount: 0,
          messagesCount: 0,
        };
      }
      if (student?.studentType) {
        await setStudentTypeMode(student.studentType);
      }

      const [asgRes, subRes, msgRes] = await Promise.allSettled([
        API.get('/assignments'),
        API.get('/assignments/my-submissions'),
        API.get('/communication/messages', {
          params: { studentEmail: student.email },
        }),
      ]);

      return {
        awaitingApproval: false,
        student,
        assignmentsCount:
          asgRes.status === 'fulfilled' ? (asgRes.value.data?.assignments || []).length : 0,
        submissionsCount:
          subRes.status === 'fulfilled' ? (subRes.value.data?.submissions || []).length : 0,
        messagesCount:
          msgRes.status === 'fulfilled' ? (msgRes.value.data?.messages || []).length : 0,
      };
    },
  });

  if (!isLoading && data?.awaitingApproval) {
    return (
      <View style={styles.container}>
        <ElevatedCard
          title="Parent Account Pending Approval"
          subtitle="Child linking required by Administration"
        >
          <Text style={styles.rowSub}>
            Your parent account ({user?.email}) has not been linked to a student profile yet. Once
            Administration approves and links your child&apos;s roll number on the Web Portal, their
            attendance, homework, fee invoices, and teacher messages will appear automatically here.
          </Text>
        </ElevatedCard>
      </View>
    );
  }

  const stu = data?.student;
  const isHostel = stu?.studentType === 'Hostel';
  const isDayScholar = stu?.studentType === 'Day Scholar';

  return (
    <View style={styles.container}>
      <ElevatedCard title="Child Academic Profile" subtitle="Synchronized live with student record">
        <Text style={styles.childName}>{stu?.name || user?.name}</Text>
        <Text style={styles.childMeta}>
          {stu ? `${stu.gradeClass} • Section ${stu.section} • Roll ${stu.rollNo}` : 'Loading...'}
        </Text>
        <View style={{ marginTop: 8 }}>
          <Badge
            label={isHostel ? 'Hostel Resident' : isDayScholar ? 'Day Scholar' : 'Enrollment pending'}
            tone={isHostel ? 'blue' : isDayScholar ? 'green' : 'amber'}
          />
        </View>
      </ElevatedCard>

      <View style={styles.statsGrid}>
        <StatCard
          title="Attendance"
          value={
            isLoading
              ? '...'
              : stu?.attendancePercent !== null && stu?.attendancePercent !== undefined
              ? `${stu.attendancePercent}%`
              : 'N/A'
          }
          icon={<Award size={20} color={Colors.emeraldBrand} />}
          tone="green"
        />
        <StatCard
          title="Homework"
          value={isLoading ? '...' : `${data?.submissionsCount || 0}/${data?.assignmentsCount || 0}`}
          icon={<FileText size={20} color={Colors.blueBrand} />}
          tone="blue"
        />
      </View>

      <ElevatedCard title={isHostel ? 'Child Hostel Quarters' : isDayScholar ? 'Child Bus Route' : 'Campus Services'}>
        <View style={styles.row}>
          {isHostel ? (
            <Home size={18} color={Colors.blueBrand} />
          ) : isDayScholar ? (
            <Bus size={18} color={Colors.emeraldBrand} />
          ) : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>
              {isHostel
                ? `${stu?.hostelBlock || 'Block Unassigned'} • ${stu?.hostelRoom || 'Room Unassigned'}`
                : isDayScholar ? stu?.busRoute || 'No Bus Route Assigned' : 'Residency details have not been assigned.'}
            </Text>
            <Text style={styles.rowSub}>
              {isHostel
                ? 'View mess menu, curfew & outpass approvals in Hostel tab.'
                : isDayScholar && stu?.busStop
                ? `Pickup Stop: ${stu.busStop}`
                : isDayScholar ? 'View transport routes in Bus tab.' : 'Contact the school office for enrollment details.'}
            </Text>
          </View>
        </View>
      </ElevatedCard>

      <ElevatedCard title="Parent-Teacher Desk" subtitle={`${data?.messagesCount || 0} messages on record`}>
        <View style={styles.actions}>
          <PillButton
            label="Message Teacher"
            variant="green"
            size="md"
            style={{ flex: 1 }}
            icon={<MessageSquare size={16} color="#FFFFFF" />}
            onPress={() => router.push('/(tabs)/notices')}
          />
          <PillButton
            label="Fee Invoices"
            variant="blue"
            size="md"
            style={{ flex: 1 }}
            onPress={() => router.push('/(modules)/finance')}
          />
        </View>
      </ElevatedCard>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: 14 },
  childName: { fontSize: 18, fontWeight: '900', color: Colors.textPrimary },
  childMeta: { fontSize: 12, color: Colors.textSecondary, marginTop: 3 },
  statsGrid: { flexDirection: 'row', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTitle: { fontSize: 14, fontWeight: '800', color: Colors.textPrimary },
  rowSub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 10 },
});
