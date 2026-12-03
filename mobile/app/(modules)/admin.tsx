import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Check, ShieldCheck, Users } from 'lucide-react-native';
import API from '../../src/services/api';
import { useToast } from '../../src/context/ToastContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { Badge } from '../../src/components/ui/StatCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { EmptyState } from '../../src/components/ui/Common';
import { Colors, Radii } from '../../src/theme/tokens';
import { formatDate, formatRoleLabel, getStatusTone } from '../../src/utils/formatters';

export default function AdminModuleScreen() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'users' | 'complaints' | 'events' | 'audit' | 'settings'>('users');
  const [instName, setInstName] = useState('');
  const [academicYear, setAcademicYear] = useState('');

  const usersQ = useQuery({
    queryKey: ['admin-users'],
    enabled: tab === 'users',
    queryFn: async () => {
      const res = await API.get('/admin/users');
      return (res.data?.data || []) as Array<{
        _id: string;
        name: string;
        email: string;
        role: string;
        isActive: boolean;
      }>;
    },
  });

  const complaintsQ = useQuery({
    queryKey: ['admin-complaints'],
    enabled: tab === 'complaints',
    queryFn: async () => {
      const res = await API.get('/admin/complaints');
      return (res.data?.data || []) as Array<{
        _id: string;
        ticketNo?: string;
        subject: string;
        submittedBy?: string;
        category?: string;
        status: string;
      }>;
    },
  });

  const eventsQ = useQuery({
    queryKey: ['admin-events'],
    enabled: tab === 'events',
    queryFn: async () => {
      const res = await API.get('/admin/events');
      return (res.data?.data || []) as Array<{
        _id: string;
        title: string;
        category?: string;
        startDate?: string;
        location?: string;
      }>;
    },
  });

  const auditQ = useQuery({
    queryKey: ['admin-audit'],
    enabled: tab === 'audit',
    queryFn: async () => {
      const res = await API.get('/admin/audit-logs');
      return (res.data?.data || []) as Array<{
        _id: string;
        actor?: string;
        action: string;
        resource?: string;
        createdAt?: string;
      }>;
    },
  });

  const settingsQ = useQuery({
    queryKey: ['admin-settings'],
    enabled: tab === 'settings',
    queryFn: async () => {
      const res = await API.get('/admin/settings');
      const d = res.data?.data || {};
      if (!instName && d.institutionName) setInstName(d.institutionName);
      if (!academicYear && d.academicYear) setAcademicYear(d.academicYear);
      return d as { institutionName?: string; academicYear?: string; email?: string };
    },
  });

  const toggleUserM = useMutation({
    mutationFn: (id: string) => API.put(`/admin/users/${id}/status`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      showToast('User status updated!', 'success');
    },
  });

  const resolveComplaintM = useMutation({
    mutationFn: (id: string) =>
      API.put(`/admin/complaints/${id}/resolve`, {
        resolutionNotes: 'Reviewed and resolved via EduOS Mobile Admin Desk.',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-complaints'] });
      showToast('Grievance marked resolved!', 'success');
    },
  });

  const saveSettingsM = useMutation({
    mutationFn: () =>
      API.put('/admin/settings', {
        institutionName: instName.trim(),
        academicYear: academicYear.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      showToast('Institution settings updated!', 'success');
    },
    onError: () => showToast('Failed to save settings.', 'error'),
  });

  return (
    <ScreenShell
      title="Admin Control"
      subtitle="Users, Grievances, Events & Audit Logs"
      showBack
      refreshing={
        usersQ.isRefetching ||
        complaintsQ.isRefetching ||
        eventsQ.isRefetching ||
        auditQ.isRefetching
      }
      onRefresh={() => {
        if (tab === 'users') usersQ.refetch();
        if (tab === 'complaints') complaintsQ.refetch();
        if (tab === 'events') eventsQ.refetch();
        if (tab === 'audit') auditQ.refetch();
        if (tab === 'settings') settingsQ.refetch();
      }}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
        {(['users', 'complaints', 'events', 'audit', 'settings'] as const).map((t) => (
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

      {tab === 'users' &&
        ((usersQ.data || []).length === 0 ? (
          <EmptyState
            icon={<Users size={22} color={Colors.textMuted} />}
            title="No Users Found"
            description="System user accounts will appear here."
          />
        ) : (
          (usersQ.data || []).map((u) => (
            <ElevatedCard key={u._id}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{u.name}</Text>
                  <Text style={styles.sub}>{u.email}</Text>
                  <View style={{ marginTop: 6 }}>
                    <Badge label={formatRoleLabel(u.role)} tone="blue" />
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 8 }}>
                  <Badge
                    label={u.isActive ? 'Active' : 'Suspended'}
                    tone={u.isActive ? 'green' : 'rose'}
                  />
                  <PillButton
                    label={u.isActive ? 'Suspend' : 'Activate'}
                    size="sm"
                    variant="outline"
                    onPress={() => toggleUserM.mutate(u._id)}
                  />
                </View>
              </View>
            </ElevatedCard>
          ))
        ))}

      {tab === 'complaints' &&
        ((complaintsQ.data || []).length === 0 ? (
          <EmptyState
            icon={<ShieldCheck size={22} color={Colors.textMuted} />}
            title="No Grievances"
            description="Open complaints and support tickets appear here."
          />
        ) : (
          (complaintsQ.data || []).map((c) => (
            <ElevatedCard key={c._id}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{c.subject}</Text>
                  <Text style={styles.sub}>
                    {c.ticketNo || 'TKT'} • {c.submittedBy || 'User'} • {c.category || 'General'}
                  </Text>
                </View>
                <Badge label={c.status} tone={getStatusTone(c.status)} />
              </View>
              {c.status !== 'RESOLVED' && (
                <View style={{ marginTop: 10 }}>
                  <PillButton
                    label="Mark Resolved"
                    size="sm"
                    variant="green"
                    icon={<Check size={14} color="#FFFFFF" />}
                    onPress={() => resolveComplaintM.mutate(c._id)}
                  />
                </View>
              )}
            </ElevatedCard>
          ))
        ))}

      {tab === 'events' &&
        ((eventsQ.data || []).length === 0 ? (
          <EmptyState
            icon={<Calendar size={22} color={Colors.textMuted} />}
            title="No Events Scheduled"
            description="Academic calendar events and circulars appear here."
          />
        ) : (
          (eventsQ.data || []).map((ev) => (
            <ElevatedCard key={ev._id}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{ev.title}</Text>
                  <Text style={styles.sub}>
                    {formatDate(ev.startDate)} {ev.location ? `• ${ev.location}` : ''}
                  </Text>
                </View>
                <Badge label={ev.category || 'Event'} tone="blue" />
              </View>
            </ElevatedCard>
          ))
        ))}

      {tab === 'audit' &&
        ((auditQ.data || []).length === 0 ? (
          <EmptyState
            icon={<ShieldCheck size={22} color={Colors.textMuted} />}
            title="No Audit Logs Yet"
            description="Security and administrative audit trail events appear here."
          />
        ) : (
          (auditQ.data || []).slice(0, 30).map((log) => (
            <ElevatedCard key={log._id}>
              <Text style={styles.title}>{log.action}</Text>
              <Text style={styles.sub}>
                {log.actor || 'System'} • {log.resource || ''}
              </Text>
              <Text style={styles.sub}>{formatDate(log.createdAt)}</Text>
            </ElevatedCard>
          ))
        ))}

      {tab === 'settings' && (
        <ElevatedCard title="Institution Settings" subtitle="Synced across web & mobile">
          <View style={{ gap: 10 }}>
            <FormField
              label="Institution Name"
              value={instName}
              onChangeText={setInstName}
              placeholder="Apex International Academy"
            />
            <FormField
              label="Academic Year"
              value={academicYear}
              onChangeText={setAcademicYear}
              placeholder="2026-2027"
            />
            <PillButton
              label="Save Settings"
              variant="green"
              loading={saveSettingsM.isPending}
              onPress={() => saveSettingsM.mutate()}
            />
          </View>
        </ElevatedCard>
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
  sub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
});
