import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bus, Calendar, HeartPulse, ShieldCheck, UserCheck } from 'lucide-react-native';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { ElevatedCard } from '../ui/ElevatedCard';
import { Badge, StatCard } from '../ui/StatCard';
import { PillButton } from '../ui/PillButton';
import { FormField } from '../ui/ScreenShell';
import { Colors, Radii } from '../../theme/tokens';
import { formatINR, getStatusTone } from '../../utils/formatters';

export const TransportManagerRoleDashboard: React.FC = () => {
  const { showToast } = useToast();
  const qc = useQueryClient();
  const [stopName, setStopName] = useState('Main Campus Gate');

  const dashQ = useQuery({
    queryKey: ['transport-manager-dash'],
    queryFn: async () => (await API.get('/transport/dashboard')).data?.data || {},
  });

  const startTripMut = useMutation({
    mutationFn: async (route: any) =>
      API.post('/transport/trips/start', {
        routeId: route._id,
        direction: 'MORNING_PICKUP',
        currentStop: stopName || 'Starting Point',
      }),
    onSuccess: () => {
      showToast('Live trip started & riders notified', 'success');
      void qc.invalidateQueries({ queryKey: ['transport-manager-dash'] });
    },
    onError: (err: any) => showToast(err.response?.data?.message || 'Failed to start trip', 'error'),
  });

  const checkpointMut = useMutation({
    mutationFn: async ({ id, status, currentStop }: { id: string; status: string; currentStop: string }) =>
      API.patch(`/transport/trips/${id}/checkpoint`, { status, currentStop }),
    onSuccess: () => {
      showToast('Trip checkpoint updated', 'success');
      void qc.invalidateQueries({ queryKey: ['transport-manager-dash'] });
    },
    onError: (err: any) => showToast(err.response?.data?.message || 'Update failed', 'error'),
  });

  const d = dashQ.data || {};
  const routes: any[] = d.routes || [];
  const trips: any[] = d.todayTrips || [];

  return (
    <View style={styles.stack}>
      <View style={styles.grid}>
        <StatCard title="Active Routes" value={String(d.activeRoutesCount ?? 0)} icon={<Bus size={18} color={Colors.emeraldDeep} />} tone="green" badgeText="Live" />
        <StatCard title="Today Trips" value={String(d.activeTripsCount ?? 0)} icon={<Bus size={18} color={Colors.blueDeep} />} tone="blue" badgeText="Active" />
      </View>

      <ElevatedCard title="Start Quick Route Trip" subtitle="Dispatches real-time bus status to Day Scholars & Parents">
        <FormField label="Starting Stop" value={stopName} onChangeText={setStopName} placeholder="Main Campus Gate" />
        {routes.length === 0 ? (
          <Text style={styles.empty}>No routes configured yet.</Text>
        ) : (
          <View style={styles.listGap}>
            {routes.slice(0, 4).map((r) => (
              <View key={r._id} style={styles.rowCard}>
                <View style={styles.rowTextWrap}>
                  <Text style={styles.rowTitle}>{r.routeName}</Text>
                  <Text style={styles.rowSub}>{r.vehicleNo} • Driver: {r.driver}</Text>
                </View>
                <PillButton
                  label="Start"
                  size="sm"
                  variant="green"
                  loading={startTripMut.isPending}
                  onPress={() => startTripMut.mutate(r)}
                />
              </View>
            ))}
          </View>
        )}
      </ElevatedCard>

      <ElevatedCard title="Today's Live Trips" subtitle="Real-time checkpoints">
        {trips.length === 0 ? (
          <Text style={styles.empty}>No trips started today.</Text>
        ) : (
          <View style={styles.listGap}>
            {trips.map((t) => (
              <View key={t._id} style={styles.rowCardCol}>
                <View style={styles.rowBetween}>
                  <Text style={styles.rowTitle}>{t.routeName} ({t.vehicleNo})</Text>
                  <Badge label={t.status} tone={getStatusTone(t.status)} />
                </View>
                <Text style={styles.rowSub}>Stop: {t.currentStop}</Text>
                {t.status !== 'COMPLETED' && (
                  <View style={styles.btnRow}>
                    <PillButton
                      label="In Transit"
                      size="sm"
                      variant="blue"
                      onPress={() => checkpointMut.mutate({ id: t._id, status: 'IN_TRANSIT', currentStop: t.currentStop })}
                    />
                    <PillButton
                      label="Complete"
                      size="sm"
                      variant="green"
                      onPress={() => checkpointMut.mutate({ id: t._id, status: 'COMPLETED', currentStop: 'Campus' })}
                    />
                  </View>
                )}
              </View>
            ))}
          </View>
        )}
      </ElevatedCard>
    </View>
  );
};

export const ExamControllerRoleDashboard: React.FC = () => {
  const { showToast } = useToast();
  const qc = useQueryClient();

  const dashQ = useQuery({
    queryKey: ['exam-controller-dash'],
    queryFn: async () => (await API.get('/exams/controller/dashboard')).data?.data || {},
  });

  const publishMut = useMutation({
    mutationFn: async (batch: { term: string; gradeClass: string; moderationStatus: string }) =>
      API.patch('/exams/batches/publish', batch),
    onSuccess: () => {
      showToast('Result batch status updated', 'success');
      void qc.invalidateQueries({ queryKey: ['exam-controller-dash'] });
    },
    onError: (err: any) => showToast(err.response?.data?.message || 'Update failed', 'error'),
  });

  const stats = dashQ.data?.stats || {};
  const slots: any[] = dashQ.data?.slots || [];
  const batches: any[] = dashQ.data?.batches || [];

  return (
    <View style={styles.stack}>
      <View style={styles.grid}>
        <StatCard title="Exam Slots" value={String(stats.totalSlots ?? 0)} icon={<Calendar size={18} color={Colors.emeraldDeep} />} tone="green" badgeText={`${stats.publishedSlots ?? 0} Live`} />
        <StatCard title="Results" value={String(stats.resultsRecorded ?? 0)} icon={<Calendar size={18} color={Colors.blueDeep} />} tone="blue" badgeText={`${stats.passRate ?? 0}% Pass`} />
      </View>

      <ElevatedCard title="Scheduled Exam Halls" subtitle="Live MongoDB hall & invigilation slots">
        {slots.length === 0 ? (
          <Text style={styles.empty}>No exam slots created yet.</Text>
        ) : (
          <View style={styles.listGap}>
            {slots.slice(0, 8).map((s) => (
              <View key={s._id} style={styles.rowCard}>
                <View style={styles.rowTextWrap}>
                  <Text style={styles.rowTitle}>{s.subject} • {s.gradeClass}</Text>
                  <Text style={styles.rowSub}>{s.examDate} ({s.startTime}–{s.endTime}) • {s.room}</Text>
                </View>
                <Badge label={s.status} tone={getStatusTone(s.status)} />
              </View>
            ))}
          </View>
        )}
      </ElevatedCard>

      <ElevatedCard title="Result Publication Batches" subtitle="Moderate & release results live">
        {batches.length === 0 ? (
          <Text style={styles.empty}>No result batches moderated yet.</Text>
        ) : (
          <View style={styles.listGap}>
            {batches.map((b) => (
              <View key={b._id} style={styles.rowCard}>
                <View style={styles.rowTextWrap}>
                  <Text style={styles.rowTitle}>{b.term} • {b.gradeClass}</Text>
                  <Text style={styles.rowSub}>Status: {b.moderationStatus}</Text>
                </View>
                {b.moderationStatus !== 'PUBLISHED' && (
                  <PillButton
                    label="Publish"
                    size="sm"
                    variant="green"
                    onPress={() => publishMut.mutate({ term: b.term, gradeClass: b.gradeClass, moderationStatus: 'PUBLISHED' })}
                  />
                )}
              </View>
            ))}
          </View>
        )}
      </ElevatedCard>
    </View>
  );
};

export const ReceptionistRoleDashboard: React.FC = () => {
  const { showToast } = useToast();
  const qc = useQueryClient();
  const [visitorName, setVisitorName] = useState('');
  const [phone, setPhone] = useState('');
  const [personToMeetName, setPersonToMeetName] = useState('');

  const dashQ = useQuery({
    queryKey: ['front-desk-dash'],
    queryFn: async () => (await API.get('/front-desk/overview')).data?.data || {},
  });

  const checkInMut = useMutation({
    mutationFn: async () =>
      API.post('/front-desk/visitors/check-in', { visitorName, phone, personToMeetName }),
    onSuccess: () => {
      showToast('Visitor pass generated', 'success');
      setVisitorName('');
      setPhone('');
      setPersonToMeetName('');
      void qc.invalidateQueries({ queryKey: ['front-desk-dash'] });
    },
    onError: (err: any) => showToast(err.response?.data?.message || 'Check-in failed', 'error'),
  });

  const checkOutMut = useMutation({
    mutationFn: async (id: string) => API.patch(`/front-desk/visitors/${id}/check-out`),
    onSuccess: () => {
      showToast('Visitor checked out', 'success');
      void qc.invalidateQueries({ queryKey: ['front-desk-dash'] });
    },
  });

  const stats = dashQ.data?.stats || {};
  const visitors: any[] = dashQ.data?.visitors || [];

  return (
    <View style={styles.stack}>
      <View style={styles.grid}>
        <StatCard title="Checked In" value={String(stats.checkedInVisitors ?? 0)} icon={<UserCheck size={18} color={Colors.emeraldDeep} />} tone="green" badgeText="Active" />
        <StatCard title="Open Inquiries" value={String(stats.openInquiries ?? 0)} icon={<UserCheck size={18} color={Colors.blueDeep} />} tone="blue" badgeText="Admissions" />
      </View>

      <ElevatedCard title="Quick Visitor Check-In" subtitle="Syncs badge to Security & Principal">
        <View style={styles.formGap}>
          <FormField label="Visitor Name" required value={visitorName} onChangeText={setVisitorName} placeholder="Full Name" />
          <FormField label="Phone" required value={phone} onChangeText={setPhone} placeholder="+91 ..." keyboardType="phone-pad" />
          <FormField label="Person to Meet" required value={personToMeetName} onChangeText={setPersonToMeetName} placeholder="Principal / Teacher" />
          <PillButton
            label="Check In Visitor"
            variant="green"
            loading={checkInMut.isPending}
            onPress={() => checkInMut.mutate()}
          />
        </View>
      </ElevatedCard>

      <ElevatedCard title="Active & Recent Visitors" subtitle="Live badge log">
        {visitors.length === 0 ? (
          <Text style={styles.empty}>No visitors checked in today.</Text>
        ) : (
          <View style={styles.listGap}>
            {visitors.slice(0, 10).map((v) => (
              <View key={v._id} style={styles.rowCard}>
                <View style={styles.rowTextWrap}>
                  <Text style={styles.rowTitle}>{v.visitorName} ({v.badgeNumber})</Text>
                  <Text style={styles.rowSub}>Meet: {v.personToMeetName} • {v.phone}</Text>
                </View>
                {v.status === 'CHECKED_IN' ? (
                  <PillButton label="Out" size="sm" variant="outline" onPress={() => checkOutMut.mutate(v._id)} />
                ) : (
                  <Badge label="OUT" tone="slate" />
                )}
              </View>
            ))}
          </View>
        )}
      </ElevatedCard>
    </View>
  );
};

export const NurseRoleDashboard: React.FC = () => {
  const { showToast } = useToast();
  const qc = useQueryClient();

  const healthQ = useQuery({
    queryKey: ['nurse-health-dash'],
    queryFn: async () => (await API.get('/health/overview')).data?.data || {},
  });

  const clearMut = useMutation({
    mutationFn: async (id: string) =>
      API.patch(`/health/visits/${id}`, { disposition: 'RETURNED_TO_CLASS' }),
    onSuccess: () => {
      showToast('Student cleared back to class', 'success');
      void qc.invalidateQueries({ queryKey: ['nurse-health-dash'] });
    },
  });

  const stats = healthQ.data?.stats || {};
  const visits: any[] = healthQ.data?.visits || [];

  return (
    <View style={styles.stack}>
      <View style={styles.grid}>
        <StatCard title="Resting Clinic" value={String(stats.restingCount ?? 0)} icon={<HeartPulse size={18} color={Colors.blueDeep} />} tone="blue" badgeText="Active" />
        <StatCard title="Pickup Alerts" value={String(stats.pickupAlertsCount ?? 0)} icon={<HeartPulse size={18} color={Colors.amberBrand} />} tone="amber" badgeText="Urgent" />
      </View>

      <ElevatedCard title="Recent Infirmary Visits" subtitle="Live privacy-scoped student health log">
        {visits.length === 0 ? (
          <Text style={styles.empty}>No infirmary visits logged today.</Text>
        ) : (
          <View style={styles.listGap}>
            {visits.slice(0, 10).map((v) => (
              <View key={v._id} style={styles.rowCardCol}>
                <View style={styles.rowBetween}>
                  <Text style={styles.rowTitle}>{v.studentName} ({v.gradeClass || '-'})</Text>
                  <Badge label={v.disposition.replace(/_/g, ' ')} tone={getStatusTone(v.disposition)} />
                </View>
                <Text style={styles.rowSub}>{v.symptoms} {v.temperature ? `• ${v.temperature}` : ''}</Text>
                {v.disposition !== 'RETURNED_TO_CLASS' && (
                  <View style={styles.btnRow}>
                    <PillButton label="Clear to Class" size="sm" variant="green" onPress={() => clearMut.mutate(v._id)} />
                  </View>
                )}
              </View>
            ))}
          </View>
        )}
      </ElevatedCard>
    </View>
  );
};

export const SecurityRoleDashboard: React.FC = () => {
  const { showToast } = useToast();
  const qc = useQueryClient();
  const [queryText, setQueryText] = useState('');
  const [matches, setMatches] = useState<any | null>(null);

  const gateQ = useQuery({
    queryKey: ['gate-security-dash'],
    queryFn: async () => (await API.get('/gate/overview')).data?.data || {},
  });

  const logMut = useMutation({
    mutationFn: async (payload: any) => API.post('/gate/logs', payload),
    onSuccess: (res) => {
      showToast(res.data?.message || 'Gate pass logged', 'success');
      void qc.invalidateQueries({ queryKey: ['gate-security-dash'] });
    },
    onError: (err: any) => showToast(err.response?.data?.message || 'Failed to log gate check', 'error'),
  });

  const handleVerify = async () => {
    if (!queryText.trim()) return;
    try {
      const res = await API.get('/gate/verify', { params: { q: queryText.trim() } });
      setMatches(res.data?.matches || null);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Verification search failed', 'error');
    }
  };

  const stats = gateQ.data?.stats || {};
  const logs: any[] = gateQ.data?.logs || [];

  return (
    <View style={styles.stack}>
      <View style={styles.grid}>
        <StatCard title="Verified Exits" value={String(stats.verifiedExits ?? 0)} icon={<ShieldCheck size={18} color={Colors.emeraldDeep} />} tone="green" badgeText="Today" />
        <StatCard title="Approved Passes" value={String((stats.approvedLeavesReady ?? 0) + (stats.approvedOutpassesReady ?? 0))} icon={<ShieldCheck size={18} color={Colors.blueDeep} />} tone="blue" badgeText="Ready" />
      </View>

      <ElevatedCard title="Verify Gate Pass / Badge" subtitle="Instant live lookup against approved Leave & Outpass records">
        <View style={styles.formGap}>
          <FormField
            label="Leave ID / Roll No / Visitor Badge"
            value={queryText}
            onChangeText={setQueryText}
            placeholder="Search pass..."
          />
          <PillButton label="Verify Pass" variant="green" onPress={handleVerify} />
        </View>

        {matches && (
          <View style={[styles.listGap, { marginTop: 12 }]}>
            {(matches.leaves || []).map((l: any) => (
              <View key={l._id} style={styles.rowCard}>
                <View style={styles.rowTextWrap}>
                  <Text style={styles.rowTitle}>{l.applicantName} • {l.leaveId}</Text>
                  <Text style={styles.rowSub}>Status: {l.status}</Text>
                </View>
                <PillButton
                  label={l.status === 'APPROVED' ? 'Allow Exit' : 'Deny'}
                  size="sm"
                  variant={l.status === 'APPROVED' ? 'green' : 'danger'}
                  onPress={() =>
                    logMut.mutate({
                      entryType: 'STUDENT_EXIT',
                      referenceCode: l.leaveId,
                      referenceModel: 'LeaveRequest',
                      referenceId: l._id,
                      personName: l.applicantName,
                      studentEmail: l.applicantEmail,
                      verificationStatus: l.status === 'APPROVED' ? 'VERIFIED' : 'DENIED',
                    })
                  }
                />
              </View>
            ))}
          </View>
        )}
      </ElevatedCard>

      <ElevatedCard title="Recent Gate Logs" subtitle="Verified entries & exits">
        {logs.length === 0 ? (
          <Text style={styles.empty}>No gate verifications logged yet today.</Text>
        ) : (
          <View style={styles.listGap}>
            {logs.slice(0, 10).map((l) => (
              <View key={l._id} style={styles.rowCard}>
                <View style={styles.rowTextWrap}>
                  <Text style={styles.rowTitle}>{l.personName}</Text>
                  <Text style={styles.rowSub}>{l.entryType.replace('_', ' ')} • {l.referenceCode || 'Gate'}</Text>
                </View>
                <Badge label={l.verificationStatus} tone={getStatusTone(l.verificationStatus)} />
              </View>
            ))}
          </View>
        )}
      </ElevatedCard>
    </View>
  );
};

// Unused helper export kept for consistent currency formatting in shared staff cards if needed
export { formatINR };

const styles = StyleSheet.create({
  stack: { gap: 14 },
  grid: { flexDirection: 'row', gap: 12 },
  formGap: { gap: 10 },
  listGap: { gap: 10 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  rowCardCol: {
    gap: 6,
    padding: 12,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rowTextWrap: { flex: 1 },
  rowTitle: { fontSize: 13, fontWeight: '800', color: Colors.textPrimary },
  rowSub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  empty: { fontSize: 12, color: Colors.textSecondary, textAlign: 'center', paddingVertical: 12 },
});
