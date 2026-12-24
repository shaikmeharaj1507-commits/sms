import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Edit3,
  FileSearch,
  GraduationCap,
  Loader2,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { lookupStudentByRoll } from '../../utils/studentLookup';

interface ClassSummary {
  key: string;
  grade: string;
  section: string;
  studentCount: number;
  examCount: number;
  resultCount: number;
}

const normalizeClassKey = (gradeClass = '', section = '') => {
  const g = String(gradeClass || '').trim();
  const s = String(section || '').trim();
  if (!g) return '';
  if (s && !g.toLowerCase().endsWith(`-${s.toLowerCase()}`)) {
    return `${g}-${s}`;
  }
  return g;
};

const matchesSelectedClass = (itemGrade = '', itemSection = '', targetKey = '') => {
  const normTarget = targetKey.trim().toLowerCase();
  if (!normTarget) return true;
  const combined = normalizeClassKey(itemGrade, itemSection).toLowerCase();
  const baseGrade = String(itemGrade || '').trim().toLowerCase();
  return combined === normTarget || baseGrade === normTarget || normTarget.startsWith(`${baseGrade}-`);
};

export const ExamControllerClassesPage: React.FC = () => {
  const navigate = useNavigate();

  const [classesRaw, setClassesRaw] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [classSearch, setClassSearch] = useState('');
  const [selectedClassKey, setSelectedClassKey] = useState<string | null>(null);
  const [activeOption, setActiveOption] = useState<'EXAMS' | 'RESULTS' | 'STUDENTS'>('EXAMS');
  const [studentSearch, setStudentSearch] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Schedule exam modal/form inside chosen class
  const [showExamModal, setShowExamModal] = useState(false);
  const [examForm, setExamForm] = useState({
    term: 'Mid-Term Examinations 2026',
    subject: '',
    date: new Date().toISOString().split('T')[0],
    room: 'Exam Hall A',
    totalMarks: 100,
  });
  const [submittingExam, setSubmittingExam] = useState(false);

  // Enter/Edit marks modal inside chosen class
  const [showMarksModal, setShowMarksModal] = useState(false);
  const [editingResultId, setEditingResultId] = useState<string | null>(null);
  const [marksError, setMarksError] = useState<string | null>(null);
  const [submittingMarks, setSubmittingMarks] = useState(false);
  const [marksForm, setMarksForm] = useState({
    rollNo: '',
    studentName: '',
    examTerm: 'Mid-Term Examinations 2026',
    gradeClass: '',
    math: 0,
    science: 0,
    english: 0,
    social: 0,
    cs: 0,
  });

  const flash = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }, []);

  const fetchAll = useCallback(async () => {
    try {
      const [clsRes, stuRes, exRes, resRes] = await Promise.allSettled([
        API.get('/academics/classes'),
        API.get('/students'),
        API.get('/exams'),
        API.get('/exams/results'),
      ]);
      if (clsRes.status === 'fulfilled') {
        setClassesRaw(clsRes.value.data?.classes || clsRes.value.data?.data || []);
      }
      if (stuRes.status === 'fulfilled') {
        setStudents(stuRes.value.data?.students || stuRes.value.data?.data || []);
      }
      if (exRes.status === 'fulfilled') {
        setExams(exRes.value.data?.exams || exRes.value.data?.data || []);
      }
      if (resRes.status === 'fulfilled') {
        setResults(resRes.value.data?.results || resRes.value.data?.data || []);
      }
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to load enrolled classes.', 'error');
    } finally {
      setLoading(false);
    }
  }, [flash]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  useRealtimeSync(['exam_updated', 'student_updated', 'academic_updated'], () => {
    void fetchAll();
  });

  const enrolledClasses: ClassSummary[] = useMemo(() => {
    const map = new Map<string, { grade: string; section: string }>();

    for (const c of classesRaw) {
      const g = String(c.grade || c.name || '').trim();
      const s = String(c.section || 'A').trim();
      if (!g || /\b11\b/.test(g)) continue;
      const key = normalizeClassKey(g, s);
      if (key && !map.has(key.toLowerCase())) {
        map.set(key.toLowerCase(), { grade: g, section: s });
      }
    }

    for (const stu of students) {
      const g = String(stu.gradeClass || '').trim();
      const s = String(stu.section || 'A').trim();
      if (!g || /\b11\b/.test(g)) continue;
      const key = normalizeClassKey(g, s);
      if (key && !map.has(key.toLowerCase())) {
        map.set(key.toLowerCase(), { grade: g, section: s });
      }
    }

    return Array.from(map.values())
      .map(({ grade, section }) => {
        const key = normalizeClassKey(grade, section);
        const studentCount = students.filter((st) => matchesSelectedClass(st.gradeClass, st.section, key)).length;
        const examCount = exams.filter((ex) => matchesSelectedClass(ex.gradeClass, ex.section, key)).length;
        const resultCount = results.filter((r) => matchesSelectedClass(r.gradeClass, r.section, key)).length;
        return { key, grade, section, studentCount, examCount, resultCount };
      })
      .filter((cls) => cls.studentCount > 0 || classesRaw.length > 0)
      .sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
  }, [classesRaw, exams, results, students]);

  const filteredClasses = enrolledClasses.filter((c) => {
    const q = classSearch.trim().toLowerCase();
    return !q || c.key.toLowerCase().includes(q) || c.grade.toLowerCase().includes(q);
  });

  const classStudents = useMemo(() => {
    if (!selectedClassKey) return [];
    const q = studentSearch.trim().toLowerCase();
    return students
      .filter((s) => matchesSelectedClass(s.gradeClass, s.section, selectedClassKey))
      .filter(
        (s) =>
          !q ||
          String(s.name || '').toLowerCase().includes(q) ||
          String(s.rollNo || '').toLowerCase().includes(q) ||
          String(s.studentId || '').toLowerCase().includes(q)
      );
  }, [selectedClassKey, studentSearch, students]);

  const classExams = useMemo(() => {
    if (!selectedClassKey) return [];
    return exams.filter((ex) => matchesSelectedClass(ex.gradeClass, ex.section, selectedClassKey));
  }, [exams, selectedClassKey]);

  const classResults = useMemo(() => {
    if (!selectedClassKey) return [];
    return results.filter((r) => matchesSelectedClass(r.gradeClass, r.section, selectedClassKey));
  }, [results, selectedClassKey]);

  const handleScheduleClassExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassKey || !examForm.subject.trim()) return;
    setSubmittingExam(true);
    try {
      const res = await API.post('/exams', {
        term: examForm.term.trim(),
        subject: examForm.subject.trim(),
        gradeClass: selectedClassKey,
        date: examForm.date,
        room: examForm.room.trim(),
        totalMarks: Number(examForm.totalMarks) || 100,
        status: 'Scheduled',
      });
      flash(res.data?.message || `Scheduled ${examForm.subject} for ${selectedClassKey}!`);
      setShowExamModal(false);
      setExamForm((p) => ({ ...p, subject: '' }));
      await fetchAll();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Could not schedule examination.', 'error');
    } finally {
      setSubmittingExam(false);
    }
  };

  const handleDeleteExam = async (examId: string) => {
    if (!window.confirm('Remove this scheduled examination?')) return;
    try {
      await API.delete(`/exams/${examId}`);
      flash('Examination removed.');
      await fetchAll();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to delete examination.', 'error');
    }
  };

  const openMarksModalForStudent = (stu?: any) => {
    setEditingResultId(null);
    setMarksError(null);
    const termSuggestion = classExams[0]?.term || exams[0]?.term || 'Mid-Term Examinations 2026';
    setMarksForm({
      rollNo: stu ? (stu.rollNo || stu.studentId || '') : '',
      studentName: stu?.name || '',
      examTerm: termSuggestion,
      gradeClass: selectedClassKey || '',
      math: 0,
      science: 0,
      english: 0,
      social: 0,
      cs: 0,
    });
    setShowMarksModal(true);
  };

  const openEditResult = (row: any) => {
    setEditingResultId(row._id);
    setMarksError(null);
    setMarksForm({
      rollNo: row.rollNo || '',
      studentName: row.studentName || '',
      examTerm: row.examTerm || 'Mid-Term Examinations 2026',
      gradeClass: normalizeClassKey(row.gradeClass, row.section) || selectedClassKey || '',
      math: Number(row.marks?.math ?? 0),
      science: Number(row.marks?.science ?? 0),
      english: Number(row.marks?.english ?? 0),
      social: Number(row.marks?.social ?? 0),
      cs: Number(row.marks?.cs ?? 0),
    });
    setShowMarksModal(true);
  };

  const handleMarksRollChange = async (val: string) => {
    setMarksForm((p) => ({ ...p, rollNo: val }));
    const matched = await lookupStudentByRoll(val, students);
    if (matched) {
      setMarksForm((p) => ({
        ...p,
        rollNo: val,
        studentName: matched.name || p.studentName,
        gradeClass: normalizeClassKey(matched.gradeClass, matched.section) || p.gradeClass,
      }));
    }
  };

  const handleSaveMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    setMarksError(null);
    if (!marksForm.rollNo.trim() || !marksForm.studentName.trim()) {
      setMarksError('Roll number and student name are required.');
      return;
    }
    setSubmittingMarks(true);
    try {
      const payload = {
        examTerm: marksForm.examTerm.trim(),
        rollNo: marksForm.rollNo.trim(),
        studentName: marksForm.studentName.trim(),
        gradeClass: marksForm.gradeClass || selectedClassKey || '',
        marks: {
          math: Number(marksForm.math),
          science: Number(marksForm.science),
          english: Number(marksForm.english),
          social: Number(marksForm.social),
          cs: Number(marksForm.cs),
        },
      };
      const res = editingResultId
        ? await API.put(`/exams/results/${editingResultId}`, payload)
        : await API.post('/exams/results', payload);
      flash(res.data?.message || 'Exam result saved!');
      setShowMarksModal(false);
      setEditingResultId(null);
      await fetchAll();
    } catch (err: any) {
      setMarksError(err.response?.data?.message || err.message || 'Could not save result.');
    } finally {
      setSubmittingMarks(false);
    }
  };

  const handleDeleteResult = async (resultId: string) => {
    if (!window.confirm('Delete this student marksheet?')) return;
    try {
      await API.delete(`/exams/results/${resultId}`);
      flash('Marksheet deleted.');
      await fetchAll();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to delete marksheet.', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            {selectedClassKey ? `Class Workspace: ${selectedClassKey}` : 'Enrolled Classes & Students'}
          </h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            {selectedClassKey
              ? 'Manage Examinations, Exam Results, and Enrolled Students for this class'
              : 'Choose an enrolled class to open its Examinations and Exam Results'}
          </p>
        </div>
        {selectedClassKey && (
          <PillButton
            type="button"
            variant="outline"
            size="sm"
            icon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => {
              setSelectedClassKey(null);
              setStudentSearch('');
            }}
          >
            Back to Enrolled Classes
          </PillButton>
        )}
      </div>

      {toast && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-bold border flex items-center gap-2 ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* VIEW 1: Enrolled Classes Directory */}
      {!selectedClassKey ? (
        <ElevatedCard
          title="Classes Enrolled in Institution"
          subtitle="Select any class below to view Examinations and Exam Results for that class"
        >
          <div className="my-3 max-w-sm relative text-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search enrolled class (e.g. Grade 8-A)..."
              value={classSearch}
              onChange={(e) => setClassSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> Loading enrolled classes...
            </div>
          ) : filteredClasses.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-xs text-slate-500">
              <GraduationCap className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="font-bold text-slate-700">No enrolled classes found yet.</p>
              <p>Classes appear automatically once students or class sections are added to the institution.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-2">
              {filteredClasses.map((cls) => (
                <button
                  key={cls.key}
                  type="button"
                  onClick={() => {
                    setSelectedClassKey(cls.key);
                    setActiveOption('EXAMS');
                  }}
                  className="text-left p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/60 hover:border-emerald-300 transition-all cursor-pointer space-y-3 group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-black">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-slate-900">{cls.key}</h3>
                        <p className="text-[11px] font-semibold text-slate-500">
                          {cls.studentCount} Enrolled {cls.studentCount === 1 ? 'Student' : 'Students'}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 transition-colors" />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 text-[11px] font-bold">
                    <span className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] text-[#078653] border border-[#A7F3D0]">
                      {cls.examCount} Examinations
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-[#292D32] border border-[#E2E8F0]">
                      {cls.resultCount} Results
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </ElevatedCard>
      ) : (
        /* VIEW 2: Selected Class Workspace (Examinations + Exam Results + Enrolled Students) */
        <div className="space-y-5">
          {/* Option Switcher inside Selected Class */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => setActiveOption('EXAMS')}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                activeOption === 'EXAMS'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
                  : 'bg-white text-slate-800 border-slate-200 hover:border-emerald-300'
              }`}
            >
              <div>
                <p className="text-xs font-bold opacity-80">Class Option 1</p>
                <p className="text-base font-black mt-0.5">Examinations</p>
                <p className="text-[11px] mt-0.5 opacity-85">{classExams.length} Scheduled for {selectedClassKey}</p>
              </div>
              <BookOpen className="w-6 h-6 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setActiveOption('RESULTS')}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                activeOption === 'RESULTS'
                  ? 'bg-[#292D32] text-white border-[#292D32] shadow-md'
                  : 'bg-white text-slate-800 border-slate-200 hover:border-[#078653]/40'
              }`}
            >
              <div>
                <p className="text-xs font-bold opacity-80">Class Option 2</p>
                <p className="text-base font-black mt-0.5">Exam Results</p>
                <p className="text-[11px] mt-0.5 opacity-85">{classResults.length} Marksheets Recorded</p>
              </div>
              <Award className="w-6 h-6 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setActiveOption('STUDENTS')}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                activeOption === 'STUDENTS'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                  : 'bg-white text-slate-800 border-slate-200 hover:border-slate-400'
              }`}
            >
              <div>
                <p className="text-xs font-bold opacity-80">Class Roster</p>
                <p className="text-base font-black mt-0.5">Enrolled Students</p>
                <p className="text-[11px] mt-0.5 opacity-85">{classStudents.length} Students in {selectedClassKey}</p>
              </div>
              <Users className="w-6 h-6 shrink-0" />
            </button>
          </div>

          {/* Option 1: Examinations for chosen class */}
          {activeOption === 'EXAMS' && (
            <ElevatedCard
              title={`Examinations — ${selectedClassKey}`}
              subtitle="Scheduled examinations for this class"
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <PillButton
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={<FileSearch className="w-3.5 h-3.5" />}
                    onClick={() => navigate(`/exams?class=${encodeURIComponent(selectedClassKey)}`)}
                  >
                    Full Examinations Page
                  </PillButton>
                  <PillButton
                    type="button"
                    variant="green"
                    size="sm"
                    icon={<Plus className="w-3.5 h-3.5" />}
                    onClick={() => setShowExamModal(true)}
                  >
                    Schedule Exam
                  </PillButton>
                </div>
              }
            >
              {classExams.length === 0 ? (
                <p className="text-xs text-slate-500 py-10 text-center">
                  No examinations scheduled for {selectedClassKey} yet. Click &quot;Schedule Exam&quot; above.
                </p>
              ) : (
                <div className="space-y-2.5 text-xs mt-2">
                  {classExams.map((ex) => (
                    <div
                      key={ex._id}
                      className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-black text-slate-900">
                          {ex.subject} • <span className="text-emerald-700">{ex.term}</span>
                        </p>
                        <p className="text-[11px] text-slate-600 mt-0.5 flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>{ex.date}</span>
                          {ex.room ? ` • Room: ${ex.room}` : ''}
                          {ex.totalMarks ? ` • Max Marks: ${ex.totalMarks}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={ex.status === 'Completed' ? 'green' : 'blue'}>{ex.status || 'Scheduled'}</Badge>
                        {ex.status !== 'Completed' && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await API.put(`/exams/${ex._id}`, { status: 'Completed' });
                                flash(`${ex.subject} marked Completed.`);
                                await fetchAll();
                              } catch (err: any) {
                                flash(err.response?.data?.message || 'Failed to update status.', 'error');
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer transition-colors"
                          >
                            Completed
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDeleteExam(ex._id)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                          title="Delete exam"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ElevatedCard>
          )}

          {/* Option 2: Exam Results for chosen class */}
          {activeOption === 'RESULTS' && (
            <ElevatedCard
              title={`Exam Results — ${selectedClassKey}`}
              subtitle="Recorded student marksheets & instant result entry"
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <PillButton
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={<Award className="w-3.5 h-3.5" />}
                    onClick={() => navigate(`/exams/results?class=${encodeURIComponent(selectedClassKey)}`)}
                  >
                    Full Exam Results Page
                  </PillButton>
                  <PillButton
                    type="button"
                    variant="green"
                    size="sm"
                    icon={<Plus className="w-3.5 h-3.5" />}
                    onClick={() => openMarksModalForStudent()}
                  >
                    Enter Student Marks
                  </PillButton>
                </div>
              }
            >
              {classResults.length === 0 ? (
                <p className="text-xs text-slate-500 py-10 text-center">
                  No exam results recorded for {selectedClassKey} yet. Click &quot;Enter Student Marks&quot; to record marks.
                </p>
              ) : (
                <div className="overflow-x-auto mt-2">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[11px]">
                      <tr>
                        <th className="px-4 py-3">Roll No</th>
                        <th className="px-4 py-3">Student Name</th>
                        <th className="px-4 py-3">Term</th>
                        <th className="px-3 py-3 text-center">Total</th>
                        <th className="px-3 py-3 text-center">%</th>
                        <th className="px-3 py-3 text-center">Grade</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {classResults.map((row) => (
                        <tr key={row._id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-bold text-slate-700">{row.rollNo}</td>
                          <td className="px-4 py-3 font-bold text-slate-900">{row.studentName}</td>
                          <td className="px-4 py-3 text-slate-600">{row.examTerm}</td>
                          <td className="px-3 py-3 text-center font-black">{row.total} / {row.max || 500}</td>
                          <td className="px-3 py-3 text-center font-black text-emerald-700">{row.percentage}%</td>
                          <td className="px-3 py-3 text-center">
                            <Badge variant={row.grade === 'A+' ? 'green' : 'blue'}>{row.grade}</Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditResult(row)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                                title="Edit Marks"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteResult(row._id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="Delete Result"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </ElevatedCard>
          )}

          {/* Option 3: Enrolled Students in chosen class */}
          {activeOption === 'STUDENTS' && (
            <ElevatedCard
              title={`Enrolled Students — ${selectedClassKey}`}
              subtitle="Students belonging to this class with quick marks entry"
            >
              <div className="my-3 max-w-sm relative text-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search student by name or roll no..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              {classStudents.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">No enrolled students found in {selectedClassKey}.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[11px]">
                      <tr>
                        <th className="px-4 py-3">Roll No</th>
                        <th className="px-4 py-3">Student Name</th>
                        <th className="px-4 py-3">Student ID</th>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3 text-right">Exam Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {classStudents.map((stu) => (
                        <tr key={stu._id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-bold text-slate-800">{stu.rollNo || stu.studentId || '-'}</td>
                          <td className="px-4 py-3 font-bold text-slate-900">{stu.name}</td>
                          <td className="px-4 py-3 font-mono text-slate-600">{stu.studentId}</td>
                          <td className="px-4 py-3 text-slate-500">{stu.email}</td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => openMarksModalForStudent(stu)}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                            >
                              <Plus className="w-3 h-3" /> Enter Marks
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </ElevatedCard>
          )}
        </div>
      )}

      {/* Modal: Schedule Exam for Selected Class */}
      {showExamModal && selectedClassKey && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900">Schedule Exam — {selectedClassKey}</h3>
              <button type="button" onClick={() => setShowExamModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleScheduleClassExam} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Exam Term *</label>
                <input
                  type="text"
                  required
                  value={examForm.term}
                  onChange={(e) => setExamForm({ ...examForm, term: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Subject Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mathematics"
                  value={examForm.subject}
                  onChange={(e) => setExamForm({ ...examForm, subject: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Exam Date *</label>
                  <input
                    type="date"
                    required
                    value={examForm.date}
                    onChange={(e) => setExamForm({ ...examForm, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Hall / Room</label>
                  <input
                    type="text"
                    value={examForm.room}
                    onChange={(e) => setExamForm({ ...examForm, room: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowExamModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submittingExam}>
                  {submittingExam ? 'Saving...' : 'Save Examination'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Enter Student Exam Marks inside Chosen Class */}
      {showMarksModal && selectedClassKey && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900">
                {editingResultId ? `Edit Marks — ${selectedClassKey}` : `Enter Exam Marks — ${selectedClassKey}`}
              </h3>
              <button type="button" onClick={() => setShowMarksModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            {marksError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{marksError}</span>
              </div>
            )}

            <form onSubmit={handleSaveMarks} className="space-y-3 text-xs">
              {!editingResultId && classStudents.length > 0 && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Select Student in {selectedClassKey}</label>
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const stu = classStudents.find((s) => s._id === e.target.value);
                      if (stu) {
                        setMarksForm((p) => ({
                          ...p,
                          rollNo: stu.rollNo || stu.studentId || '',
                          studentName: stu.name || '',
                          gradeClass: selectedClassKey,
                        }));
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    <option value="">-- Pick enrolled student or type Roll No below --</option>
                    {classStudents.map((s) => (
                      <option key={s._id} value={s._id}>
                        Roll {s.rollNo || s.studentId} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Roll Number *</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingResultId)}
                    placeholder="Enter roll number (auto-fills)"
                    value={marksForm.rollNo}
                    onChange={(e) => void handleMarksRollChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Name *</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingResultId)}
                    placeholder="Student name"
                    value={marksForm.studentName}
                    onChange={(e) => setMarksForm({ ...marksForm, studentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Exam Term *</label>
                <input
                  type="text"
                  required
                  value={marksForm.examTerm}
                  onChange={(e) => setMarksForm({ ...marksForm, examTerm: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="grid grid-cols-5 gap-2">
                {(['math', 'science', 'english', 'social', 'cs'] as const).map((subj) => (
                  <div key={subj}>
                    <label className="block font-bold text-slate-700 mb-1 uppercase">{subj}</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={marksForm[subj]}
                      onChange={(e) => setMarksForm({ ...marksForm, [subj]: Number(e.target.value) })}
                      className="w-full px-2 py-2 rounded-xl border border-slate-200 text-center"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowMarksModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submittingMarks}>
                  {submittingMarks ? 'Saving...' : 'Save Result'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
