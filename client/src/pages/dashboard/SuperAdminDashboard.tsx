import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  Building2,
  ShieldAlert,
  Users,
  GraduationCap,
  Sparkles,
  Plus,
  Power,
  UserPlus,
  Edit3,
  CheckCircle2,
  AlertCircle,
  X,
  Upload,
  ShieldCheck,
} from 'lucide-react';
import API from '../../services/api';
import { compressLogoFileToDataUrl } from '../../utils/imageUpload';

interface InstitutionRow {
  _id: string;
  name: string;
  code: string;
  type: 'SCHOOL' | 'COLLEGE';
  address?: string;
  phone?: string;
  email?: string;
  affiliation?: string;
  logo?: string;
  isActive: boolean;
  suspendedReason?: string;
  studentCount?: number;
  teacherCount?: number;
  userCount?: number;
  admins?: Array<{
    _id: string;
    name: string;
    email: string;
    phone?: string;
    isActive: boolean;
  }>;
  branding?: {
    logo?: string;
    academicYear?: string;
    currencySymbol?: string;
  };
}

export const SuperAdminDashboard: React.FC = () => {
  const [institutions, setInstitutions] = useState<InstitutionRow[]>([]);
  const [studentCount, setStudentCount] = useState<number>(0);
  const [teacherCount, setTeacherCount] = useState<number>(0);
  const [criticalAlertsCount, setCriticalAlertsCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Create / Edit Institution modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingInst, setEditingInst] = useState<InstitutionRow | null>(null);
  const [submittingInst, setSubmittingInst] = useState(false);
  const [instForm, setInstForm] = useState({
    name: '',
    code: '',
    type: 'SCHOOL' as 'SCHOOL' | 'COLLEGE',
    email: '',
    phone: '',
    address: '',
    affiliation: '',
    logo: '',
    adminName: '',
    adminEmail: '',
    adminPassword: '',
    adminPhone: '',
  });

  // Manage Institution Admins modal
  const [adminModalInst, setAdminModalInst] = useState<InstitutionRow | null>(null);
  const [adminForm, setAdminForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [submittingAdmin, setSubmittingAdmin] = useState(false);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchPlatformData = async () => {
    setLoading(true);
    try {
      const [instRes, stuRes, tchRes, dashRes] = await Promise.allSettled([
        API.get('/institutions'),
        API.get('/students'),
        API.get('/teachers'),
        API.get('/admin/dashboard'),
      ]);

      if (instRes.status === 'fulfilled') {
        const list: InstitutionRow[] = instRes.value.data.institutions || [];
        setInstitutions(list);
        const totalStu = list.reduce((s, i) => s + (i.studentCount || 0), 0);
        const totalTch = list.reduce((s, i) => s + (i.teacherCount || 0), 0);
        if (totalStu > 0 || list.length > 0) setStudentCount(totalStu);
        if (totalTch > 0 || list.length > 0) setTeacherCount(totalTch);
      }
      if (stuRes.status === 'fulfilled' && stuRes.value.data?.count !== undefined) {
        setStudentCount(stuRes.value.data.count || stuRes.value.data.students?.length || 0);
      }
      if (tchRes.status === 'fulfilled' && tchRes.value.data?.count !== undefined) {
        setTeacherCount(tchRes.value.data.count || tchRes.value.data.teachers?.length || 0);
      }
      if (dashRes.status === 'fulfilled' && dashRes.value.data?.data?.stats) {
        const stats = dashRes.value.data.data.stats;
        setCriticalAlertsCount(stats.criticalAlertsCount ?? stats.activeComplaints ?? 0);
      }
    } catch (err) {
      console.error('Error loading platform data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlatformData();
  }, []);

  const openCreateModal = () => {
    setEditingInst(null);
    setInstForm({
      name: '',
      code: '',
      type: 'SCHOOL',
      email: '',
      phone: '',
      address: '',
      affiliation: '',
      logo: '',
      adminName: '',
      adminEmail: '',
      adminPassword: '',
      adminPhone: '',
    });
    setShowCreateModal(true);
  };

  const openEditModal = (inst: InstitutionRow) => {
    setEditingInst(inst);
    setInstForm({
      name: inst.name || '',
      code: inst.code || '',
      type: inst.type || 'SCHOOL',
      email: inst.email || '',
      phone: inst.phone || '',
      address: inst.address || '',
      affiliation: inst.affiliation || '',
      logo: inst.branding?.logo || inst.logo || '',
      adminName: '',
      adminEmail: '',
      adminPassword: '',
      adminPhone: '',
    });
    setShowCreateModal(true);
  };

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressLogoFileToDataUrl(file);
      setInstForm((prev) => ({ ...prev, logo: dataUrl }));
    } catch (err: any) {
      showToast(err.message || 'Could not process logo image.', 'error');
    }
  };

  const handleSaveInstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingInst(true);
    try {
      if (editingInst) {
        const res = await API.put(`/institutions/${editingInst._id}`, {
          name: instForm.name,
          code: instForm.code,
          type: instForm.type,
          email: instForm.email,
          phone: instForm.phone,
          address: instForm.address,
          affiliation: instForm.affiliation,
          logo: instForm.logo,
        });
        showToast(res.data?.message || 'Institution updated successfully.');
      } else {
        const res = await API.post('/institutions', instForm);
        showToast(res.data?.message || 'New institution onboarded successfully.');
      }
      setShowCreateModal(false);
      await fetchPlatformData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to save institution.', 'error');
    } finally {
      setSubmittingInst(false);
    }
  };

  const handleToggleAccess = async (inst: InstitutionRow) => {
    const targetActive = inst.isActive === false;
    try {
      const res = await API.patch(`/institutions/${inst._id}/status`, {
        isActive: targetActive,
        suspendedReason: targetActive ? '' : 'Institution access temporarily suspended by Platform Super Admin.',
      });
      showToast(res.data?.message || `${inst.name} access updated.`);
      await fetchPlatformData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update institution access.', 'error');
    }
  };

  const handleCreateAdminForSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminModalInst) return;
    setSubmittingAdmin(true);
    try {
      const res = await API.post(`/institutions/${adminModalInst._id}/admins`, adminForm);
      showToast(res.data?.message || 'Institution Admin created!');
      setAdminForm({ name: '', email: '', password: '', phone: '' });
      const refreshed = await API.get('/institutions');
      const list: InstitutionRow[] = refreshed.data?.institutions || [];
      setInstitutions(list);
      const updatedTarget = list.find((i) => i._id === adminModalInst._id) || null;
      setAdminModalInst(updatedTarget);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to add Institution Admin.', 'error');
    } finally {
      setSubmittingAdmin(false);
    }
  };

  const handleToggleAdminStatus = async (instId: string, adminId: string, currentActive: boolean) => {
    try {
      const res = await API.patch(`/institutions/${instId}/admins/${adminId}/status`, {
        isActive: !currentActive,
      });
      showToast(res.data?.message || 'Admin access updated.');
      const refreshed = await API.get('/institutions');
      const list: InstitutionRow[] = refreshed.data?.institutions || [];
      setInstitutions(list);
      setAdminModalInst(list.find((i) => i._id === instId) || null);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update admin status.', 'error');
    }
  };

  const activeCount = institutions.filter((i) => i.isActive !== false).length;

  return (
    <div className="space-y-8 pb-8">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl text-xs font-bold shadow-2xl border ${
            toast.type === 'success'
              ? 'bg-slate-900 text-white border-emerald-500/50'
              : 'bg-rose-900 text-white border-rose-500/60'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Super Admin Platform Control</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              <Sparkles className="w-3 h-3 text-emerald-600" /> Multi-Tenant SaaS
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Onboard institutions, assign dedicated school admins, grant/suspend tenant access, and monitor platform health
          </p>
        </div>

        <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={openCreateModal}>
          Onboard New School
        </PillButton>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Active Institutions"
          value={loading ? '...' : `${activeCount} / ${institutions.length}`}
          icon={<Building2 className="w-6 h-6" />}
          colorScheme="blue"
        />
        <StatCard
          title="Total Platform Students"
          value={loading ? '...' : String(studentCount)}
          icon={<GraduationCap className="w-6 h-6" />}
          colorScheme="green"
        />
        <StatCard
          title="Total Platform Faculty"
          value={loading ? '...' : String(teacherCount)}
          icon={<Users className="w-6 h-6" />}
          colorScheme="indigo"
        />
        <StatCard
          title="Open Alerts"
          value={loading ? '...' : `${criticalAlertsCount} Active`}
          icon={<ShieldAlert className="w-6 h-6" />}
          badgeText={criticalAlertsCount > 0 ? 'Action Needed' : 'Healthy'}
          colorScheme="amber"
        />
      </div>

      <ElevatedCard
        title="Tenant Institutions & Access Control"
        subtitle="Each school operates in strict isolation with its own admins, students, branding, and receipt logo"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold">
                <th className="py-3 pr-3">School</th>
                <th className="py-3 px-2">Code</th>
                <th className="py-3 px-2">Admins</th>
                <th className="py-3 px-2">Users / Students</th>
                <th className="py-3 px-2">Access</th>
                <th className="py-3 pl-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {institutions.length > 0 ? (
                institutions.map((inst) => {
                  const isActive = inst.isActive !== false;
                  const logoSrc = inst.branding?.logo || inst.logo;
                  return (
                    <tr key={inst._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 pr-3">
                        <div className="flex items-center gap-3">
                          {logoSrc ? (
                            <img
                              src={logoSrc}
                              alt={inst.name}
                              className="w-9 h-9 rounded-xl object-contain bg-white border border-slate-200 p-0.5 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 font-black flex items-center justify-center shrink-0">
                              {inst.name?.slice(0, 2).toUpperCase() || 'SC'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">{inst.name}</p>
                            <p className="text-[11px] text-slate-500 truncate">{inst.email || inst.address || inst.type}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-2">
                        <span className="font-mono font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-800">
                          {inst.code}
                        </span>
                      </td>
                      <td className="py-3.5 px-2">
                        {inst.admins && inst.admins.length > 0 ? (
                          <div className="space-y-0.5">
                            {inst.admins.slice(0, 2).map((a) => (
                              <p key={a._id} className="text-[11px] text-slate-700 truncate max-w-[180px]">
                                {a.email}
                              </p>
                            ))}
                            {inst.admins.length > 2 && (
                              <span className="text-[10px] text-slate-400">+{inst.admins.length - 2} more</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-amber-600 font-semibold">No Admin Assigned</span>
                        )}
                      </td>
                      <td className="py-3.5 px-2 text-[11px]">
                        <span className="font-bold text-slate-900">{inst.studentCount ?? 0}</span> students •{' '}
                        <span className="font-semibold text-slate-600">{inst.teacherCount ?? 0}</span> faculty
                      </td>
                      <td className="py-3.5 px-2">
                        <Badge variant={isActive ? 'green' : 'amber'}>{isActive ? 'Active' : 'Suspended'}</Badge>
                      </td>
                      <td className="py-3.5 pl-2 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(inst)}
                            title="Edit school profile & logo"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px]"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setAdminModalInst(inst)}
                            title="Manage Institution Admins"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px]"
                          >
                            <UserPlus className="w-3.5 h-3.5" /> Admins
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleAccess(inst)}
                            title={isActive ? 'Suspend school access' : 'Grant school access'}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold text-[11px] ${
                              isActive
                                ? 'bg-rose-50 hover:bg-rose-100 text-rose-700'
                                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" /> {isActive ? 'Suspend' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    {loading ? 'Loading registered institutions...' : 'No institutions registered yet. Click "Onboard New School" to add School A and School B.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </ElevatedCard>

      {/* Create / Edit Institution Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-6 my-8 border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-5">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  {editingInst ? `Edit ${editingInst.name}` : 'Onboard New School / Institution'}
                </h2>
                <p className="text-xs text-slate-500">
                  {editingInst
                    ? 'Update school identity details and official receipt logo.'
                    : 'Create an isolated tenant school with its own unique School Code and Institution Admin.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveInstitution} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">School / Institution Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sunrise International School"
                    value={instForm.name}
                    onChange={(e) => setInstForm({ ...instForm, name: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Unique School Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SCH-A"
                    value={instForm.code}
                    onChange={(e) => setInstForm({ ...instForm, code: e.target.value.toUpperCase() })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 font-mono uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Institution Type</label>
                  <select
                    value={instForm.type}
                    onChange={(e) => setInstForm({ ...instForm, type: e.target.value as 'SCHOOL' | 'COLLEGE' })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  >
                    <option value="SCHOOL">School</option>
                    <option value="COLLEGE">College</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Official Email</label>
                  <input
                    type="email"
                    placeholder="office@school.edu"
                    value={instForm.email}
                    onChange={(e) => setInstForm({ ...instForm, email: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Phone</label>
                  <input
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={instForm.phone}
                    onChange={(e) => setInstForm({ ...instForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Affiliation / Board</label>
                  <input
                    type="text"
                    placeholder="e.g. CBSE Affiliated • Reg No 12345"
                    value={instForm.affiliation}
                    onChange={(e) => setInstForm({ ...instForm, affiliation: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Official School Logo (Receipts & Portals)</label>
                  <div className="flex items-center gap-2">
                    {instForm.logo && (
                      <img src={instForm.logo} alt="Preview" className="w-9 h-9 rounded-lg object-contain border border-slate-200" />
                    )}
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 cursor-pointer font-bold text-slate-700">
                      <Upload className="w-3.5 h-3.5" /> {instForm.logo ? 'Change Logo' : 'Upload Logo'}
                      <input type="file" accept="image/*" className="hidden" onChange={handleLogoFile} />
                    </label>
                    {instForm.logo && (
                      <button
                        type="button"
                        onClick={() => setInstForm({ ...instForm, logo: '' })}
                        className="text-rose-600 font-bold hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Campus Address (Shown on Fee Receipts)</label>
                <input
                  type="text"
                  placeholder="Full campus street address, city, state"
                  value={instForm.address}
                  onChange={(e) => setInstForm({ ...instForm, address: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {!editingInst && (
                <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/70 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-900 font-bold">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Primary School Admin Account (Optional — can also add later)</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="Admin Full Name"
                      value={instForm.adminName}
                      onChange={(e) => setInstForm({ ...instForm, adminName: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-emerald-200 bg-white focus:outline-none focus:border-emerald-500"
                    />
                    <input
                      type="email"
                      placeholder="Admin Login Email"
                      value={instForm.adminEmail}
                      onChange={(e) => setInstForm({ ...instForm, adminEmail: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-emerald-200 bg-white focus:outline-none focus:border-emerald-500"
                    />
                    <input
                      type="password"
                      placeholder="Admin Password (min 6 chars)"
                      value={instForm.adminPassword}
                      onChange={(e) => setInstForm({ ...instForm, adminPassword: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-emerald-200 bg-white focus:outline-none focus:border-emerald-500"
                    />
                    <input
                      type="tel"
                      placeholder="Admin Phone"
                      value={instForm.adminPhone}
                      onChange={(e) => setInstForm({ ...instForm, adminPhone: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-emerald-200 bg-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <PillButton type="submit" variant="green" size="sm" disabled={submittingInst}>
                  {submittingInst ? 'Saving...' : editingInst ? 'Save Institution Changes' : 'Create Institution'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage School Admins Modal */}
      {adminModalInst && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h2 className="text-base font-black text-slate-900">Admins — {adminModalInst.name}</h2>
                <p className="text-[11px] text-slate-500 font-mono">Code: {adminModalInst.code}</p>
              </div>
              <button
                type="button"
                onClick={() => setAdminModalInst(null)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto mb-5">
              {adminModalInst.admins && adminModalInst.admins.length > 0 ? (
                adminModalInst.admins.map((adm) => (
                  <div
                    key={adm._id}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{adm.name}</p>
                      <p className="text-[11px] text-slate-500">{adm.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleAdminStatus(adminModalInst._id, adm._id, adm.isActive !== false)}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] ${
                        adm.isActive !== false
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-rose-100 hover:text-rose-700'
                          : 'bg-rose-100 text-rose-700 hover:bg-emerald-100 hover:text-emerald-800'
                      }`}
                    >
                      {adm.isActive !== false ? 'Active (Suspend)' : 'Suspended (Activate)'}
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500 text-center py-3">No Institution Admins assigned yet.</p>
              )}
            </div>

            <form onSubmit={handleCreateAdminForSchool} className="space-y-3 text-xs pt-3 border-t border-slate-100">
              <p className="font-bold text-slate-800">Assign New Institution Admin</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="Admin Full Name"
                  value={adminForm.name}
                  onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="email"
                  required
                  placeholder="Admin Email"
                  value={adminForm.email}
                  onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="password"
                  required
                  placeholder="Password (min 6 chars)"
                  value={adminForm.password}
                  onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="tel"
                  placeholder="Phone (optional)"
                  value={adminForm.phone}
                  onChange={(e) => setAdminForm({ ...adminForm, phone: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex justify-end">
                <PillButton type="submit" variant="green" size="sm" disabled={submittingAdmin}>
                  {submittingAdmin ? 'Creating...' : 'Create Institution Admin'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
