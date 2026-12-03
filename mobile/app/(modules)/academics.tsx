import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Plus, Trash2 } from 'lucide-react-native';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { useConfirm } from '../../src/context/ConfirmContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { Badge } from '../../src/components/ui/StatCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { EmptyState } from '../../src/components/ui/Common';
import { Colors, Radii } from '../../src/theme/tokens';

export default function AcademicsModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const queryClient = useQueryClient();

  const isAdmin = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(user?.role || '');
  const [tab, setTab] = useState<'CLASSES' | 'SUBJECTS' | 'DEPARTMENTS'>('CLASSES');
  const [showAdd, setShowAdd] = useState(false);

  const [name, setName] = useState('');
  const [codeOrSection, setCodeOrSection] = useState('');
  const [extra, setExtra] = useState('');

  const classesQ = useQuery({
    queryKey: ['academic-classes'],
    queryFn: async () => {
      const res = await API.get('/academics/classes');
      return (res.data?.data || res.data?.classes || []) as Array<{
        _id: string;
        grade: string;
        section: string;
        roomNumber?: string;
        classTeacher?: string;
      }>;
    },
  });

  const subjectsQ = useQuery({
    queryKey: ['academic-subjects'],
    queryFn: async () => {
      const res = await API.get('/academics/subjects');
      return (res.data?.data || res.data?.subjects || []) as Array<{
        _id: string;
        name: string;
        code: string;
        gradeClass?: string;
        teacherName?: string;
      }>;
    },
  });

  const deptsQ = useQuery({
    queryKey: ['academic-departments'],
    queryFn: async () => {
      const res = await API.get('/academics/departments');
      return (res.data?.data || res.data?.departments || []) as Array<{
        _id: string;
        name: string;
        code: string;
        headName?: string;
      }>;
    },
  });

  const createM = useMutation({
    mutationFn: async () => {
      if (tab === 'CLASSES') {
        return API.post('/academics/classes', {
          grade: name.trim(),
          section: codeOrSection.trim() || 'A',
          roomNumber: extra.trim(),
        });
      }
      if (tab === 'SUBJECTS') {
        return API.post('/academics/subjects', {
          name: name.trim(),
          code: codeOrSection.trim(),
          gradeClass: extra.trim() || 'Grade 10',
        });
      }
      return API.post('/academics/departments', {
        name: name.trim(),
        code: codeOrSection.trim(),
        headName: extra.trim(),
      });
    },
    onSuccess: () => {
      setName('');
      setCodeOrSection('');
      setExtra('');
      setShowAdd(false);
      queryClient.invalidateQueries({ queryKey: ['academic-classes'] });
      queryClient.invalidateQueries({ queryKey: ['academic-subjects'] });
      queryClient.invalidateQueries({ queryKey: ['academic-departments'] });
      showToast('Saved to MongoDB!', 'success');
    },
    onError: () => showToast('Failed to create entry.', 'error'),
  });

  const deleteM = useMutation({
    mutationFn: ({ kind, id }: { kind: 'classes' | 'subjects' | 'departments'; id: string }) =>
      API.delete(`/academics/${kind}/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['academic-classes'] });
      queryClient.invalidateQueries({ queryKey: ['academic-subjects'] });
      queryClient.invalidateQueries({ queryKey: ['academic-departments'] });
      showToast('Removed successfully.', 'info');
    },
  });

  const handleDelete = async (kind: 'classes' | 'subjects' | 'departments', id: string, label: string) => {
    const ok = await confirm({
      title: 'Delete Academic Entry',
      message: `Delete "${label}"?`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok) deleteM.mutate({ kind, id });
  };

  return (
    <ScreenShell
      title="Academics"
      subtitle="Classes, Subjects & Departments"
      showBack
      refreshing={classesQ.isRefetching || subjectsQ.isRefetching || deptsQ.isRefetching}
      onRefresh={() => {
        classesQ.refetch();
        subjectsQ.refetch();
        deptsQ.refetch();
      }}
      rightAction={
        isAdmin ? (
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
        {(['CLASSES', 'SUBJECTS', 'DEPARTMENTS'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            onPress={() => {
              setTab(t);
              setShowAdd(false);
            }}
            style={[styles.segBtn, tab === t && styles.segActive]}
          >
            <Text style={[styles.segText, tab === t && styles.segTextActive]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {showAdd && isAdmin && (
        <ElevatedCard title={`Add ${tab.slice(0, -1)}`}>
          <View style={{ gap: 10 }}>
            <FormField
              label={tab === 'CLASSES' ? 'Grade / Class Name' : 'Name'}
              required
              value={name}
              onChangeText={setName}
              placeholder={tab === 'CLASSES' ? 'e.g. Grade 10' : 'e.g. Mathematics'}
            />
            <FormField
              label={tab === 'CLASSES' ? 'Section' : 'Code'}
              value={codeOrSection}
              onChangeText={setCodeOrSection}
              placeholder={tab === 'CLASSES' ? 'e.g. A' : 'e.g. MATH-101'}
            />
            <FormField
              label={
                tab === 'CLASSES'
                  ? 'Room Number'
                  : tab === 'SUBJECTS'
                  ? 'Grade / Class'
                  : 'Department Head'
              }
              value={extra}
              onChangeText={setExtra}
            />
            <PillButton
              label="Save Entry"
              variant="green"
              loading={createM.isPending}
              onPress={() => {
                if (!name.trim()) {
                  showToast('Name is required.', 'error');
                  return;
                }
                createM.mutate();
              }}
            />
          </View>
        </ElevatedCard>
      )}

      {tab === 'CLASSES' &&
        ((classesQ.data || []).length === 0 ? (
          <EmptyState
            icon={<BookOpen size={22} color={Colors.textMuted} />}
            title="No Classes Added"
            description="Configured classes and sections will appear here."
          />
        ) : (
          (classesQ.data || []).map((c) => (
            <ElevatedCard key={c._id}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>
                    {c.grade} — Section {c.section}
                  </Text>
                  <Text style={styles.sub}>
                    {c.roomNumber ? `Room ${c.roomNumber}` : 'Room N/A'}
                    {c.classTeacher ? ` • ${c.classTeacher}` : ''}
                  </Text>
                </View>
                {isAdmin && (
                  <TouchableOpacity
                    onPress={() => handleDelete('classes', c._id, `${c.grade}-${c.section}`)}
                  >
                    <Trash2 size={16} color={Colors.roseBrand} />
                  </TouchableOpacity>
                )}
              </View>
            </ElevatedCard>
          ))
        ))}

      {tab === 'SUBJECTS' &&
        ((subjectsQ.data || []).length === 0 ? (
          <EmptyState
            icon={<BookOpen size={22} color={Colors.textMuted} />}
            title="No Subjects Added"
            description="Subjects added to the curriculum will appear here."
          />
        ) : (
          (subjectsQ.data || []).map((s) => (
            <ElevatedCard key={s._id}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{s.name}</Text>
                  <Text style={styles.sub}>
                    {s.code} {s.gradeClass ? `• ${s.gradeClass}` : ''}
                  </Text>
                </View>
                <Badge label={s.code} tone="blue" />
                {isAdmin && (
                  <TouchableOpacity onPress={() => handleDelete('subjects', s._id, s.name)}>
                    <Trash2 size={16} color={Colors.roseBrand} />
                  </TouchableOpacity>
                )}
              </View>
            </ElevatedCard>
          ))
        ))}

      {tab === 'DEPARTMENTS' &&
        ((deptsQ.data || []).length === 0 ? (
          <EmptyState
            icon={<BookOpen size={22} color={Colors.textMuted} />}
            title="No Departments Added"
            description="Academic departments will appear here."
          />
        ) : (
          (deptsQ.data || []).map((d) => (
            <ElevatedCard key={d._id}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{d.name}</Text>
                  <Text style={styles.sub}>
                    Code: {d.code} {d.headName ? `• HOD: ${d.headName}` : ''}
                  </Text>
                </View>
                {isAdmin && (
                  <TouchableOpacity onPress={() => handleDelete('departments', d._id, d.name)}>
                    <Trash2 size={16} color={Colors.roseBrand} />
                  </TouchableOpacity>
                )}
              </View>
            </ElevatedCard>
          ))
        ))}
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
  segText: { fontSize: 11, fontWeight: '700', color: Colors.textSecondary },
  segTextActive: { color: Colors.emeraldDeep, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
});
