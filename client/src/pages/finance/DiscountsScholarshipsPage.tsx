import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  Award,
  Plus,
  UserCheck,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import API from '../../services/api';
import { fetchStudentDirectory, lookupStudentByRoll, type LookupStudent } from '../../utils/studentLookup';

export const DiscountsScholarshipsPage: React.FC = () => {
  const [scholarships, setScholarships] = useState<any[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [students, setStudents] = useState<LookupStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showGrantModal, setShowGrantModal] = useState(false);
  const [selectedScheme, setSelectedScheme] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);

  const currentAcademicYear = `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;
  const [createForm, setCreateForm] = useState({
    name: '',
    code: '',
    type: 'PERCENTAGE',
    value: 20,
    eligibilityCriteria: '',
    academicYear: currentAcademicYear,
  });

  const [grantForm, setGrantForm] = useState({
    studentName: '',
    studentRoll: '',
    gradeClass: '',
    approvedBy: 'Scholarship Council',
  });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchScholarships = async () => {
    setLoading(true);
    try {
      const [schRes, clsRes] = await Promise.allSettled([
        API.get('/finance/scholarships'),
        API.get('/academics/classes'),
      ]);
      if (schRes.status === 'fulfilled') {
        setScholarships(schRes.value.data?.data || []);
      } else {
        showToast('Failed to fetch scholarships', 'error');
      }
      if (clsRes.status === 'fulfilled') {
        const list = clsRes.value.data?.classes || clsRes.value.data?.data || [];
        setClasses(
          Array.from(
            new Set(list.map((c: any) => String(c.name || c.gradeClass || '').trim()).filter(Boolean))
          )
        );
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch scholarships', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScholarships();
    void fetchStudentDirectory().then(setStudents);
  }, []);

  const handleGrantRollChange = async (val: string) => {
    setGrantForm((prev) => ({ ...prev, studentRoll: val }));
    const matched = await lookupStudentByRoll(val, students);
    if (matched) {
      setGrantForm((prev) => ({
        ...prev,
        studentRoll: val,
        studentName: matched.name || prev.studentName,
        gradeClass: matched.gradeClass || prev.gradeClass,
      }));
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.name.trim()) {
      showToast('Scholarship scheme name is required.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await API.post('/finance/scholarships', createForm);
      showToast(res.data?.message || 'Scholarship scheme established!');
      setShowCreateModal(false);
      setCreateForm({
        name: '',
        code: '',
        type: 'PERCENTAGE',
        value: 20,
        eligibilityCriteria: '',
        academicYear: currentAcademicYear,
      });
      fetchScholarships();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to establish scheme.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenGrantModal = (scheme: any) => {
    setSelectedScheme(scheme);
    setShowGrantModal(true);
  };

  const handleGrantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedScheme || !grantForm.studentName.trim() || !grantForm.studentRoll.trim()) {
      showToast('Student name and roll number are required.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await API.post('/finance/scholarships/grant', {
        scholarshipId: selectedScheme._id,
        ...grantForm,
      });
      showToast(res.data?.message || 'Scholarship awarded to student!');
      setShowGrantModal(false);
      setGrantForm({
        studentName: '',
        studentRoll: '',
        gradeClass: '',
        approvedBy: 'Scholarship Council',
      });
      fetchScholarships();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to award scholarship.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl shadow-xl text-xs font-bold text-white transition-all transform duration-300 ${
            notification.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{notification.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center font-bold">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Scholarships Management</h1>
            <p className="text-xs text-slate-500 font-semibold mt-0.5">
              Merit awards, sports & academic scholarship schemes, and automated student fee ledger adjustments (INR ₹)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchScholarships}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowCreateModal(true)}
          >
            Create Scholarship
          </PillButton>
        </div>
      </div>

      {/* Schemes Grid */}
      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading scholarships...</div>
      ) : scholarships.length === 0 ? (
        <div className="py-12 text-center space-y-2 text-slate-500 bg-white rounded-3xl border border-slate-100 p-8">
          <Award className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-xs font-bold text-slate-800">No scholarship schemes established.</p>
          <p className="text-xs text-slate-400">Click &quot;Create Scholarship&quot; to configure a student scholarship scheme.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {scholarships.map((sch) => (
            <ElevatedCard key={sch._id} hoverable className="p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md">
                    {sch.code}
                  </span>
                  <Badge variant="green" size="sm">
                    {sch.type === 'PERCENTAGE' ? `${sch.value}% Scholarship` : `₹${sch.value} Fixed Grant`}
                  </Badge>
                </div>

                <div>
                  <h3 className="text-base font-black text-slate-900 leading-snug">{sch.name}</h3>
                  <p className="text-xs text-slate-500 mt-1 font-medium">{sch.eligibilityCriteria}</p>
                </div>

                {sch.recipients && sch.recipients.length > 0 && (
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                      Active Recipients ({sch.recipients.length}):
                    </span>
                    {sch.recipients.slice(0, 3).map((r: any, idx: number) => (
                      <div key={idx} className="flex justify-between text-[11px] font-semibold text-slate-700">
                        <span>{r.studentName} ({r.gradeClass})</span>
                        <span className="font-mono text-slate-400">Roll: {r.studentRoll}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">{sch.academicYear}</span>
                <PillButton
                  variant="green"
                  size="sm"
                  icon={<UserCheck className="w-3.5 h-3.5" />}
                  onClick={() => handleOpenGrantModal(sch)}
                >
                  Grant to Student
                </PillButton>
              </div>
            </ElevatedCard>
          ))}
        </div>
      )}

      {/* Establish Scheme Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-teal-100 text-teal-800 flex items-center justify-center font-bold">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Create Scholarship Scheme</h3>
                  <p className="text-xs text-slate-500">Define scholarship eligibility criteria and grant values (INR)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Scholarship Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Science Olympiad Merit Scholarship"
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Scholarship Type</label>
                  <select
                    value={createForm.type}
                    onChange={(e) => setCreateForm({ ...createForm, type: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED_AMOUNT">Fixed Amount (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Scholarship Value *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={createForm.value}
                    onChange={(e) => setCreateForm({ ...createForm, value: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Eligibility Criteria</label>
                <textarea
                  rows={2}
                  value={createForm.eligibilityCriteria}
                  onChange={(e) => setCreateForm({ ...createForm, eligibilityCriteria: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submitting}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {submitting ? 'Saving...' : 'Establish Scheme'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Grant Modal */}
      {showGrantModal && selectedScheme && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">Award Scholarship</h3>
                <p className="text-xs text-slate-500">{selectedScheme.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowGrantModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleGrantSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Roll Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter roll number (auto-fills student)"
                    value={grantForm.studentRoll}
                    onChange={(e) => void handleGrantRollChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Recipient student"
                    value={grantForm.studentName}
                    onChange={(e) => setGrantForm({ ...grantForm, studentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Class / Grade</label>
                <input
                  type="text"
                  list="scholarship-classes"
                  placeholder="Enter or select class"
                  value={grantForm.gradeClass}
                  onChange={(e) => setGrantForm({ ...grantForm, gradeClass: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
                />
                <datalist id="scholarship-classes">
                  {classes.map((g) => (
                    <option key={g} value={g} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Approving Authority</label>
                <input
                  type="text"
                  value={grantForm.approvedBy}
                  onChange={(e) => setGrantForm({ ...grantForm, approvedBy: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowGrantModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submitting}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {submitting ? 'Awarding...' : 'Award & Update Ledger'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default DiscountsScholarshipsPage;
