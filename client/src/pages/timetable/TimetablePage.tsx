import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Plus, Loader2, Trash2, X, CheckCircle2, AlertCircle, ShieldCheck, BookOpen } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';

const normalizeSectionCode = (val: string) => {
  const raw = String(val || '').trim();
  if (!raw) return '';
  const cleaned = raw.replace(/^section\s*[-:]?\s*/i, '').trim();
  if (!cleaned) return '';
  return cleaned.length <= 2 ? cleaned.toUpperCase() : cleaned;
};

const isClass11 = (val: string) =>
  /^(grade|class)\s*-?\s*11\b|^11$/i.test(String(val || '').trim()) ||
  /grade\s*-?\s*11|class\s*-?\s*11/i.test(String(val || ''));

export const TimetablePage: React.FC = () => {
  const { user } = useAuth();
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [classOptions, setClassOptions] = useState<string[]>([]);
  const [sectionOptions, setSectionOptions] = useState<string[]>([]);
  const [timetable, setTimetable] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const isStudent = user?.role === 'STUDENT' || user?.role === 'PARENT';
  const isAdmin = user?.role === 'INSTITUTION_ADMIN' || user?.role === 'PRINCIPAL' || user?.role === 'SUPER_ADMIN';
  const isTeacher = user?.role === 'TEACHER';

  useEffect(() => {
    // If student, lock strictly to their enrolled class and section
    if (isStudent) {
      API.get('/students/me')
        .then((res) => {
          const s = res.data?.student;
          if (s) {
            if (s.gradeClass) {
              setSelectedClass(s.gradeClass);
              setSlotForm((f) => ({ ...f, gradeClass: s.gradeClass }));
            }
            if (s.section) {
              setSelectedSection(s.section);
              setSlotForm((f) => ({ ...f, section: s.section }));
            }
          }
        })
        .catch(() => {});
    } else if (isTeacher && user?.email) {
      // If teacher, automatically select their assigned class from administration
      API.get('/allocations', { params: { teacherEmail: user.email } })
        .then((res) => {
          const allocs = res.data?.allocations || [];
          if (allocs.length > 0 && allocs[0].className) {
            setSelectedClass(allocs[0].className);
            if (allocs[0].section) setSelectedSection(allocs[0].section);
          }
        })
        .catch(() => {});
    }

    if (!isStudent) {
      Promise.allSettled([API.get('/academics/classes'), API.get('/students')]).then(([clsRes, stuRes]) => {
        const clsList =
          clsRes.status === 'fulfilled'
            ? (clsRes.value.data?.classes || clsRes.value.data?.data || [])
            : [];
        const clsNames = clsList
          .map((c: any) => String(c.grade || c.name || c.gradeClass || '').trim())
          .filter((name: string) => Boolean(name) && !isClass11(name));
        const clsSections = clsList
          .map((c: any) => normalizeSectionCode(c.section || ''))
          .filter(Boolean);
        const stuList = stuRes.status === 'fulfilled' ? stuRes.value.data?.students || [] : [];
        const stuGrades = stuList
          .map((s: any) => String(s.gradeClass || '').trim())
          .filter((g: string) => Boolean(g) && !isClass11(g));
        const stuSections = stuList
          .map((s: any) => normalizeSectionCode(s.section || ''))
          .filter(Boolean);

        const mergedClasses = Array.from(new Set([...clsNames, ...stuGrades])) as string[];
        const mergedSections = Array.from(
          new Set(['A', 'B', 'C', ...clsSections, ...stuSections])
        ).sort() as string[];

        setClassOptions(mergedClasses);
        setSectionOptions(mergedSections);
        if (mergedClasses.length > 0) {
          setSelectedClass((prev) => prev || mergedClasses[0]);
          setSlotForm((f) => ({ ...f, gradeClass: f.gradeClass || mergedClasses[0], section: f.section || 'A' }));
        }
      });
    }
  }, [isStudent, isTeacher, user?.email]);

  const [slotForm, setSlotForm] = useState({
    day: 'Monday',
    timeSlot: '09:00 - 09:45 AM',
    periodNumber: 1,
    subject: '',
    gradeClass: '',
    section: '',
    room: '',
    teacherName: user?.name || 'Faculty Member',
  });

  const fetchTimetable = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (selectedClass) params.gradeClass = selectedClass;
      if (selectedSection) params.section = selectedSection;
      const res = await API.get('/timetable', { params });
      setTimetable(res.data.timetable || []);
    } catch (err) {
      console.error('Error fetching timetable:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTimetable();
  }, [selectedClass, selectedSection]);

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await API.post('/timetable', slotForm);
      setFeedback({ type: 'success', message: res.data.message || 'Timetable slot created successfully!' });
      setShowAddModal(false);
      fetchTimetable();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to save timetable slot.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSlot = async (id: string) => {
    if (!window.confirm('Delete this lecture period?')) return;
    try {
      await API.delete(`/timetable/${id}`);
      fetchTimetable();
    } catch (err: any) {
      alert('Failed to delete slot: ' + (err.response?.data?.message || err.message));
    }
  };

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Class Timetable Matrix</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <ShieldCheck className="w-3 h-3 text-emerald-600" /> Active
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Weekly instructional schedule loaded dynamically
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isStudent ? (
            <div className="flex items-center gap-2">
              <span className="px-3.5 py-1.5 text-xs font-black rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1.5 shadow-xs">
                <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                Class: {selectedClass} - Section {selectedSection}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-600">Class:</span>
              <select
                value={selectedClass}
                onChange={(e) => {
                  setSelectedClass(e.target.value);
                  setSlotForm(f => ({ ...f, gradeClass: e.target.value }));
                }}
                className="px-3 py-1.5 text-xs font-bold rounded-full border border-slate-200 bg-white"
              >
                <option value="">All Classes</option>
                {classOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              <select
                value={selectedSection}
                onChange={(e) => {
                  setSelectedSection(e.target.value);
                  setSlotForm(f => ({ ...f, section: e.target.value }));
                }}
                className="px-3 py-1.5 text-xs font-bold rounded-full border border-slate-200 bg-white"
              >
                <option value="">All Sections</option>
                {sectionOptions.map((sec) => (
                  <option key={sec} value={sec}>Section {sec}</option>
                ))}
              </select>
            </div>
          )}

          {isTeacher && (
            <span className="px-3 py-1.5 text-[11px] font-bold rounded-full bg-blue-50 text-blue-700 border border-blue-200">
              Assigned Faculty View (Configured by Admin)
            </span>
          )}

          {isAdmin && (
            <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setShowAddModal(true)}>
              Add Timetable Period
            </PillButton>
          )}
        </div>
      </div>

      {feedback && (
        <div className={`p-4 rounded-xl text-xs font-bold flex items-center gap-2.5 ${
          feedback.type === 'success' ? 'bg-emerald-50 border border-emerald-200 text-emerald-900' : 'bg-rose-50 border border-rose-200 text-rose-800'
        }`}>
          {feedback.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" /> : <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Modal for Admin/Principal to Add Slot */}
      {showAddModal && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Add Period Slot to Database</h3>
                <p className="text-xs text-slate-500">Live allocation for students in {selectedClass}-{selectedSection}</p>
              </div>
              <button onClick={() => setShowAddModal(false)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSlot} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Class</label>
                  <select
                    value={slotForm.gradeClass || selectedClass}
                    onChange={(e) => setSlotForm({ ...slotForm, gradeClass: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  >
                    {classOptions.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Section</label>
                  <select
                    value={normalizeSectionCode(slotForm.section || selectedSection) || 'A'}
                    onChange={(e) => setSlotForm({ ...slotForm, section: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  >
                    {sectionOptions.map((sec) => <option key={sec} value={sec}>Section {sec}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Day of Week</label>
                  <select
                    value={slotForm.day}
                    onChange={(e) => setSlotForm({ ...slotForm, day: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  >
                    {days.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Period Time Slot</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 09:00 - 09:45 AM"
                    value={slotForm.timeSlot}
                    onChange={(e) => setSlotForm({ ...slotForm, timeSlot: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subject</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mathematics"
                    value={slotForm.subject}
                    onChange={(e) => setSlotForm({ ...slotForm, subject: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Classroom / Room</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Room 204"
                    value={slotForm.room}
                    onChange={(e) => setSlotForm({ ...slotForm, room: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Assigned Teacher Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Faculty Name"
                  value={slotForm.teacherName}
                  onChange={(e) => setSlotForm({ ...slotForm, teacherName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowAddModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Period'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Day by Day Timetable Grid */}
      <ElevatedCard hoverable={false}>
        {loading ? (
          <div className="py-16 text-center space-y-2 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-600 mx-auto" />
            <p className="text-xs font-bold">Loading timetable...</p>
          </div>
        ) : timetable.length === 0 ? (
          <div className="py-16 text-center space-y-2 text-slate-500">
            <p className="text-sm font-bold text-slate-800">No periods scheduled for {selectedClass}-{selectedSection} yet.</p>
            <p className="text-xs text-slate-400">
              {isAdmin
                ? "Click 'Add Timetable Period' to assign courses and periods to this class."
                : "Your class schedule will appear here once configured by administration."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-2">
            {days.map(d => {
              const daySlots = timetable.filter(t => t.day === d);
              if (daySlots.length === 0) return null;
              return (
                <div key={d} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <h3 className="text-sm font-black text-slate-900">{d}</h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      {daySlots.length} Periods
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {daySlots.map(slot => (
                      <div key={slot._id} className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-xs relative group">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900">{slot.subject}</span>
                          <span className="text-[10px] font-bold text-slate-500">{slot.timeSlot}</span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-600">
                          <span>{slot.room}</span>
                          <span className="font-semibold text-emerald-700">{slot.teacherName}</span>
                        </div>
                        {isAdmin && (
                          <button
                            onClick={() => handleDeleteSlot(slot._id)}
                            className="absolute top-2 right-2 p-1 text-slate-300 hover:text-rose-600 opacity-0 group-hover:opacity-100 transition-all"
                            title="Delete period"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ElevatedCard>
    </div>
  );
};
