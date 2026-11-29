import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import {
  Save,
  CheckCircle2,
  Building2,
  Mail,
  Phone,
  MapPin,
  Calendar,
  DollarSign,
  Percent
} from 'lucide-react';
import API from '../../services/api';

export const InstitutionSettingsPage: React.FC = () => {
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [settings, setSettings] = useState({
    institutionName: 'Apex International Academy & Senior Secondary College',
    institutionCode: 'APEX-01',
    contactEmail: 'admin@apexacademy.edu',
    contactPhone: '+91 11 2789 4400',
    address: 'Sector 14, Institutional Area, Knowledge Park, New Delhi 110001',
    academicYear: '2026-2027',
    currencySymbol: '₹',
    attendanceThreshold: 75,
    autoGenerateStudentId: true,
    enableEmailNotifications: true,
    allowOnlineFeePayments: true,
  });

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await API.get('/admin/settings');
        if (res.data?.data) {
          setSettings((prev) => ({ ...prev, ...res.data.data }));
        }
      } catch (err) {
        console.error('Error fetching settings:', err);
      }
    };
    fetchSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await API.put('/admin/settings', settings);
      if (res.data.success) {
        triggerToast(res.data.message || 'Institutional configuration saved successfully!');
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Toast Alert */}
      {toastMsg && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 bg-slate-900 text-white text-xs font-bold rounded-2xl shadow-2xl border border-emerald-500/50">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <form onSubmit={handleSave}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Institution Settings</h1>
            <p className="text-xs font-semibold text-slate-500 mt-1">
              Configure institutional branding, academic sessions, attendance thresholds, and system policies
            </p>
          </div>

          <PillButton type="submit" variant="green" size="sm" icon={<Save className="w-4 h-4" />} disabled={saving}>
            {saving ? 'Saving...' : 'Save Institutional Settings'}
          </PillButton>
        </div>

        <div className="space-y-6">
          {/* Card 1: Identity & Campus Profile */}
          <ElevatedCard
            title="Institutional Identity & Campus Profile"
            subtitle="Official institutional naming, codes, and contact particulars"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs mt-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Institution Legal Name</label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={settings.institutionName}
                    onChange={(e) => setSettings({ ...settings, institutionName: e.target.value })}
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Institution Identifier Code</label>
                <input
                  type="text"
                  required
                  value={settings.institutionCode}
                  onChange={(e) => setSettings({ ...settings, institutionCode: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Official Administrative Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={settings.contactEmail}
                    onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Campus Helpdesk Phone</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="tel"
                    required
                    value={settings.contactPhone}
                    onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })}
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Registered Campus Address</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <textarea
                    rows={2}
                    required
                    value={settings.address}
                    onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>
          </ElevatedCard>

          {/* Card 2: Academic & Financial Policies */}
          <ElevatedCard
            title="Academic & Operational Policies"
            subtitle="Session governance, threshold minimums, and fee currency formats"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs mt-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Current Academic Session</label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={settings.academicYear}
                    onChange={(e) => setSettings({ ...settings, academicYear: e.target.value })}
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Billing Currency Symbol</label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={settings.currencySymbol}
                    onChange={(e) => setSettings({ ...settings, currencySymbol: e.target.value })}
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Attendance Threshold (%)</label>
                <div className="relative">
                  <Percent className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="number"
                    min="50"
                    max="100"
                    required
                    value={settings.attendanceThreshold}
                    onChange={(e) => setSettings({ ...settings, attendanceThreshold: Number(e.target.value) })}
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>
          </ElevatedCard>

          {/* Card 3: Automation & Security Features */}
          <ElevatedCard
            title="System Automation & Portal Permissions"
            subtitle="Granular switches for automated workflows across student & parent apps"
          >
            <div className="space-y-3 text-xs mt-2">
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <p className="font-bold text-slate-900">Auto-Generate Student Admission Numbers</p>
                  <p className="text-slate-500 text-[11px] mt-0.5">
                    Automatically assign institutional sequence IDs (e.g. STU-2026-001) on new enrollment
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoGenerateStudentId}
                  onChange={(e) => setSettings({ ...settings, autoGenerateStudentId: e.target.checked })}
                  className="w-4 h-4 text-emerald-600 rounded cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <p className="font-bold text-slate-900">Automated Parent Notifications</p>
                  <p className="text-slate-500 text-[11px] mt-0.5">
                    Dispatch instant email & portal alerts when notices, attendance defalcations, or fee invoices are issued
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.enableEmailNotifications}
                  onChange={(e) => setSettings({ ...settings, enableEmailNotifications: e.target.checked })}
                  className="w-4 h-4 text-emerald-600 rounded cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <p className="font-bold text-slate-900">Online Fee Gateway (Payment Gateway)</p>
                  <p className="text-slate-500 text-[11px] mt-0.5">
                    Enable parents and students to settle outstanding dues directly inside their portals via card/UPI
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.allowOnlineFeePayments}
                  onChange={(e) => setSettings({ ...settings, allowOnlineFeePayments: e.target.checked })}
                  className="w-4 h-4 text-emerald-600 rounded cursor-pointer"
                />
              </div>
            </div>
          </ElevatedCard>
        </div>
      </form>
    </div>
  );
};
