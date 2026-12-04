import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Check, Plus } from 'lucide-react-native';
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

interface ComplaintItem {
  _id: string;
  ticketId?: string;
  complainantName?: string;
  category?: string;
  subject: string;
  description: string;
  priority?: string;
  status: string;
  resolutionNote?: string;
}

export default function ComplaintsModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const canResolve = user?.role === 'PRINCIPAL';
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    category: 'General',
    priority: 'MEDIUM' as 'LOW' | 'MEDIUM' | 'HIGH',
    subject: '',
    description: '',
  });

  const complaintsQ = useQuery({
    queryKey: ['campus-complaints'],
    queryFn: async () => {
      const res = await API.get('/admin/complaints');
      return (res.data?.data || []) as ComplaintItem[];
    },
  });

  const createM = useMutation({
    mutationFn: () =>
      API.post('/admin/complaints', {
        complainantName: user?.name || 'Member',
        complainantRole: user?.role || 'STUDENT',
        complainantEmail: user?.email || '',
        ...form,
      }),
    onSuccess: (res) => {
      setShowAdd(false);
      setForm({ category: 'General', priority: 'MEDIUM', subject: '', description: '' });
      queryClient.invalidateQueries({ queryKey: ['campus-complaints'] });
      showToast(res.data?.message || 'Grievance ticket submitted!', 'success');
    },
    onError: () => showToast('Failed to submit ticket.', 'error'),
  });

  const resolveM = useMutation({
    mutationFn: (id: string) =>
      API.put(`/admin/complaints/${id}/resolve`, {
        status: 'RESOLVED',
        resolutionNote: 'Resolved via Principal Desk',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campus-complaints'] });
      queryClient.invalidateQueries({ queryKey: ['principal-dashboard'] });
      showToast('Ticket marked as resolved!', 'success');
    },
    onError: () => showToast('Failed to resolve ticket.', 'error'),
  });

  return (
    <ScreenShell
      title="Complaints & Support"
      subtitle="Campus Grievances & Resolution Desk"
      showBack
      refreshing={complaintsQ.isRefetching}
      onRefresh={() => complaintsQ.refetch()}
      rightAction={
        <PillButton
          label={showAdd ? 'Close' : 'New Ticket'}
          size="sm"
          variant="green"
          icon={<Plus size={14} color="#FFFFFF" />}
          onPress={() => setShowAdd(!showAdd)}
        />
      }
    >
      {showAdd && (
        <ElevatedCard title="Submit Grievance Ticket">
          <View style={{ gap: 10 }}>
            <FormField
              label="Subject"
              required
              value={form.subject}
              onChangeText={(v) => setForm({ ...form, subject: v })}
              placeholder="Brief summary of the issue"
            />
            <FormField
              label="Category"
              value={form.category}
              onChangeText={(v) => setForm({ ...form, category: v })}
              placeholder="Facilities / Academics / Transport / General"
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['LOW', 'MEDIUM', 'HIGH'] as const).map((p) => {
                const active = form.priority === p;
                return (
                  <TouchableOpacity
                    key={p}
                    onPress={() => setForm({ ...form, priority: p })}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{p}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <FormField
              label="Details"
              required
              multiline
              value={form.description}
              onChangeText={(v) => setForm({ ...form, description: v })}
            />
            <PillButton
              label="Submit Ticket"
              variant="green"
              loading={createM.isPending}
              onPress={() => {
                if (!form.subject.trim() || !form.description.trim()) {
                  showToast('Subject and details are required.', 'error');
                  return;
                }
                createM.mutate();
              }}
            />
          </View>
        </ElevatedCard>
      )}

      {(complaintsQ.data || []).length === 0 ? (
        <EmptyState
          icon={<AlertCircle size={22} color={Colors.textMuted} />}
          title="No Grievance Tickets"
          description="Campus complaints and support tickets appear here."
        />
      ) : (
        (complaintsQ.data || []).map((c) => (
          <ElevatedCard key={c._id}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{c.subject}</Text>
                <Text style={styles.sub}>
                  {c.ticketId || 'CMP'} • {c.category || 'General'} • {c.complainantName || 'User'}
                </Text>
              </View>
              <Badge label={c.status} tone={getStatusTone(c.status)} />
            </View>
            <Text style={styles.desc}>{c.description}</Text>
            {c.resolutionNote ? <Text style={styles.note}>Resolution: {c.resolutionNote}</Text> : null}
            {canResolve && c.status !== 'RESOLVED' && (
              <View style={{ marginTop: 10 }}>
                <PillButton
                  label="Mark Resolved"
                  size="sm"
                  variant="green"
                  icon={<Check size={14} color="#FFFFFF" />}
                  onPress={() => resolveM.mutate(c._id)}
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
  sub: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },
  desc: { fontSize: 13, color: Colors.textPrimary, marginTop: 8, lineHeight: 19 },
  note: { fontSize: 12, fontWeight: '700', color: Colors.emeraldDeep, marginTop: 6 },
  chip: {
    flex: 1,
    minHeight: 36,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: Colors.emeraldBrand, borderColor: Colors.emeraldBrand },
  chipText: { fontSize: 11, fontWeight: '800', color: Colors.textSecondary },
  chipTextActive: { color: '#FFFFFF' },
});
