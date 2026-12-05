import React, { useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileSearch, Plus, Share2 } from 'lucide-react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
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
  const { user, institutionBranding } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const canEdit = ['PRINCIPAL', 'TEACHER'].includes(user?.role || '');
  const [tab, setTab] = useState<'SCHEDULE' | 'RESULTS'>('SCHEDULE');
  const [showAdd, setShowAdd] = useState(false);

  const [examForm, setExamForm] = useState({
    term: '',
    subject: '',
    gradeClass: '',
    date: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    room: '',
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

  const shareMarksheet = async (result: any) => {
    const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] || char));
    const logo = institutionBranding?.logo?.startsWith('data:image/') ? `<img src="${institutionBranding.logo}" style="width:64px;height:64px;object-fit:contain" />` : '';
    const subjects = [['Mathematics', result.marks?.math], ['Science', result.marks?.science], ['English', result.marks?.english], ['Social Studies', result.marks?.social], ['Computer Science', result.marks?.cs]];
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;color:#0f172a;padding:24px}header{text-align:center;border-bottom:3px solid #059669;padding-bottom:16px}h1{font-size:20px;margin:6px}h2{font-size:15px;margin-top:24px}p{margin:6px 0;color:#475569}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{padding:10px;border:1px solid #cbd5e1;text-align:left}th{background:#ecfdf5}.total{margin-top:20px;padding:14px;background:#ecfdf5;font-weight:bold}</style></head><body><header>${logo}<h1>${esc(institutionBranding?.name || 'School')}</h1><p>${esc(institutionBranding?.address || '')}</p><h2>Official Academic Report Card</h2><p>${esc(result.examTerm)}</p></header><h2>Student Details</h2><p><b>Name:</b> ${esc(result.studentName)}</p><p><b>Student ID / Roll:</b> ${esc(result.rollNo)}</p><p><b>Class / Section:</b> ${esc(result.gradeClass)} ${result.section ? `/ ${esc(result.section)}` : ''}</p><p><b>Class rank:</b> ${esc(result.rank || '—')}</p><table><thead><tr><th>Subject</th><th>Marks</th><th>Maximum</th></tr></thead><tbody>${subjects.map(([name, score]) => `<tr><td>${name}</td><td>${esc(score ?? 0)}</td><td>100</td></tr>`).join('')}</tbody></table><div class="total">Total: ${esc(result.total ?? 0)} / ${esc(result.max ?? 500)} · ${esc(result.percentage ?? 0)}% · Grade ${esc(result.grade)} · ${esc(result.status)}</div></body></html>`;
    try {
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `Share ${result.studentName} marksheet`, UTI: 'com.adobe.pdf' });
      else await Print.printAsync({ html });
    } catch (error: any) { showToast(error?.message || 'Could not create or share the marksheet PDF.', 'error'); }
  };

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
        section?: string;
        marks?: Record<string, number>;
        total?: number;
        max?: number;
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
      {tab === 'RESULTS' && institutionBranding ? <View style={{ alignItems: 'center', paddingVertical: 8 }}>{institutionBranding.logo ? <Image source={{ uri: institutionBranding.logo }} style={{ width: 54, height: 54, marginBottom: 4 }} resizeMode="contain" /> : null}<Text style={styles.schoolName}>{institutionBranding.name}</Text><Text style={styles.schoolAddress}>{institutionBranding.address}</Text></View> : null}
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
                    <TouchableOpacity onPress={() => shareMarksheet(r)} style={styles.shareButton}><Share2 size={14} color={Colors.emeraldDeep} /><Text style={styles.shareText}>Share PDF</Text></TouchableOpacity>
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
  schoolName: { fontSize: 13, fontWeight: '900', color: Colors.textPrimary, textAlign: 'center' },
  schoolAddress: { fontSize: 10, color: Colors.textSecondary, textAlign: 'center' },
  shareButton: { flexDirection: 'row', gap: 5, alignItems: 'center', marginTop: 5, paddingHorizontal: 9, paddingVertical: 6, borderRadius: Radii.pill, backgroundColor: Colors.emeraldSoft },
  shareText: { fontSize: 10, fontWeight: '800', color: Colors.emeraldDeep },
  title: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
});
