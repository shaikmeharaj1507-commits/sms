import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  BookOpen,
  Building2,
  GraduationCap,
  Layers,
  Plus,
  CheckCircle2,
  X,
  FileSpreadsheet
} from 'lucide-react';
import API from '../../services/api';

export const AcademicManagementPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'DEPARTMENTS' | 'CLASSES' | 'SUBJECTS'>('DEPARTMENTS');

  // Academics state
  const [departments, setDepartments] = useState<any[]>([
    { id: 'DEP-01', name: 'Science & Mathematics', code: 'SCI-MATH', head: 'Dr. Anita Sen', facultyCount: 8, studentCount: 140 },
    { id: 'DEP-02', name: 'Commerce & Financial Studies', code: 'COMM-FIN', head: 'Prof. Rajesh K.', facultyCount: 6, studentCount: 110 },
    { id: 'DEP-03', name: 'Humanities & Social Sciences', code: 'HUM-SOC', head: 'Dr. P. Roy', facultyCount: 5, studentCount: 85 },
    { id: 'DEP-04', name: 'Computer Applications & IT', code: 'CS-IT', head: 'Er. Alok Nath', facultyCount: 4, studentCount: 95 },
  ]);

  const [classes, setClasses] = useState<any[]>([
    { id: 'CLS-01', grade: 'Grade 10', section: 'A', room: 'Hall 101', classTeacher: 'Dr. Anita Sen', capacity: 40, enrolled: 38 },
    { id: 'CLS-02', grade: 'Grade 10', section: 'B', room: 'Hall 102', classTeacher: 'Er. Alok Nath', capacity: 40, enrolled: 36 },
    { id: 'CLS-03', grade: 'Grade 11', section: 'A (Science)', room: 'Room 201', classTeacher: 'Prof. K. N. Rao', capacity: 35, enrolled: 32 },
    { id: 'CLS-04', grade: 'Grade 11', section: 'B (Commerce)', room: 'Room 202', classTeacher: 'Prof. Rajesh K.', capacity: 35, enrolled: 30 },
    { id: 'CLS-05', grade: 'Grade 12', section: 'A (Science)', room: 'Room 301', classTeacher: 'Dr. Anita Sen', capacity: 35, enrolled: 34 },
  ]);

  const [subjects, setSubjects] = useState<any[]>([
    { id: 'SUB-101', name: 'Advanced Mathematics', code: 'MATH-101', department: 'Science & Mathematics', credits: 4, type: 'Core' },
    { id: 'SUB-102', name: 'Applied Physics & Mechanics', code: 'PHYS-102', department: 'Science & Mathematics', credits: 4, type: 'Core' },
    { id: 'SUB-103', name: 'Organic & Inorganic Chemistry', code: 'CHEM-103', department: 'Science & Mathematics', credits: 4, type: 'Core' },
    { id: 'SUB-104', name: 'Computer Programming & Alg.', code: 'CS-104', department: 'Computer Applications & IT', credits: 3, type: 'Elective' },
    { id: 'SUB-105', name: 'Business Accounting & Finance', code: 'ACC-105', department: 'Commerce & Financial Studies', credits: 4, type: 'Core' },
    { id: 'SUB-106', name: 'Micro & Macro Economics', code: 'ECO-106', department: 'Commerce & Financial Studies', credits: 3, type: 'Core' },
  ]);

  // Modals
  const [modalType, setModalType] = useState<'DEPT' | 'CLASS' | 'SUBJECT' | null>(null);
  const [newDept, setNewDept] = useState({ name: '', code: '', head: '' });
  const [newClass, setNewClass] = useState({ grade: '', section: '', room: '', classTeacher: '', capacity: '40' });
  const [newSubject, setNewSubject] = useState({ name: '', code: '', department: 'Science & Mathematics', credits: '4', type: 'Core' });
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    const fetchOverview = async () => {
      try {
        const res = await API.get('/admin/academics');
        if (res.data?.data?.departments?.length > 0) {
          setDepartments(res.data.data.departments);
        }
      } catch (err) {
        console.error('Academics overview fetch err:', err);
      }
    };
    fetchOverview();
  }, []);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const handleAddDept = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDept.name || !newDept.code) return;
    const item = {
      id: `DEP-${String(departments.length + 1).padStart(2, '0')}`,
      name: newDept.name,
      code: newDept.code.toUpperCase(),
      head: newDept.head || 'To be appointed',
      facultyCount: 1,
      studentCount: 0,
    };
    setDepartments([item, ...departments]);
    setNewDept({ name: '', code: '', head: '' });
    setModalType(null);
    triggerToast(`Department "${item.name}" registered successfully!`);
  };

  const handleAddClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClass.grade || !newClass.section) return;
    const item = {
      id: `CLS-${String(classes.length + 1).padStart(2, '0')}`,
      grade: newClass.grade,
      section: newClass.section,
      room: newClass.room || 'General Classroom',
      classTeacher: newClass.classTeacher || 'Assigned soon',
      capacity: Number(newClass.capacity) || 40,
      enrolled: 0,
    };
    setClasses([item, ...classes]);
    setNewClass({ grade: '', section: '', room: '', classTeacher: '', capacity: '40' });
    setModalType(null);
    triggerToast(`Class "${item.grade} - Section ${item.section}" created!`);
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.name || !newSubject.code) return;
    const item = {
      id: `SUB-${String(subjects.length + 1).padStart(2, '0')}`,
      name: newSubject.name,
      code: newSubject.code.toUpperCase(),
      department: newSubject.department,
      credits: Number(newSubject.credits) || 3,
      type: newSubject.type,
    };
    setSubjects([item, ...subjects]);
    setNewSubject({ name: '', code: '', department: 'Science & Mathematics', credits: '4', type: 'Core' });
    setModalType(null);
    triggerToast(`Course "${item.name}" added to curriculum!`);
  };

  const exportCurriculumCSV = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Subject Code,Course Name,Department,Credits,Type\n' +
      subjects.map((s) => `"${s.code}","${s.name}","${s.department}",${s.credits},"${s.type}"`).join('\n');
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
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Academic Management</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Department governance, classes, sections, course structures, and faculty allocations
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PillButton variant="outline" size="sm" icon={<FileSpreadsheet className="w-4 h-4" />} onClick={exportCurriculumCSV}>
            Export Curriculum
          </PillButton>
          <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setModalType('DEPT')}>
            Add Department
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Departments</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{departments.length}</h3>
              <span className="text-[11px] font-semibold text-emerald-600 mt-0.5 inline-block">Active Faculties</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <Building2 className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Classes & Sections</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{classes.length}</h3>
              <span className="text-[11px] font-semibold text-blue-600 mt-0.5 inline-block">Running Cohorts</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600">
              <Layers className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active Subjects</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{subjects.length}</h3>
              <span className="text-[11px] font-semibold text-indigo-600 mt-0.5 inline-block">Course Modules</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600">
              <BookOpen className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Academic Year</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">2026-27</h3>
              <span className="text-[11px] font-semibold text-amber-600 mt-0.5 inline-block">Term II in Session</span>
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
          onClick={() => setActiveTab('DEPARTMENTS')}
          className={`pb-3 px-4 text-xs font-black transition-all border-b-2 ${
            activeTab === 'DEPARTMENTS'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Departments & Heads ({departments.length})
        </button>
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

      {/* Tab 1: Departments */}
      {activeTab === 'DEPARTMENTS' && (
        <ElevatedCard title="Academic Departments" subtitle="Organized academic faculties and leadership">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50">
                  <th className="py-3 px-4 rounded-l-xl">Dept Code</th>
                  <th className="py-3 px-4">Department Name</th>
                  <th className="py-3 px-4">Head of Department (HOD)</th>
                  <th className="py-3 px-4 text-center">Faculty Count</th>
                  <th className="py-3 px-4 text-right rounded-r-xl">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                {departments.map((dept) => (
                  <tr key={dept.id || dept.code} className="hover:bg-slate-50/80 transition-all">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">{dept.code || dept.id}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{dept.name}</td>
                    <td className="py-3.5 px-4 text-slate-600">{dept.head || 'Dr. Anita Sen'}</td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-block px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px]">
                        {dept.facultyCount || 6} Faculty
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Badge variant="green">Active</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ElevatedCard>
      )}

      {/* Tab 2: Classes & Sections */}
      {activeTab === 'CLASSES' && (
        <ElevatedCard title="Classroom & Section Cohorts" subtitle="Roster of class sections, teacher allocation, and capacities">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50">
                  <th className="py-3 px-4 rounded-l-xl">Class / Grade</th>
                  <th className="py-3 px-4">Section</th>
                  <th className="py-3 px-4">Classroom</th>
                  <th className="py-3 px-4">Class Teacher</th>
                  <th className="py-3 px-4 text-center">Enrollment</th>
                  <th className="py-3 px-4 text-right rounded-r-xl">Capacity Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                {classes.map((cls) => (
                  <tr key={cls.id} className="hover:bg-slate-50/80 transition-all">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{cls.grade}</td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-700">Section {cls.section}</td>
                    <td className="py-3.5 px-4 text-slate-600">{cls.room}</td>
                    <td className="py-3.5 px-4 text-slate-700">{cls.classTeacher}</td>
                    <td className="py-3.5 px-4 text-center font-bold text-slate-900">
                      {cls.enrolled} / {cls.capacity}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Badge variant={cls.enrolled >= cls.capacity ? 'amber' : 'green'}>
                        {cls.enrolled >= cls.capacity ? 'Full' : 'Available'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ElevatedCard>
      )}

      {/* Tab 3: Subjects */}
      {activeTab === 'SUBJECTS' && (
        <ElevatedCard title="Instructional Course Catalog" subtitle="Master list of approved academic modules and credit weighting">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50">
                  <th className="py-3 px-4 rounded-l-xl">Course Code</th>
                  <th className="py-3 px-4">Subject Name</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4 text-center">Credit Hours</th>
                  <th className="py-3 px-4 text-right rounded-r-xl">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                {subjects.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/80 transition-all">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">{sub.code}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{sub.name}</td>
                    <td className="py-3.5 px-4 text-slate-600">{sub.department}</td>
                    <td className="py-3.5 px-4 text-center font-bold text-slate-800">{sub.credits} Credits</td>
                    <td className="py-3.5 px-4 text-right">
                      <Badge variant={sub.type === 'Core' ? 'green' : 'blue'}>{sub.type}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ElevatedCard>
      )}

      {/* Modal: Add Department */}
      {modalType === 'DEPT' && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Add Academic Department</h3>
              <button onClick={() => setModalType(null)} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddDept} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Department Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Biological & Life Sciences"
                  value={newDept.name}
                  onChange={(e) => setNewDept({ ...newDept, name: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Department Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. BIO-SCI"
                  value={newDept.code}
                  onChange={(e) => setNewDept({ ...newDept, code: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Head of Department (HOD)</label>
                <input
                  type="text"
                  placeholder="e.g. Dr. Ramesh Chander"
                  value={newDept.head}
                  onChange={(e) => setNewDept({ ...newDept, head: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setModalType(null)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm">
                  Save Department
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Class */}
      {modalType === 'CLASS' && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Add Class / Cohort Section</h3>
              <button onClick={() => setModalType(null)} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddClass} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Class / Grade</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Grade 12"
                  value={newClass.grade}
                  onChange={(e) => setNewClass({ ...newClass, grade: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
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
                <PillButton type="submit" variant="green" size="sm">
                  Create Section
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
              <h3 className="text-base font-black text-slate-900">Add Curriculum Course / Subject</h3>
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
                  placeholder="e.g. Environmental Biotechnology"
                  value={newSubject.name}
                  onChange={(e) => setNewSubject({ ...newSubject, name: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Course Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. BIO-201"
                  value={newSubject.code}
                  onChange={(e) => setNewSubject({ ...newSubject, code: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Department</label>
                <select
                  value={newSubject.department}
                  onChange={(e) => setNewSubject({ ...newSubject, department: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                >
                  {departments.map((d) => (
                    <option key={d.id || d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Credit Weight</label>
                  <input
                    type="number"
                    min="1"
                    max="6"
                    value={newSubject.credits}
                    onChange={(e) => setNewSubject({ ...newSubject, credits: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Curriculum Type</label>
                  <select
                    value={newSubject.type}
                    onChange={(e) => setNewSubject({ ...newSubject, type: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Core">Core</option>
                    <option value="Elective">Elective</option>
                    <option value="Lab / Practical">Lab / Practical</option>
                  </select>
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setModalType(null)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm">
                  Save Course
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
