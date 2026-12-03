import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Plus,
  Mail,
  GraduationCap,
  Trash2,
  X,
  Building2,
  Loader2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';

export const DepartmentListPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(user?.role || '');

  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', hodName: '', email: '' });
  const [error, setError] = useState('');

  const fetchDepartments = async () => {
    setLoading(true);
    try {
      const res = await API.get('/academics/departments');
      setDepartments(res.data?.data || res.data?.departments || []);
    } catch (err) {
      console.error('Failed to fetch departments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDepartments();
  }, []);

  const handleAddDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.code.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      await API.post('/academics/departments', form);
      setForm({ name: '', code: '', hodName: '', email: '' });
      setShowModal(false);
      fetchDepartments();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to add department.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDepartment = async (id: string) => {
    if (!window.confirm('Delete this academic department?')) return;
    try {
      await API.delete(`/academics/departments/${id}`);
      fetchDepartments();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete department.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Academic Departments</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Faculty divisions, Heads of Department (HODs), student enrollment distribution
          </p>
        </div>

        {isAdmin && (
          <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setShowModal(true)}>
            Add Department
          </PillButton>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
          {error}
        </div>
      )}

      {/* Department Cards Grid */}
      {loading ? (
        <div className="py-16 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" /> Loading departments from database...
        </div>
      ) : departments.length === 0 ? (
        <ElevatedCard hoverable={false} className="py-16 text-center space-y-3">
          <Building2 className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No Academic Departments Configured</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {isAdmin ? "Click 'Add Department' to register institutional departments in the database." : 'Departments will appear here once configured by administration.'}
          </p>
        </ElevatedCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {departments.map((dept) => (
            <ElevatedCard key={dept._id || dept.id} hoverable className="flex flex-col justify-between relative group">
              <div>
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-blue-600 text-white font-extrabold flex items-center justify-center text-xs shadow-sm">
                    {dept.code}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="green" size="sm">{dept.coursesCount || 0} Courses</Badge>
                    {isAdmin && (
                      <button
                        onClick={() => handleDeleteDepartment(dept._id || dept.id)}
                        className="p-1 text-slate-300 hover:text-rose-600 transition-colors"
                        title="Delete Department"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="text-base font-black text-slate-900">{dept.name}</h3>

                <div className="mt-3 flex items-center gap-2 text-xs text-slate-600">
                  <GraduationCap className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>HOD: <strong className="text-slate-800">{dept.hodName || dept.head || 'To be appointed'}</strong></span>
                </div>
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                  <Mail className="w-4 h-4 text-blue-500 shrink-0" />
                  <span className="truncate">{dept.email || `${dept.code?.toLowerCase()}@institution.edu`}</span>
                </div>
              </div>

              <div className="pt-4 mt-6 border-t border-slate-100 grid grid-cols-2 gap-2 text-center text-xs">
                <div className="p-2 rounded-xl bg-slate-50">
                  <p className="text-slate-400 font-semibold text-[10px] uppercase">Faculty</p>
                  <p className="text-sm font-extrabold text-slate-800 mt-0.5">{dept.facultyCount || 0} Members</p>
                </div>
                <div className="p-2 rounded-xl bg-slate-50">
                  <p className="text-slate-400 font-semibold text-[10px] uppercase">Institution Students</p>
                  <p className="text-sm font-extrabold text-slate-800 mt-0.5">{dept.studentCount || 0} Enrolled</p>
                </div>
              </div>
            </ElevatedCard>
          ))}
        </div>
      )}

      {/* Add Department Modal */}
      {showModal && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Add Academic Department</h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddDepartment} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Department Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Department of Computer Science"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Department Code *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CSE"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Head of Department (HOD)</label>
                <input
                  type="text"
                  placeholder="e.g. Dr. Faculty Head"
                  value={form.hodName}
                  onChange={(e) => setForm({ ...form, hodName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Department Email</label>
                <input
                  type="email"
                  placeholder="dept@institution.edu"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowModal(false)}>Cancel</PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Department'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
