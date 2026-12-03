import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  CalendarCheck,
  CheckSquare,
  Clock,
  FileText,
  GraduationCap,
  Users,
} from 'lucide-react-native';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ElevatedCard } from '../ui/ElevatedCard';
import { StatCard, Badge } from '../ui/StatCard';
import { PillButton } from '../ui/PillButton';
import { Colors, Radii } from '../../theme/tokens';
import { getTodayName } from '../../utils/formatters';
import type { LeaveRecord, TimetableSlot } from '../../types';

export const TeacherRoleDashboard: React.FC = () => {
  const { user } = useAuth();
  const router = useRouter();
  const today = getTodayName();

  const { data, isLoading } = useQuery({
    queryKey: ['teacher-dashboard', user?.email],
    queryFn: async () => {
      const [stuRes, timeRes, asgRes, allocRes, leaveRes] = await Promise.allSettled([
        API.get('/students', { params: { limit: 1 } }),
        API.get('/timetable'),
        API.get('/assignments'),
        API.get('/allocations'),
        API.get('/leaves'),
      ]);

      const studentCount =
        stuRes.status === 'fulfilled'
          ? stuRes.value.data?.pagination?.total ?? stuRes.value.data?.count ?? 0
          : 0;
      const timetable: TimetableSlot[] =
        timeRes.status === 'fulfilled' ? timeRes.value.data?.timetable || [] : [];
      const assignmentsCount =
        asgRes.status === 'fulfilled'
          ? asgRes.value.data?.count ?? asgRes.value.data?.assignments?.length ?? 0
          : 0;
      const allocations: Array<{ teacherEmail?: string }> =
        allocRes.status === 'fulfilled' ? allocRes.value.data?.allocations || [] : [];
      const myAllocations = user?.email
        ? allocations.filter((a) => a.teacherEmail?.toLowerCase() === user.email.toLowerCase())
        : allocations;
      const leaves: LeaveRecord[] =
        leaveRes.status === 'fulfilled' ? leaveRes.value.data?.leaves || [] : [];

      return { studentCount, timetable, assignmentsCount, myAllocations, leaves };
    },
  });

  const todaysSlots = (data?.timetable || []).filter(
    (s) => s.day?.toLowerCase() === today.toLowerCase()
  );
  const pendingLeaves = (data?.leaves || []).filter((l) => l.status === 'PENDING_APPROVAL');

  return (
    <View style={styles.container}>
      <View style={styles.quickActions}>
        <PillButton
          label="Mark Attendance"
          variant="green"
          size="md"
          style={{ flex: 1 }}
          icon={<CheckSquare size={16} color="#FFFFFF" />}
          onPress={() => router.push('/(modules)/attendance')}
        />
        <PillButton
          label="Post Assignment"
          variant="blue"
          size="md"
          style={{ flex: 1 }}
          icon={<FileText size={16} color="#FFFFFF" />}
          onPress={() => router.push('/(modules)/assignments')}
        />
      </View>

      <View style={styles.statsGrid}>
        <StatCard
          title="Lecture Slots"
          value={isLoading ? '...' : String(data?.timetable.length || 0)}
          icon={<BookOpen size={20} color={Colors.blueBrand} />}
          badgeText="Schedule"
          tone="blue"
        />
        <StatCard
          title="Students"
          value={isLoading ? '...' : String(data?.studentCount || 0)}
          icon={<Users size={20} color={Colors.emeraldBrand} />}
          badgeText="Enrolled"
          tone="green"
        />
        <StatCard
          title="Assignments"
          value={isLoading ? '...' : String(data?.assignmentsCount || 0)}
          icon={<FileText size={20} color={Colors.indigoBrand} />}
          badgeText="Active"
          tone="indigo"
        />
        <StatCard
          title="My Classes"
          value={isLoading ? '...' : String(data?.myAllocations.length || 0)}
          icon={<GraduationCap size={20} color={Colors.amberBrand} />}
          badgeText="Allocated"
          tone="amber"
        />
      </View>

      <ElevatedCard
        title={`Today's Lectures (${today})`}
        subtitle="Admin-assigned lecture periods"
        rightAction={
          <PillButton
            label="Timetable"
            size="sm"
            variant="outline"
            onPress={() => router.push('/(modules)/timetable')}
          />
        }
      >
        {todaysSlots.length === 0 ? (
          <Text style={styles.muted}>No lecture periods scheduled for {today}.</Text>
        ) : (
          <View style={styles.listGap}>
            {todaysSlots.map((slot) => (
              <View key={slot._id} style={styles.rowCard}>
                <Clock size={16} color={Colors.blueBrand} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>
                    {slot.subject} • {slot.gradeClass} {slot.section ? `- ${slot.section}` : ''}
                  </Text>
                  <Text style={styles.rowSub}>
                    {slot.timeSlot} {slot.roomNo ? `• Room ${slot.roomNo}` : ''}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ElevatedCard>

      <ElevatedCard
        title="Pending Leave Approvals"
        subtitle="Student leave requests awaiting review"
        rightAction={
          <PillButton
            label="Open Leaves"
            size="sm"
            variant="outline"
            onPress={() => router.push('/(modules)/leaves')}
          />
        }
      >
        {pendingLeaves.length === 0 ? (
          <Text style={styles.muted}>No pending leave requests right now.</Text>
        ) : (
          <View style={styles.listGap}>
            {pendingLeaves.slice(0, 4).map((l) => (
              <View key={l._id} style={styles.rowCard}>
                <CalendarCheck size={16} color={Colors.amberBrand} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{l.applicantName || 'Student'}</Text>
                  <Text style={styles.rowSub} numberOfLines={1}>
                    {l.reason}
                  </Text>
                </View>
                <Badge label="Pending" tone="amber" />
              </View>
            ))}
          </View>
        )}
      </ElevatedCard>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: 14 },
  quickActions: { flexDirection: 'row', gap: 10 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  listGap: { gap: 10 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: Radii.md,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  rowTitle: { fontSize: 13, fontWeight: '800', color: Colors.textPrimary },
  rowSub: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },
  muted: { fontSize: 13, color: Colors.textSecondary },
});
