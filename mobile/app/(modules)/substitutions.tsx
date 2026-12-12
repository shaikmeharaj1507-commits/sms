import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { ScreenShell } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { Badge } from '../../src/components/ui/StatCard';
import { Colors, Radii } from '../../src/theme/tokens';

export default function SubstitutionsMobileScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const role = user?.role || 'TEACHER';
  const todayStr = new Date().toISOString().split('T')[0];

  const subQ = useQuery({
    queryKey: ['mobile-substitutions', todayStr],
    queryFn: async () => (await API.get('/substitutions/overview', { params: { date: todayStr } })).data,
  });

  const statusM = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => API.patch(`/substitutions/${id}/status`, { status }),
    onSuccess: (res) => {
      showToast(res.data?.message || 'Cover status updated', 'success');
      queryClient.invalidateQueries({ queryKey: ['mobile-substitutions'] });
    },
    onError: (err: any) => showToast(err.response?.data?.message || 'Update failed', 'error'),
  });

  const subs: any[] = subQ.data?.substitutions || [];

  return (
    <ScreenShell
      title="Substitution & Proxy Desk"
      subtitle={`Daily cover schedule (${todayStr})`}
      refreshing={subQ.isRefetching}
      onRefresh={() => subQ.refetch()}
    >
      <ElevatedCard title="Assigned Proxy Periods" subtitle="Live Timetable & Leave cross-check">
        {subs.length === 0 ? (
          <Text style={styles.empty}>No proxy covers assigned for today.</Text>
        ) : (
          <View style={styles.gap}>
            {subs.map((s: any) => (
              <View key={s._id} style={styles.item}>
                <View style={styles.topRow}>
                  <Text style={styles.title}>{s.gradeClass}-{s.section} • {s.subject}</Text>
                  <Badge label={s.status} tone={s.status === 'COMPLETED' ? 'green' : s.status === 'ACKNOWLEDGED' ? 'blue' : 'amber'} />
                </View>
                <Text style={styles.sub}>{s.period} ({s.timeSlot || s.dayOfWeek})</Text>
                <Text style={styles.sub}>Cover: {s.substituteTeacherName} (for {s.absentTeacherName})</Text>
                {role === 'TEACHER' && s.status === 'ASSIGNED' && (
                  <PillButton label="Acknowledge Cover" size="sm" onPress={() => statusM.mutate({ id: s._id, status: 'ACKNOWLEDGED' })} />
                )}
                {role === 'TEACHER' && s.status === 'ACKNOWLEDGED' && (
                  <PillButton label="Mark Completed" size="sm" onPress={() => statusM.mutate({ id: s._id, status: 'COMPLETED' })} />
                )}
              </View>
            ))}
          </View>
        )}
      </ElevatedCard>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 10 },
  item: { padding: 12, borderRadius: Radii.md, backgroundColor: Colors.surfaceMuted, borderWidth: 1, borderColor: Colors.border, gap: 5 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 13, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary },
  empty: { fontSize: 13, color: Colors.textMuted, textAlign: 'center', paddingVertical: 14 },
});
