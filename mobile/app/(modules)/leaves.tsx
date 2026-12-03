import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, Check, Plus, Trash2, X } from 'lucide-react-native';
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

interface LeaveItem {
  _id: string;
  leaveId?: string;
  applicantName?: string;
  applicantEmail?: string;
  leaveType?: string;
  fromDate?: string;
  toDate?: string;
  reason: string;
  status: string;
}

export default function LeavesModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const queryClient = useQueryClient();

  const canApprove = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(user?.role || '');
  const [showForm, setShowForm] = useState(false);

  const today = new Date().toISOString().split('T')[0];
  const [form, setForm] = useState({
    leaveType: 'Medical Leave',
    fromDate: today,
    toDate: today,
    reason: '',
  });

  const leavesQ = useQuery({
    queryKey: ['leaves-list'],
    queryFn: async () => {
      const res = await API.get('/leaves');
      return (res.data?.leaves || []) as LeaveItem[];
    },
  });

  const applyM = useMutation({
    mutationFn: () => API.post('/leaves', form),
    onSuccess: () => {
      setShowForm(false);
      setForm({ ...form, reason: '' });
      queryClient.invalidateQueries({ queryKey: ['leaves-list'] });
      showToast('Leave application submitted!', 'success');
    },
    onError: () => showToast('Failed to submit leave request.', 'error'),
  });

  const statusM = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      API.patch(`/leaves/${id}/status`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leaves-list'] });
      showToast('Leave status updated!', 'success');
    },
  });

  const deleteM = useMutation({
    mutationFn: (id: string) => API.delete(`/leaves/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leaves-list'] });
      showToast('Leave request withdrawn.', 'info');
    },
  });

  return (
    <ScreenShell
      title="Leave Requests"
      subtitle="Apply & Track Leave Approvals"
      showBack
      refreshing={leavesQ.isRefetching}
      onRefresh={() => leavesQ.refetch()}
      rightAction={
        <PillButton
          label={showForm ? 'Close' : 'Apply'}
          size="sm"
          variant="green"
          icon={<Plus size={14} color="#FFFFFF" />}
          onPress={() => setShowForm(!showForm)}
        />
      }
    >
      {showForm && (
        <ElevatedCard title="Submit Leave Request">
          <View style={{ gap: 10 }}>
            <FormField
              label="Leave Type"
              required
              value={form.leaveType}
              onChangeText={(v) => setForm({ ...form, leaveType: v })}
              placeholder="Medical / Casual / Personal"
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <FormField
                  label="From (YYYY-MM-DD)"
                  required
                  value={form.fromDate}
                  onChangeText={(v) => setForm({ ...form, fromDate: v })}
                />
              </View>
              <View style={{ flex: 1 }}>
                <FormField
                  label="To (YYYY-MM-DD)"
                  required
                  value={form.toDate}
                  onChangeText={(v) => setForm({ ...form, toDate: v })}
                />
              </View>
            </View>
            <FormField
              label="Reason"
              required
              multiline
              value={form.reason}
              onChangeText={(v) => setForm({ ...form, reason: v })}
            />
            <PillButton
              label="Submit Leave"
              variant="green"
              loading={applyM.isPending}
              onPress={() => {
                if (!form.reason.trim()) {
                  showToast('Reason is required.', 'error');
                  return;
                }
                applyM.mutate();
              }}
            />
          </View>
        </ElevatedCard>
      )}

      {(leavesQ.data || []).length === 0 ? (
        <EmptyState
          icon={<CalendarCheck size={22} color={Colors.textMuted} />}
          title="No Leave Requests"
          description="Submitted leave requests appear here."
        />
      ) : (
        (leavesQ.data || []).map((lv) => (
          <ElevatedCard key={lv._id}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>
                  {lv.applicantName || 'Applicant'} • {lv.leaveType}
                </Text>
                <Text style={styles.sub}>
                  {formatDate(lv.fromDate)} → {formatDate(lv.toDate)}
                </Text>
                <Text style={styles.reason}>{lv.reason}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 8 }}>
                <Badge label={lv.status} tone={getStatusTone(lv.status)} />
                {lv.status === 'PENDING_APPROVAL' && (
                  <TouchableOpacity
                    onPress={async () => {
                      const ok = await confirm({
                        title: 'Withdraw Leave',
                        message: 'Cancel and withdraw this leave request?',
                        confirmLabel: 'Withdraw',
                        destructive: true,
                      });
                      if (ok) deleteM.mutate(lv._id);
                    }}
                  >
                    <Trash2 size={16} color={Colors.roseBrand} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {canApprove && lv.status === 'PENDING_APPROVAL' && (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <PillButton
                  label="Approve"
                  size="sm"
                  variant="green"
                  icon={<Check size={14} color="#FFFFFF" />}
                  onPress={() => statusM.mutate({ id: lv._id, status: 'APPROVED' })}
                />
                <PillButton
                  label="Reject"
                  size="sm"
                  variant="danger"
                  icon={<X size={14} color="#FFFFFF" />}
                  onPress={() => statusM.mutate({ id: lv._id, status: 'REJECTED' })}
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
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  title: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  reason: { fontSize: 13, color: Colors.textPrimary, marginTop: 6 },
});
