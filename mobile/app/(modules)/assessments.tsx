import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { ScreenShell } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { Badge } from '../../src/components/ui/StatCard';
import { Colors, Radii } from '../../src/theme/tokens';

export default function AssessmentsMobileScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const role = user?.role || 'STUDENT';

  const [activeQuiz, setActiveQuiz] = useState<any>(null);
  const [answers, setAnswers] = useState<number[]>([]);

  const ovQ = useQuery({
    queryKey: ['mobile-assessments'],
    queryFn: async () => (await API.get('/assessments/overview')).data,
  });

  const submitM = useMutation({
    mutationFn: async () => API.post(`/assessments/quizzes/${activeQuiz._id}/submit`, { answers }),
    onSuccess: (res) => {
      showToast(res.data?.message || 'Quiz submitted!', 'success');
      setActiveQuiz(null);
      queryClient.invalidateQueries({ queryKey: ['mobile-assessments'] });
    },
    onError: (err: any) => showToast(err.response?.data?.message || 'Submission failed', 'error'),
  });

  const d = ovQ.data || {};
  const quizzes: any[] = d.quizzes || [];
  const attempts: any[] = d.attempts || [];

  return (
    <ScreenShell
      title="Online Quizzes & Results"
      subtitle="Server-graded timed MCQ assessments"
      refreshing={ovQ.isRefetching}
      onRefresh={() => ovQ.refetch()}
    >
      {d.awaitingApproval ? (
        <ElevatedCard title="Approval Pending">
          <Text style={styles.note}>Parent approval is pending before assessments unlock.</Text>
        </ElevatedCard>
      ) : activeQuiz ? (
        <ElevatedCard title={activeQuiz.title} subtitle={`${activeQuiz.subject} • ${activeQuiz.durationMinutes} min`}>
          <View style={styles.gap}>
            {(activeQuiz.questions || []).map((q: any, qIdx: number) => (
              <View key={qIdx} style={styles.item}>
                <Text style={styles.title}>Q{qIdx + 1}. {q.questionText}</Text>
                {(q.options || []).map((opt: string, oIdx: number) => (
                  <TouchableOpacity
                    key={oIdx}
                    onPress={() => {
                      const next = [...answers];
                      next[qIdx] = oIdx;
                      setAnswers(next);
                    }}
                    style={[styles.optBtn, answers[qIdx] === oIdx && styles.optSelected]}
                  >
                    <Text style={[styles.optText, answers[qIdx] === oIdx && { color: '#FFFFFF' }]}>{opt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ))}
            <View style={styles.row2}>
              <PillButton label="Cancel" variant="outline" onPress={() => setActiveQuiz(null)} />
              <PillButton label="Submit Answers" loading={submitM.isPending} onPress={() => submitM.mutate()} />
            </View>
          </View>
        </ElevatedCard>
      ) : (
        <ElevatedCard title="Live Online Quizzes" subtitle={`${quizzes.length} quizzes`}>
          {quizzes.length === 0 ? (
            <Text style={styles.empty}>No quizzes available right now.</Text>
          ) : (
            <View style={styles.gap}>
              {quizzes.map((q: any) => {
                const attempted = attempts.find((a) => String(a.quizId) === String(q._id));
                return (
                  <View key={q._id} style={styles.item}>
                    <View style={styles.topRow}>
                      <Text style={styles.title}>{q.title}</Text>
                      <Badge label={q.status} tone={q.status === 'PUBLISHED' ? 'green' : 'slate'} />
                    </View>
                    <Text style={styles.sub}>{q.subject} • {q.gradeClass} • {q.totalMarks} Marks</Text>
                    {attempted ? (
                      <Badge label={`Score ${attempted.score}/${attempted.totalMarks} (${attempted.percentage}%)`} tone={attempted.passed ? 'green' : 'amber'} />
                    ) : role === 'STUDENT' && q.status === 'PUBLISHED' ? (
                      <PillButton
                        label="Start Quiz"
                        size="sm"
                        onPress={() => {
                          setActiveQuiz(q);
                          setAnswers(Array(q.questions?.length || 0).fill(-1));
                        }}
                      />
                    ) : null}
                  </View>
                );
              })}
            </View>
          )}
        </ElevatedCard>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 10 },
  row2: { flexDirection: 'row', gap: 10 },
  item: { padding: 12, borderRadius: Radii.md, backgroundColor: Colors.surfaceMuted, borderWidth: 1, borderColor: Colors.border, gap: 6 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 13, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary },
  optBtn: { padding: 10, borderRadius: Radii.sm, borderWidth: 1, borderColor: Colors.border, backgroundColor: '#FFFFFF' },
  optSelected: { backgroundColor: Colors.emeraldBrand, borderColor: Colors.emeraldBrand },
  optText: { fontSize: 12, fontWeight: '700', color: Colors.textPrimary },
  note: { fontSize: 13, color: Colors.amberBrand, fontWeight: '700' },
  empty: { fontSize: 13, color: Colors.textMuted, textAlign: 'center', paddingVertical: 14 },
});
