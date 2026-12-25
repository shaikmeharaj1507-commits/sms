import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  BookOpen,
  GraduationCap,
  Layers,
  Plus,
  CheckCircle2,
  X,
  FileSpreadsheet,
  FileDown,
  Trash2,
  Loader2
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getAllowedGradesForRange, getGradeRangeMeta } from '../../utils/gradeConfig';
import { exportInstitutionalCurriculumPdf } from '../../utils/exportUtils';

export const AcademicManagementPage: React.FC = () => {
  const { institution } = useAuth();
  const gradeRangeMeta = getGradeRangeMeta(institution?.gradeRange);
  const allowedGrades = getAllowedGradesForRange(institution?.gradeRange);

  const [activeTab, setActiveTab] = useState<'CLASSES' | 'SUBJECTS'>('CLASSES');
  const [loading, setLoading] = useState(true);

  // Real Academics state from MongoDB
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [academicYear, setAcademicYear] = useState<string>('');

  // Modals
  const [modalType, setModalType] = useState<'CLASS' | 'SUBJECT' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [newClass, setNewClass] = useState({ grade: allowedGrades[0] || 'Grade 1', section: '', room: '', classTeacher: '', capacity: '50' });
  const [newSubject, setNewSubject] = useState({ name: '', code: '', grade: allowedGrades[0] || 'Grade 1', hoursPerWeek: '5', type: 'Core' });
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const broadcastAcademicsSync = () => {
    localStorage.setItem('eduos_academics_sync_ts', String(Date.now()));
    window.dispatchEvent(new Event('eduos_academics_updated'));
  };

  const fetchAllAcademics = async () => {
    setLoading(true);
    try {
      const [clsRes, subRes, setRes] = await Promise.allSettled([
        API.get('/academics/classes'),
        API.get('/academics/subjects'),
        API.get('/admin/settings'),
      ]);
      if (setRes.status === 'fulfilled' && setRes.value.data?.data?.academicYear) {
        setAcademicYear(setRes.value.data.data.academicYear);
      }
      if (clsRes.status === 'fulfilled') {
        const clsList = clsRes.value.data?.data || clsRes.value.data?.classes || [];
        setClasses(clsList);
      }
      if (subRes.status === 'fulfilled') {
        const subList = subRes.value.data?.data || subRes.value.data?.subjects || [];
        setSubjects(subList);
      }
    } catch (err) {
      console.error('Academics fetch err:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllAcademics();
  }, []);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClass.grade.trim() || !newClass.section.trim()) {
      triggerToast('Class / Grade and Section are required.');
      return;
    }
    if (/grade\s*11|class\s*11/i.test(newClass.grade)) {
      triggerToast('Class 11 has been removed from institutional curriculum.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await API.post('/academics/classes', {
        ...newClass,
        grade: newClass.grade.trim(),
        section: newClass.section.trim(),
      });
      const created = res.data?.data;
      if (created) {
        setClasses((prev) => [created, ...prev]);
      }
      setNewClass({ grade: '', section: '', room: '', classTeacher: '', capacity: '40' });
      setModalType(null);
      setActiveTab('CLASSES');
      triggerToast(`Class "${newClass.grade} - Section ${newClass.section}" created & synced!`);
      broadcastAcademicsSync();
      await fetchAllAcademics();
    } catch (err: any) {
      triggerToast(err.response?.data?.message || 'Failed to create class');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.name.trim() || !newSubject.code.trim()) {
      triggerToast('Subject name and course code are required.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await API.post('/academics/subjects', {
        name: newSubject.name.trim(),
        code: newSubject.code.trim().toUpperCase(),
        grade: newSubject.grade,
        department: 'School Curriculum',
        hoursPerWeek: Number(newSubject.hoursPerWeek) || 5,
        type: newSubject.type,
      });
      const created = res.data?.data;
      if (created) {
        setSubjects((prev) => [created, ...prev]);
      }
      setNewSubject({ name: '', code: '', grade: allowedGrades[0] || 'Grade 1', hoursPerWeek: '5', type: 'Core' });
      setModalType(null);
      setActiveTab('SUBJECTS');
      triggerToast(`Subject "${newSubject.name}" added & synced across portals!`);
      broadcastAcademicsSync();
      await fetchAllAcademics();
    } catch (err: any) {
      triggerToast(err.response?.data?.message || 'Failed to add subject');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (type: 'classes' | 'subjects', id: string) => {
    if (!window.confirm('Remove this academic entry from database?')) return;
    try {
      await API.delete(`/academics/${type}/${id}`);
      triggerToast('Academic entry deleted successfully.');
      broadcastAcademicsSync();
      await fetchAllAcademics();
    } catch (err: any) {
      triggerToast(err.response?.data?.message || 'Failed to delete entry');
    }
  };

  const exportCurriculumCSV = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Subject Code,Subject Name,Target Grade,Weekly Periods,Type\n' +
      subjects.map((s) => `"${s.code}","${s.name}","${s.grade || '-'}",${s.hoursPerWeek || 5},"${s.type}"`).join('\n');
    const encoded = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encoded);
    link.setAttribute('download', 'Academic_Curriculum_Roster.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerToast('Academic curriculum exported successfully!');
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 bg-slate-900 text-white text-xs font-bold rounded-2xl shadow-2xl border border-emerald-500/50">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Academic Management ({gradeRangeMeta.shortLabel})</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Classes, sections, and school subjects ({gradeRangeMeta.label})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4" />}
            onClick={() => {
              void exportInstitutionalCurriculumPdf({
                classesData: classes,
                subjectsData: subjects,
              });
              triggerToast('Academic management & curriculum PDF downloaded!');
            }}
          >
            Export PDF
          </PillButton>
          <PillButton variant="outline" size="sm" icon={<FileSpreadsheet className="w-4 h-4" />} onClick={exportCurriculumCSV}>
            Export Curriculum
          </PillButton>
          <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setModalType('CLASS')}>
            Add Class / Section
          </PillButton>
          <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setModalType('SUBJECT')}>
            Add Subject
          </PillButton>
        </div>
      </div>

      {/* Top Academic Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Classes & Sections</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{classes.length}</h3>
              <span className="text-[11px] font-semibold text-[#078653] mt-0.5 inline-block">Running Cohorts</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] flex items-center justify-center text-[#078653]">
              <Layers className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active Subjects</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{subjects.length}</h3>
              <span className="text-[11px] font-semibold text-[#292D32] mt-0.5 inline-block">Course Modules</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#F1F5F9] flex items-center justify-center text-[#292D32]">
              <BookOpen className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Academic Year</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{academicYear || 'Not Configured'}</h3>
              <span className="text-[11px] font-semibold text-amber-600 mt-0.5 inline-block">
                {academicYear ? 'Active Session' : 'Set in Institution Settings'}
              </span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600">
              <GraduationCap className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('CLASSES')}
          className={`pb-3 px-4 text-xs font-black transition-all border-b-2 ${
            activeTab === 'CLASSES'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Classes & Cohorts ({classes.length})
        </button>
        <button
          onClick={() => setActiveTab('SUBJECTS')}
          className={`pb-3 px-4 text-xs font-black transition-all border-b-2 ${
            activeTab === 'SUBJECTS'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Course Catalog ({subjects.length})
        </button>
      </div>

      {/* Tab 2: Classes & Sections */}
      {activeTab === 'CLASSES' && (
        <ElevatedCard title="Classroom & Section Cohorts" subtitle="Roster of class sections, teacher allocation, and capacities">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading classes...</div>
          ) : classes.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">No class sections created yet. Click &quot;Add Class / Section&quot; above.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50">
                    <th className="py-3 px-4 rounded-l-xl">Class / Grade</th>
                    <th className="py-3 px-4">Section</th>
                    <th className="py-3 px-4">Classroom</th>
                    <th className="py-3 px-4">Class Teacher</th>
                    <th className="py-3 px-4 text-center">Enrollment</th>
                    <th className="py-3 px-4 text-right rounded-r-xl">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                  {classes.map((cls) => (
                    <tr key={cls._id || cls.id} className="hover:bg-slate-50/80 transition-all">
                      <td className="py-3.5 px-4 font-bold text-slate-900">{cls.grade}</td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-700">Section {cls.section}</td>
                      <td className="py-3.5 px-4 text-slate-600">{cls.room}</td>
                      <td className="py-3.5 px-4 text-slate-700">{cls.classTeacher}</td>
                      <td className="py-3.5 px-4 text-center font-bold text-slate-900">
                        {cls.enrolled || 0} / {cls.capacity}
                      </td>
                      <td className="py-3.5 px-4 text-right flex items-center justify-end gap-2">
                        <Badge variant={(cls.enrolled || 0) >= cls.capacity ? 'amber' : 'green'}>
                          {(cls.enrolled || 0) >= cls.capacity ? 'Full' : 'Available'}
                        </Badge>
                        <button onClick={() => handleDelete('classes', cls._id || cls.id)} className="p-1 text-slate-400 hover:text-rose-600" title="Delete">
                          <Trash2 className="w-3.5 h-3.5" />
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

      {/* Tab 3: Subjects */}
      {activeTab === 'SUBJECTS' && (
        <ElevatedCard title="School Subjects Catalog" subtitle="Subjects, target grade levels, and weekly periods">
          {subjects.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">No subjects added yet. Click &quot;Add Subject&quot; above.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50">
                    <th className="py-3 px-4 rounded-l-xl">Subject Code</th>
                    <th className="py-3 px-4">Subject Name</th>
                    <th className="py-3 px-4">Target Grade</th>
                    <th className="py-3 px-4 text-center">Periods / Week</th>
                    <th className="py-3 px-4 text-right rounded-r-xl">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                  {subjects.map((sub) => (
                    <tr key={sub._id || sub.id} className="hover:bg-slate-50/80 transition-all">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">{sub.code}</td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800">{sub.name}</td>
                      <td className="py-3.5 px-4 text-slate-600">{sub.grade || gradeRangeMeta.shortLabel}</td>
                      <td className="py-3.5 px-4 text-center font-bold text-slate-800">{sub.hoursPerWeek || 5} periods</td>
                      <td className="py-3.5 px-4 text-right flex items-center justify-end gap-2">
                        <Badge variant={sub.type === 'Core' ? 'green' : 'blue'}>{sub.type}</Badge>
                        <button onClick={() => handleDelete('subjects', sub._id || sub.id)} className="p-1 text-slate-400 hover:text-rose-600" title="Delete">
                          <Trash2 className="w-3.5 h-3.5" />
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

      {/* Modal: Add Class */}
      {modalType === 'CLASS' && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Add Class Section ({gradeRangeMeta.shortLabel})</h3>
              <button onClick={() => setModalType(null)} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddClass} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Class / Grade ({gradeRangeMeta.shortLabel})</label>
                <select
                  required
                  value={newClass.grade}
                  onChange={(e) => setNewClass({ ...newClass, grade: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500 font-bold"
                >
                  {allowedGrades.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Section</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. A or Science-1"
                  value={newClass.section}
                  onChange={(e) => setNewClass({ ...newClass, section: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Classroom / Hall</label>
                <input
                  type="text"
                  placeholder="e.g. Hall 304"
                  value={newClass.room}
                  onChange={(e) => setNewClass({ ...newClass, room: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Class Teacher</label>
                <input
                  type="text"
                  placeholder="e.g. Dr. Anita Sen"
                  value={newClass.classTeacher}
                  onChange={(e) => setNewClass({ ...newClass, classTeacher: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setModalType(null)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Section'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Subject */}
      {modalType === 'SUBJECT' && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Add School Subject</h3>
              <button onClick={() => setModalType(null)} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddSubject} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Subject Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mathematics"
                  value={newSubject.name}
                  onChange={(e) => setNewSubject({ ...newSubject, name: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Subject Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. MATH-101"
                  value={newSubject.code}
                  onChange={(e) => setNewSubject({ ...newSubject, code: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Target Grade ({gradeRangeMeta.shortLabel})</label>
                <select
                  value={newSubject.grade}
                  onChange={(e) => setNewSubject({ ...newSubject, grade: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500 font-bold"
                >
                  {allowedGrades.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Periods / Week</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={newSubject.hoursPerWeek}
                    onChange={(e) => setNewSubject({ ...newSubject, hoursPerWeek: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subject Type</label>
                  <select
                    value={newSubject.type}
                    onChange={(e) => setNewSubject({ ...newSubject, type: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Core">Core</option>
                    <option value="Elective">Elective</option>
                    <option value="Lab / Activity">Lab / Activity</option>
                  </select>
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setModalType(null)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Course'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
