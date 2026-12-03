import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Plus,
  Search,
  Clock,
  GraduationCap,
  Trash2,
  X,
  BookOpen,
  Loader2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';

export const SubjectListPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(user?.role || '');

  const [subjects, setSubjects] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '',
    code: '',
    department: '',
    credits: 4,
    hoursPerWeek: 5,
    faculty: '',
    grade: 'Grade 10',
    type: 'Core',
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [subRes, deptRes, tchRes] = await Promise.allSettled([
        API.get('/academics/subjects'),
        API.get('/academics/departments'),
        API.get('/teachers'),
      ]);
      if (subRes.status === 'fulfilled') setSubjects(subRes.value.data?.data || []);
      if (deptRes.status === 'fulfilled') {
        const depts = deptRes.value.data?.data || [];
        setDepartments(depts);
        if (depts.length > 0 && !form.department) {
          setForm((f) => ({ ...f, department: depts[0].name }));
        }
      }
      if (tchRes.status === 'fulfilled') setTeachers(tchRes.value.data?.teachers || []);
    } catch (err) {
      console.error('Failed to load subjects:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const handleSync = () => fetchData();
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'eduos_academics_sync_ts') fetchData();
    };
    window.addEventListener('eduos_academics_updated', handleSync);
    window.addEventListener('focus', handleSync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('eduos_academics_updated', handleSync);
      window.removeEventListener('focus', handleSync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.code.trim()) return;
    setSubmitting(true);
    try {
      await API.post('/academics/subjects', {
        ...form,
        department: form.department || 'General Academics',
        faculty: form.faculty || 'Assigned Faculty',
      });
      setForm({
        name: '',
        code: '',
        department: departments[0]?.name || '',
        credits: 4,
        hoursPerWeek: 5,
        faculty: '',
        grade: 'Grade 10',
        type: 'Core',
      });
      setShowModal(false);
      fetchData();
    } catch (err) {
      console.error('Failed to add subject:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSubject = async (id: string) => {
    if (!window.confirm('Delete this subject from catalog?')) return;
    try {
      await API.delete(`/academics/subjects/${id}`);
      fetchData();
    } catch (err) {
      console.error('Failed to delete subject:', err);
    }
  };

  const deptNames = Array.from(new Set([
    ...departments.map((d) => d.name),
    ...subjects.map((s) => s.department),
  ].filter(Boolean)));

  const filtered = subjects.filter((s) =>
    ((s.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
     (s.code || '').toLowerCase().includes(searchTerm.toLowerCase())) &&
    (selectedDept === 'ALL' || s.department === selectedDept)
  );

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Curriculum & Subject Catalog</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Course syllabus credits, weekly instructional hours, and faculty assignments
          </p>
        </div>

        {isAdmin && (
          <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setShowModal(true)}>
            Add New Subject
          </PillButton>
        )}
      </div>

      {/* Filter and Search Bar */}
      <ElevatedCard hoverable={false} className="p-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by subject name or code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
            />
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="px-4 py-2 text-xs font-bold rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white text-slate-700"
            >
              <option value="ALL">All Departments</option>
              {deptNames.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        </div>
      </ElevatedCard>

      {/* Subject Cards Grid */}
      {loading ? (
        <div className="py-16 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" /> Loading subject catalog...
        </div>
      ) : filtered.length === 0 ? (
        <ElevatedCard hoverable={false} className="py-16 text-center space-y-3">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No Subjects Found in Catalog</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {isAdmin ? "Click 'Add New Subject' to publish courses and curriculum credits." : 'Curriculum subjects will appear here once added by administration.'}
          </p>
        </ElevatedCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((sub) => (
            <ElevatedCard key={sub._id || sub.id} hoverable className="flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between mb-3">
                  <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                    {sub.code}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="blue" size="sm">{sub.credits} Credits</Badge>
                    {isAdmin && (
                      <button
                        onClick={() => handleDeleteSubject(sub._id || sub.id)}
                        className="p-1 text-slate-300 hover:text-rose-600 transition-colors"
                        title="Delete Subject"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="text-base font-black text-slate-900 group-hover:text-emerald-700 transition-colors">
                  {sub.name}
                </h3>
                <p className="text-xs font-semibold text-emerald-600 mt-0.5">{sub.department}</p>
                <p className="text-xs text-slate-500 mt-2">Target Grade: <strong className="text-slate-700">{sub.grade}</strong></p>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-600">
                  <span className="flex items-center gap-1.5 font-medium">
                    <GraduationCap className="w-4 h-4 text-emerald-600" /> Instructor:
                  </span>
                  <span className="font-bold text-slate-800">{sub.faculty}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Clock className="w-4 h-4 text-blue-600" /> Weekly Hours:
                  </span>
                  <span className="font-bold text-slate-800">{sub.hoursPerWeek} hrs/wk</span>
                </div>
              </div>
            </ElevatedCard>
          ))}
        </div>
      )}

      {/* Add Subject Modal */}
      {showModal && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Add New Curriculum Subject</h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddSubject} className="space-y-3.5 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Subject Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Advanced Mathematics"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subject Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. MATH-101"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Grade</label>
                  <input
                    type="text"
                    placeholder="e.g. Grade 10"
                    value={form.grade}
                    onChange={(e) => setForm({ ...form, grade: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Department</label>
                <input
                  type="text"
                  required
                  list="subject-dept-list"
                  placeholder="e.g. Mathematics"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
                <datalist id="subject-dept-list">
                  {departments.map((d) => (
                    <option key={d._id} value={d.name} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Assigned Faculty</label>
                <input
                  type="text"
                  list="subject-teacher-list"
                  placeholder="Instructor Name"
                  value={form.faculty}
                  onChange={(e) => setForm({ ...form, faculty: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
                <datalist id="subject-teacher-list">
                  {teachers.map((t) => (
                    <option key={t._id} value={t.name} />
                  ))}
                </datalist>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Credits</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={form.credits}
                    onChange={(e) => setForm({ ...form, credits: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Hours / Week</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={form.hoursPerWeek}
                    onChange={(e) => setForm({ ...form, hoursPerWeek: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowModal(false)}>Cancel</PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Subject'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
