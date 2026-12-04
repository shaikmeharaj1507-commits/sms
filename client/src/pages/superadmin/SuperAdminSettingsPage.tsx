import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Save, ShieldCheck, CheckCircle2, AlertCircle, Loader2, IndianRupee, Mail, Phone } from 'lucide-react';
import API from '../../services/api';

export const SuperAdminSettingsPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [form, setForm] = useState({
    platformName: 'Edu Sync AI',
    platformTagline: 'Multi-Tenant School & College OS',
    supportEmail: 'support@edusync.ai',
    supportPhone: '',
    defaultCurrencySymbol: '₹',
    requirePaymentBeforeActivation: true,
    defaultGraceDays: 7,
    billingTermsNote: 'Schools must maintain an active Monthly or Yearly SaaS subscription for uninterrupted portal access.',
  });

  useEffect(() => {
    API.get('/super-admin/platform-settings')
      .then((res) => {
        if (res.data?.data) {
          setForm({
            platformName: res.data.data.platformName || 'Edu Sync AI',
            platformTagline: res.data.data.platformTagline || '',
            supportEmail: res.data.data.supportEmail || '',
            supportPhone: res.data.data.supportPhone || '',
            defaultCurrencySymbol: res.data.data.defaultCurrencySymbol || '₹',
            requirePaymentBeforeActivation: Boolean(res.data.data.requirePaymentBeforeActivation),
            defaultGraceDays: res.data.data.defaultGraceDays ?? 7,
            billingTermsNote: res.data.data.billingTermsNote || '',
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await API.put('/super-admin/platform-settings', form);
      setToast({ type: 'success', msg: res.data?.message || 'Platform settings updated.' });
      setTimeout(() => setToast(null), 3500);
    } catch (err: any) {
      setToast({ type: 'error', msg: err.response?.data?.message || 'Failed to save platform settings.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center space-y-2">
        <Loader2 className="w-7 h-7 animate-spin text-emerald-600 mx-auto" />
        <p className="text-xs font-bold text-slate-500">Loading platform governance settings...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl pb-8">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl text-xs font-bold shadow-2xl border ${
            toast.type === 'success' ? 'bg-slate-900 text-white border-emerald-500/50' : 'bg-rose-900 text-white border-rose-500/60'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertCircle className="w-4 h-4 text-rose-300" />}
          <span>{toast.msg}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900">Super Admin Platform Settings</h1>
            <p className="text-xs font-semibold text-slate-500 mt-1">
              SaaS-wide billing rules, support contact &amp; activation policies (individual school logos &amp; addresses are managed strictly by each school&apos;s Admin)
            </p>
          </div>
          <PillButton type="submit" variant="green" size="sm" icon={<Save className="w-4 h-4" />} disabled={saving}>
            {saving ? 'Saving...' : 'Save Platform Settings'}
          </PillButton>
        </div>

        <ElevatedCard title="Platform Identity & Support" subtitle="Shown on platform notices & SaaS onboarding">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs mt-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Platform Name</label>
              <div className="relative">
                <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={form.platformName}
                  onChange={(e) => setForm({ ...form, platformName: e.target.value })}
                  className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Tagline</label>
              <input
                type="text"
                value={form.platformTagline}
                onChange={(e) => setForm({ ...form, platformTagline: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Platform Support Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={form.supportEmail}
                  onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                  className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Support Helpdesk Phone</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={form.supportPhone}
                  onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
                  className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200"
                />
              </div>
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard title="Subscription & Access Governance Policy" subtitle="Default SaaS payment rules across tenant schools">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs mt-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Default Billing Currency</label>
              <div className="relative">
                <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={form.defaultCurrencySymbol}
                  onChange={(e) => setForm({ ...form, defaultCurrencySymbol: e.target.value })}
                  className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Grace Period (Days)</label>
              <input
                type="number"
                min={0}
                value={form.defaultGraceDays}
                onChange={(e) => setForm({ ...form, defaultGraceDays: Number(e.target.value) })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div className="md:col-span-2">
              <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.requirePaymentBeforeActivation}
                  onChange={(e) => setForm({ ...form, requirePaymentBeforeActivation: e.target.checked })}
                />
                Require Super Admin subscription payment verification before newly self-registered schools gain access
              </label>
            </div>
            <div className="md:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Billing &amp; Subscription Terms Note</label>
              <textarea
                rows={3}
                value={form.billingTermsNote}
                onChange={(e) => setForm({ ...form, billingTermsNote: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
              />
            </div>
          </div>
        </ElevatedCard>
      </form>
    </div>
  );
};
