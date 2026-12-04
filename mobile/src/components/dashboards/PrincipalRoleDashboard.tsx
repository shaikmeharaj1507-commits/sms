import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarCheck,
  CheckCircle2,
  GraduationCap,
  IndianRupee,
  UserPlus,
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
import type { LeaveRecord, StudentRecord } from '../../types';

export const PrincipalRoleDashboard: React.FC = () => {
  const { academicYear, institutionName } = useAuth();
  const router = useRouter();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['principal-dashboard'],
    queryFn: async () => {
      const [stuRes, tchRes, admRes, leaveRes, finRes, attRes] = await Promise.allSettled([
        API.get('/students', { params: { limit: 6 } }),
        API.get('/teachers'),
        API.get('/admissions'),
        API.get('/leaves'),
        API.get('/finance/receipts'),
        API.get('/attendance'),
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
      const admissions: Array<{ status: string }> =
        admRes.status === 'fulfilled' ? admRes.value.data?.applications || admRes.value.data?.data || [] : [];
      const pendingAdmissions = admissions.filter((a) => a.status === 'UNDER_REVIEW').length;
      const leaves: LeaveRecord[] =
        leaveRes.status === 'fulfilled' ? leaveRes.value.data?.leaves || [] : [];
      const pendingLeaves = leaves.filter((l) => l.status === 'PENDING_APPROVAL');
      const receipts: Array<{ amountPaid?: number }> =
        finRes.status === 'fulfilled' ? finRes.value.data?.data || [] : [];
      const totalRevenue = receipts.reduce((s, r) => s + (r.amountPaid || 0), 0);
      const attRecords: Array<{ status: string }> =
        attRes.status === 'fulfilled' ? attRes.value.data?.records || [] : [];
      const presentAtt = attRecords.filter((a) => a.status === 'Present' || a.status === 'Late').length;
      const attendanceAverage =
        attRecords.length > 0 ? Number(((presentAtt / attRecords.length) * 100).toFixed(1)) : 0;

      return {
        students,
        studentTotal,
        teachersCount,
        pendingAdmissions,
        pendingLeaves,
        totalRevenue,
        attendanceAverage,
      };
    },
  });

  return (
    <View style={styles.container}>
      <View style={styles.banner}>
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerTitle}>{institutionName}</Text>
          <Text style={styles.bannerSub}>
            Principal Executive Desk{academicYear ? ` • Session ${academicYear}` : ''}
          </Text>
        </View>
        <PillButton label="Refresh" variant="outline" size="sm" onPress={() => refetch()} />
      </View>

      <View style={styles.statsGrid}>
        <StatCard
          title="Students"
          value={isLoading ? '...' : String(data?.studentTotal ?? 0)}
          icon={<Users size={20} color={Colors.emeraldBrand} />}
          tone="green"
        />
        <StatCard
          title="Faculty"
          value={isLoading ? '...' : String(data?.teachersCount ?? 0)}
          icon={<GraduationCap size={20} color={Colors.blueBrand} />}
          tone="blue"
        />
        <StatCard
          title="Attendance"
          value={isLoading ? '...' : `${data?.attendanceAverage ?? 0}%`}
          icon={<CheckCircle2 size={20} color={Colors.indigoBrand} />}
          tone="indigo"
        />
        <StatCard
          title="Fee Receipts"
          value={isLoading ? '...' : formatINR(data?.totalRevenue || 0)}
          icon={<IndianRupee size={20} color={Colors.amberBrand} />}
          tone="amber"
        />
      </View>

      <View style={styles.quickRow}>
        <PillButton
          label={`Admissions (${data?.pendingAdmissions || 0})`}
          variant="blue"
          size="sm"
          style={{ flex: 1 }}
          icon={<UserPlus size={15} color="#FFFFFF" />}
          onPress={() => router.push('/(modules)/admissions')}
        />
        <PillButton
          label={`Leaves (${data?.pendingLeaves.length || 0})`}
          variant="green"
          size="sm"
          style={{ flex: 1 }}
          icon={<CalendarCheck size={15} color="#FFFFFF" />}
          onPress={() => router.push('/(modules)/leaves')}
        />
      </View>

      <ElevatedCard
        title="Pending Leave Approvals"
        rightAction={
          <TouchableOpacity onPress={() => router.push('/(modules)/leaves')}>
            <Text style={styles.linkText}>Review All</Text>
          </TouchableOpacity>
        }
      >
        {(data?.pendingLeaves || []).length === 0 ? (
          <Text style={styles.muted}>No pending leave applications.</Text>
        ) : (
          <View style={styles.listGap}>
            {(data?.pendingLeaves || []).slice(0, 4).map((l) => (
              <View key={l._id} style={styles.rowCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{l.applicantName || 'Member'}</Text>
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

      <ElevatedCard
        title="Recent Students"
        rightAction={
          <TouchableOpacity onPress={() => router.push('/(modules)/students')}>
            <Text style={styles.linkText}>Directory</Text>
          </TouchableOpacity>
        }
      >
        {(data?.students || []).length === 0 ? (
          <EmptyState
            icon={<Users size={22} color={Colors.textMuted} />}
            title="No Students Yet"
            description="Enrolled students appear here."
          />
        ) : (
          <View style={styles.listGap}>
            {(data?.students || []).slice(0, 5).map((stu) => (
              <View key={stu._id} style={styles.rowCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{stu.name}</Text>
                  <Text style={styles.rowSub}>
                    {stu.studentId} • {stu.gradeClass} {stu.section}
                  </Text>
                </View>
                <Badge label={stu.status || 'Active'} tone={getStatusTone(stu.status)} />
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
  banner: {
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
  bannerTitle: { fontSize: 14, fontWeight: '900', color: Colors.emeraldDeep },
  bannerSub: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  quickRow: { flexDirection: 'row', gap: 10 },
  listGap: { gap: 10 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  linkText: { fontSize: 12, fontWeight: '800', color: Colors.blueBrand },
});
