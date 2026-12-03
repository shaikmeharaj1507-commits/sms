import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Users } from 'lucide-react-native';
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
import { getStatusTone } from '../../src/utils/formatters';
import type { StudentRecord } from '../../src/types';

export default function StudentsModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ create?: string }>();

  const isAdmin = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(user?.role || '');

  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(params.create === '1');
  const [form, setForm] = useState({
    name: '',
    email: '',
    gradeClass: 'Grade 10',
    section: 'A',
    rollNo: '',
    parentName: '',
    phone: '',
    studentType: 'Day Scholar' as 'Day Scholar' | 'Hostel',
  });

  const studentsQ = useQuery({
    queryKey: ['students', search],
    queryFn: async () => {
      const res = await API.get('/students', { params: { search: search.trim() } });
      return (res.data?.students || []) as StudentRecord[];
    },
  });

  const createM = useMutation({
    mutationFn: () => API.post('/students', form),
    onSuccess: () => {
      setShowCreate(false);
      setForm({
        name: '',
        email: '',
        gradeClass: 'Grade 10',
        section: 'A',
        rollNo: '',
        parentName: '',
        phone: '',
        studentType: 'Day Scholar',
      });
      queryClient.invalidateQueries({ queryKey: ['students'] });
      showToast('Student registered in MongoDB!', 'success');
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to register student.';
      showToast(msg, 'error');
    },
  });

  const deleteM = useMutation({
    mutationFn: (id: string) => API.delete(`/students/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      showToast('Student record removed.', 'info');
    },
    onError: () => showToast('Failed to delete student.', 'error'),
  });

  const handleDelete = async (stu: StudentRecord) => {
    const ok = await confirm({
      title: 'Remove Student',
      message: `Remove ${stu.name} (${stu.studentId}) from MongoDB directory?`,
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (ok) deleteM.mutate(stu._id);
  };

  return (
    <ScreenShell
      title="Student Directory"
      subtitle={`${(studentsQ.data || []).length} enrolled record(s)`}
      showBack
      refreshing={studentsQ.isRefetching}
      onRefresh={() => studentsQ.refetch()}
      rightAction={
        isAdmin ? (
          <PillButton
            label={showCreate ? 'Close' : 'Register'}
            size="sm"
            variant="green"
            icon={<Plus size={14} color="#FFFFFF" />}
            onPress={() => setShowCreate(!showCreate)}
          />
        ) : null
      }
    >
      <SearchBar
        value={search}
        onChangeText={setSearch}
        placeholder="Search by name, ID, or roll number..."
      />

      {showCreate && isAdmin && (
        <ElevatedCard title="Register New Student">
          <View style={{ gap: 10 }}>
            <FormField
              label="Full Name"
              required
              value={form.name}
              onChangeText={(v) => setForm({ ...form, name: v })}
              placeholder="e.g. Aarav Sharma"
            />
            <FormField
              label="Email Address"
              required
              value={form.email}
              onChangeText={(v) => setForm({ ...form, email: v })}
              placeholder="student@institution.edu"
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <FormField
                  label="Class / Grade"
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
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <FormField
                  label="Roll No"
                  value={form.rollNo}
                  onChangeText={(v) => setForm({ ...form, rollNo: v })}
                  placeholder="1045"
                />
              </View>
              <View style={{ flex: 1 }}>
                <FormField
                  label="Phone"
                  value={form.phone}
                  onChangeText={(v) => setForm({ ...form, phone: v })}
                  keyboardType="phone-pad"
                />
              </View>
            </View>
            <FormField
              label="Guardian Name"
              value={form.parentName}
              onChangeText={(v) => setForm({ ...form, parentName: v })}
            />
            <View style={styles.typeRow}>
              {(['Day Scholar', 'Hostel'] as const).map((mode) => (
                <TouchableOpacity
                  key={mode}
                  onPress={() => setForm({ ...form, studentType: mode })}
                  style={[styles.typeChip, form.studentType === mode && styles.typeChipActive]}
                >
                  <Text
                    style={[
                      styles.typeText,
                      form.studentType === mode && styles.typeTextActive,
                    ]}
                  >
                    {mode}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <PillButton
              label="Save Student to MongoDB"
              variant="green"
              loading={createM.isPending}
              onPress={() => {
                if (!form.name.trim() || !form.email.trim()) {
                  showToast('Name and email are required.', 'error');
                  return;
                }
                createM.mutate();
              }}
            />
          </View>
        </ElevatedCard>
      )}

      {(studentsQ.data || []).length === 0 ? (
        <EmptyState
          icon={<Users size={22} color={Colors.textMuted} />}
          title="No Students Found"
          description="No matching student records exist in MongoDB yet."
        />
      ) : (
        <View style={{ gap: 10 }}>
          {(studentsQ.data || []).map((stu) => (
            <ElevatedCard key={stu._id}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{stu.name}</Text>
                  <Text style={styles.meta}>
                    {stu.studentId} • {stu.gradeClass} {stu.section} • Roll {stu.rollNo}
                  </Text>
                  <Text style={styles.meta}>{stu.email}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 8 }}>
                  <Badge
                    label={stu.studentType || 'Day Scholar'}
                    tone={stu.studentType === 'Hostel' ? 'blue' : 'green'}
                  />
                  <Badge
                    label={
                      stu.attendancePercent !== null && stu.attendancePercent !== undefined
                        ? `${stu.attendancePercent}% Att`
                        : 'No Att Yet'
                    }
                    tone={getStatusTone(stu.status)}
                  />
                </View>
              </View>
              {isAdmin && (
                <View style={styles.cardFooter}>
                  <Text style={styles.guardian}>Guardian: {stu.parentName || 'N/A'}</Text>
                  <TouchableOpacity onPress={() => handleDelete(stu)} hitSlop={8}>
                    <Trash2 size={16} color={Colors.roseBrand} />
                  </TouchableOpacity>
                </View>
              )}
            </ElevatedCard>
          ))}
        </View>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  name: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  meta: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
  },
  guardian: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeChipActive: { backgroundColor: Colors.emeraldSoft, borderColor: Colors.emeraldBrand },
  typeText: { fontSize: 12, fontWeight: '800', color: Colors.textSecondary },
  typeTextActive: { color: Colors.emeraldDeep },
});
