import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import { X, Calendar, CheckCircle2, AlertCircle, Plus, Trash2, Loader2, Award, Edit3, Check } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

interface SubjectScheduleRow {
  id: string;
  subject: string;
  date: string;
  room: string;
  totalMarks: number;
  isEditing: boolean;
}

const isClass11 = (val: string) =>
  /^(grade|class)\s*-?\s*11\b|^11$/i.test(String(val || '').trim()) ||
  /grade\s*-?\s*11|class\s*-?\s*11/i.test(String(val || ''));

const normalizeSection = (val: string) => {
  const cleaned = String(val || '').trim().replace(/^section\s*[-:]?\s*/i, '').trim();
  if (!cleaned) return '';
  return cleaned.length <= 2 ? cleaned.toUpperCase() : cleaned;
};

const addDaysToDate = (baseDate: string, offset: number) => {
  const d = new Date(baseDate || new Date().toISOString().split('T')[0]);
  if (isNaN(d.getTime())) return baseDate;
  d.setDate(d.getDate() + offset);
  return d.toISOString().split('T')[0];
};

export const ExamListPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialClassParam = searchParams.get('class') || '';
  const canManage = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'EXAM_CONTROLLER', 'TEACHER'].includes(user?.role || '');

  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Academic suggestions from MongoDB
  const [knownClasses, setKnownClasses] = useState<string[]>([]);
  const [classSectionsMap, setClassSectionsMap] = useState<Record<string, string[]>>({});
  const [allSubjects, setAllSubjects] = useState<string[]>([]);

  // Batch schedule form states
  const [batchForm, setBatchForm] = useState({
    term: 'Term 1 Examinations 2026',
    classQuery: '',
    sectionQuery: 'A',
    room: 'Hall A',
    totalMarks: 100,
    status: 'Scheduled' as 'Scheduled' | 'Completed' | 'In-Progress',
  });
  const [subjectRows, setSubjectRows] = useState<SubjectScheduleRow[]>([]);
  const [newSubjectName, setNewSubjectName] = useState('');

  // Single scheduled exam Edit modal
  const [editingExam, setEditingExam] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
    term: '',
    subject: '',
    gradeClass: '',
    date: '',
    room: '',
    totalMarks: 100,
    status: 'Scheduled' as 'Scheduled' | 'Completed' | 'In-Progress',
  });

  const buildRowsFromSubjects = (subjects: string[], defaultRoom = 'Hall A', defaultMarks = 100) => {
    const baseDate = new Date().toISOString().split('T')[0];
    return subjects.map((subj, idx) => ({
      id: `${subj}-${idx}-${Date.now()}`,
      subject: subj,
      date: addDaysToDate(baseDate, idx + 1),
      room: defaultRoom,
      totalMarks: defaultMarks,
      isEditing: false,
    }));
  };

  const fetchExams = async () => {
    setLoading(true);
    try {
      const res = await API.get('/exams');
      setExams(res.data?.data || res.data?.exams || []);
    } catch (err) {
      console.error('Error fetching exams:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAcademicOptions = async () => {
    try {
      const [clsRes, subjRes, metaRes, stuRes, allocRes] = await Promise.allSettled([
        API.get('/academics/classes'),
        API.get('/academics/subjects'),
        API.get('/allocations/meta'),
        API.get('/students'),
        API.get('/allocations'),
      ]);

      const secMap: Record<string, Set<string>> = {};
      const classSet = new Set<string>();
      const subjSet = new Set<string>();

      const addClassSection = (clsRaw: string, secRaw?: string) => {
        const cls = String(clsRaw || '').trim();
        if (!cls || isClass11(cls)) return;
        classSet.add(cls);
        if (!secMap[cls]) secMap[cls] = new Set(['A', 'B', 'C']);
        const sec = normalizeSection(secRaw || '');
        if (sec) secMap[cls].add(sec);
      };

      if (clsRes.status === 'fulfilled') {
        const list = clsRes.value.data?.classes || clsRes.value.data?.data || [];
        list.forEach((c: any) => addClassSection(c.grade || c.name || c.gradeClass, c.section));
      }

      if (stuRes.status === 'fulfilled') {
        const list = stuRes.value.data?.students || [];
        list.forEach((s: any) => addClassSection(s.gradeClass, s.section));
      }

      if (metaRes.status === 'fulfilled') {
        const meta = metaRes.value.data?.metadata;
        (meta?.classes || []).forEach((c: any) => {
          (c.sections || []).forEach((sec: string) => addClassSection(c.className, sec));
        });
        (meta?.standardSubjects || []).forEach((s: string) => {
          if (s && String(s).trim()) subjSet.add(String(s).trim());
        });
      }

      if (subjRes.status === 'fulfilled') {
        const list = subjRes.value.data?.subjects || subjRes.value.data?.data || [];
        list.forEach((s: any) => {
          const nm = String(s.name || s.subject || '').trim();
          if (nm) subjSet.add(nm);
        });
      }

      if (allocRes.status === 'fulfilled') {
        const list = allocRes.value.data?.allocations || [];
        list.forEach((a: any) => {
          const nm = String(a.subject || '').trim();
          if (nm) subjSet.add(nm);
          addClassSection(a.className, a.section);
        });
      }

      const finalMap: Record<string, string[]> = {};
      Object.keys(secMap).forEach((k) => {
        finalMap[k] = Array.from(secMap[k]).sort();
      });

      const classList = Array.from(classSet);
      const subjectList = Array.from(subjSet);

      setKnownClasses(classList);
      setClassSectionsMap(finalMap);
      setAllSubjects(subjectList);

      if (classList.length > 0) {
        setBatchForm((prev) => ({ ...prev, classQuery: prev.classQuery || classList[0] }));
      }
      setSubjectRows((prev) => (prev.length > 0 ? prev : buildRowsFromSubjects(subjectList)));
    } catch (err) {
      console.error('Failed loading academic metadata for exams:', err);
    }
  };

  useEffect(() => {
    fetchExams();
    fetchAcademicOptions();
  }, []);

  useRealtimeSync(['exam_updated', 'academics_updated'], () => {
    fetchExams();
    fetchAcademicOptions();
  });

  const handleOpenScheduleModal = () => {
    if (subjectRows.length === 0 && allSubjects.length > 0) {
      setSubjectRows(buildRowsFromSubjects(allSubjects, batchForm.room, batchForm.totalMarks));
    }
    setShowModal(true);
  };

  const handleUpdateRow = (id: string, patch: Partial<SubjectScheduleRow>) => {
    setSubjectRows((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const handleRemoveSubjectRow = (id: string) => {
    setSubjectRows((rows) => rows.filter((r) => r.id !== id));
  };

  const handleAddSubjectRow = () => {
    const trimmed = newSubjectName.trim();
    if (!trimmed) return;
    const exists = subjectRows.some((r) => r.subject.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      setFeedback({ type: 'error', message: `Subject "${trimmed}" is already in the schedule list.` });
      return;
    }
    setSubjectRows((rows) => [
      ...rows,
      {
        id: `${trimmed}-${Date.now()}`,
        subject: trimmed,
        date: addDaysToDate(new Date().toISOString().split('T')[0], rows.length + 1),
        room: batchForm.room || 'Hall A',
        totalMarks: batchForm.totalMarks || 100,
        isEditing: false,
      },
    ]);
    setNewSubjectName('');
  };

  const handleScheduleExam = async (e: React.FormEvent) => {
    e.preventDefault();
    const cls = batchForm.classQuery.trim();
    const sec = normalizeSection(batchForm.sectionQuery);
    if (!batchForm.term.trim() || !cls) {
      setFeedback({ type: 'error', message: 'Please enter the Exam Term and Class / Grade.' });
      return;
    }
    if (isClass11(cls)) {
      setFeedback({ type: 'error', message: 'Class 11 is excluded from examination scheduling.' });
      return;
    }
    const validRows = subjectRows.filter((r) => r.subject.trim() && r.date.trim());
    if (validRows.length === 0) {
      setFeedback({ type: 'error', message: 'Please keep at least one subject with a valid exam date.' });
      return;
    }

    const combinedClassLabel = sec ? `${cls} - Section ${sec}` : cls;

    setSubmitting(true);
    try {
      const res = await API.post('/exams', {
        term: batchForm.term.trim(),
        gradeClass: combinedClassLabel,
        room: batchForm.room.trim(),
        totalMarks: Number(batchForm.totalMarks) || 100,
        status: batchForm.status,
        entries: validRows.map((r) => ({
          subject: r.subject.trim(),
          date: r.date,
          room: r.room.trim() || batchForm.room.trim(),
          totalMarks: Number(r.totalMarks) || Number(batchForm.totalMarks) || 100,
        })),
      });
      setFeedback({
        type: 'success',
        message: res.data?.message || `Scheduled ${validRows.length} subject exam(s) successfully!`,
      });
      setShowModal(false);
      setSubjectRows(buildRowsFromSubjects(allSubjects, batchForm.room, batchForm.totalMarks));
      await fetchExams();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to schedule exams.' });
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (ex: any) => {
    setEditingExam(ex);
    setEditForm({
      term: ex.term || '',
      subject: ex.subject || '',
      gradeClass: ex.gradeClass || ex.class || '',
      date: ex.date || new Date().toISOString().split('T')[0],
      room: ex.room || 'Hall A',
      totalMarks: Number(ex.totalMarks) || 100,
      status: ex.status || 'Scheduled',
    });
  };

  const handleSaveEditedExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExam) return;
    setSubmitting(true);
    try {
      const res = await API.put(`/exams/${editingExam._id}`, editForm);
      setFeedback({ type: 'success', message: res.data?.message || 'Exam schedule updated!' });
      setEditingExam(null);
      await fetchExams();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to update exam.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkCompleted = async (id: string) => {
    try {
      const res = await API.put(`/exams/${id}`, { status: 'Completed' });
      setFeedback({ type: 'success', message: res.data?.message || 'Examination marked as Completed!' });
      await fetchExams();
      setTimeout(() => setFeedback(null), 3500);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to mark exam completed.' });
    }
  };

  const handleDeleteExam = async (id: string) => {
    if (!window.confirm('Delete this scheduled examination?')) return;
    try {
      await API.delete(`/exams/${id}`);
      fetchExams();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to delete exam.' });
    }
  };

  // Filtered class & section suggestions based on what user types
  const matchingClasses = knownClasses.filter((c) =>
    !batchForm.classQuery.trim() || c.toLowerCase().includes(batchForm.classQuery.toLowerCase().trim())
  );
  const candidateSections =
    classSectionsMap[batchForm.classQuery.trim()] ||
    Array.from(new Set(['A', 'B', 'C', ...Object.values(classSectionsMap).flat()])).sort();
  const matchingSections = candidateSections.filter((s) =>
    !batchForm.sectionQuery.trim() ||
    s.toLowerCase().includes(normalizeSection(batchForm.sectionQuery).toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Examinations & Marksheet Desk</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">Exam schedules for all subjects, class/section targeting, and marksheets</p>
        </div>

        <div className="flex items-center gap-3">
          <PillButton variant="outline" size="sm" icon={<Award className="w-4 h-4" />} onClick={() => navigate('/exams/results')}>
            Marksheets & Gradebook
          </PillButton>
          {canManage && (
            <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={handleOpenScheduleModal}>
              Schedule Examination
            </PillButton>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl text-xs font-bold flex items-center justify-between shadow-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700 font-black text-sm">
            ×
          </button>
        </div>
      )}

      {/* Batch Schedule All Subjects Modal */}
      {showModal && canManage && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 my-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">Schedule New Examination Timetable</h3>
                <p className="text-xs text-slate-500">
                  Configure class/section and schedule dates across all subjects (edit or remove individual subjects below)
                </p>
              </div>
              <button onClick={() => setShowModal(false)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleScheduleExam} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Examination Term / Name *</label>
                  <input
                    type="text"
                    required
                    list="exam-term-presets"
                    placeholder="e.g. Term 1 Examinations 2026"
                    value={batchForm.term}
                    onChange={(e) => setBatchForm({ ...batchForm, term: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                  <datalist id="exam-term-presets">
                    <option value="Term 1 Examinations 2026" />
                    <option value="Half Yearly Examinations 2026" />
                    <option value="Term 2 Examinations 2026" />
                    <option value="Annual Examinations 2026" />
                  </datalist>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Default Room / Hall</label>
                    <input
                      type="text"
                      placeholder="e.g. Hall A"
                      value={batchForm.room}
                      onChange={(e) => setBatchForm({ ...batchForm, room: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Max Marks</label>
                    <input
                      type="number"
                      min="1"
                      max="1000"
                      value={batchForm.totalMarks}
                      onChange={(e) => setBatchForm({ ...batchForm, totalMarks: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Dynamic Class & Section Typing with Live DB Suggestions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">Class / Grade *</label>
                  <input
                    type="text"
                    required
                    placeholder="Type class (e.g. Grade 10)"
                    value={batchForm.classQuery}
                    onChange={(e) => setBatchForm({ ...batchForm, classQuery: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                  {matchingClasses.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {matchingClasses.slice(0, 6).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setBatchForm((f) => ({ ...f, classQuery: c }))}
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                            batchForm.classQuery === c
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">Section</label>
                  <input
                    type="text"
                    placeholder="Type section (e.g. A, B, C)"
                    value={batchForm.sectionQuery}
                    onChange={(e) => setBatchForm({ ...batchForm, sectionQuery: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                  {matchingSections.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {matchingSections.map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setBatchForm((f) => ({ ...f, sectionQuery: sec }))}
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                            normalizeSection(batchForm.sectionQuery) === sec
                              ? 'bg-[#078653] text-white border-[#078653]'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-[#ECFDF5]'
                          }`}
                        >
                          Section {sec}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Multi-Subject Schedule List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800">
                    Subject Exam Schedule ({subjectRows.length} Subject{subjectRows.length === 1 ? '' : 's'})
                  </label>
                  {allSubjects.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSubjectRows(buildRowsFromSubjects(allSubjects, batchForm.room, batchForm.totalMarks))}
                      className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                    >
                      Reload All Subjects
                    </button>
                  )}
                </div>

                <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {subjectRows.length === 0 ? (
                    <div className="py-6 text-center text-slate-400">
                      No subjects in list. Add a subject below or click &quot;Reload All Subjects&quot;.
                    </div>
                  ) : (
                    subjectRows.map((row) => (
                      <div key={row.id} className="p-2.5 flex flex-wrap items-center gap-2 bg-white hover:bg-slate-50/70">
                        <div className="flex-1 min-w-[140px]">
                          {row.isEditing ? (
                            <input
                              type="text"
                              value={row.subject}
                              onChange={(e) => handleUpdateRow(row.id, { subject: e.target.value })}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-emerald-400 font-bold text-slate-900 bg-white focus:outline-none"
                            />
                          ) : (
                            <span className="font-bold text-slate-800 px-1">{row.subject}</span>
                          )}
                        </div>

                        {row.isEditing && (
                          <input
                            type="text"
                            value={row.room}
                            placeholder="Room"
                            onChange={(e) => handleUpdateRow(row.id, { room: e.target.value })}
                            className="w-24 px-2 py-1.5 rounded-lg border border-slate-200 text-xs"
                          />
                        )}

                        <input
                          type="date"
                          required
                          value={row.date}
                          onChange={(e) => handleUpdateRow(row.id, { date: e.target.value })}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                        />

                        <button
                          type="button"
                          onClick={() => handleUpdateRow(row.id, { isEditing: !row.isEditing })}
                          className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                            row.isEditing
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                              : 'bg-white text-slate-500 border-slate-200 hover:text-emerald-700'
                          }`}
                          title={row.isEditing ? 'Done editing subject' : 'Edit subject'}
                        >
                          {row.isEditing ? <Check className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRemoveSubjectRow(row.id)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
                          title="Remove subject from exam schedule"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Add subject back / custom subject */}
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Add another subject (e.g. Hindi, Physics)..."
                    value={newSubjectName}
                    onChange={(e) => setNewSubjectName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSubjectRow();
                      }
                    }}
                    className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-emerald-500"
                  />
                  <PillButton type="button" variant="outline" size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={handleAddSubjectRow}>
                    Add Subject
                  </PillButton>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting} icon={<Calendar className="w-4 h-4" />}>
                  {submitting ? 'Scheduling...' : `Schedule ${subjectRows.length} Subject Exam(s)`}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Scheduled Exam Modal */}
      {editingExam && canManage && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">Edit Scheduled Examination</h3>
                <p className="text-xs text-slate-500">Modify exam subject, date, class/section, or room</p>
              </div>
              <button onClick={() => setEditingExam(null)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedExam} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Examination Term</label>
                <input
                  type="text"
                  required
                  value={editForm.term}
                  onChange={(e) => setEditForm({ ...editForm, term: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subject</label>
                  <input
                    type="text"
                    required
                    value={editForm.subject}
                    onChange={(e) => setEditForm({ ...editForm, subject: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Class & Section</label>
                  <input
                    type="text"
                    required
                    value={editForm.gradeClass}
                    onChange={(e) => setEditForm({ ...editForm, gradeClass: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Exam Date</label>
                  <input
                    type="date"
                    required
                    value={editForm.date}
                    onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Room / Hall</label>
                  <input
                    type="text"
                    value={editForm.room}
                    onChange={(e) => setEditForm({ ...editForm, room: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Max Marks</label>
                  <input
                    type="number"
                    min="1"
                    value={editForm.totalMarks}
                    onChange={(e) => setEditForm({ ...editForm, totalMarks: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="Scheduled">Scheduled</option>
                  <option value="In-Progress">In-Progress</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setEditingExam(null)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting}>
                  {submitting ? 'Updating...' : 'Save Changes'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      <ElevatedCard hoverable={false}>
        {initialClassParam && (
          <div className="mb-4 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center justify-between">
            <span>Filtered by Class: {initialClassParam}</span>
            <button
              type="button"
              onClick={() => setSearchParams({})}
              className="underline text-emerald-700 hover:text-emerald-900 cursor-pointer"
            >
              Show All Classes
            </button>
          </div>
        )}
        {loading ? (
          <div className="py-12 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> Loading examination timetable...
          </div>
        ) : exams.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-semibold text-slate-700">No examinations scheduled yet.</p>
            <p className="text-[11px] text-slate-400">
              When faculty or administration schedule an examination, the timetable and venue will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold py-3 bg-slate-50/50">
                  <th className="py-3 px-4">Exam Term</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Class & Section</th>
                  <th className="py-3 px-4">Date & Room</th>
                  <th className="py-3 px-4">Max Marks</th>
                  <th className="py-3 px-4 text-right">Status & Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {exams
                  .filter((ex) => {
                    if (!initialClassParam) return true;
                    const c = String(ex.gradeClass || ex.class || '').trim().toLowerCase();
                    const p = initialClassParam.trim().toLowerCase();
                    return c === p || p.startsWith(`${c}-`);
                  })
                  .map((ex) => (
                  <tr key={ex._id} className="hover:bg-slate-50">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{ex.term}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{ex.subject}</td>
                    <td className="py-3.5 px-4">{ex.gradeClass || ex.class}</td>
                    <td className="py-3.5 px-4">{ex.date} ({ex.room || 'Hall A'})</td>
                    <td className="py-3.5 px-4 font-bold">{ex.totalMarks} Marks</td>
                    <td className="py-3.5 px-4 text-right flex items-center justify-end gap-2">
                      <Badge variant={ex.status === 'Completed' ? 'green' : ex.status === 'In-Progress' ? 'amber' : 'blue'}>
                        {ex.status}
                      </Badge>
                      {canManage && ex.status !== 'Completed' && (
                        <button
                          type="button"
                          onClick={() => void handleMarkCompleted(ex._id)}
                          className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer transition-colors"
                          title="Mark exam as Completed"
                        >
                          Completed
                        </button>
                      )}
                      {canManage && (
                        <>
                          <button
                            onClick={() => openEditModal(ex)}
                            className="p-1 text-slate-400 hover:text-emerald-600 cursor-pointer"
                            title="Edit Exam"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteExam(ex._id)}
                            className="p-1 text-slate-300 hover:text-rose-600 cursor-pointer"
                            title="Delete Exam"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>
    </div>
  );
};
