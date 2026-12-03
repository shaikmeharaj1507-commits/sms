import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Clock, Plus, Trash2 } from 'lucide-react-native';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { useConfirm } from '../../src/context/ConfirmContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { EmptyState } from '../../src/components/ui/Common';
import { Colors, Radii } from '../../src/theme/tokens';
import { getTodayName } from '../../src/utils/formatters';
import type { TimetableSlot } from '../../src/types';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function TimetableModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const queryClient = useQueryClient();

  const isAdmin = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(user?.role || '');
  const [selectedDay, setSelectedDay] = useState(getTodayName());
  const [showAdd, setShowAdd] = useState(false);

  const [form, setForm] = useState({
    timeSlot: '09:00 - 09:45 AM',
    subject: '',
    gradeClass: 'Grade 10',
    section: 'A',
    room: '',
    teacherName: '',
  });

  const timetableQ = useQuery({
    queryKey: ['timetable-list'],
    queryFn: async () => {
      const res = await API.get('/timetable');
      return (res.data?.timetable || []) as TimetableSlot[];
    },
  });

  const createM = useMutation({
    mutationFn: () =>
      API.post('/timetable', {
        ...form,
        day: selectedDay,
      }),
    onSuccess: () => {
      setShowAdd(false);
      setForm({ ...form, subject: '', room: '' });
      queryClient.invalidateQueries({ queryKey: ['timetable-list'] });
      showToast('Lecture period scheduled!', 'success');
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to schedule period.';
      showToast(msg, 'error');
    },
  });

  const deleteM = useMutation({
    mutationFn: (id: string) => API.delete(`/timetable/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timetable-list'] });
      showToast('Period deleted.', 'info');
    },
  });

  const daySlots = (timetableQ.data || []).filter(
    (s) => s.day?.toLowerCase() === selectedDay.toLowerCase()
  );

  return (
    <ScreenShell
      title="Class Timetable"
      subtitle="Live MongoDB Lecture Matrix"
      showBack
      refreshing={timetableQ.isRefetching}
      onRefresh={() => timetableQ.refetch()}
      rightAction={
        isAdmin ? (
          <PillButton
            label={showAdd ? 'Close' : 'Add Slot'}
            size="sm"
            variant="green"
            icon={<Plus size={14} color="#FFFFFF" />}
            onPress={() => setShowAdd(!showAdd)}
          />
        ) : null
      }
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayRow}>
        {DAYS.map((day) => {
          const active = day === selectedDay;
          return (
            <TouchableOpacity
              key={day}
              onPress={() => setSelectedDay(day)}
              style={[styles.dayChip, active && styles.dayChipActive]}
            >
              <Text style={[styles.dayText, active && styles.dayTextActive]}>{day.slice(0, 3)}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {showAdd && isAdmin && (
        <ElevatedCard title={`Schedule for ${selectedDay}`}>
          <View style={{ gap: 10 }}>
            <FormField
              label="Time Slot"
              required
              value={form.timeSlot}
              onChangeText={(v) => setForm({ ...form, timeSlot: v })}
            />
            <FormField
              label="Subject"
              required
              value={form.subject}
              onChangeText={(v) => setForm({ ...form, subject: v })}
              placeholder="e.g. Mathematics"
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <FormField
                  label="Class"
                  required
                  value={form.gradeClass}
                  onChangeText={(v) => setForm({ ...form, gradeClass: v })}
                />
              </View>
              <View style={{ flex: 1 }}>
                <FormField
                  label="Section"
                  value={form.section}
                  onChangeText={(v) => setForm({ ...form, section: v })}
                />
              </View>
            </View>
            <FormField
              label="Room"
              value={form.room}
              onChangeText={(v) => setForm({ ...form, room: v })}
              placeholder="Room 204"
            />
            <FormField
              label="Teacher Name"
              value={form.teacherName}
              onChangeText={(v) => setForm({ ...form, teacherName: v })}
              placeholder="Faculty name"
            />
            <PillButton
              label="Save Lecture Slot"
              variant="green"
              loading={createM.isPending}
              onPress={() => {
                if (!form.subject.trim() || !form.timeSlot.trim()) {
                  showToast('Subject and time slot are required.', 'error');
                  return;
                }
                createM.mutate();
              }}
            />
          </View>
        </ElevatedCard>
      )}

      {daySlots.length === 0 ? (
        <EmptyState
          icon={<Calendar size={22} color={Colors.textMuted} />}
          title={`No Periods on ${selectedDay}`}
          description="Periods assigned by administration will show here."
        />
      ) : (
        daySlots.map((slot) => (
          <ElevatedCard key={slot._id}>
            <View style={styles.slotRow}>
              <View style={styles.slotIcon}>
                <Clock size={18} color={Colors.blueDeep} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{slot.subject}</Text>
                <Text style={styles.sub}>
                  {slot.timeSlot} • {slot.gradeClass} {slot.section ? `- ${slot.section}` : ''}
                </Text>
                <Text style={styles.sub}>
                  {slot.room || slot.roomNo || 'Room TBD'}
                  {slot.teacherName ? ` • ${slot.teacherName}` : ''}
                </Text>
              </View>
              {isAdmin && (
                <TouchableOpacity
                  onPress={async () => {
                    const ok = await confirm({
                      title: 'Delete Period',
                      message: `Delete ${slot.subject} (${slot.timeSlot})?`,
                      confirmLabel: 'Delete',
                      destructive: true,
                    });
                    if (ok) deleteM.mutate(slot._id);
                  }}
                >
                  <Trash2 size={16} color={Colors.roseBrand} />
                </TouchableOpacity>
              )}
            </View>
          </ElevatedCard>
        ))
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  dayRow: { gap: 8, paddingVertical: 2 },
  dayChip: {
    paddingHorizontal: 16,
    minHeight: 40,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayChipActive: { backgroundColor: Colors.emeraldBrand, borderColor: Colors.emeraldBrand },
  dayText: { fontSize: 13, fontWeight: '800', color: Colors.textSecondary },
  dayTextActive: { color: '#FFFFFF' },
  slotRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  slotIcon: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    backgroundColor: Colors.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
});
