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

export default function PtmMobileScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const role = user?.role || 'PARENT';
  const canManage = ['PRINCIPAL', 'TEACHER', 'INSTITUTION_ADMIN'].includes(role);

  const [title, setTitle] = useState('Parent-Teacher Meeting');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('11:00');
  const [agenda, setAgenda] = useState('');

  const ptmQ = useQuery({
    queryKey: ['mobile-ptm-overview'],
    queryFn: async () => (await API.get('/ptm/overview')).data,
  });

  const createM = useMutation({
    mutationFn: async () => API.post('/ptm/sessions', { title, date, startTime, endTime, slotDurationMinutes: 15 }),
    onSuccess: (res) => {
      showToast(res.data?.message || 'PTM slots created!', 'success');
      queryClient.invalidateQueries({ queryKey: ['mobile-ptm-overview'] });
    },
    onError: (err: any) => showToast(err.response?.data?.message || 'Unable to publish PTM slots', 'error'),
  });

  const bookM = useMutation({
    mutationFn: async (slotId: string) => API.post(`/ptm/slots/${slotId}/book`, { agendaNotes: agenda }),
    onSuccess: (res) => {
      showToast(res.data?.message || 'PTM slot booked!', 'success');
      setAgenda('');
      queryClient.invalidateQueries({ queryKey: ['mobile-ptm-overview'] });
    },
    onError: (err: any) => showToast(err.response?.data?.message || 'Booking failed', 'error'),
  });

  const completeM = useMutation({
    mutationFn: async (slotId: string) => API.patch(`/ptm/slots/${slotId}/complete`, { meetingOutcomeNotes: 'Completed via mobile' }),
    onSuccess: () => {
      showToast('PTM completed!', 'success');
      queryClient.invalidateQueries({ queryKey: ['mobile-ptm-overview'] });
    },
  });

  const cancelM = useMutation({
    mutationFn: async (slotId: string) => API.patch(`/ptm/slots/${slotId}/cancel`),
    onSuccess: () => {
      showToast('Slot cancelled', 'success');
      queryClient.invalidateQueries({ queryKey: ['mobile-ptm-overview'] });
    },
  });

  const data = ptmQ.data || {};
  const slots: any[] = data.slots || [];

  return (
    <ScreenShell
      title="PTM Scheduler"
      subtitle="Live 1-on-1 Parent-Teacher slots"
      refreshing={ptmQ.isRefetching}
      onRefresh={() => ptmQ.refetch()}
    >
      {data.awaitingApproval ? (
        <ElevatedCard title="Approval Pending">
          <Text style={styles.note}>Your parent account must be approved before PTM slots unlock.</Text>
        </ElevatedCard>
      ) : (
        <View style={styles.stack}>
          {canManage && (
            <ElevatedCard title="Generate Bookable PTM Slots" subtitle="Creates 15-min slots in MongoDB">
              <View style={styles.gap}>
                <FormField label="Session Title" value={title} onChangeText={setTitle} />
                <FormField label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} />
                <View style={styles.row2}>
                  <View style={{ flex: 1 }}>
                    <FormField label="Start (HH:MM)" value={startTime} onChangeText={setStartTime} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <FormField label="End (HH:MM)" value={endTime} onChangeText={setEndTime} />
                  </View>
                </View>
                <PillButton label="Publish PTM Slots" loading={createM.isPending} onPress={() => createM.mutate()} />
              </View>
            </ElevatedCard>
          )}

          {role === 'PARENT' && (
            <ElevatedCard title="Discussion Agenda (Optional)" subtitle="Attached when booking an available slot">
              <FormField label="Topic / Questions" value={agenda} onChangeText={setAgenda} placeholder="Attendance, math marks..." />
            </ElevatedCard>
          )}

          <ElevatedCard title="Live PTM Slots" subtitle={`${slots.length} total slots`}>
            {slots.length === 0 ? (
              <Text style={styles.empty}>No PTM slots published yet.</Text>
            ) : (
              <View style={styles.gap}>
                {slots.map((s: any) => (
                  <View key={s._id} style={styles.item}>
                    <View style={styles.topRow}>
                      <Text style={styles.title}>{s.date} • {s.startTime} - {s.endTime}</Text>
                      <Badge label={s.status} tone={s.status === 'BOOKED' ? 'blue' : s.status === 'COMPLETED' ? 'green' : 'slate'} />
                    </View>
                    <Text style={styles.sub}>Faculty: {s.teacherName} • {s.venueOrLink || s.mode}</Text>
                    {s.parentName ? <Text style={styles.sub}>Parent: {s.parentName} ({s.studentName})</Text> : null}
                    {role === 'PARENT' && s.status === 'AVAILABLE' && (
                      <PillButton label="Book Slot" size="sm" onPress={() => bookM.mutate(s._id)} />
                    )}
                    {role === 'PARENT' && s.status === 'BOOKED' && (
                      <PillButton label="Release Booking" variant="outline" size="sm" onPress={() => cancelM.mutate(s._id)} />
                    )}
                    {canManage && s.status === 'BOOKED' && (
                      <View style={styles.row2}>
                        <PillButton label="Complete" size="sm" onPress={() => completeM.mutate(s._id)} />
                        <PillButton label="Cancel" variant="outline" size="sm" onPress={() => cancelM.mutate(s._id)} />
                      </View>
                    )}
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
  row2: { flexDirection: 'row', gap: 10 },
  item: { padding: 12, borderRadius: Radii.md, backgroundColor: Colors.surfaceMuted, borderWidth: 1, borderColor: Colors.border, gap: 6 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 13, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary },
  note: { fontSize: 13, color: Colors.amberBrand, fontWeight: '700' },
  empty: { fontSize: 13, color: Colors.textMuted, textAlign: 'center', paddingVertical: 14 },
});
