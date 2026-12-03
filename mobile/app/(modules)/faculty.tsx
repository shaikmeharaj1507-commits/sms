import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GraduationCap, Plus, Trash2 } from 'lucide-react-native';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { useConfirm } from '../../src/context/ConfirmContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { Badge } from '../../src/components/ui/StatCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { EmptyState, SearchBar } from '../../src/components/ui/Common';
import { Colors, Radii } from '../../src/theme/tokens';
import type { TeacherRecord } from '../../src/types';

export default function FacultyModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const queryClient = useQueryClient();

  const isAdmin = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(user?.role || '');
  const [tab, setTab] = useState<'FACULTY' | 'ALLOCATIONS'>('FACULTY');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [teacherForm, setTeacherForm] = useState({
    name: '',
    email: '',
    department: '',
    subject: '',
    phone: '',
    designation: 'Faculty',
  });

  const teachersQ = useQuery({
    queryKey: ['faculty-list'],
    queryFn: async () => {
      const res = await API.get('/teachers');
      return (res.data?.teachers || []) as TeacherRecord[];
    },
  });

  const allocationsQ = useQuery({
    queryKey: ['teacher-allocations'],
    enabled: tab === 'ALLOCATIONS',
    queryFn: async () => {
      const res = await API.get('/allocations');
      return (res.data?.allocations || []) as Array<{
        _id: string;
        teacherName: string;
        teacherEmail?: string;
        className: string;
        section?: string;
        subjectName: string;
      }>;
    },
  });

  const createTeacherM = useMutation({
    mutationFn: () => API.post('/teachers', teacherForm),
    onSuccess: () => {
      setShowAdd(false);
      setTeacherForm({ name: '', email: '', department: '', subject: '', phone: '', designation: 'Faculty' });
      queryClient.invalidateQueries({ queryKey: ['faculty-list'] });
      showToast('Faculty member registered!', 'success');
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to add faculty.';
      showToast(msg, 'error');
    },
  });

  const deleteTeacherM = useMutation({
    mutationFn: (id: string) => API.delete(`/teachers/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['faculty-list'] });
      showToast('Faculty record deleted.', 'info');
    },
  });

  const filteredTeachers = (teachersQ.data || []).filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.email.toLowerCase().includes(q) ||
      (t.department || '').toLowerCase().includes(q)
    );
  });

  return (
    <ScreenShell
      title="Faculty & Allocations"
      subtitle="Live MongoDB Staff Directory"
      showBack
      refreshing={teachersQ.isRefetching || allocationsQ.isRefetching}
      onRefresh={() => {
        teachersQ.refetch();
        if (tab === 'ALLOCATIONS') allocationsQ.refetch();
      }}
      rightAction={
        isAdmin && tab === 'FACULTY' ? (
          <PillButton
            label={showAdd ? 'Close' : 'Add'}
            size="sm"
            variant="green"
            icon={<Plus size={14} color="#FFFFFF" />}
            onPress={() => setShowAdd(!showAdd)}
          />
        ) : null
      }
    >
      <View style={styles.seg}>
        {(['FACULTY', 'ALLOCATIONS'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            onPress={() => setTab(t)}
            style={[styles.segBtn, tab === t && styles.segActive]}
          >
            <Text style={[styles.segText, tab === t && styles.segTextActive]}>
              {t === 'FACULTY' ? 'Faculty Roster' : 'Class Allocations'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'FACULTY' && (
        <View style={{ gap: 12 }}>
          <SearchBar value={search} onChangeText={setSearch} placeholder="Search faculty by name or dept..." />

          {showAdd && isAdmin && (
            <ElevatedCard title="Add Faculty Member">
              <View style={{ gap: 10 }}>
                <FormField
                  label="Full Name"
                  required
                  value={teacherForm.name}
                  onChangeText={(v) => setTeacherForm({ ...teacherForm, name: v })}
                />
                <FormField
                  label="Email"
                  required
                  value={teacherForm.email}
                  onChangeText={(v) => setTeacherForm({ ...teacherForm, email: v })}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
                <FormField
                  label="Department"
                  value={teacherForm.department}
                  onChangeText={(v) => setTeacherForm({ ...teacherForm, department: v })}
                  placeholder="e.g. Science & Mathematics"
                />
                <FormField
                  label="Primary Subject"
                  value={teacherForm.subject}
                  onChangeText={(v) => setTeacherForm({ ...teacherForm, subject: v })}
                  placeholder="e.g. Physics"
                />
                <FormField
                  label="Phone"
                  value={teacherForm.phone}
                  onChangeText={(v) => setTeacherForm({ ...teacherForm, phone: v })}
                  keyboardType="phone-pad"
                />
                <PillButton
                  label="Save Faculty"
                  variant="green"
                  loading={createTeacherM.isPending}
                  onPress={() => {
                    if (!teacherForm.name.trim() || !teacherForm.email.trim()) {
                      showToast('Name and email are required.', 'error');
                      return;
                    }
                    createTeacherM.mutate();
                  }}
                />
              </View>
            </ElevatedCard>
          )}

          {filteredTeachers.length === 0 ? (
            <EmptyState
              icon={<GraduationCap size={22} color={Colors.textMuted} />}
              title="No Faculty Records"
              description="Registered faculty members will appear here."
            />
          ) : (
            filteredTeachers.map((tch) => (
              <ElevatedCard key={tch._id}>
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{tch.name}</Text>
                    <Text style={styles.sub}>
                      {tch.designation || 'Faculty'} • {tch.department || 'General'}
                    </Text>
                    <Text style={styles.sub}>{tch.email}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 8 }}>
                    <Badge label={tch.status || 'Active'} tone="green" />
                    {isAdmin && (
                      <TouchableOpacity
                        onPress={async () => {
                          const ok = await confirm({
                            title: 'Remove Faculty',
                            message: `Remove ${tch.name} from faculty directory?`,
                            confirmLabel: 'Remove',
                            destructive: true,
                          });
                          if (ok) deleteTeacherM.mutate(tch._id);
                        }}
                      >
                        <Trash2 size={16} color={Colors.roseBrand} />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </ElevatedCard>
            ))
          )}
        </View>
      )}

      {tab === 'ALLOCATIONS' && (
        <View style={{ gap: 10 }}>
          {(allocationsQ.data || []).length === 0 ? (
            <EmptyState
              icon={<GraduationCap size={22} color={Colors.textMuted} />}
              title="No Allocations Found"
              description="Class & subject teacher allocations will appear here."
            />
          ) : (
            (allocationsQ.data || []).map((a) => (
              <ElevatedCard key={a._id}>
                <Text style={styles.title}>{a.teacherName}</Text>
                <Text style={styles.sub}>
                  {a.className} {a.section ? `- ${a.section}` : ''} • {a.subjectName}
                </Text>
              </ElevatedCard>
            ))
          )}
        </View>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  seg: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.pill,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  segBtn: { flex: 1, minHeight: 38, borderRadius: Radii.pill, justifyContent: 'center', alignItems: 'center' },
  segActive: { backgroundColor: Colors.surface },
  segText: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary },
  segTextActive: { color: Colors.emeraldDeep, fontWeight: '800' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
});
