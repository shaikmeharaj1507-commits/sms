import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Plus, Trash2 } from 'lucide-react-native';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { useConfirm } from '../../src/context/ConfirmContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { Badge } from '../../src/components/ui/StatCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { EmptyState } from '../../src/components/ui/Common';
import { Colors } from '../../src/theme/tokens';
import { formatDate, getStatusTone } from '../../src/utils/formatters';

interface EventItem {
  _id: string;
  title: string;
  description?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  location?: string;
  sourceType?: 'EVENT' | 'NOTICE';
}

export default function EventsModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const queryClient = useQueryClient();

  const canManage = user?.role === 'PRINCIPAL';
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'Academic',
    startDate: new Date().toISOString().split('T')[0],
    location: '',
    description: '',
  });

  const eventsQ = useQuery({
    queryKey: ['campus-events'],
    queryFn: async () => {
      const res = await API.get('/admin/events');
      return (res.data?.data || res.data?.events || []) as EventItem[];
    },
  });

  const createM = useMutation({
    mutationFn: () =>
      API.post('/admin/events', {
        ...form,
        endDate: form.startDate,
        organizer: user?.name || 'Principal Office',
      }),
    onSuccess: () => {
      setShowAdd(false);
      setForm({ ...form, title: '', location: '', description: '' });
      queryClient.invalidateQueries({ queryKey: ['campus-events'] });
      showToast('Calendar event published!', 'success');
    },
    onError: () => showToast('Failed to publish event.', 'error'),
  });

  const deleteM = useMutation({
    mutationFn: (id: string) => API.delete(`/admin/events/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campus-events'] });
      showToast('Event deleted.', 'info');
    },
  });

  return (
    <ScreenShell
      title="Academic Calendar"
      subtitle="Events, Holidays & Notice Timeline"
      showBack
      refreshing={eventsQ.isRefetching}
      onRefresh={() => eventsQ.refetch()}
      rightAction={
        canManage ? (
          <PillButton
            label={showAdd ? 'Close' : 'Add Event'}
            size="sm"
            variant="green"
            icon={<Plus size={14} color="#FFFFFF" />}
            onPress={() => setShowAdd(!showAdd)}
          />
        ) : null
      }
    >
      {showAdd && canManage && (
        <ElevatedCard title="Publish Campus Event">
          <View style={{ gap: 10 }}>
            <FormField
              label="Event Title"
              required
              value={form.title}
              onChangeText={(v) => setForm({ ...form, title: v })}
              placeholder="e.g. Annual Science Exhibition"
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <FormField
                  label="Date (YYYY-MM-DD)"
                  required
                  value={form.startDate}
                  onChangeText={(v) => setForm({ ...form, startDate: v })}
                />
              </View>
              <View style={{ flex: 1 }}>
                <FormField
                  label="Category"
                  value={form.category}
                  onChangeText={(v) => setForm({ ...form, category: v })}
                />
              </View>
            </View>
            <FormField
              label="Location"
              value={form.location}
              onChangeText={(v) => setForm({ ...form, location: v })}
              placeholder="Campus Auditorium"
            />
            <FormField
              label="Description"
              multiline
              value={form.description}
              onChangeText={(v) => setForm({ ...form, description: v })}
            />
            <PillButton
              label="Publish Event"
              variant="green"
              loading={createM.isPending}
              onPress={() => {
                if (!form.title.trim() || !form.startDate.trim()) {
                  showToast('Title and date are required.', 'error');
                  return;
                }
                createM.mutate();
              }}
            />
          </View>
        </ElevatedCard>
      )}

      {(eventsQ.data || []).length === 0 ? (
        <EmptyState
          icon={<Calendar size={22} color={Colors.textMuted} />}
          title="No Upcoming Events"
          description="Published academic calendar events will appear here."
        />
      ) : (
        (eventsQ.data || []).map((ev) => (
          <ElevatedCard key={ev._id}>
            <View style={styles.rowBetween}>
              <Badge label={ev.category || 'Event'} tone={getStatusTone(ev.category)} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={styles.date}>{formatDate(ev.startDate)}</Text>
                {canManage && ev.sourceType !== 'NOTICE' && (
                  <TouchableOpacity
                    onPress={async () => {
                      const ok = await confirm({
                        title: 'Remove Event',
                        message: `Delete "${ev.title}" from the calendar?`,
                        confirmLabel: 'Delete',
                        destructive: true,
                      });
                      if (ok) deleteM.mutate(ev._id);
                    }}
                  >
                    <Trash2 size={16} color={Colors.roseBrand} />
                  </TouchableOpacity>
                )}
              </View>
            </View>
            <Text style={styles.title}>{ev.title}</Text>
            {ev.description ? <Text style={styles.desc}>{ev.description}</Text> : null}
            {ev.location ? <Text style={styles.meta}>Venue: {ev.location}</Text> : null}
          </ElevatedCard>
        ))
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  date: { fontSize: 11, fontWeight: '700', color: Colors.textMuted },
  title: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary, marginTop: 8 },
  desc: { fontSize: 13, color: Colors.textSecondary, marginTop: 4, lineHeight: 19 },
  meta: { fontSize: 11, fontWeight: '700', color: Colors.blueBrand, marginTop: 6 },
});
