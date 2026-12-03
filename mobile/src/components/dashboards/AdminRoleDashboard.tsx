import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  GraduationCap,
  IndianRupee,
  ShieldAlert,
  Users,
} from 'lucide-react-native';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ElevatedCard } from '../ui/ElevatedCard';
import { StatCard, Badge } from '../ui/StatCard';
import { PillButton } from '../ui/PillButton';
import { EmptyState } from '../ui/Common';
import { Colors, Radii } from '../../theme/tokens';
import { formatINR, getStatusTone } from '../../utils/formatters';
import type { StudentRecord, SystemAlert } from '../../types';

export const AdminRoleDashboard: React.FC<{ onRegisterRefresh?: () => void }> = () => {
  const { user } = useAuth();
  const router = useRouter();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-dashboard', user?.role],
    queryFn: async () => {
      const [stuRes, tchRes, statusRes, dashRes, instRes] = await Promise.allSettled([
        API.get('/students', { params: { limit: 10 } }),
        API.get('/teachers'),
        API.get('/db-status'),
        API.get('/admin/dashboard'),
        isSuperAdmin ? API.get('/institutions') : Promise.resolve(null),
      ]);

      const students: StudentRecord[] =
        stuRes.status === 'fulfilled' ? stuRes.value.data?.students || [] : [];
      const studentTotal: number =
        stuRes.status === 'fulfilled'
          ? stuRes.value.data?.pagination?.total ?? stuRes.value.data?.count ?? students.length
          : 0;
      const teachersCount: number =
        tchRes.status === 'fulfilled'
          ? tchRes.value.data?.count ?? tchRes.value.data?.teachers?.length ?? 0
          : 0;
      const dbStatus =
        statusRes.status === 'fulfilled' ? statusRes.value.data : { connected: false };
      const dashData =
        dashRes.status === 'fulfilled' ? dashRes.value.data?.data || {} : {};
      const institutions =
        instRes.status === 'fulfilled' && instRes.value
          ? (instRes.value as { data?: { institutions?: Array<{ _id: string; code: string; name: string; type?: string; isActive?: boolean }> } }).data?.institutions || []
          : [];

      return { students, studentTotal, teachersCount, dbStatus, dashData, institutions };
    },
  });

  const stats = data?.dashData?.stats || {};
  const systemAlerts: SystemAlert[] = data?.dashData?.systemAlerts || [];
  const students = data?.students || [];

  return (
    <View style={styles.container}>
      <View style={styles.statusBanner}>
        <View style={styles.statusLeft}>
          <CheckCircle2
            size={18}
            color={data?.dbStatus?.connected ? Colors.emeraldDeep : Colors.amberBrand}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.statusTitle}>
              {data?.dbStatus?.connected ? 'MongoDB Atlas Online' : 'Checking Database...'}
            </Text>
            <Text style={styles.statusSub}>
              {stats.academicYear ? `Session ${stats.academicYear} • ` : ''}
              {isSuperAdmin ? 'Multi-Tenant Platform Control' : 'Live Institutional Overview'}
            </Text>
          </View>
        </View>
        <PillButton label="Refresh" variant="outline" size="sm" onPress={() => refetch()} />
      </View>

      <View style={styles.statsGrid}>
        <StatCard
          title={isSuperAdmin ? 'Institutions' : 'Total Students'}
          value={
            isLoading
              ? '...'
              : String(isSuperAdmin ? data?.institutions?.length || 0 : stats.totalStudents ?? data?.studentTotal ?? 0)
          }
          icon={
            isSuperAdmin ? (
              <Building2 size={20} color={Colors.blueBrand} />
            ) : (
              <Users size={20} color={Colors.emeraldBrand} />
            )
          }
          badgeText="Live DB"
          tone={isSuperAdmin ? 'blue' : 'green'}
        />
        <StatCard
          title="Faculty"
          value={isLoading ? '...' : String(stats.totalFaculty ?? data?.teachersCount ?? 0)}
          icon={<GraduationCap size={20} color={Colors.blueBrand} />}
          badgeText="Staff"
          tone="blue"
        />
        <StatCard
          title="Attendance"
          value={isLoading ? '...' : `${stats.attendanceAverage ?? 0}%`}
          icon={<CheckCircle2 size={20} color={Colors.indigoBrand} />}
          badgeText="Average"
          tone="indigo"
        />
        <StatCard
          title={isSuperAdmin ? 'Open Alerts' : 'Fee Collected'}
          value={
            isLoading
              ? '...'
              : isSuperAdmin
              ? `${stats.criticalAlertsCount ?? stats.activeComplaints ?? 0}`
              : formatINR(stats.totalRevenue || 0)
          }
          icon={
            isSuperAdmin ? (
              <ShieldAlert size={20} color={Colors.amberBrand} />
            ) : (
              <IndianRupee size={20} color={Colors.amberBrand} />
            )
          }
          badgeText={isSuperAdmin ? 'Alerts' : 'INR'}
          tone="amber"
        />
      </View>

      <View style={styles.quickRow}>
        <PillButton
          label="Register Student"
          variant="green"
          size="sm"
          style={{ flex: 1 }}
          onPress={() => router.push('/(modules)/students?create=1')}
        />
        <PillButton
          label="Timetable"
          variant="blue"
          size="sm"
          style={{ flex: 1 }}
          onPress={() => router.push('/(modules)/timetable')}
        />
      </View>

      <ElevatedCard title="Live System Alerts" subtitle="Real-time items requiring review">
        {systemAlerts.length === 0 ? (
          <Text style={styles.mutedText}>
            No urgent pending alerts in MongoDB. All institutional queues are clear.
          </Text>
        ) : (
          <View style={styles.listGap}>
            {systemAlerts.map((alert) => (
              <View key={alert.id} style={styles.alertRow}>
                <AlertTriangle size={16} color={Colors.amberBrand} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{alert.title}</Text>
                  <Text style={styles.rowSub}>{alert.description}</Text>
                </View>
                <Badge label={alert.severity.toUpperCase()} tone={getStatusTone(alert.severity)} />
              </View>
            ))}
          </View>
        )}
      </ElevatedCard>

      <ElevatedCard
        title="Recent Students"
        subtitle="Direct from MongoDB directory"
        rightAction={
          <TouchableOpacity onPress={() => router.push('/(modules)/students')}>
            <Text style={styles.linkText}>View All</Text>
          </TouchableOpacity>
        }
      >
        {students.length === 0 ? (
          <EmptyState
            icon={<Users size={22} color={Colors.textMuted} />}
            title="No Students Yet"
            description="Register your first student to populate the campus directory."
          />
        ) : (
          <View style={styles.listGap}>
            {students.slice(0, 5).map((stu) => (
              <TouchableOpacity
                key={stu._id}
                onPress={() => router.push('/(modules)/students')}
                style={styles.studentRow}
              >
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{stu.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{stu.name}</Text>
                  <Text style={styles.rowSub}>
                    {stu.studentId} • {stu.gradeClass} {stu.section}
                  </Text>
                </View>
                <Badge label={stu.status || 'Active'} tone={getStatusTone(stu.status)} />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ElevatedCard>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: 14 },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.emeraldTint,
    borderWidth: 1,
    borderColor: Colors.emeraldSoft,
    borderRadius: Radii.xl,
    padding: 14,
    gap: 10,
  },
  statusLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  statusTitle: { fontSize: 13, fontWeight: '800', color: Colors.emeraldDeep },
  statusSub: { fontSize: 11, color: Colors.textSecondary, marginTop: 1 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  quickRow: { flexDirection: 'row', gap: 10 },
  listGap: { gap: 10 },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: Radii.md,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    backgroundColor: Colors.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 14, fontWeight: '900', color: Colors.blueDeep },
  rowTitle: { fontSize: 13, fontWeight: '800', color: Colors.textPrimary },
  rowSub: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },
  mutedText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },
  linkText: { fontSize: 12, fontWeight: '800', color: Colors.blueBrand },
});
