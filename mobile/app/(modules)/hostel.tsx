import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, CalendarCheck, Check, CheckSquare, Home, Plus, Utensils, X } from 'lucide-react-native';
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

  const isWarden = ['PRINCIPAL', 'WARDEN'].includes(user?.role || '');
  const isStudentOrParent = ['STUDENT', 'PARENT'].includes(user?.role || '');

  const [tab, setTab] = useState<'rooms' | 'residents' | 'attendance' | 'outpass' | 'mess' | 'reports'>(
    (params.tab as 'rooms' | 'residents' | 'attendance' | 'outpass' | 'mess' | 'reports') || 'rooms'
  );
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [showOutpassForm, setShowOutpassForm] = useState(false);
  const [attendanceDate, setAttendanceDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [rollStatusMap, setRollStatusMap] = useState<Record<string, 'PRESENT' | 'ABSENT' | 'ON_LEAVE'>>({});

  const [roomForm, setRoomForm] = useState({
    blockName: '',
    roomNo: '',
    capacity: '2',
    wardenName: '',
    wardenPhone: '',
  });

  const [outpassForm, setOutpassForm] = useState({
    outpassType: 'DAY_OUT' as 'DAY_OUT' | 'WEEKEND' | 'HOME_VISIT',
    blockName: '',
    roomNo: '',
    reason: '',
    departureDate: new Date().toISOString().split('T')[0],
    expectedReturnDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    guardianContact: '',
  });

  const roomsQ = useQuery({
    queryKey: ['hostel-rooms'],
    enabled: isWarden,
    queryFn: async () => {
      const res = await API.get('/hostel/rooms');
      return (res.data?.rooms || []) as HostelRoomRecord[];
    },
  });

  const studentProfileQ = useQuery({
    queryKey: ['my-student-profile'],
    enabled: isStudentOrParent && tab === 'rooms',
    queryFn: async () => {
      const res = await API.get('/students/me');
      return res.data?.student || null;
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
        outpassType?: string;
        blockName?: string;
        roomNo?: string;
        reason: string;
        departureDate?: string;
        expectedReturnDate?: string;
        status: string;
      }>;
    },
  });

  const messQ = useQuery({
    queryKey: ['hostel-mess'],
    enabled: tab === 'mess',
    queryFn: async () => {
      const res = await API.get('/hostel/mess');
      const mess = (res.data?.mess || res.data?.data || null) as {
        weekLabel?: string;
        timings?: { breakfast?: string; lunch?: string; snacks?: string; dinner?: string };
        schedule?: Array<{
          _id?: string;
          day: string;
          breakfast?: string;
          lunch?: string;
          snacks?: string;
          dinner?: string;
        }>;
      } | null;
      return mess;
    },
  });

  const hostelAttQ = useQuery({
    queryKey: ['hostel-attendance', attendanceDate],
    enabled: isWarden && tab === 'attendance',
    queryFn: async () => {
      const res = await API.get('/hostel/attendance', { params: { date: attendanceDate } });
      return (res.data?.records || []) as Array<{
        studentName: string;
        studentRoll: string;
        roomNo: string;
        status: 'PRESENT' | 'ABSENT' | 'ON_LEAVE';
      }>;
    },
  });

  const hostelReportsQ = useQuery({
    queryKey: ['hostel-reports'],
    enabled: isWarden && tab === 'reports',
    queryFn: async () => {
      const res = await API.get('/hostel/reports');
      return res.data as {
        metrics?: {
          totalResidents?: number;
          totalRooms?: number;
          occupancyRate?: number;
          curfewComplianceRate?: number | null;
          totalOutpasses?: number;
          totalComplaints?: number;
          resolvedComplaints?: number;
        };
        savedReports?: Array<{
          _id: string;
          reportId?: string;
          title: string;
          reportType?: string;
          generatedAt?: string;
        }>;
      };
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
        outpassType: outpassForm.outpassType,
        blockName: outpassForm.blockName.trim(),
        roomNo: outpassForm.roomNo.trim(),
        departureDate: outpassForm.departureDate.trim(),
        expectedReturnDate: outpassForm.expectedReturnDate.trim(),
        reason: outpassForm.reason.trim(),
        guardianContact: outpassForm.guardianContact.trim(),
      }),
    onSuccess: () => {
      setShowOutpassForm(false);
      setOutpassForm({ ...outpassForm, reason: '' });
      queryClient.invalidateQueries({ queryKey: ['hostel-outpasses'] });
      showToast('Outpass request submitted!', 'success');
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to submit outpass.';
      showToast(msg, 'error');
    },
  });

  const saveHostelAttM = useMutation({
    mutationFn: () => {
      const records = (hostelAttQ.data || []).map((r) => ({
        studentName: r.studentName,
        studentRoll: r.studentRoll,
        roomNo: r.roomNo,
        status: rollStatusMap[r.studentRoll] || r.status || 'PRESENT',
      }));
      return API.post('/hostel/attendance', {
        date: attendanceDate,
        records,
        verifiedBy: user?.name || 'Hostel Warden',
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['hostel-attendance'] });
      showToast(res.data?.message || 'Night roll call recorded!', 'success');
    },
    onError: () => showToast('Failed to save night roll call.', 'error'),
  });

  const saveSnapshotM = useMutation({
    mutationFn: () =>
      API.post('/hostel/reports', {
        title: `Mobile Warden Snapshot (${new Date().toISOString().split('T')[0]})`,
        reportType: 'COMPREHENSIVE',
        generatedBy: user?.name || 'Hostel Warden',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hostel-reports'] });
      showToast('Report snapshot saved to MongoDB!', 'success');
    },
    onError: () => showToast('Failed to save report snapshot.', 'error'),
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
    ? (['rooms', 'residents', 'attendance', 'outpass', 'mess', 'reports'] as const)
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

          {!isWarden ? (
            <ElevatedCard title="My Hostel Allocation" subtitle="Official residency details">
              {studentProfileQ.data?.studentType === 'Hostel' ? (
                <View style={styles.rowBetween}>
                  <View>
                    <Text style={styles.title}>{studentProfileQ.data.hostelBlock || 'Block not assigned'} · Room {studentProfileQ.data.hostelRoom || 'not assigned'}</Text>
                    <Text style={styles.sub}>Contact your institution or warden to update an allocation.</Text>
                  </View>
                  <Badge label="Resident" tone="blue" />
                </View>
              ) : (
                <Text style={styles.sub}>Hostel allocation is not recorded on your student profile.</Text>
              )}
            </ElevatedCard>
          ) : (roomsQ.data || []).length === 0 ? (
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

      {tab === 'attendance' && isWarden && (
        <View style={{ gap: 12 }}>
          <ElevatedCard title="Night Roll Call">
            <FormField
              label="Roll Call Date (YYYY-MM-DD)"
              value={attendanceDate}
              onChangeText={setAttendanceDate}
            />
          </ElevatedCard>
          {(hostelAttQ.data || []).length === 0 ? (
            <EmptyState
              icon={<CheckSquare size={22} color={Colors.textMuted} />}
              title="No Active Residents"
              description="Allocate residents to record night roll call."
            />
          ) : (
            <>
              {(hostelAttQ.data || []).map((rec) => {
                const current = rollStatusMap[rec.studentRoll] || rec.status || 'PRESENT';
                return (
                  <ElevatedCard key={rec.studentRoll}>
                    <Text style={styles.title}>{rec.studentName}</Text>
                    <Text style={styles.sub}>
                      Roll {rec.studentRoll} • {rec.roomNo}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                      {(['PRESENT', 'ON_LEAVE', 'ABSENT'] as const).map((st) => {
                        const active = current === st;
                        return (
                          <TouchableOpacity
                            key={st}
                            onPress={() =>
                              setRollStatusMap((prev) => ({ ...prev, [rec.studentRoll]: st }))
                            }
                            style={[styles.tabChip, active && styles.tabChipActive, { flex: 1, alignItems: 'center' }]}
                          >
                            <Text style={[styles.tabText, active && styles.tabTextActive]}>
                              {st.replace('_', ' ')}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </ElevatedCard>
                );
              })}
              <PillButton
                label="Save Roll Call"
                variant="green"
                loading={saveHostelAttM.isPending}
                onPress={() => saveHostelAttM.mutate()}
              />
            </>
          )}
        </View>
      )}

      {tab === 'outpass' && (
        <View style={{ gap: 12 }}>
          {showOutpassForm && (
            <ElevatedCard title="Request Gate Pass / Outpass">
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {(['DAY_OUT', 'WEEKEND', 'HOME_VISIT'] as const).map((tp) => {
                    const active = outpassForm.outpassType === tp;
                    return (
                      <TouchableOpacity
                        key={tp}
                        onPress={() => setOutpassForm({ ...outpassForm, outpassType: tp })}
                        style={[styles.tabChip, active && styles.tabChipActive, { flex: 1, alignItems: 'center' }]}
                      >
                        <Text style={[styles.tabText, active && styles.tabTextActive]}>
                          {tp.replace('_', ' ')}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <FormField
                      label="Block Name"
                      value={outpassForm.blockName}
                      onChangeText={(v) => setOutpassForm({ ...outpassForm, blockName: v })}
                      placeholder="Block"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <FormField
                      label="Room No"
                      value={outpassForm.roomNo}
                      onChangeText={(v) => setOutpassForm({ ...outpassForm, roomNo: v })}
                      placeholder="Room"
                    />
                  </View>
                </View>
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
                      required
                      value={outpassForm.departureDate}
                      onChangeText={(v) => setOutpassForm({ ...outpassForm, departureDate: v })}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <FormField
                      label="Expected Return"
                      required
                      value={outpassForm.expectedReturnDate}
                      onChangeText={(v) =>
                        setOutpassForm({ ...outpassForm, expectedReturnDate: v })
                      }
                    />
                  </View>
                </View>
                <PillButton
                  label="Submit Gate Pass"
                  variant="blue"
                  loading={createOutpassM.isPending}
                  onPress={() => {
                    if (
                      !outpassForm.reason.trim() ||
                      !outpassForm.departureDate.trim() ||
                      !outpassForm.expectedReturnDate.trim()
                    ) {
                      showToast('Reason, departure date, and expected return date are required.', 'error');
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
                      {(o.outpassType || 'OUTPASS').replace('_', ' ')} • {o.reason}
                    </Text>
                    {o.departureDate && o.expectedReturnDate ? (
                      <Text style={styles.sub}>
                        {o.departureDate} → {o.expectedReturnDate}
                      </Text>
                    ) : null}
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
        ((messQ.data?.schedule || []).length === 0 ? (
          <EmptyState
            icon={<Utensils size={22} color={Colors.textMuted} />}
            title="No Mess Menu Published"
            description="Weekly hostel dining schedules will appear here."
          />
        ) : (
          <View style={{ gap: 10 }}>
            {messQ.data?.weekLabel ? (
              <ElevatedCard title={messQ.data.weekLabel}>
                {messQ.data.timings ? (
                  <Text style={styles.sub}>
                    Breakfast: {messQ.data.timings.breakfast || '—'} • Lunch:{' '}
                    {messQ.data.timings.lunch || '—'} • Dinner: {messQ.data.timings.dinner || '—'}
                  </Text>
                ) : null}
              </ElevatedCard>
            ) : null}
            {(messQ.data?.schedule || []).map((m, idx) => (
              <ElevatedCard key={m._id || idx} title={m.day}>
                <Text style={styles.sub}>Breakfast: {m.breakfast || 'Not set'}</Text>
                <Text style={styles.sub}>Lunch: {m.lunch || 'Not set'}</Text>
                <Text style={styles.sub}>Snacks: {m.snacks || 'Not set'}</Text>
                <Text style={styles.sub}>Dinner: {m.dinner || 'Not set'}</Text>
              </ElevatedCard>
            ))}
          </View>
        ))}

      {tab === 'reports' && isWarden && (
        <View style={{ gap: 12 }}>
          <ElevatedCard
            title="Live Hostel Analytics"
            rightAction={
              <PillButton
                label="Save Snapshot"
                size="sm"
                variant="green"
                loading={saveSnapshotM.isPending}
                onPress={() => saveSnapshotM.mutate()}
              />
            }
          >
            <Text style={styles.sub}>
              Residents: {hostelReportsQ.data?.metrics?.totalResidents ?? 0} • Rooms:{' '}
              {hostelReportsQ.data?.metrics?.totalRooms ?? 0} • Occupancy:{' '}
              {hostelReportsQ.data?.metrics?.occupancyRate ?? 0}%
            </Text>
            <Text style={styles.sub}>
              Curfew Compliance:{' '}
              {hostelReportsQ.data?.metrics?.curfewComplianceRate !== null &&
              hostelReportsQ.data?.metrics?.curfewComplianceRate !== undefined
                ? `${hostelReportsQ.data.metrics.curfewComplianceRate}%`
                : 'N/A'}{' '}
              • Complaints Resolved: {hostelReportsQ.data?.metrics?.resolvedComplaints ?? 0}/
              {hostelReportsQ.data?.metrics?.totalComplaints ?? 0}
            </Text>
          </ElevatedCard>

          {(hostelReportsQ.data?.savedReports || []).length === 0 ? (
            <EmptyState
              icon={<BarChart3 size={22} color={Colors.textMuted} />}
              title="No Saved Snapshots"
              description="Tap Save Snapshot to archive hostel analytics in MongoDB."
            />
          ) : (
            (hostelReportsQ.data?.savedReports || []).map((rep) => (
              <ElevatedCard key={rep._id}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{rep.title}</Text>
                    <Text style={styles.sub}>
                      {rep.reportId || 'HRP'} • {rep.reportType || 'COMPREHENSIVE'}
                    </Text>
                  </View>
                  <Badge label="Archived" tone="blue" />
                </View>
              </ElevatedCard>
            ))
          )}
        </View>
      )}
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
