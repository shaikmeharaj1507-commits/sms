import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  Award,
  BookOpen,
  Bus,
  Clock,
  FileText,
  Home,
  MapPin,
} from 'lucide-react-native';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ElevatedCard } from '../ui/ElevatedCard';
import { StatCard, Badge } from '../ui/StatCard';
import { PillButton } from '../ui/PillButton';
import { Colors, Radii } from '../../theme/tokens';
import { formatDate, getTodayName } from '../../utils/formatters';
import type {
  AssignmentRecord,
  HostelRoomRecord,
  NoticeRecord,
  StudentRecord,
  TimetableSlot,
  TransportRouteRecord,
} from '../../types';

export const StudentRoleDashboard: React.FC = () => {
  const { user, setStudentTypeMode } = useAuth();
  const router = useRouter();
  const today = getTodayName();

  const { data, isLoading } = useQuery({
    queryKey: ['student-dashboard', user?._id],
    queryFn: async () => {
      const stuRes = await API.get('/students/me');
      const student: StudentRecord | null = stuRes.data?.student || null;
      if (student?.studentType) {
        await setStudentTypeMode(student.studentType);
      }

      const [timeRes, asgRes, subRes, notRes, roomRes, routeRes] = await Promise.allSettled([
        API.get('/timetable', {
          params: { gradeClass: student?.gradeClass || '', section: student?.section || '' },
        }),
        API.get('/assignments'),
        API.get('/assignments/my-submissions'),
        API.get('/notices'),
        API.get('/hostel/residents'),
        API.get('/transport/routes'),
      ]);

      const timetable: TimetableSlot[] =
        timeRes.status === 'fulfilled' ? timeRes.value.data?.timetable || [] : [];
      const assignments: AssignmentRecord[] =
        asgRes.status === 'fulfilled' ? asgRes.value.data?.assignments || [] : [];
      const submissions: Array<{ assignmentId?: { _id?: string } | string }> =
        subRes.status === 'fulfilled' ? subRes.value.data?.submissions || [] : [];
      const notices: NoticeRecord[] =
        notRes.status === 'fulfilled' ? notRes.value.data?.notices || [] : [];
      const rooms: HostelRoomRecord[] =
        roomRes.status === 'fulfilled' ? roomRes.value.data?.residents || roomRes.value.data?.data || [] : [];
      const routes: TransportRouteRecord[] =
        routeRes.status === 'fulfilled' ? routeRes.value.data?.routes || [] : [];

      return { student, timetable, assignments, submissions, notices, rooms, routes };
    },
  });

  const stu = data?.student;
  const isHostel = stu?.studentType === 'Hostel';
  const isDayScholar = stu?.studentType === 'Day Scholar';
  const todaysSlots = (data?.timetable || []).filter(
    (t) => t.day?.toLowerCase() === today.toLowerCase()
  );

  const submittedIds = new Set(
    (data?.submissions || []).map((s) =>
      typeof s.assignmentId === 'object' ? s.assignmentId?._id : s.assignmentId
    )
  );

  const matchedRoom = (data?.rooms || []).find(
    (r) =>
      r.blockName?.toLowerCase() === stu?.hostelBlock?.toLowerCase() &&
      r.roomNo?.toLowerCase() === stu?.hostelRoom?.toLowerCase()
  );

  const matchedRoute = (data?.routes || []).find(
    (r) => r.routeName?.toLowerCase() === stu?.busRoute?.toLowerCase()
  );

  return (
    <View style={styles.container}>
      <ElevatedCard>
        <View style={styles.heroRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(stu?.name || user?.name || 'S').charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroName}>{stu?.name || user?.name}</Text>
            <Text style={styles.heroMeta}>
              {stu ? `${stu.gradeClass} • Sec ${stu.section} • Roll ${stu.rollNo}` : 'Loading profile...'}
            </Text>
            <View style={{ marginTop: 6 }}>
              <Badge
                label={isHostel ? 'Hostel Resident' : isDayScholar ? 'Day Scholar' : 'Enrollment pending'}
                tone={isHostel ? 'blue' : isDayScholar ? 'green' : 'amber'}
              />
            </View>
          </View>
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
          badgeText="Live"
          tone="green"
        />
        <StatCard
          title="Assignments"
          value={isLoading ? '...' : `${data?.assignments.length || 0}`}
          icon={<FileText size={20} color={Colors.blueBrand} />}
          badgeText={`${submittedIds.size} Done`}
          tone="blue"
        />
      </View>

      {/* Strict Day Scholar vs Hostel Mode Card */}
      {isHostel ? (
        <ElevatedCard
          title="Hostel Accommodation"
          subtitle="Assigned residency quarters"
          rightAction={
            <PillButton
              label="Hostel Hub"
              size="sm"
              variant="blue"
              onPress={() => router.push('/(tabs)/operations')}
            />
          }
        >
          <View style={styles.infoRow}>
            <Home size={18} color={Colors.blueBrand} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>
                {stu?.hostelBlock || 'Block Unassigned'} • {stu?.hostelRoom || 'Room Unassigned'}
              </Text>
              <Text style={styles.rowSub}>
                {matchedRoom?.wardenName
                  ? `Warden: ${matchedRoom.wardenName} (${matchedRoom.wardenPhone || 'On Duty'})`
                  : 'Update hostel details in Profile if unassigned.'}
              </Text>
            </View>
          </View>
        </ElevatedCard>
      ) : isDayScholar ? (
        <ElevatedCard
          title="Campus Bus & Commute"
          subtitle="Day Scholar transport assignment"
          rightAction={
            <PillButton
              label="View Route"
              size="sm"
              variant="green"
              onPress={() => router.push('/(tabs)/operations')}
            />
          }
        >
          <View style={styles.infoRow}>
            <Bus size={18} color={Colors.emeraldBrand} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>
                {stu?.busRoute || 'No Bus Route Assigned'}
              </Text>
              <Text style={styles.rowSub}>
                {matchedRoute
                  ? `Driver: ${matchedRoute.driver} • Pickup: ${matchedRoute.morningPickup || 'Check schedule'}`
                  : stu?.busStop
                  ? `Stop: ${stu.busStop}`
                  : 'Select your bus route in Profile.'}
              </Text>
            </View>
          </View>
        </ElevatedCard>
      ) : (
        <ElevatedCard title="Campus Services" subtitle="Enrollment type is not available yet">
          <Text style={styles.muted}>Contact the school office to confirm your residency and commute details.</Text>
        </ElevatedCard>
      )}

      <ElevatedCard
        title={`Today's Schedule (${today})`}
        subtitle="Live lecture timetable"
        rightAction={
          <PillButton
            label="Full Week"
            size="sm"
            variant="outline"
            onPress={() => router.push('/(modules)/timetable')}
          />
        }
      >
        {todaysSlots.length === 0 ? (
          <Text style={styles.muted}>No lecture slots scheduled for {today}.</Text>
        ) : (
          <View style={{ gap: 10 }}>
            {todaysSlots.map((slot) => (
              <View key={slot._id} style={styles.slotRow}>
                <View style={styles.slotIcon}>
                  <Clock size={15} color={Colors.blueDeep} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{slot.subject}</Text>
                  <Text style={styles.rowSub}>
                    {slot.timeSlot} {slot.room || slot.roomNo ? `• ${slot.room || slot.roomNo}` : ''}
                    {slot.teacherName ? ` • ${slot.teacherName}` : ''}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ElevatedCard>

      <ElevatedCard
        title="Upcoming Coursework"
        subtitle="Assignments for your class"
        rightAction={
          <PillButton
            label="All Tasks"
            size="sm"
            variant="outline"
            onPress={() => router.push('/(modules)/assignments')}
          />
        }
      >
        {(data?.assignments || []).length === 0 ? (
          <Text style={styles.muted}>No assignments posted for your class yet.</Text>
        ) : (
          <View style={{ gap: 10 }}>
            {(data?.assignments || []).slice(0, 4).map((asg) => {
              const done = submittedIds.has(asg._id);
              return (
                <View key={asg._id} style={styles.slotRow}>
                  <BookOpen size={16} color={Colors.emeraldBrand} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{asg.title}</Text>
                    <Text style={styles.rowSub}>
                      {asg.subject} • Due {formatDate(asg.deadline || asg.dueDate)}
                    </Text>
                  </View>
                  <Badge label={done ? 'Submitted' : 'Pending'} tone={done ? 'green' : 'amber'} />
                </View>
              );
            })}
          </View>
        )}
      </ElevatedCard>

      <View style={styles.quickActions}>
        <PillButton
          label="Fee Invoices"
          variant="blue"
          size="sm"
          style={{ flex: 1 }}
          onPress={() => router.push('/(modules)/finance')}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: 14 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: Radii.pill,
    backgroundColor: Colors.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 20, fontWeight: '900', color: Colors.emeraldDeep },
  heroName: { fontSize: 17, fontWeight: '900', color: Colors.textPrimary },
  heroMeta: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  statsGrid: { flexDirection: 'row', gap: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: Radii.md,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  slotIcon: {
    width: 34,
    height: 34,
    borderRadius: Radii.md,
    backgroundColor: Colors.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontSize: 13, fontWeight: '800', color: Colors.textPrimary },
  rowSub: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },
  muted: { fontSize: 13, color: Colors.textSecondary },
  quickActions: { flexDirection: 'row', gap: 10 },
});
