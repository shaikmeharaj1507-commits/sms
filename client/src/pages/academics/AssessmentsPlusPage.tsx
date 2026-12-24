import React, { useState, useEffect, useCallback } from 'react';
import { jsPDF } from 'jspdf';
import { drawPdfTable, stampPdfFooters } from '../../utils/pdfTable';
import { Award, CheckCircle2, Clock, FileDown, Play, Plus, Send } from 'lucide-react';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { getAllowedGradesForRange } from '../../utils/gradeConfig';

export const AssessmentsPlusPage: React.FC = () => {
  const { user, institution } = useAuth();
  const role = user?.role || 'STUDENT';
  const isStaff = ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'EXAM_CONTROLLER'].includes(role);
  const allowedGrades = getAllowedGradesForRange(institution?.gradeRange);

  const [tab, setTab] = useState<'QUIZZES' | 'REPORT_CARD'>('QUIZZES');
  const [data, setData] = useState<any>({ quizzes: [], attempts: [], students: [], awaitingApproval: false });
  const [activeQuiz, setActiveQuiz] = useState<any>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [reportCard, setReportCard] = useState<any>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [quizForm, setQuizForm] = useState({
    title: '',
    subject: '',
    gradeClass: allowedGrades[0] || 'Grade 1',
    section: 'All',
    durationMinutes: 15,
    passingMarks: 2,
    publishNow: true,
    questions: [
      { questionText: '', options: ['', '', '', ''], correctOptionIndex: 0, marks: 1 },
    ],
  });

  const flash = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchOverview = useCallback(async () => {
    try {
      const res = await API.get('/assessments/overview');
      setData(res.data || { quizzes: [], attempts: [], students: [] });
    } catch (err) {
      console.error('Failed to load assessments', err);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  useRealtimeSync(['quiz_updated', 'exam_updated'], fetchOverview);

  useEffect(() => {
    if (!activeQuiz || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeQuiz, secondsLeft]);

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/assessments/quizzes', quizForm);
      flash(res.data?.message || 'Quiz created!');
      setQuizForm({
        ...quizForm,
        title: '',
        subject: '',
        questions: [{ questionText: '', options: ['', '', '', ''], correctOptionIndex: 0, marks: 1 }],
      });
      fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to create quiz', 'error');
    }
  };

  const handleStatusChange = async (id: string, status: string) => {
    try {
      const res = await API.patch(`/assessments/quizzes/${id}/status`, { status });
      flash(res.data?.message || 'Quiz status updated!');
      fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to update quiz status', 'error');
    }
  };

  const startQuiz = (q: any) => {
    setActiveQuiz(q);
    setAnswers(Array(q.questions?.length || 0).fill(-1));
    setSecondsLeft(Math.max(60, Number(q.durationMinutes || 10) * 60));
  };

  const submitQuiz = async () => {
    if (!activeQuiz) return;
    try {
      const res = await API.post(`/assessments/quizzes/${activeQuiz._id}/submit`, { answers });
      flash(res.data?.message || 'Quiz submitted!');
      setActiveQuiz(null);
      fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Submission failed', 'error');
    }
  };

  const loadReportCard = async (stuId?: string) => {
    try {
      const url = stuId ? `/assessments/report-card/${stuId}` : '/assessments/report-card';
      const res = await API.get(url);
      setReportCard(res.data?.reportCard || null);
    } catch (err: any) {
      flash(err.response?.data?.message || 'Unable to load report card', 'error');
    }
  };

  const downloadPdf = () => {
    if (!reportCard) return;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const { institution: inst, student, attendance, examResults, quizAttempts } = reportCard;

    doc.setFillColor(6, 78, 59);
    doc.rect(0, 0, 210, 32, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(inst.name || 'Edu Sync Institution', 14, 14, { maxWidth: 182 });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`${inst.address || ''}  |  Academic Year: ${inst.academicYear || '2026-2027'}`, 14, 21, { maxWidth: 182 });
    doc.text(`Official Progress Report Card  |  Code: ${inst.code || '—'}`, 14, 27);

    // Student Profile Card
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, 38, 182, 22, 2, 2, 'FD');
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(`Student: ${student.name || '—'} (${student.studentId || student.rollNo || '—'})`, 18, 45, { maxWidth: 174 });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    doc.text(`Class: ${student.gradeClass || '—'} ${student.section || ''}   |   Parent: ${student.parentName || '—'}`, 18, 51.5, { maxWidth: 174 });
    doc.text(
      `Attendance: ${attendance.percentage !== null ? `${attendance.percentage}%` : 'No logs yet'} (${attendance.presentCount}/${attendance.totalClasses} classes present)`,
      18,
      57
    );

    let y = 68;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Published Examination Results', 14, y);

    y = drawPdfTable(doc, {
      startY: y + 3,
      marginX: 14,
      tableWidth: 182,
      columns: [
        { header: 'Exam Term', width: 64, align: 'left', bold: true },
        { header: 'Total Marks', width: 34, align: 'right' },
        { header: 'Percentage', width: 30, align: 'right', bold: true },
        { header: 'Grade', width: 22, align: 'center', bold: true },
        { header: 'Status', width: 32, align: 'center' },
      ],
      rows: (examResults || []).map((r: any) => [
        r.examTerm || 'Term Exam',
        `${r.total}/${r.max}`,
        `${r.percentage}%`,
        r.grade || '—',
        r.status || 'Published',
      ]),
      headerFillColor: [6, 78, 59],
      emptyMessage: 'No published examination term batches available yet.',
      bottomMargin: 32,
    });

    y += 10;
    if (y > 235) {
      doc.addPage();
      y = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Auto-Graded Online Quiz Assessments', 14, y);

    y = drawPdfTable(doc, {
      startY: y + 3,
      marginX: 14,
      tableWidth: 182,
      columns: [
        { header: '#', width: 12, align: 'center' },
        { header: 'Assessment', width: 68, align: 'left', bold: true },
        { header: 'Score', width: 28, align: 'right' },
        { header: '%', width: 22, align: 'right', bold: true },
        { header: 'Status', width: 28, align: 'center' },
        { header: 'Date', width: 24, align: 'right' },
      ],
      rows: (quizAttempts || []).slice(0, 10).map((qa: any, i: number) => [
        i + 1,
        qa.quizTitle || qa.title || `Online Quiz #${i + 1}`,
        `${qa.score}/${qa.totalMarks}`,
        `${qa.percentage}%`,
        qa.passed ? 'PASSED' : 'REVIEW',
        qa.submittedAt ? new Date(qa.submittedAt).toLocaleDateString('en-IN') : '—',
      ]),
      headerFillColor: [15, 23, 42],
      emptyMessage: 'No submitted online quiz attempts recorded yet.',
      bottomMargin: 32,
    });

    const sigY = Math.min(272, Math.max(y + 18, 252));
    doc.setDrawColor(148, 163, 184);
    doc.line(14, sigY, 74, sigY);
    doc.line(136, sigY, 196, sigY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Principal: ${inst.principalName || 'Principal'}`, 14, sigY + 5);
    doc.text(`Generated: ${new Date().toLocaleDateString('en-IN')}`, 196, sigY + 5, { align: 'right' });

    stampPdfFooters(doc, `${inst.name || 'Edu Sync Institution'} - Official Report Card`, 14);
    doc.save(`ReportCard_${(student.name || 'Student').replace(/\s+/g, '_')}.pdf`);
  };

  const quizzes: any[] = data.quizzes || [];
  const attempts: any[] = data.attempts || [];

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Online Quizzes &amp; Official Report Cards</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Server-graded timed MCQ assessments &amp; institution-branded PDF Report Cards from MongoDB
          </p>
        </div>
        <div className="flex gap-2 bg-slate-100 p-1 rounded-2xl">
          <button
            onClick={() => setTab('QUIZZES')}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold ${tab === 'QUIZZES' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
          >
            Timed Quizzes
          </button>
          <button
            onClick={() => {
              setTab('REPORT_CARD');
              if (!isStaff && !reportCard) loadReportCard();
            }}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold ${tab === 'REPORT_CARD' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
          >
            Report Card PDF
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-bold border ${
            toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      {data.awaitingApproval ? (
        <ElevatedCard title="Parent Approval Required">
          <p className="text-xs font-semibold text-amber-700">
            Parent account approval is pending. Quizzes and Report Cards unlock upon approval.
          </p>
        </ElevatedCard>
      ) : tab === 'QUIZZES' ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatCard title="Available Quizzes" value={quizzes.length} icon={<Award size={20} />} />
            <StatCard title="Submitted Attempts" value={attempts.length} icon={<CheckCircle2 size={20} />} />
            <StatCard
              title="Pass Rate"
              value={attempts.length ? `${Math.round((attempts.filter((a) => a.passed).length / attempts.length) * 100)}%` : '0%'}
              icon={<Clock size={20} />}
            />
          </div>

          {activeQuiz ? (
            <ElevatedCard
              title={`Active Quiz: ${activeQuiz.title}`}
              subtitle={`Time Remaining: ${Math.floor(secondsLeft / 60)}m ${String(secondsLeft % 60).padStart(2, '0')}s`}
            >
              <div className="space-y-5">
                {(activeQuiz.questions || []).map((q: any, qIdx: number) => (
                  <div key={qIdx} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                    <p className="text-sm font-bold text-slate-900">
                      Q{qIdx + 1}. {q.questionText} <span className="text-xs text-slate-500">({q.marks}m)</span>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(q.options || []).map((opt: string, oIdx: number) => (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => {
                            const next = [...answers];
                            next[qIdx] = oIdx;
                            setAnswers(next);
                          }}
                          className={`p-2.5 rounded-xl border text-left text-xs font-semibold transition ${
                            answers[qIdx] === oIdx
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="flex justify-end gap-2">
                  <PillButton variant="outline" onClick={() => setActiveQuiz(null)}>
                    Exit
                  </PillButton>
                  <PillButton variant="green" icon={<Send size={14} />} onClick={submitQuiz}>
                    Submit Quiz for Server Grading
                  </PillButton>
                </div>
              </div>
            </ElevatedCard>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {isStaff && (
                <ElevatedCard title="Create Auto-Graded Quiz" subtitle="Server grades answers against MongoDB key">
                  <form onSubmit={handleCreateQuiz} className="space-y-3 text-xs">
                    <input
                      type="text"
                      required
                      placeholder="Quiz Title"
                      value={quizForm.title}
                      onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="Subject"
                        value={quizForm.subject}
                        onChange={(e) => setQuizForm({ ...quizForm, subject: e.target.value })}
                        className="px-3 py-2 rounded-xl border border-slate-200"
                      />
                      <select
                        value={quizForm.gradeClass}
                        onChange={(e) => setQuizForm({ ...quizForm, gradeClass: e.target.value })}
                        className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                      >
                        {allowedGrades.map((g) => (
                          <option key={g} value={g}>{g}</option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={2}
                        placeholder="Duration (min)"
                        value={quizForm.durationMinutes}
                        onChange={(e) => setQuizForm({ ...quizForm, durationMinutes: Number(e.target.value) })}
                        className="px-3 py-2 rounded-xl border border-slate-200"
                      />
                      <input
                        type="number"
                        min={1}
                        placeholder="Passing Marks"
                        value={quizForm.passingMarks}
                        onChange={(e) => setQuizForm({ ...quizForm, passingMarks: Number(e.target.value) })}
                        className="px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>

                    <div className="space-y-3 pt-1 max-h-72 overflow-y-auto pr-1">
                      {quizForm.questions.map((q, qIdx) => (
                        <div key={qIdx} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                          <input
                            type="text"
                            required
                            placeholder={`Question ${qIdx + 1}`}
                            value={q.questionText}
                            onChange={(e) => {
                              const next = [...quizForm.questions];
                              next[qIdx] = { ...next[qIdx], questionText: e.target.value };
                              setQuizForm({ ...quizForm, questions: next });
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                          />
                          <div className="grid grid-cols-2 gap-1.5">
                            {q.options.map((opt, oIdx) => (
                              <input
                                key={oIdx}
                                type="text"
                                required={oIdx < 2}
                                placeholder={`Option ${oIdx + 1}`}
                                value={opt}
                                onChange={(e) => {
                                  const next = [...quizForm.questions];
                                  const opts = [...next[qIdx].options];
                                  opts[oIdx] = e.target.value;
                                  next[qIdx] = { ...next[qIdx], options: opts };
                                  setQuizForm({ ...quizForm, questions: next });
                                }}
                                className="px-2 py-1 rounded-lg border border-slate-200 bg-white"
                              />
                            ))}
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-600">Correct Option:</span>
                            <select
                              value={q.correctOptionIndex}
                              onChange={(e) => {
                                const next = [...quizForm.questions];
                                next[qIdx] = { ...next[qIdx], correctOptionIndex: Number(e.target.value) };
                                setQuizForm({ ...quizForm, questions: next });
                              }}
                              className="px-2 py-1 rounded-lg border border-slate-200 bg-white font-semibold"
                            >
                              <option value={0}>Option 1</option>
                              <option value={1}>Option 2</option>
                              <option value={2}>Option 3</option>
                              <option value={3}>Option 4</option>
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <PillButton
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setQuizForm({
                            ...quizForm,
                            questions: [
                              ...quizForm.questions,
                              { questionText: '', options: ['', '', '', ''], correctOptionIndex: 0, marks: 1 },
                            ],
                          })
                        }
                      >
                        + Add Question
                      </PillButton>
                      <PillButton type="submit" variant="green" size="sm" icon={<Plus size={13} />} className="flex-1">
                        Publish Quiz
                      </PillButton>
                    </div>
                  </form>
                </ElevatedCard>
              )}

              <ElevatedCard
                title="Quizzes &amp; Attempt Leaderboard"
                subtitle="Live MongoDB records"
                className={isStaff ? 'lg:col-span-2' : 'lg:col-span-3'}
              >
                {quizzes.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">No quizzes created yet.</p>
                ) : (
                  <div className="space-y-3">
                    {quizzes.map((q: any) => {
                      const attempted = attempts.find((a) => String(a.quizId) === String(q._id));
                      return (
                        <div key={q._id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-black text-slate-900">{q.title}</span>
                              <Badge variant={q.status === 'PUBLISHED' ? 'green' : 'neutral'}>{q.status}</Badge>
                            </div>
                            <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                              {q.subject} • {q.gradeClass} • {q.questions?.length || 0} Qs • {q.totalMarks} Marks • {q.durationMinutes} min
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {role === 'STUDENT' && !attempted && q.status === 'PUBLISHED' && (
                              <PillButton size="sm" variant="green" icon={<Play size={13} />} onClick={() => startQuiz(q)}>
                                Start Quiz
                              </PillButton>
                            )}
                            {attempted && (
                              <Badge variant={attempted.passed ? 'green' : 'amber'}>
                                Scored {attempted.score}/{attempted.totalMarks} ({attempted.percentage}%)
                              </Badge>
                            )}
                            {isStaff && q.status !== 'CLOSED' && (
                              <PillButton size="sm" variant="outline" onClick={() => handleStatusChange(q._id, q.status === 'PUBLISHED' ? 'CLOSED' : 'PUBLISHED')}>
                                {q.status === 'PUBLISHED' ? 'Close' : 'Publish'}
                              </PillButton>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </ElevatedCard>
            </div>
          )}
        </>
      ) : (
        <ElevatedCard title="Institution-Branded Progress Report Card" subtitle="Live ExamResults + Attendance + Online Quizzes">
          <div className="space-y-4">
            {isStaff && (
              <div className="flex flex-wrap gap-2">
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                >
                  <option value="">-- Select Student --</option>
                  {(data.students || []).map((s: any) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.gradeClass} {s.section})
                    </option>
                  ))}
                </select>
                <PillButton size="sm" variant="green" onClick={() => selectedStudentId && loadReportCard(selectedStudentId)}>
                  Load Report Card
                </PillButton>
              </div>
            )}

            {!reportCard ? (
              <div className="py-6 text-center space-y-2">
                <p className="text-xs text-slate-500">Select a student or click Load to preview the official report card.</p>
                {!isStaff && (
                  <PillButton size="sm" variant="green" onClick={() => loadReportCard()}>
                    Load My Report Card
                  </PillButton>
                )}
              </div>
            ) : (
              <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="text-base font-black text-slate-900">{reportCard.institution?.name}</h3>
                    <p className="text-xs font-semibold text-slate-500">
                      {reportCard.student?.name} • {reportCard.student?.gradeClass} {reportCard.student?.section} • Attendance:{' '}
                      {reportCard.attendance?.percentage !== null ? `${reportCard.attendance?.percentage}%` : 'No logs yet'}
                    </p>
                  </div>
                  <PillButton size="sm" variant="green" icon={<FileDown size={14} />} onClick={downloadPdf}>
                    Download Official PDF
                  </PillButton>
                </div>
                <div className="text-xs space-y-2">
                  <p className="font-bold text-slate-800">Published Exam Terms ({(reportCard.examResults || []).length})</p>
                  {(reportCard.examResults || []).length === 0 ? (
                    <p className="text-slate-500">No published exam terms found yet.</p>
                  ) : (
                    reportCard.examResults.map((r: any) => (
                      <div key={r._id} className="p-2.5 rounded-xl bg-white border border-slate-200 flex justify-between">
                        <span className="font-bold">{r.examTerm}</span>
                        <span>{r.total}/{r.max} ({r.percentage}% • Grade {r.grade})</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </ElevatedCard>
      )}
    </div>
  );
};
