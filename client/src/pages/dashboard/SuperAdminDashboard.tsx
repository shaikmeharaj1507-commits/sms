import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  Building2,
  ShieldAlert,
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
  Package,
  CreditCard,
  IndianRupee,
  Eye,
  Lock,
} from 'lucide-react';
import API from '../../services/api';
import { compressLogoFileToDataUrl } from '../../utils/imageUpload';

interface PlanRow {
  _id: string;
  name: string;
  code: string;
  tagline: string;
  monthlyPrice: number;
  yearlyPrice: number;
  currencySymbol: string;
  includedStudents: number;
  includedStaff: number;
  extraPerStudentMonthly: number;
  features: string[];
  badgeText?: string;
  isPopular?: boolean;
  isActive?: boolean;
  sortOrder?: number;
}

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
  planId?: string;
  planCode?: string;
  planName?: string;
  billingCycle?: 'MONTHLY' | 'YEARLY' | 'TRIAL' | 'CUSTOM';
  subscriptionStatus?: string;
  amountPaid?: number;
  paymentReference?: string;
  subscriptionEndDate?: string;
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
  const [activeTab, setActiveTab] = useState<'institutions' | 'packages'>('institutions');
  const [institutions, setInstitutions] = useState<InstitutionRow[]>([]);
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [studentCount, setStudentCount] = useState<number>(0);
  const [teacherCount, setTeacherCount] = useState<number>(0);
  const [criticalAlertsCount, setCriticalAlertsCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Create Institution modal & Read-Only Inspector modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingInst, setEditingInst] = useState<InstitutionRow | null>(null);
  const [inspectInst, setInspectInst] = useState<InstitutionRow | null>(null);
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
    planCode: 'GROWTH',
    billingCycle: 'YEARLY' as 'MONTHLY' | 'YEARLY',
    amountPaid: '',
    paymentReference: '',
    adminName: '',
    adminEmail: '',
    adminPassword: '',
    adminPhone: '',
  });

  // Manage Institution Admins modal
  const [adminModalInst, setAdminModalInst] = useState<InstitutionRow | null>(null);
  const [adminForm, setAdminForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [submittingAdmin, setSubmittingAdmin] = useState(false);

  // Record Subscription Payment modal
  const [payModalInst, setPayModalInst] = useState<InstitutionRow | null>(null);
  const [payForm, setPayForm] = useState({
    planId: '',
    billingCycle: 'MONTHLY' as 'MONTHLY' | 'YEARLY',
    amountPaid: '',
    paymentReference: '',
    activateAccess: true,
  });
  const [submittingPay, setSubmittingPay] = useState(false);

  // Create / Edit SaaS Package modal
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanRow | null>(null);
  const [submittingPlan, setSubmittingPlan] = useState(false);
  const [planForm, setPlanForm] = useState({
    name: '',
    code: '',
    tagline: '',
    monthlyPrice: '2999',
    yearlyPrice: '28790',
    currencySymbol: '₹',
    includedStudents: '300',
    includedStaff: '40',
    extraPerStudentMonthly: '10',
    featuresText: '',
    badgeText: '',
    isPopular: false,
    isActive: true,
    sortOrder: '1',
  });

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchPlatformData = async () => {
    setLoading(true);
    try {
      const [instRes, plansRes, noticesRes] = await Promise.allSettled([
        API.get('/institutions'),
        API.get('/plans'),
        API.get('/platform-notices', { params: { direction: 'SCHOOL_TO_SUPER_ADMIN' } }),
      ]);

      if (instRes.status === 'fulfilled') {
        const list: InstitutionRow[] = instRes.value.data.institutions || [];
        setInstitutions(list);
        const totalStu = list.reduce((s, i) => s + (i.studentCount || 0), 0);
        const totalTch = list.reduce((s, i) => s + (i.teacherCount || 0), 0);
        setStudentCount(totalStu);
        setTeacherCount(totalTch);
      }
      if (plansRes.status === 'fulfilled') {
        setPlans(plansRes.value.data?.plans || []);
      }
      if (noticesRes.status === 'fulfilled') {
        const openNotices = (noticesRes.value.data?.notices || []).filter((n: any) => n.status === 'OPEN');
        setCriticalAlertsCount(openNotices.length);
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
    const defaultPlan = plans.find((p) => p.isPopular) || plans[0];
    setInstForm({
      name: '',
      code: '',
      type: 'SCHOOL',
      email: '',
      phone: '',
      address: '',
      affiliation: '',
      logo: '',
      planCode: defaultPlan?.code || 'GROWTH',
      billingCycle: 'YEARLY',
      amountPaid: defaultPlan ? String(defaultPlan.yearlyPrice) : '',
      paymentReference: '',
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
        const res = await API.post('/institutions', {
          ...instForm,
          amountPaid: instForm.amountPaid ? Number(instForm.amountPaid) : undefined,
        });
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

  const openPayModal = (inst: InstitutionRow) => {
    const matchedPlan =
      plans.find((p) => p._id === inst.planId || p.code === inst.planCode) || plans.find((p) => p.isPopular) || plans[0];
    const cycle: 'MONTHLY' | 'YEARLY' = inst.billingCycle === 'YEARLY' ? 'YEARLY' : 'MONTHLY';
    const expectedAmt = matchedPlan
      ? cycle === 'YEARLY'
        ? matchedPlan.yearlyPrice
        : matchedPlan.monthlyPrice
      : inst.amountPaid || 0;
    setPayModalInst(inst);
    setPayForm({
      planId: matchedPlan?._id || '',
      billingCycle: cycle,
      amountPaid: String(expectedAmt),
      paymentReference: inst.paymentReference || '',
      activateAccess: true,
    });
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalInst) return;
    setSubmittingPay(true);
    try {
      const res = await API.patch(`/institutions/${payModalInst._id}/subscription`, {
        planId: payForm.planId || undefined,
        billingCycle: payForm.billingCycle,
        amountPaid: Number(payForm.amountPaid) || 0,
        paymentReference: payForm.paymentReference,
        activateAccess: payForm.activateAccess,
      });
      showToast(res.data?.message || 'Subscription payment verified & institution activated!');
      setPayModalInst(null);
      await fetchPlatformData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to record payment.', 'error');
    } finally {
      setSubmittingPay(false);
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
      setAdminModalInst(list.find((i) => i._id === adminModalInst._id) || null);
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

  // SaaS Plan Modal helpers
  const openCreatePlanModal = () => {
    setEditingPlan(null);
    setPlanForm({
      name: '',
      code: '',
      tagline: '',
      monthlyPrice: '4999',
      yearlyPrice: '47990',
      currencySymbol: '₹',
      includedStudents: '500',
      includedStaff: '60',
      extraPerStudentMonthly: '10',
      featuresText: 'All 9 Role Portals\nCustom School Logo Receipts\nCloud Isolation & Support',
      badgeText: '',
      isPopular: false,
      isActive: true,
      sortOrder: String(plans.length + 1),
    });
    setShowPlanModal(true);
  };

  const openEditPlanModal = (plan: PlanRow) => {
    setEditingPlan(plan);
    setPlanForm({
      name: plan.name,
      code: plan.code,
      tagline: plan.tagline || '',
      monthlyPrice: String(plan.monthlyPrice),
      yearlyPrice: String(plan.yearlyPrice),
      currencySymbol: plan.currencySymbol || '₹',
      includedStudents: String(plan.includedStudents),
      includedStaff: String(plan.includedStaff),
      extraPerStudentMonthly: String(plan.extraPerStudentMonthly),
      featuresText: (plan.features || []).join('\n'),
      badgeText: plan.badgeText || '',
      isPopular: Boolean(plan.isPopular),
      isActive: plan.isActive !== false,
      sortOrder: String(plan.sortOrder ?? 1),
    });
    setShowPlanModal(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingPlan(true);
    try {
      const payload = {
        name: planForm.name.trim(),
        code: planForm.code.trim().toUpperCase(),
        tagline: planForm.tagline.trim(),
        monthlyPrice: Number(planForm.monthlyPrice) || 0,
        yearlyPrice: Number(planForm.yearlyPrice) || 0,
        currencySymbol: planForm.currencySymbol.trim() || '₹',
        includedStudents: Number(planForm.includedStudents) || 300,
        includedStaff: Number(planForm.includedStaff) || 40,
        extraPerStudentMonthly: Number(planForm.extraPerStudentMonthly) || 0,
        features: planForm.featuresText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        badgeText: planForm.badgeText.trim(),
        isPopular: planForm.isPopular,
        isActive: planForm.isActive,
        sortOrder: Number(planForm.sortOrder) || 0,
      };

      if (editingPlan) {
        const res = await API.put(`/plans/${editingPlan._id}`, payload);
        showToast(res.data?.message || 'Package updated live on landing page!');
      } else {
        const res = await API.post('/plans', payload);
        showToast(res.data?.message || 'Package created live!');
      }
      setShowPlanModal(false);
      await fetchPlatformData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to save package.', 'error');
    } finally {
      setSubmittingPlan(false);
    }
  };

  const activeCount = institutions.filter((i) => i.isActive !== false).length;
  const totalSubscriptionRevenue = institutions.reduce((sum, i) => sum + (Number(i.amountPaid) || 0), 0);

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
            Control Monthly &amp; Yearly packages, verify institution payments, and manage tenant school access
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-slate-100 p-1 rounded-full border border-slate-200">
            <button
              type="button"
              onClick={() => setActiveTab('institutions')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                activeTab === 'institutions' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Schools ({institutions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('packages')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                activeTab === 'packages' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Monthly / Yearly Packages ({plans.length})
            </button>
          </div>

          {activeTab === 'institutions' ? (
            <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={openCreateModal}>
              Onboard New School
            </PillButton>
          ) : (
            <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={openCreatePlanModal}>
              Add Package Tier
            </PillButton>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Active Institutions"
          value={loading ? '...' : `${activeCount} / ${institutions.length}`}
          icon={<Building2 className="w-6 h-6" />}
          colorScheme="blue"
        />
        <StatCard
          title="Subscription Revenue"
          value={loading ? '...' : `₹${totalSubscriptionRevenue.toLocaleString('en-IN')}`}
          icon={<IndianRupee className="w-6 h-6" />}
          colorScheme="green"
        />
        <StatCard
          title="Students / Faculty"
          value={loading ? '...' : `${studentCount} / ${teacherCount}`}
          icon={<GraduationCap className="w-6 h-6" />}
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

      {activeTab === 'institutions' ? (
        <ElevatedCard
          title="Tenant Institutions, Packages & Payment Access"
          subtitle="Schools pay for Monthly or Yearly SaaS packages; Super Admin verifies payment and activates or suspends tenant access"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold">
                  <th className="py-3 pr-3">School</th>
                  <th className="py-3 px-2">Code</th>
                  <th className="py-3 px-2">Package &amp; Payment</th>
                  <th className="py-3 px-2">Admins</th>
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
                              <p className="text-[11px] text-slate-500 truncate">
                                {inst.studentCount ?? 0} students • {inst.teacherCount ?? 0} faculty
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-2">
                          <span className="font-mono font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-800">
                            {inst.code}
                          </span>
                        </td>
                        <td className="py-3.5 px-2">
                          <div className="space-y-0.5">
                            <p className="font-bold text-slate-900">
                              {inst.planName || inst.planCode || 'Custom'}{' '}
                              <span className="text-[10px] font-semibold text-blue-700">
                                ({inst.billingCycle || 'MONTHLY'})
                              </span>
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Paid: ₹{Number(inst.amountPaid || 0).toLocaleString('en-IN')} •{' '}
                              <span
                                className={
                                  inst.subscriptionStatus === 'PENDING_PAYMENT'
                                    ? 'text-amber-700 font-extrabold'
                                    : 'text-emerald-700 font-bold'
                                }
                              >
                                {inst.subscriptionStatus || (isActive ? 'ACTIVE' : 'PENDING')}
                              </span>
                            </p>
                          </div>
                        </td>
                        <td className="py-3.5 px-2">
                          {inst.admins && inst.admins.length > 0 ? (
                            <p className="text-[11px] text-slate-700 truncate max-w-[160px]">{inst.admins[0].email}</p>
                          ) : (
                            <span className="text-[11px] text-amber-600 font-semibold">No Admin</span>
                          )}
                        </td>
                        <td className="py-3.5 px-2">
                          <Badge variant={isActive ? 'green' : 'amber'}>{isActive ? 'Active' : 'Suspended'}</Badge>
                        </td>
                        <td className="py-3.5 pl-2 text-right">
                          <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openPayModal(inst)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-[11px] cursor-pointer"
                            >
                              <CreditCard className="w-3.5 h-3.5" /> Pay/Plan
                            </button>
                            <button
                              type="button"
                              onClick={() => setInspectInst(inst)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" /> View
                            </button>
                            <button
                              type="button"
                              onClick={() => setAdminModalInst(inst)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px] cursor-pointer"
                            >
                              <UserPlus className="w-3.5 h-3.5" /> Admins
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleAccess(inst)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold text-[11px] cursor-pointer ${
                                isActive
                                  ? 'bg-rose-50 hover:bg-rose-100 text-rose-700'
                                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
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
                      {loading ? 'Loading registered institutions...' : 'No institutions registered yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ElevatedCard>
      ) : (
        <ElevatedCard
          title="SaaS Subscription Packages (Monthly & Yearly)"
          subtitle="Editing any package price automatically updates the public Landing Page & real-time calculator instantaneously"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-2">
            {plans.map((plan) => (
              <div
                key={plan._id}
                className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 ${
                  plan.isPopular ? 'border-emerald-400 bg-emerald-50/40' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-base font-black text-slate-900">{plan.name}</p>
                      <p className="font-mono text-[10px] font-bold text-slate-500">{plan.code}</p>
                    </div>
                    <Badge variant={plan.isActive !== false ? 'green' : 'amber'}>
                      {plan.isActive !== false ? 'Live' : 'Hidden'}
                    </Badge>
                  </div>
                  <p className="text-slate-600">{plan.tagline}</p>

                  <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-white border border-slate-200/80">
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold uppercase">Monthly</p>
                      <p className="text-base font-black text-slate-900">
                        {plan.currencySymbol}
                        {plan.monthlyPrice.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-emerald-700 font-bold uppercase">Yearly</p>
                      <p className="text-base font-black text-emerald-700">
                        {plan.currencySymbol}
                        {plan.yearlyPrice.toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>

                  <p className="text-[11px] font-semibold text-slate-600">
                    Includes {plan.includedStudents} students • +{plan.currencySymbol}
                    {plan.extraPerStudentMonthly}/extra student
                  </p>
                </div>

                <PillButton
                  variant="outline"
                  size="sm"
                  className="w-full"
                  icon={<Edit3 className="w-3.5 h-3.5" />}
                  onClick={() => openEditPlanModal(plan)}
                >
                  Edit Package Pricing
                </PillButton>
              </div>
            ))}
          </div>
        </ElevatedCard>
      )}

      {/* Record Subscription Payment Modal */}
      {payModalInst && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h2 className="text-base font-black text-slate-900">Subscription Payment &amp; Access</h2>
                <p className="text-xs text-slate-500">
                  {payModalInst.name} ({payModalInst.code})
                </p>
              </div>
              <button type="button" onClick={() => setPayModalInst(null)} className="p-2 rounded-full hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Package Tier</label>
                <select
                  value={payForm.planId}
                  onChange={(e) => {
                    const chosen = plans.find((p) => p._id === e.target.value);
                    const amt = chosen
                      ? payForm.billingCycle === 'YEARLY'
                        ? chosen.yearlyPrice
                        : chosen.monthlyPrice
                      : Number(payForm.amountPaid);
                    setPayForm({ ...payForm, planId: e.target.value, amountPaid: String(amt) });
                  }}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  {plans.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.currencySymbol}
                      {p.monthlyPrice}/mo • {p.currencySymbol}
                      {p.yearlyPrice}/yr)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Billing Cycle</label>
                <select
                  value={payForm.billingCycle}
                  onChange={(e) => {
                    const nextCycle = e.target.value as 'MONTHLY' | 'YEARLY';
                    const chosen = plans.find((p) => p._id === payForm.planId);
                    const amt = chosen
                      ? nextCycle === 'YEARLY'
                        ? chosen.yearlyPrice
                        : chosen.monthlyPrice
                      : Number(payForm.amountPaid);
                    setPayForm({ ...payForm, billingCycle: nextCycle, amountPaid: String(amt) });
                  }}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="MONTHLY">Monthly Access (30 Days)</option>
                  <option value="YEARLY">Yearly Access (365 Days)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Amount Paid (₹)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={payForm.amountPaid}
                    onChange={(e) => setPayForm({ ...payForm, amountPaid: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payment / UTR Ref</label>
                  <input
                    type="text"
                    placeholder="UTR / Txn ID"
                    value={payForm.paymentReference}
                    onChange={(e) => setPayForm({ ...payForm, paymentReference: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={payForm.activateAccess}
                  onChange={(e) => setPayForm({ ...payForm, activateAccess: e.target.checked })}
                />
                Activate Institution &amp; Grant Full Portal Access Now
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayModalInst(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600"
                >
                  Cancel
                </button>
                <PillButton type="submit" variant="green" size="sm" disabled={submittingPay}>
                  {submittingPay ? 'Recording...' : 'Verify Payment & Activate'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Package Modal */}
      {showPlanModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 my-8 border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Package className="w-4 h-4 text-emerald-600" />
                  {editingPlan ? `Edit Package — ${editingPlan.name}` : 'Create Monthly / Yearly Package'}
                </h2>
                <p className="text-xs text-slate-500">Changes publish immediately to the public Landing Page &amp; Calculator</p>
              </div>
              <button type="button" onClick={() => setShowPlanModal(false)} className="p-2 rounded-full hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePlan} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Package Name *</label>
                  <input
                    type="text"
                    required
                    value={planForm.name}
                    onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Unique Code *</label>
                  <input
                    type="text"
                    required
                    value={planForm.code}
                    onChange={(e) => setPlanForm({ ...planForm, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Tagline</label>
                <input
                  type="text"
                  value={planForm.tagline}
                  onChange={(e) => setPlanForm({ ...planForm, tagline: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Monthly Price *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={planForm.monthlyPrice}
                    onChange={(e) => setPlanForm({ ...planForm, monthlyPrice: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Yearly Price *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={planForm.yearlyPrice}
                    onChange={(e) => setPlanForm({ ...planForm, yearlyPrice: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-emerald-300 font-bold text-emerald-800"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Currency</label>
                  <input
                    type="text"
                    value={planForm.currencySymbol}
                    onChange={(e) => setPlanForm({ ...planForm, currencySymbol: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Included Students</label>
                  <input
                    type="number"
                    min={1}
                    value={planForm.includedStudents}
                    onChange={(e) => setPlanForm({ ...planForm, includedStudents: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Extra / Student / Mo</label>
                  <input
                    type="number"
                    min={0}
                    value={planForm.extraPerStudentMonthly}
                    onChange={(e) => setPlanForm({ ...planForm, extraPerStudentMonthly: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Badge Label</label>
                  <input
                    type="text"
                    placeholder="Most Popular"
                    value={planForm.badgeText}
                    onChange={(e) => setPlanForm({ ...planForm, badgeText: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Included Features (one per line)</label>
                <textarea
                  rows={3}
                  value={planForm.featuresText}
                  onChange={(e) => setPlanForm({ ...planForm, featuresText: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={planForm.isPopular}
                    onChange={(e) => setPlanForm({ ...planForm, isPopular: e.target.checked })}
                  />
                  Highlight as Popular
                </label>
                <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={planForm.isActive}
                    onChange={(e) => setPlanForm({ ...planForm, isActive: e.target.checked })}
                  />
                  Visible on Landing Page
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPlanModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600"
                >
                  Cancel
                </button>
                <PillButton type="submit" variant="green" size="sm" disabled={submittingPlan}>
                  {submittingPlan ? 'Publishing...' : 'Save & Publish Live'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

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
                    : 'Create an isolated tenant school with Monthly/Yearly package and dedicated Admin.'}
                </p>
              </div>
              <button type="button" onClick={() => setShowCreateModal(false)} className="p-2 rounded-full hover:bg-slate-100 text-slate-500">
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

              {!editingInst && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200/70">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Subscription Plan</label>
                    <select
                      value={instForm.planCode}
                      onChange={(e) => {
                        const chosen = plans.find((p) => p.code === e.target.value);
                        const amt = chosen
                          ? instForm.billingCycle === 'YEARLY'
                            ? chosen.yearlyPrice
                            : chosen.monthlyPrice
                          : '';
                        setInstForm({ ...instForm, planCode: e.target.value, amountPaid: String(amt) });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-blue-200 bg-white"
                    >
                      {plans.map((p) => (
                        <option key={p._id} value={p.code}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Billing Cycle</label>
                    <select
                      value={instForm.billingCycle}
                      onChange={(e) => {
                        const cycle = e.target.value as 'MONTHLY' | 'YEARLY';
                        const chosen = plans.find((p) => p.code === instForm.planCode);
                        const amt = chosen ? (cycle === 'YEARLY' ? chosen.yearlyPrice : chosen.monthlyPrice) : '';
                        setInstForm({ ...instForm, billingCycle: cycle, amountPaid: String(amt) });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-blue-200 bg-white"
                    >
                      <option value="MONTHLY">Monthly</option>
                      <option value="YEARLY">Yearly</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Amount Paid (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={instForm.amountPaid}
                      onChange={(e) => setInstForm({ ...instForm, amountPaid: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-blue-200 bg-white"
                    />
                  </div>
                </div>
              )}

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
                    placeholder="e.g. CBSE Affiliated"
                    value={instForm.affiliation}
                    onChange={(e) => setInstForm({ ...instForm, affiliation: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Official School Logo (Receipts &amp; Portals)</label>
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
                    <span>Primary School Admin Account (Optional)</span>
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
              <button type="button" onClick={() => setAdminModalInst(null)} className="p-2 rounded-full hover:bg-slate-100 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto mb-5">
              {adminModalInst.admins && adminModalInst.admins.length > 0 ? (
                adminModalInst.admins.map((adm) => (
                  <div key={adm._id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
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

      {/* Read-Only School Details Inspector Modal */}
      {inspectInst && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                {inspectInst.branding?.logo || inspectInst.logo ? (
                  <img
                    src={inspectInst.branding?.logo || inspectInst.logo}
                    alt={inspectInst.name}
                    className="w-11 h-11 rounded-xl object-contain border border-slate-200 p-1"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 font-black flex items-center justify-center">
                    {inspectInst.name?.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <h2 className="text-base font-black text-slate-900">{inspectInst.name}</h2>
                  <p className="text-[11px] font-mono text-slate-500">
                    Code: {inspectInst.code} • {inspectInst.type}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setInspectInst(null)} className="p-2 rounded-full hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] font-semibold text-slate-600 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>Read-only inspection: school logo, address &amp; contact info can only be modified by that school&apos;s Institution Admin.</span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Official Email</p>
                <p className="font-bold text-slate-800">{inspectInst.email || 'Not set'}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Contact Phone</p>
                <p className="font-bold text-slate-800">{inspectInst.phone || 'Not set'}</p>
              </div>
              <div className="col-span-2">
                <p className="text-[10px] font-bold uppercase text-slate-400">Campus Address</p>
                <p className="font-semibold text-slate-800">{inspectInst.address || 'Not configured'}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Affiliation / Board</p>
                <p className="font-semibold text-slate-800">{inspectInst.affiliation || 'Not specified'}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Package &amp; Billing</p>
                <p className="font-bold text-emerald-700">
                  {inspectInst.planName || inspectInst.planCode || 'Custom'} ({inspectInst.billingCycle || 'MONTHLY'})
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <PillButton variant="outline" size="sm" onClick={() => setInspectInst(null)}>
                Close
              </PillButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
