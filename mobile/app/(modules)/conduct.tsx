import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { FormField, ScreenShell } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { Badge } from '../../src/components/ui/StatCard';
import { Colors, Radii } from '../../src/theme/tokens';

export default function ConductMobileScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const role = user?.role || 'STUDENT';
  const [comment, setComment] = useState('');

  const conductQ = useQuery({
    queryKey: ['mobile-conduct'],
    queryFn: async () => (await API.get('/conduct/overview')).data,
  });

  const ackM = useMutation({
    mutationFn: async (id: string) => API.patch(`/conduct/${id}/acknowledge`, { parentComment: comment }),
    onSuccess: (res) => {
      showToast(res.data?.message || 'Acknowledged!', 'success');
      setComment('');
      queryClient.invalidateQueries({ queryKey: ['mobile-conduct'] });
    },
    onError: (err: any) => showToast(err.response?.data?.message || 'Failed to acknowledge', 'error'),
  });

  const d = conductQ.data || {};
  const records: any[] = d.records || [];
  const leaderboard: any[] = d.leaderboard || [];

  return (
    <ScreenShell
      title="Merit & Conduct Ledger"
      subtitle="Live House standings & student recognitions"
      refreshing={conductQ.isRefetching}
      onRefresh={() => conductQ.refetch()}
    >
      {d.awaitingApproval ? (
        <ElevatedCard title="Approval Pending">
          <Text style={styles.note}>Parent approval is pending before conduct records unlock.</Text>
        </ElevatedCard>
      ) : (
        <View style={styles.stack}>
          {leaderboard.length > 0 && (
            <ElevatedCard title="House Points Leaderboard" subtitle="Aggregated live from MongoDB">
              <View style={styles.gap}>
                {leaderboard.map((h: any, idx: number) => (
                  <View key={h.house} style={styles.topRow}>
                    <Text style={styles.title}>#{idx + 1} {h.house}</Text>
                    <Badge label={`${h.netPoints} pts`} tone="green" />
                  </View>
                ))}
              </View>
            </ElevatedCard>
          )}

          {role === 'PARENT' && (
            <ElevatedCard title="Parent Note (Optional)" subtitle="Included when acknowledging an entry">
              <FormField label="Remark" value={comment} onChangeText={setComment} placeholder="Noted, thank you..." />
            </ElevatedCard>
          )}

          <ElevatedCard title="Conduct & Merit Feed" subtitle={`${records.length} entries`}>
            {records.length === 0 ? (
              <Text style={styles.empty}>No conduct or merit entries recorded yet.</Text>
            ) : (
              <View style={styles.gap}>
                {records.map((r: any) => (
                  <View key={r._id} style={styles.item}>
                    <View style={styles.topRow}>
                      <Text style={styles.title}>{r.title}</Text>
                      <Badge label={`${r.points >= 0 ? `+${r.points}` : r.points} pts`} tone={r.points >= 0 ? 'green' : 'rose'} />
                    </View>
                    <Text style={styles.sub}>{r.studentName} • {r.house} • {r.category}</Text>
                    {r.description ? <Text style={styles.sub}>{r.description}</Text> : null}
                    {r.parentAcknowledged ? (
                      <Badge label="Parent Acknowledged" tone="blue" />
                    ) : role === 'PARENT' ? (
                      <PillButton label="Acknowledge" size="sm" onPress={() => ackM.mutate(r._id)} />
                    ) : null}
                  </View>
                ))}
              </View>
            )}
          </ElevatedCard>
        </View>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  gap: { gap: 10 },
  item: { padding: 12, borderRadius: Radii.md, backgroundColor: Colors.surfaceMuted, borderWidth: 1, borderColor: Colors.border, gap: 5 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 13, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary },
  note: { fontSize: 13, color: Colors.amberBrand, fontWeight: '700' },
  empty: { fontSize: 13, color: Colors.textMuted, textAlign: 'center', paddingVertical: 14 },
});
