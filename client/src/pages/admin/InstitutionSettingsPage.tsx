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
  AlertCircle,
  Upload,
  Trash2,
  FileText,
} from 'lucide-react';
import API from '../../services/api';
import { compressLogoFileToDataUrl } from '../../utils/imageUpload';
import { useAuth } from '../../context/AuthContext';
import { getGradeRangeMeta } from '../../utils/gradeConfig';

interface SettingsState {
  institutionName: string;
  institutionCode: string;
  hostelName: string;
  enableHostelVisitors: boolean;
  hostelVisitorRules: string;
  gradeRange: string;
  logo: string;
  affiliation: string;
  establishedYear: string;
  about: string;
  principalName: string;
  principalEmail: string;
  principalPhone: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  website: string;
  academicYear: string;
  currencySymbol: string;
  attendanceThreshold: number;
  autoGenerateStudentId: boolean;
  enableEmailNotifications: boolean;
  allowOnlineFeePayments: boolean;
  receiptFooterNote: string;
  signatureLabel: string;
}

export const InstitutionSettingsPage: React.FC = () => {
  const { institution, updateInstitutionBranding } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const defaultAcademicYear = `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;
  const [settings, setSettings] = useState<SettingsState>({
    institutionName: '',
    institutionCode: '',
    hostelName: '',
    enableHostelVisitors: false,
    hostelVisitorRules: 'Visitors must register a valid identity document, follow visiting hours, and leave the premises before curfew.',
    gradeRange: institution?.gradeRange || '1-10',
    logo: '',
    affiliation: '',
    establishedYear: '',
    about: '',
    principalName: '',
    principalEmail: '',
    principalPhone: '',
    contactEmail: '',
    contactPhone: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    website: '',
    academicYear: defaultAcademicYear,
    currencySymbol: '₹',
    attendanceThreshold: 75,
    autoGenerateStudentId: true,
    enableEmailNotifications: true,
    allowOnlineFeePayments: true,
    receiptFooterNote: 'This is a computer-generated institutional receipt valid for all statutory & academic audits.',
    signatureLabel: 'Authorized Signatory / Accounts Office',
  });

  const mapServerData = (d: any): SettingsState => ({
    institutionName: d.institutionName || '',
    institutionCode: d.institutionCode || '',
    hostelName: d.hostelName || '',
    enableHostelVisitors: Boolean(d.enableHostelVisitors),
    hostelVisitorRules: d.hostelVisitorRules || 'Visitors must register a valid identity document, follow visiting hours, and leave the premises before curfew.',
    gradeRange: d.gradeRange || institution?.gradeRange || '1-10',
    logo: d.logo || '',
    affiliation: d.affiliation || '',
    establishedYear: d.establishedYear || '',
    about: d.about || '',
    principalName: d.principalName || '',
    principalEmail: d.principalEmail || '',
    principalPhone: d.principalPhone || '',
    contactEmail: d.contactEmail || '',
    contactPhone: d.contactPhone || '',
    address: d.address || '',
    city: d.city || '',
    state: d.state || '',
    pincode: d.pincode || '',
    website: d.website || '',
    academicYear: d.academicYear || defaultAcademicYear,
    currencySymbol: d.currencySymbol || '₹',
    attendanceThreshold: d.attendanceThreshold ?? 75,
    autoGenerateStudentId: d.autoGenerateStudentId !== undefined ? Boolean(d.autoGenerateStudentId) : true,
    enableEmailNotifications: d.enableEmailNotifications !== undefined ? Boolean(d.enableEmailNotifications) : true,
    allowOnlineFeePayments: d.allowOnlineFeePayments !== undefined ? Boolean(d.allowOnlineFeePayments) : true,
    receiptFooterNote:
      d.receiptFooterNote || 'This is a computer-generated institutional receipt valid for all statutory & academic audits.',
    signatureLabel: d.signatureLabel || 'Authorized Signatory / Accounts Office',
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
          if (res.data.branding) {
            updateInstitutionBranding(res.data.branding);
          }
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

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const dataUrl = await compressLogoFileToDataUrl(file);
      const response = await API.put('/admin/settings', { logo: dataUrl });
      setSettings((prev) => ({ ...prev, logo: response.data?.data?.logo || dataUrl }));
      if (response.data?.branding) updateInstitutionBranding(response.data.branding);
      window.dispatchEvent(new CustomEvent('eduos_institution_settings_updated', { detail: { logo: response.data?.data?.logo || dataUrl } }));
      triggerToast('School logo uploaded and saved.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to load logo image.');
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
              {settings.logo ? (
                <img
                  src={settings.logo}
                  alt={settings.institutionName || 'School Logo'}
                  className="w-12 h-12 rounded-2xl object-contain bg-white border border-emerald-200 p-1 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
              )}
              <div>
                <h2 className="text-sm font-black text-slate-900">{settings.institutionName || 'Institution Name Not Configured'}</h2>
                <p className="text-[11px] font-semibold text-slate-600">
                  Code: <span className="font-mono">{settings.institutionCode || '-'}</span> • Session: {settings.academicYear} • Currency: {settings.currencySymbol}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-white text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" /> Synced with Database
            </span>
          </div>
        </ElevatedCard>

        <div className="space-y-6">
          {/* Card 0: Official School Logo & Receipt Header Preview */}
          <ElevatedCard
            title="Official School Logo & Receipt Branding"
            subtitle="This logo and your institutional particulars appear automatically on generated Fee Receipts and Certificates"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center mt-2 text-xs">
              <div className="flex items-center gap-4">
                {settings.logo ? (
                  <img
                    src={settings.logo}
                    alt="Institution Logo Preview"
                    className="w-20 h-20 rounded-2xl object-contain bg-white border border-slate-200 p-1.5 shadow-xs shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-slate-400 shrink-0">
                    <Building2 className="w-7 h-7" />
                  </div>
                )}
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      {settings.logo ? 'Replace School Logo' : 'Upload School Logo'}
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleLogoUpload} />
                    </label>
                    {settings.logo && (
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, logo: '' })}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    PNG or JPG logo. Automatically optimized for crisp PDF fee receipts & certificates.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  <FileText className="w-3.5 h-3.5 text-emerald-600" /> Live Receipt Header Preview
                </div>
                <div className="flex items-center gap-3 pt-1">
                  {settings.logo && (
                    <img src={settings.logo} alt="Receipt Logo" className="w-10 h-10 object-contain rounded-lg bg-white border border-slate-200 p-0.5 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="font-black text-slate-900 text-sm truncate">{settings.institutionName || 'Your School Name'}</p>
                    {settings.affiliation && (
                      <p className="text-[10px] font-bold text-emerald-700 truncate">{settings.affiliation}</p>
                    )}
                    <p className="text-[10px] text-slate-500 truncate">
                      {[settings.address, settings.contactPhone, settings.contactEmail].filter(Boolean).join(' • ') ||
                        'Address, phone & email will appear here'}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Receipt Signatory Label</label>
                <input
                  type="text"
                  value={settings.signatureLabel}
                  onChange={(e) => setSettings({ ...settings, signatureLabel: e.target.value })}
                  placeholder="Authorized Signatory / Accounts Office"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Receipt Statutory Footer Note</label>
                <input
                  type="text"
                  value={settings.receiptFooterNote}
                  onChange={(e) => setSettings({ ...settings, receiptFooterNote: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </ElevatedCard>
          {/* Card 1: Identity, Address & Principal Details */}
          <ElevatedCard
            title="School Identity, Address &amp; Principal Details"
            subtitle="Complete school profile, postal address, and Principal contact particulars"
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">School Code</label>
                  <input
                    type="text"
                    required
                    value={settings.institutionCode}
                    onChange={(e) => setSettings({ ...settings, institutionCode: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Grade Scope (Locked)</label>
                  <input
                    type="text"
                    disabled
                    value={getGradeRangeMeta(settings.gradeRange).shortLabel}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-600 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Affiliation / Accreditation Board</label>
                <div className="relative">
                  <Award className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="e.g. CBSE / ICSE / State Board"
                    value={settings.affiliation}
                    onChange={(e) => setSettings({ ...settings, affiliation: e.target.value })}
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Established Year</label>
                <input
                  type="text"
                  placeholder="e.g. 2005"
                  value={settings.establishedYear}
                  onChange={(e) => setSettings({ ...settings, establishedYear: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Principal Full Name *</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="e.g. Dr. Meenakshi Rao"
                    value={settings.principalName}
                    onChange={(e) => setSettings({ ...settings, principalName: e.target.value })}
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Principal Email</label>
                  <input
                    type="email"
                    placeholder="principal@school.edu"
                    value={settings.principalEmail}
                    onChange={(e) => setSettings({ ...settings, principalEmail: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Principal Phone</label>
                  <input
                    type="tel"
                    placeholder="+91 98765 00001"
                    value={settings.principalPhone}
                    onChange={(e) => setSettings({ ...settings, principalPhone: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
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
                <label className="block font-bold text-slate-700 mb-1">Hostel / Residence Name</label>
                <input type="text" value={settings.hostelName} onChange={(e) => setSettings({ ...settings, hostelName: e.target.value })} placeholder="e.g. Greenfield Student Residence" className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500" />
              </div>

              <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <label className="flex items-center gap-3 text-sm font-bold text-slate-800">
                  <input type="checkbox" checked={settings.enableHostelVisitors} onChange={(e) => setSettings({ ...settings, enableHostelVisitors: e.target.checked })} className="h-4 w-4 rounded text-emerald-600 focus:ring-emerald-500" />
                  Enable hostel visitor management
                </label>
                <p className="text-[11px] text-slate-500">When disabled, the visitor desk is hidden from wardens and visitor actions are blocked.</p>
                {settings.enableHostelVisitors && <textarea rows={3} value={settings.hostelVisitorRules} onChange={(e) => setSettings({ ...settings, hostelVisitorRules: e.target.value })} placeholder="Visitor registration and visiting-hour rules" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:outline-none focus:border-emerald-500" />}
              </div>

              <div className="md:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Registered Campus Street Address *</label>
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

              <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    placeholder="City"
                    value={settings.city}
                    onChange={(e) => setSettings({ ...settings, city: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">State</label>
                  <input
                    type="text"
                    placeholder="State"
                    value={settings.state}
                    onChange={(e) => setSettings({ ...settings, state: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PIN Code</label>
                  <input
                    type="text"
                    placeholder="PIN Code"
                    value={settings.pincode}
                    onChange={(e) => setSettings({ ...settings, pincode: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">School Overview / Vision Information</label>
                <textarea
                  rows={2}
                  placeholder="Brief school overview, motto, or statutory notes..."
                  value={settings.about}
                  onChange={(e) => setSettings({ ...settings, about: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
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
