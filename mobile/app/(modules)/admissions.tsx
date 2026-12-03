import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, UserPlus, X } from 'lucide-react-native';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { Badge } from '../../src/components/ui/StatCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { EmptyState } from '../../src/components/ui/Common';
import { Colors } from '../../src/theme/tokens';
import { getStatusTone } from '../../src/utils/formatters';

export default function AdmissionsModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const isAdmin = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(user?.role || '');
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({
    applicantName: '',
    applyingFor: 'Grade 10',
    previousSchool: '',
    parentName: '',
    parentEmail: '',
    parentPhone: '',
  });

  const admissionsQ = useQuery({
    queryKey: ['admissions-list'],
    queryFn: async () => {
      const res = await API.get('/admissions');
      return (res.data?.applications || res.data?.data || []) as Array<{
        _id: string;
        applicationId: string;
        applicantName: string;
        applyingFor: string;
        previousSchool: string;
        parentName: string;
        status: string;
      }>;
    },
  });

  const createM = useMutation({
    mutationFn: () => API.post('/admissions', form),
    onSuccess: () => {
      setShowNew(false);
      setForm({
        applicantName: '',
        applyingFor: 'Grade 10',
        previousSchool: '',
        parentName: '',
        parentEmail: '',
        parentPhone: '',
      });
      queryClient.invalidateQueries({ queryKey: ['admissions-list'] });
      showToast('Admission application submitted!', 'success');
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to submit application.';
      showToast(msg, 'error');
    },
  });

  const statusM = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      API.put(`/admissions/${id}/status`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admissions-list'] });
      showToast('Application status updated!', 'success');
    },
  });

  return (
    <ScreenShell
      title="Admissions"
      subtitle="Applications & Review Desk"
      showBack
      refreshing={admissionsQ.isRefetching}
      onRefresh={() => admissionsQ.refetch()}
      rightAction={
        <PillButton
          label={showNew ? 'Close' : 'New App'}
          size="sm"
          variant="green"
          icon={<Plus size={14} color="#FFFFFF" />}
          onPress={() => setShowNew(!showNew)}
        />
      }
    >
      {showNew && (
        <ElevatedCard title="Submit Admission Application">
          <View style={{ gap: 10 }}>
            <FormField
              label="Applicant Name"
              required
              value={form.applicantName}
              onChangeText={(v) => setForm({ ...form, applicantName: v })}
            />
            <FormField
              label="Applying For Grade / Program"
              required
              value={form.applyingFor}
              onChangeText={(v) => setForm({ ...form, applyingFor: v })}
            />
            <FormField
              label="Previous School"
              required
              value={form.previousSchool}
              onChangeText={(v) => setForm({ ...form, previousSchool: v })}
            />
            <FormField
              label="Parent / Guardian Name"
              required
              value={form.parentName}
              onChangeText={(v) => setForm({ ...form, parentName: v })}
            />
            <FormField
              label="Parent Email"
              required
              value={form.parentEmail}
              onChangeText={(v) => setForm({ ...form, parentEmail: v })}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <FormField
              label="Parent Phone"
              required
              value={form.parentPhone}
              onChangeText={(v) => setForm({ ...form, parentPhone: v })}
              keyboardType="phone-pad"
            />
            <PillButton
              label="Submit Application"
              variant="green"
              loading={createM.isPending}
              onPress={() => createM.mutate()}
            />
          </View>
        </ElevatedCard>
      )}

      {(admissionsQ.data || []).length === 0 ? (
        <EmptyState
          icon={<UserPlus size={22} color={Colors.textMuted} />}
          title="No Admission Applications"
          description="Submitted admission records will appear here."
        />
      ) : (
        (admissionsQ.data || []).map((app) => (
          <ElevatedCard key={app._id}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{app.applicantName}</Text>
                <Text style={styles.sub}>
                  {app.applicationId} • {app.applyingFor} • Prev: {app.previousSchool}
                </Text>
                <Text style={styles.sub}>Guardian: {app.parentName}</Text>
              </View>
              <Badge label={app.status} tone={getStatusTone(app.status)} />
            </View>
            {isAdmin && app.status !== 'OFFER_ACCEPTED' && app.status !== 'REJECTED' && (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <PillButton
                  label="Approve"
                  size="sm"
                  variant="green"
                  icon={<Check size={14} color="#FFFFFF" />}
                  onPress={() => statusM.mutate({ id: app._id, status: 'OFFER_ACCEPTED' })}
                />
                <PillButton
                  label="Reject"
                  size="sm"
                  variant="danger"
                  icon={<X size={14} color="#FFFFFF" />}
                  onPress={() => statusM.mutate({ id: app._id, status: 'REJECTED' })}
                />
              </View>
            )}
          </ElevatedCard>
        ))
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  title: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
});
