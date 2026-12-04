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
  IndianRupee,
  Percent,
  Globe,
  User,
  Award,
  Loader2,
  AlertCircle
} from 'lucide-react';
import API from '../../services/api';

interface SettingsState {
  institutionName: string;
  institutionCode: string;
  affiliation: string;
  principalName: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  website: string;
  academicYear: string;
  currencySymbol: string;
  attendanceThreshold: number;
  autoGenerateStudentId: boolean;
  enableEmailNotifications: boolean;
  allowOnlineFeePayments: boolean;
}

export const InstitutionSettingsPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const defaultAcademicYear = `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;
  const [settings, setSettings] = useState<SettingsState>({
    institutionName: '',
    institutionCode: '',
    affiliation: '',
    principalName: '',
    contactEmail: '',
    contactPhone: '',
    address: '',
    website: '',
    academicYear: defaultAcademicYear,
    currencySymbol: '₹',
    attendanceThreshold: 75,
    autoGenerateStudentId: true,
    enableEmailNotifications: true,
    allowOnlineFeePayments: true,
  });

  const mapServerData = (d: any): SettingsState => ({
    institutionName: d.institutionName || '',
    institutionCode: d.institutionCode || '',
    affiliation: d.affiliation || '',
    principalName: d.principalName || '',
    contactEmail: d.contactEmail || '',
    contactPhone: d.contactPhone || '',
    address: d.address || '',
    website: d.website || '',
    academicYear: d.academicYear || defaultAcademicYear,
    currencySymbol: d.currencySymbol || '₹',
    attendanceThreshold: d.attendanceThreshold ?? 75,
    autoGenerateStudentId: d.autoGenerateStudentId !== undefined ? Boolean(d.autoGenerateStudentId) : true,
    enableEmailNotifications: d.enableEmailNotifications !== undefined ? Boolean(d.enableEmailNotifications) : true,
    allowOnlineFeePayments: d.allowOnlineFeePayments !== undefined ? Boolean(d.allowOnlineFeePayments) : true,
  });

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  useEffect(() => {
    const fetchSettings = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await API.get('/admin/settings');
        if (res.data?.data) {
          setSettings(mapServerData(res.data.data));
        }
      } catch (err: any) {
        console.error('Error fetching settings:', err);
        setErrorMsg(err.response?.data?.message || 'Unable to load saved institution settings.');
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await API.put('/admin/settings', settings);
      if (res.data.success) {
        if (res.data.data) {
          const saved = mapServerData(res.data.data);
          setSettings(saved);
          window.dispatchEvent(new CustomEvent('eduos_institution_settings_updated', { detail: saved }));
        }
        triggerToast(res.data.message || 'Institutional configuration saved successfully!');
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to save institution settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center space-y-3">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin mx-auto" />
        <p className="text-xs font-bold text-slate-500">Loading saved institutional configuration...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl pb-8">
      {/* Toast Alert */}
      {toastMsg && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 bg-slate-900 text-white text-xs font-bold rounded-2xl shadow-2xl border border-emerald-500/50">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      <form onSubmit={handleSave}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Institution Settings</h1>
            <p className="text-xs font-semibold text-slate-500 mt-1">
              Configure institutional branding, academic sessions, attendance thresholds, and INR billing policies
            </p>
          </div>

          <PillButton type="submit" variant="green" size="sm" icon={<Save className="w-4 h-4" />} disabled={saving}>
            {saving ? 'Saving...' : 'Save Institutional Settings'}
          </PillButton>
        </div>

        {errorMsg && (
          <div className="mb-5 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Saved Profile Summary Preview */}
        <ElevatedCard hoverable={false} className="mb-6 p-5 bg-emerald-50/50 border border-emerald-200/70">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-black text-slate-900">{settings.institutionName || 'Institution Name Not Configured'}</h2>
                <p className="text-[11px] font-semibold text-slate-600">
                  Code: <span className="font-mono">{settings.institutionCode || '-'}</span> • Session: {settings.academicYear} • Currency: {settings.currencySymbol} (INR)
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-white text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" /> Synced with Database
            </span>
          </div>
        </ElevatedCard>

        <div className="space-y-6">
          {/* Card 1: Identity & Campus Profile */}
          <ElevatedCard
            title="Institutional Identity & Campus Profile"
            subtitle="Official institutional naming, codes, principal particulars, and contact details"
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
                <label className="block font-bold text-slate-700 mb-1">Principal / Head Name</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={settings.principalName}
                    onChange={(e) => setSettings({ ...settings, principalName: e.target.value })}
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Affiliation / Accreditation Board</label>
                <div className="relative">
                  <Award className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={settings.affiliation}
                    onChange={(e) => setSettings({ ...settings, affiliation: e.target.value })}
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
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
                <label className="block font-bold text-slate-700 mb-1">Official Website</label>
                <div className="relative">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={settings.website}
                    onChange={(e) => setSettings({ ...settings, website: e.target.value })}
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
            subtitle="Session governance, threshold minimums, and INR billing currency formats"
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
                <label className="block font-bold text-slate-700 mb-1">Billing Currency Symbol (INR)</label>
                <div className="relative">
                  <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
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
                    Automatically assign institutional sequence IDs (e.g. STU-1001) on new enrollment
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
                    Dispatch instant portal alerts when notices, attendance records, or fee invoices are issued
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
                  <p className="font-bold text-slate-900">Online Fee Gateway (UPI / Card in INR)</p>
                  <p className="text-slate-500 text-[11px] mt-0.5">
                    Enable parents and students to settle outstanding INR dues directly inside their portals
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
