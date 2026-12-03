import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, Check, Home, Plus, Utensils, X } from 'lucide-react-native';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { Badge } from '../../src/components/ui/StatCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { EmptyState } from '../../src/components/ui/Common';
import { Colors, Radii } from '../../src/theme/tokens';
import { getStatusTone } from '../../src/utils/formatters';
import type { HostelRoomRecord } from '../../src/types';

export default function HostelModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ tab?: string }>();

  const isWarden = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN'].includes(
    user?.role || ''
  );

  const [tab, setTab] = useState<'rooms' | 'residents' | 'outpass' | 'attendance' | 'mess'>(
    (params.tab as 'rooms' | 'residents' | 'outpass' | 'attendance' | 'mess') || 'rooms'
  );
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [showOutpassForm, setShowOutpassForm] = useState(false);

  const [roomForm, setRoomForm] = useState({
    blockName: 'Tagore Block A',
    roomNo: '',
    capacity: '2',
    wardenName: '',
    wardenPhone: '',
  });

  const [outpassForm, setOutpassForm] = useState({
    destination: '',
    reason: '',
    departureDate: new Date().toISOString().split('T')[0],
    returnDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
  });

  const roomsQ = useQuery({
    queryKey: ['hostel-rooms'],
    queryFn: async () => {
      const res = await API.get('/hostel/rooms');
      return (res.data?.rooms || []) as HostelRoomRecord[];
    },
  });

  const residentsQ = useQuery({
    queryKey: ['hostel-residents'],
    enabled: isWarden && (tab === 'residents' || tab === 'attendance'),
    queryFn: async () => {
      const res = await API.get('/hostel/residents');
      return (res.data?.residents || []) as Array<{
        _id: string;
        studentId?: string;
        studentName: string;
        blockName: string;
        roomNo: string;
        status: string;
      }>;
    },
  });

  const outpassesQ = useQuery({
    queryKey: ['hostel-outpasses'],
    enabled: tab === 'outpass',
    queryFn: async () => {
      const res = await API.get('/hostel/outpass');
      return (res.data?.outpasses || []) as Array<{
        _id: string;
        studentName: string;
        destination?: string;
        reason: string;
        departureDate?: string;
        returnDate?: string;
        status: string;
      }>;
    },
  });

  const messQ = useQuery({
    queryKey: ['hostel-mess'],
    enabled: tab === 'mess',
    queryFn: async () => {
      const res = await API.get('/hostel/mess');
      return (res.data?.menu || res.data?.mess || []) as Array<{
        _id?: string;
        day: string;
        breakfast?: string;
        lunch?: string;
        snacks?: string;
        dinner?: string;
      }>;
    },
  });

  const addRoomM = useMutation({
    mutationFn: () =>
      API.post('/hostel/rooms', {
        ...roomForm,
        capacity: Number(roomForm.capacity) || 2,
      }),
    onSuccess: () => {
      setShowAddRoom(false);
      setRoomForm({ ...roomForm, roomNo: '' });
      queryClient.invalidateQueries({ queryKey: ['hostel-rooms'] });
      showToast('Hostel room added!', 'success');
    },
    onError: () => showToast('Failed to add room.', 'error'),
  });

  const createOutpassM = useMutation({
    mutationFn: () =>
      API.post('/hostel/outpass', {
        studentName: user?.name || 'Student',
        studentEmail: user?.email,
        ...outpassForm,
      }),
    onSuccess: () => {
      setShowOutpassForm(false);
      setOutpassForm({ ...outpassForm, destination: '', reason: '' });
      queryClient.invalidateQueries({ queryKey: ['hostel-outpasses'] });
      showToast('Outpass request submitted!', 'success');
    },
    onError: () => showToast('Failed to submit outpass.', 'error'),
  });

  const updateOutpassM = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      API.put(`/hostel/outpass/${id}/status`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hostel-outpasses'] });
      queryClient.invalidateQueries({ queryKey: ['warden-dashboard'] });
      showToast('Outpass status updated!', 'success');
    },
  });

  const tabs = isWarden
    ? (['rooms', 'residents', 'outpass', 'mess'] as const)
    : (['rooms', 'outpass', 'mess'] as const);

  return (
    <ScreenShell
      title="Hostel & Residency"
      subtitle="Rooms, Gate Passes & Mess Menu"
      showBack
      refreshing={roomsQ.isRefetching || outpassesQ.isRefetching || messQ.isRefetching}
      onRefresh={() => {
        roomsQ.refetch();
        if (tab === 'outpass') outpassesQ.refetch();
        if (tab === 'mess') messQ.refetch();
      }}
      rightAction={
        isWarden && tab === 'rooms' ? (
          <PillButton
            label={showAddRoom ? 'Close' : 'Add Room'}
            size="sm"
            variant="green"
            icon={<Plus size={14} color="#FFFFFF" />}
            onPress={() => setShowAddRoom(!showAddRoom)}
          />
        ) : tab === 'outpass' ? (
          <PillButton
            label={showOutpassForm ? 'Close' : 'Request'}
            size="sm"
            variant="blue"
            icon={<Plus size={14} color="#FFFFFF" />}
            onPress={() => setShowOutpassForm(!showOutpassForm)}
          />
        ) : null
      }
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
        {tabs.map((t) => (
          <TouchableOpacity
            key={t}
            onPress={() => setTab(t)}
            style={[styles.tabChip, tab === t && styles.tabChipActive]}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {tab === 'rooms' && (
        <View style={{ gap: 12 }}>
          {showAddRoom && isWarden && (
            <ElevatedCard title="Add Hostel Room">
              <View style={{ gap: 10 }}>
                <FormField
                  label="Block Name"
                  required
                  value={roomForm.blockName}
                  onChangeText={(v) => setRoomForm({ ...roomForm, blockName: v })}
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <FormField
                      label="Room No"
                      required
                      value={roomForm.roomNo}
                      onChangeText={(v) => setRoomForm({ ...roomForm, roomNo: v })}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <FormField
                      label="Beds Capacity"
                      value={roomForm.capacity}
                      onChangeText={(v) => setRoomForm({ ...roomForm, capacity: v })}
                      keyboardType="numeric"
                    />
                  </View>
                </View>
                <FormField
                  label="Warden Name"
                  value={roomForm.wardenName}
                  onChangeText={(v) => setRoomForm({ ...roomForm, wardenName: v })}
                />
                <PillButton
                  label="Save Room"
                  variant="green"
                  loading={addRoomM.isPending}
                  onPress={() => {
                    if (!roomForm.roomNo.trim()) {
                      showToast('Room number is required.', 'error');
                      return;
                    }
                    addRoomM.mutate();
                  }}
                />
              </View>
            </ElevatedCard>
          )}

          {(roomsQ.data || []).length === 0 ? (
            <EmptyState
              icon={<Home size={22} color={Colors.textMuted} />}
              title="No Hostel Rooms"
              description="Hostel blocks and rooms configured in MongoDB will appear here."
            />
          ) : (
            (roomsQ.data || []).map((rm) => (
              <ElevatedCard key={rm._id}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>
                      {rm.blockName} • {rm.roomNo}
                    </Text>
                    <Text style={styles.sub}>
                      Occupied: {rm.occupied}/{rm.capacity} beds
                      {rm.wardenName ? ` • Warden: ${rm.wardenName}` : ''}
                    </Text>
                  </View>
                  <Badge
                    label={rm.occupied >= rm.capacity ? 'Full' : 'Available'}
                    tone={rm.occupied >= rm.capacity ? 'amber' : 'green'}
                  />
                </View>
              </ElevatedCard>
            ))
          )}
        </View>
      )}

      {tab === 'residents' && isWarden && (
        <View style={{ gap: 10 }}>
          {(residentsQ.data || []).length === 0 ? (
            <EmptyState
              icon={<Home size={22} color={Colors.textMuted} />}
              title="No Active Residents"
              description="Allocated hostel residents appear here."
            />
          ) : (
            (residentsQ.data || []).map((r) => (
              <ElevatedCard key={r._id}>
                <View style={styles.rowBetween}>
                  <View>
                    <Text style={styles.title}>{r.studentName}</Text>
                    <Text style={styles.sub}>
                      {r.blockName} • Room {r.roomNo}
                    </Text>
                  </View>
                  <Badge label={r.status} tone={getStatusTone(r.status)} />
                </View>
              </ElevatedCard>
            ))
          )}
        </View>
      )}

      {tab === 'outpass' && (
        <View style={{ gap: 12 }}>
          {showOutpassForm && (
            <ElevatedCard title="Request Gate Pass / Outpass">
              <View style={{ gap: 10 }}>
                <FormField
                  label="Destination"
                  required
                  value={outpassForm.destination}
                  onChangeText={(v) => setOutpassForm({ ...outpassForm, destination: v })}
                  placeholder="e.g. Home / City Medical"
                />
                <FormField
                  label="Reason"
                  required
                  multiline
                  value={outpassForm.reason}
                  onChangeText={(v) => setOutpassForm({ ...outpassForm, reason: v })}
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <FormField
                      label="Departure"
                      value={outpassForm.departureDate}
                      onChangeText={(v) => setOutpassForm({ ...outpassForm, departureDate: v })}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <FormField
                      label="Return"
                      value={outpassForm.returnDate}
                      onChangeText={(v) => setOutpassForm({ ...outpassForm, returnDate: v })}
                    />
                  </View>
                </View>
                <PillButton
                  label="Submit Gate Pass"
                  variant="blue"
                  loading={createOutpassM.isPending}
                  onPress={() => {
                    if (!outpassForm.destination.trim() || !outpassForm.reason.trim()) {
                      showToast('Destination and reason are required.', 'error');
                      return;
                    }
                    createOutpassM.mutate();
                  }}
                />
              </View>
            </ElevatedCard>
          )}

          {(outpassesQ.data || []).length === 0 ? (
            <EmptyState
              icon={<CalendarCheck size={22} color={Colors.textMuted} />}
              title="No Gate Pass Requests"
              description="Submitted hostel outpasses appear here."
            />
          ) : (
            (outpassesQ.data || []).map((o) => (
              <ElevatedCard key={o._id}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{o.studentName}</Text>
                    <Text style={styles.sub}>
                      {o.destination || 'Outpass'} • {o.reason}
                    </Text>
                  </View>
                  <Badge label={o.status} tone={getStatusTone(o.status)} />
                </View>
                {isWarden && o.status === 'PENDING' && (
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    <PillButton
                      label="Approve"
                      size="sm"
                      variant="green"
                      icon={<Check size={14} color="#FFFFFF" />}
                      onPress={() => updateOutpassM.mutate({ id: o._id, status: 'APPROVED' })}
                    />
                    <PillButton
                      label="Reject"
                      size="sm"
                      variant="danger"
                      icon={<X size={14} color="#FFFFFF" />}
                      onPress={() => updateOutpassM.mutate({ id: o._id, status: 'REJECTED' })}
                    />
                  </View>
                )}
              </ElevatedCard>
            ))
          )}
        </View>
      )}

      {tab === 'mess' &&
        ((messQ.data || []).length === 0 ? (
          <EmptyState
            icon={<Utensils size={22} color={Colors.textMuted} />}
            title="No Mess Menu Published"
            description="Weekly hostel dining schedules will appear here."
          />
        ) : (
          (messQ.data || []).map((m, idx) => (
            <ElevatedCard key={m._id || idx} title={m.day}>
              <Text style={styles.sub}>Breakfast: {m.breakfast || 'Not set'}</Text>
              <Text style={styles.sub}>Lunch: {m.lunch || 'Not set'}</Text>
              <Text style={styles.sub}>Snacks: {m.snacks || 'Not set'}</Text>
              <Text style={styles.sub}>Dinner: {m.dinner || 'Not set'}</Text>
            </ElevatedCard>
          ))
        ))}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  tabRow: { gap: 8, paddingVertical: 2 },
  tabChip: {
    paddingHorizontal: 15,
    minHeight: 38,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
  },
  tabChipActive: { backgroundColor: Colors.emeraldBrand, borderColor: Colors.emeraldBrand },
  tabText: { fontSize: 11, fontWeight: '800', color: Colors.textSecondary },
  tabTextActive: { color: '#FFFFFF' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  title: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary, marginTop: 3 },
});
