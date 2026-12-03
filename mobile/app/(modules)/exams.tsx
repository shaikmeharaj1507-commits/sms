import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileSearch, Plus } from 'lucide-react-native';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { Badge } from '../../src/components/ui/StatCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { EmptyState } from '../../src/components/ui/Common';
import { Colors, Radii } from '../../src/theme/tokens';
import { formatDate, getStatusTone } from '../../src/utils/formatters';

export default function ExamsModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const canEdit = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'].includes(
    user?.role || ''
  );
  const [tab, setTab] = useState<'SCHEDULE' | 'RESULTS'>('SCHEDULE');
  const [showAdd, setShowAdd] = useState(false);

  const [examForm, setExamForm] = useState({
    term: 'Mid-Term 2026',
    subject: '',
    gradeClass: 'Grade 10',
    date: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    room: 'Hall A',
  });

  const examsQ = useQuery({
    queryKey: ['exams-schedule'],
    queryFn: async () => {
      const res = await API.get('/exams');
      return (res.data?.exams || res.data?.data || []) as Array<{
        _id: string;
        term: string;
        subject: string;
        gradeClass: string;
        date: string;
        room?: string;
        status?: string;
      }>;
    },
  });

  const resultsQ = useQuery({
    queryKey: ['exams-results'],
    enabled: tab === 'RESULTS',
    queryFn: async () => {
      const res = await API.get('/exams/results');
      return (res.data?.results || res.data?.data || []) as Array<{
        _id: string;
        examTerm: string;
        rollNo: string;
        studentName: string;
        gradeClass: string;
        percentage: number;
        grade: string;
        status: string;
        rank?: number;
      }>;
    },
  });

  const createExamM = useMutation({
    mutationFn: () => API.post('/exams', examForm),
    onSuccess: () => {
      setShowAdd(false);
      setExamForm({ ...examForm, subject: '' });
      queryClient.invalidateQueries({ queryKey: ['exams-schedule'] });
      showToast('Examination scheduled!', 'success');
    },
    onError: () => showToast('Failed to schedule exam.', 'error'),
  });

  return (
    <ScreenShell
      title="Examinations"
      subtitle="Schedules & Marksheets"
      showBack
      refreshing={examsQ.isRefetching || resultsQ.isRefetching}
      onRefresh={() => {
        examsQ.refetch();
        if (tab === 'RESULTS') resultsQ.refetch();
      }}
      rightAction={
        canEdit && tab === 'SCHEDULE' ? (
          <PillButton
            label={showAdd ? 'Close' : 'Schedule'}
            size="sm"
            variant="green"
            icon={<Plus size={14} color="#FFFFFF" />}
            onPress={() => setShowAdd(!showAdd)}
          />
        ) : null
      }
    >
      <View style={styles.seg}>
        {(['SCHEDULE', 'RESULTS'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            onPress={() => setTab(t)}
            style={[styles.segBtn, tab === t && styles.segActive]}
          >
            <Text style={[styles.segText, tab === t && styles.segTextActive]}>
              {t === 'SCHEDULE' ? 'Exam Schedule' : 'Results & Grades'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'SCHEDULE' && (
        <View style={{ gap: 12 }}>
          {showAdd && canEdit && (
            <ElevatedCard title="Schedule Examination">
              <View style={{ gap: 10 }}>
                <FormField
                  label="Term"
                  required
                  value={examForm.term}
                  onChangeText={(v) => setExamForm({ ...examForm, term: v })}
                />
                <FormField
                  label="Subject"
                  required
                  value={examForm.subject}
                  onChangeText={(v) => setExamForm({ ...examForm, subject: v })}
                />
                <FormField
                  label="Class"
                  required
                  value={examForm.gradeClass}
                  onChangeText={(v) => setExamForm({ ...examForm, gradeClass: v })}
                />
                <FormField
                  label="Date (YYYY-MM-DD)"
                  required
                  value={examForm.date}
                  onChangeText={(v) => setExamForm({ ...examForm, date: v })}
                />
                <FormField
                  label="Hall / Room"
                  value={examForm.room}
                  onChangeText={(v) => setExamForm({ ...examForm, room: v })}
                />
                <PillButton
                  label="Save Exam"
                  variant="green"
                  loading={createExamM.isPending}
                  onPress={() => {
                    if (!examForm.subject.trim()) {
                      showToast('Subject is required.', 'error');
                      return;
                    }
                    createExamM.mutate();
                  }}
                />
              </View>
            </ElevatedCard>
          )}

          {(examsQ.data || []).length === 0 ? (
            <EmptyState
              icon={<FileSearch size={22} color={Colors.textMuted} />}
              title="No Exams Scheduled"
              description="Published exam dates will appear here."
            />
          ) : (
            (examsQ.data || []).map((ex) => (
              <ElevatedCard key={ex._id}>
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{ex.subject}</Text>
                    <Text style={styles.sub}>
                      {ex.term} • {ex.gradeClass} • {ex.room || 'Hall TBD'}
                    </Text>
                    <Text style={styles.sub}>Date: {formatDate(ex.date)}</Text>
                  </View>
                  <Badge label={ex.status || 'Scheduled'} tone="blue" />
                </View>
              </ElevatedCard>
            ))
          )}
        </View>
      )}

      {tab === 'RESULTS' && (
        <View style={{ gap: 10 }}>
          {(resultsQ.data || []).length === 0 ? (
            <EmptyState
              icon={<FileSearch size={22} color={Colors.textMuted} />}
              title="No Results Published"
              description="Evaluated student marksheets will appear here."
            />
          ) : (
            (resultsQ.data || []).map((r) => (
              <ElevatedCard key={r._id}>
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>
                      {r.studentName} (Roll {r.rollNo})
                    </Text>
                    <Text style={styles.sub}>
                      {r.examTerm} • {r.gradeClass}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Badge label={`${r.percentage}% (${r.grade})`} tone={getStatusTone(r.status)} />
                    {r.rank ? <Text style={styles.sub}>Rank #{r.rank}</Text> : null}
                  </View>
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
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  title: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
});
