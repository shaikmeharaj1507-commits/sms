import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckSquare } from 'lucide-react-native';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { StatCard, Badge } from '../../src/components/ui/StatCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { EmptyState } from '../../src/components/ui/Common';
import { Colors, Radii } from '../../src/theme/tokens';
import { formatDate, getStatusTone } from '../../src/utils/formatters';
import type { StudentRecord } from '../../src/types';

type AttStatus = 'Present' | 'Absent' | 'Late';

export default function AttendanceModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const canMark = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'].includes(
    user?.role || ''
  );

  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [gradeClass, setGradeClass] = useState('Grade 10');
  const [section, setSection] = useState('A');
  const [statusMap, setStatusMap] = useState<Record<string, AttStatus>>({});

  // Student / Parent personal attendance
  const myAttQ = useQuery({
    queryKey: ['my-attendance'],
    enabled: !canMark,
    queryFn: async () => {
      const res = await API.get('/attendance/my-attendance');
      return res.data as {
        studentName: string;
        totalDays: number;
        presentCount: number;
        lateCount: number;
        absentCount: number;
        percentage: number | null;
        records: Array<{ _id: string; date: string; status: string; markedBy?: string }>;
      };
    },
  });

  // Teacher / Admin class roster
  const classStudentsQ = useQuery({
    queryKey: ['attendance-roster', gradeClass, section],
    enabled: canMark,
    queryFn: async () => {
      const res = await API.get('/students', { params: { grade: gradeClass, section } });
      return (res.data?.students || []) as StudentRecord[];
    },
  });

  const existingAttQ = useQuery({
    queryKey: ['attendance-existing', date, gradeClass, section],
    enabled: canMark,
    queryFn: async () => {
      const res = await API.get('/attendance', { params: { date, gradeClass, section } });
      return (res.data?.records || []) as Array<{ studentEmail: string; status: AttStatus }>;
    },
  });

  useEffect(() => {
    const next: Record<string, AttStatus> = {};
    (classStudentsQ.data || []).forEach((s) => {
      next[s.email] = 'Present';
    });
    (existingAttQ.data || []).forEach((r) => {
      if (r.studentEmail) next[r.studentEmail] = r.status;
    });
    setStatusMap(next);
  }, [classStudentsQ.data, existingAttQ.data]);

  const submitM = useMutation({
    mutationFn: () => {
      const records = (classStudentsQ.data || []).map((s) => ({
        studentId: s.studentId,
        studentName: s.name,
        studentEmail: s.email,
        rollNo: s.rollNo,
        gradeClass: s.gradeClass,
        section: s.section,
        status: statusMap[s.email] || 'Present',
      }));
      return API.post('/attendance', { date, gradeClass, section, records });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['attendance-existing'] });
      queryClient.invalidateQueries({ queryKey: ['students'] });
      showToast(res.data?.message || 'Attendance saved!', 'success');
    },
    onError: () => showToast('Failed to save attendance.', 'error'),
  });

  if (!canMark) {
    const d = myAttQ.data;
    return (
      <ScreenShell
        title="My Attendance"
        subtitle="Real-time attendance log"
        showBack
        refreshing={myAttQ.isRefetching}
        onRefresh={() => myAttQ.refetch()}
      >
        <View style={styles.statsRow}>
          <StatCard
            title="Overall %"
            value={d?.percentage !== null && d?.percentage !== undefined ? `${d.percentage}%` : 'N/A'}
            icon={<CheckSquare size={20} color={Colors.emeraldBrand} />}
            tone="green"
          />
          <StatCard
            title="Present Days"
            value={String(d?.presentCount ?? 0)}
            icon={<CheckSquare size={20} color={Colors.blueBrand} />}
            badgeText={`${d?.absentCount ?? 0} Absent`}
            tone="blue"
          />
        </View>

        {(d?.records || []).length === 0 ? (
          <EmptyState
            icon={<CheckSquare size={22} color={Colors.textMuted} />}
            title="No Attendance Records"
            description="Daily attendance marked by your teachers will appear here."
          />
        ) : (
          (d?.records || []).map((rec) => (
            <ElevatedCard key={rec._id}>
              <View style={styles.rowBetween}>
                <View>
                  <Text style={styles.title}>{formatDate(rec.date)}</Text>
                  <Text style={styles.sub}>{rec.markedBy || 'Faculty'}</Text>
                </View>
                <Badge label={rec.status} tone={getStatusTone(rec.status)} />
              </View>
            </ElevatedCard>
          ))
        )}
      </ScreenShell>
    );
  }

  return (
    <ScreenShell
      title="Mark Attendance"
      subtitle="Batch class attendance marker"
      showBack
      refreshing={classStudentsQ.isRefetching}
      onRefresh={() => {
        classStudentsQ.refetch();
        existingAttQ.refetch();
      }}
    >
      <ElevatedCard title="Class Filter">
        <View style={{ gap: 10 }}>
          <FormField label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <FormField label="Grade / Class" value={gradeClass} onChangeText={setGradeClass} />
            </View>
            <View style={{ flex: 1 }}>
              <FormField label="Section" value={section} onChangeText={setSection} />
            </View>
          </View>
        </View>
      </ElevatedCard>

      {(classStudentsQ.data || []).length === 0 ? (
        <EmptyState
          icon={<CheckSquare size={22} color={Colors.textMuted} />}
          title="No Students in Filter"
          description="Try another Grade/Section or register students first."
        />
      ) : (
        <View style={{ gap: 10 }}>
          {(classStudentsQ.data || []).map((stu) => {
            const current = statusMap[stu.email] || 'Present';
            return (
              <ElevatedCard key={stu._id}>
                <Text style={styles.title}>{stu.name}</Text>
                <Text style={styles.sub}>
                  Roll {stu.rollNo} • {stu.studentId}
                </Text>
                <View style={styles.attBtnRow}>
                  {(['Present', 'Late', 'Absent'] as const).map((st) => {
                    const active = current === st;
                    return (
                      <TouchableOpacity
                        key={st}
                        onPress={() => setStatusMap((prev) => ({ ...prev, [stu.email]: st }))}
                        style={[
                          styles.attBtn,
                          active &&
                            (st === 'Present'
                              ? styles.attPresent
                              : st === 'Late'
                              ? styles.attLate
                              : styles.attAbsent),
                        ]}
                      >
                        <Text style={[styles.attText, active && styles.attTextActive]}>{st}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ElevatedCard>
            );
          })}

          <PillButton
            label={`Submit Attendance (${classStudentsQ.data?.length || 0} Students)`}
            variant="green"
            size="lg"
            loading={submitM.isPending}
            onPress={() => submitM.mutate()}
          />
        </View>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  statsRow: { flexDirection: 'row', gap: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  attBtnRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  attBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attPresent: { backgroundColor: Colors.emeraldSoft, borderColor: Colors.emeraldBrand },
  attLate: { backgroundColor: Colors.amberSoft, borderColor: Colors.amberBrand },
  attAbsent: { backgroundColor: Colors.roseSoft, borderColor: Colors.roseBrand },
  attText: { fontSize: 12, fontWeight: '800', color: Colors.textSecondary },
  attTextActive: { color: Colors.textPrimary },
});
