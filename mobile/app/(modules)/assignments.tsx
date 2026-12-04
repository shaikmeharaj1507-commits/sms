import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Plus, Trash2 } from 'lucide-react-native';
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
import { formatDate } from '../../src/utils/formatters';
import type { AssignmentRecord } from '../../src/types';

export default function AssignmentsModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const queryClient = useQueryClient();

  const canManage = ['PRINCIPAL', 'TEACHER'].includes(user?.role || '');
  const isStudent = user?.role === 'STUDENT';

  const [showCreate, setShowCreate] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [gradeMap, setGradeMap] = useState<Record<string, { score: string; feedback: string }>>({});
  const [notes, setNotes] = useState('');
  const [form, setForm] = useState({
    title: '',
    subject: '',
    gradeClass: '',
    section: '',
    deadline: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
    description: '',
  });

  const assignmentsQ = useQuery({
    queryKey: ['assignments-list'],
    queryFn: async () => {
      const res = await API.get('/assignments');
      return (res.data?.assignments || []) as AssignmentRecord[];
    },
  });

  const submissionsQ = useQuery({
    queryKey: ['my-assignment-submissions'],
    enabled: isStudent || user?.role === 'PARENT',
    queryFn: async () => {
      const res = await API.get('/assignments/my-submissions');
      return (res.data?.submissions || []) as Array<{ assignmentId?: { _id?: string } | string }>;
    },
  });

  const reviewSubsQ = useQuery({
    queryKey: ['assignment-review-submissions', reviewingId],
    enabled: canManage && Boolean(reviewingId),
    queryFn: async () => {
      const res = await API.get(`/assignments/${reviewingId}`);
      return (res.data?.submissions || []) as Array<{
        _id: string;
        studentName: string;
        rollNo?: string;
        notes?: string;
        fileName?: string;
        score?: number;
        maxScore?: number;
        status: string;
      }>;
    },
  });

  const gradeM = useMutation({
    mutationFn: ({ subId, score, feedback }: { subId: string; score: number; feedback: string }) =>
      API.put(`/assignments/submissions/${subId}/grade`, { score, feedback }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assignment-review-submissions', reviewingId] });
      showToast('Submission graded and published!', 'success');
    },
    onError: () => showToast('Failed to grade submission.', 'error'),
  });

  const createM = useMutation({
    mutationFn: () => API.post('/assignments', form),
    onSuccess: () => {
      setShowCreate(false);
      setForm({ ...form, title: '', subject: '', description: '' });
      queryClient.invalidateQueries({ queryKey: ['assignments-list'] });
      showToast('Assignment published!', 'success');
    },
    onError: () => showToast('Failed to publish assignment.', 'error'),
  });

  const submitM = useMutation({
    mutationFn: (id: string) => API.post(`/assignments/${id}/submit`, { notes }),
    onSuccess: () => {
      setSubmittingId(null);
      setNotes('');
      queryClient.invalidateQueries({ queryKey: ['my-assignment-submissions'] });
      showToast('Assignment submitted!', 'success');
    },
    onError: () => showToast('Submission failed.', 'error'),
  });

  const deleteM = useMutation({
    mutationFn: (id: string) => API.delete(`/assignments/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assignments-list'] });
      showToast('Assignment deleted.', 'info');
    },
  });

  const submittedIds = new Set(
    (submissionsQ.data || []).map((s) =>
      typeof s.assignmentId === 'object' ? s.assignmentId?._id : s.assignmentId
    )
  );

  return (
    <ScreenShell
      title="Assignments"
      subtitle="Coursework & Submissions"
      showBack
      refreshing={assignmentsQ.isRefetching}
      onRefresh={() => assignmentsQ.refetch()}
      rightAction={
        canManage ? (
          <PillButton
            label={showCreate ? 'Close' : 'New Task'}
            size="sm"
            variant="green"
            icon={<Plus size={14} color="#FFFFFF" />}
            onPress={() => setShowCreate(!showCreate)}
          />
        ) : null
      }
    >
      {showCreate && canManage && (
        <ElevatedCard title="Publish Assignment">
          <View style={{ gap: 10 }}>
            <FormField
              label="Title"
              required
              value={form.title}
              onChangeText={(v) => setForm({ ...form, title: v })}
              placeholder="e.g. Algebra Problem Set 4"
            />
            <FormField
              label="Subject"
              required
              value={form.subject}
              onChangeText={(v) => setForm({ ...form, subject: v })}
              placeholder="e.g. Mathematics"
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <FormField
                  label="Class"
                  required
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
            <FormField
              label="Deadline (YYYY-MM-DD)"
              required
              value={form.deadline}
              onChangeText={(v) => setForm({ ...form, deadline: v })}
            />
            <FormField
              label="Instructions"
              multiline
              value={form.description}
              onChangeText={(v) => setForm({ ...form, description: v })}
            />
            <PillButton
              label="Publish Assignment"
              variant="green"
              loading={createM.isPending}
              onPress={() => {
                if (!form.title.trim() || !form.subject.trim()) {
                  showToast('Title and subject are required.', 'error');
                  return;
                }
                createM.mutate();
              }}
            />
          </View>
        </ElevatedCard>
      )}

      {(assignmentsQ.data || []).length === 0 ? (
        <EmptyState
          icon={<FileText size={22} color={Colors.textMuted} />}
          title="No Assignments"
          description="Coursework published by teachers will appear here."
        />
      ) : (
        (assignmentsQ.data || []).map((asg) => {
          const isDone = submittedIds.has(asg._id);
          return (
            <ElevatedCard key={asg._id}>
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{asg.title}</Text>
                  <Text style={styles.sub}>
                    {asg.subject} • {asg.gradeClass} {asg.section ? `- ${asg.section}` : ''}
                  </Text>
                  <Text style={styles.sub}>Due: {formatDate(asg.deadline || asg.dueDate)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 8 }}>
                  {(isStudent || user?.role === 'PARENT') && (
                    <Badge label={isDone ? 'Submitted' : 'Pending'} tone={isDone ? 'green' : 'amber'} />
                  )}
                  {canManage && (
                    <TouchableOpacity
                      onPress={async () => {
                        const ok = await confirm({
                          title: 'Delete Assignment',
                          message: `Delete "${asg.title}"?`,
                          confirmLabel: 'Delete',
                          destructive: true,
                        });
                        if (ok) deleteM.mutate(asg._id);
                      }}
                    >
                      <Trash2 size={16} color={Colors.roseBrand} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
              {asg.description ? <Text style={styles.desc}>{asg.description}</Text> : null}

              {canManage && (
                <View style={{ marginTop: 10, gap: 8 }}>
                  <PillButton
                    label={reviewingId === asg._id ? 'Hide Submissions' : 'Review & Grade Submissions'}
                    variant="outline"
                    size="sm"
                    onPress={() => setReviewingId(reviewingId === asg._id ? null : asg._id)}
                  />
                  {reviewingId === asg._id && (
                    <View style={{ gap: 8 }}>
                      {(reviewSubsQ.data || []).length === 0 ? (
                        <Text style={styles.sub}>
                          {reviewSubsQ.isLoading ? 'Loading submissions...' : 'No student submissions yet.'}
                        </Text>
                      ) : (
                        (reviewSubsQ.data || []).map((sub) => {
                          const entry = gradeMap[sub._id] || {
                            score: sub.score !== undefined ? String(sub.score) : '',
                            feedback: '',
                          };
                          return (
                            <View
                              key={sub._id}
                              style={{
                                backgroundColor: Colors.surfaceMuted,
                                borderRadius: 12,
                                padding: 10,
                                gap: 6,
                              }}
                            >
                              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Text style={styles.title}>
                                  {sub.studentName} {sub.rollNo ? `(${sub.rollNo})` : ''}
                                </Text>
                                <Badge label={sub.status} tone={sub.status === 'GRADED' ? 'green' : 'amber'} />
                              </View>
                              {sub.notes ? <Text style={styles.sub}>{sub.notes}</Text> : null}
                              <View style={{ flexDirection: 'row', gap: 8 }}>
                                <View style={{ flex: 1 }}>
                                  <FormField
                                    label={`Score / ${sub.maxScore || 100}`}
                                    value={entry.score}
                                    keyboardType="numeric"
                                    onChangeText={(v) =>
                                      setGradeMap((p) => ({ ...p, [sub._id]: { ...entry, score: v } }))
                                    }
                                  />
                                </View>
                                <View style={{ flex: 2 }}>
                                  <FormField
                                    label="Feedback"
                                    value={entry.feedback}
                                    onChangeText={(v) =>
                                      setGradeMap((p) => ({ ...p, [sub._id]: { ...entry, feedback: v } }))
                                    }
                                  />
                                </View>
                              </View>
                              <PillButton
                                label="Publish Grade"
                                variant="green"
                                size="sm"
                                loading={gradeM.isPending}
                                onPress={() =>
                                  gradeM.mutate({
                                    subId: sub._id,
                                    score: Number(entry.score) || 0,
                                    feedback: entry.feedback,
                                  })
                                }
                              />
                            </View>
                          );
                        })
                      )}
                    </View>
                  )}
                </View>
              )}

              {isStudent && !isDone && (
                <View style={{ marginTop: 10 }}>
                  {submittingId === asg._id ? (
                    <View style={{ gap: 8 }}>
                      <FormField
                        label="Submission Notes"
                        multiline
                        value={notes}
                        onChangeText={setNotes}
                        placeholder="Add answer summary or notes..."
                      />
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <PillButton
                          label="Cancel"
                          variant="outline"
                          size="sm"
                          onPress={() => setSubmittingId(null)}
                        />
                        <PillButton
                          label="Confirm Submit"
                          variant="green"
                          size="sm"
                          loading={submitM.isPending}
                          onPress={() => submitM.mutate(asg._id)}
                        />
                      </View>
                    </View>
                  ) : (
                    <PillButton
                      label="Submit Coursework"
                      variant="blue"
                      size="sm"
                      onPress={() => setSubmittingId(asg._id)}
                    />
                  )}
                </View>
              )}
            </ElevatedCard>
          );
        })
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  desc: { fontSize: 13, color: Colors.textPrimary, marginTop: 8, lineHeight: 19 },
});
