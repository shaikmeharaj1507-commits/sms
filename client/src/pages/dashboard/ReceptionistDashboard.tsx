import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  UserCheck,
  UserPlus,
  Clock,
  LogOut,
  ArrowRightCircle,
  Users,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Printer,
  X,
  BadgeCheck,
  FileDown,
  BookOpen,
} from 'lucide-react';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { getAllowedGradesForRange, getGradeRangeMeta } from '../../utils/gradeConfig';
import { exportInstitutionTablePdf, exportInstitutionalCurriculumPdf } from '../../utils/exportUtils';

export const ReceptionistDashboard: React.FC = () => {
  const { institution } = useAuth();
  const gradeMeta = getGradeRangeMeta(institution?.gradeRange);
  const allowedGrades = getAllowedGradesForRange(institution?.gradeRange);

  const [data, setData] = useState<any>({
    stats: {
      checkedInVisitors: 0,
      todayVisitors: 0,
      openInquiries: 0,
      convertedInquiries: 0,
      pendingAdmissionsCount: 0,
    },
    visitors: [],
    inquiries: [],
    gateLogs: [],
  });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [visitorError, setVisitorError] = useState<string | null>(null);
  const [inquiryError, setInquiryError] = useState<string | null>(null);

  const [checkingIn, setCheckingIn] = useState(false);
  const [savingInquiry, setSavingInquiry] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [generatedPass, setGeneratedPass] = useState<any | null>(null);

  const [visitorForm, setVisitorForm] = useState({
    visitorName: '',
    phone: '',
    purpose: 'PARENT_MEETING',
    personToMeetName: '',
    personToMeetRole: 'Principal / Teacher',
    idProofType: 'Aadhaar / Govt ID',
    notes: '',
  });
  const [inquiryForm, setInquiryForm] = useState({
    applicantName: '',
    parentName: '',
    phone: '',
    email: '',
    targetGrade: allowedGrades[0] || 'Grade 1',
    source: 'WALK_IN',
    followUpDate: '',
    counselingNotes: '',
  });

  // Keep targetGrade synchronized whenever institution gradeRange loads
  useEffect(() => {
    if (allowedGrades.length > 0 && !allowedGrades.includes(inquiryForm.targetGrade)) {
      setInquiryForm((p) => ({ ...p, targetGrade: allowedGrades[0] }));
    }
  }, [allowedGrades, inquiryForm.targetGrade]);

  const flash = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const fetchOverview = useCallback(async () => {
    try {
      const res = await API.get('/front-desk/overview');
      if (res.data?.data) setData(res.data.data);
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to load front desk records.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  const [searchParams, setSearchParams] = useSearchParams();
  const rawSection = searchParams.get('section');
  const activeSection: 'overview' | 'visitors' | 'inquiries' =
    rawSection === 'visitors' || rawSection === 'inquiries' ? rawSection : 'overview';

  const goToSection = useCallback(
    (sec: 'overview' | 'visitors' | 'inquiries') => {
      if (sec === 'overview') {
        setSearchParams({});
      } else {
        setSearchParams({ section: sec });
      }
    },
    [setSearchParams]
  );

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeSection]);

  useRealtimeSync(['visitor_updated', 'admission_updated', 'gate_updated'], () => {
    void fetchOverview();
  });

  const combinedMovementRows = React.useMemo(() => {
    const visitorEntries = (data.visitors || []).map((v: any) => ({
      id: `VIS-${v._id}`,
      category: 'Visitor',
      personName: v.visitorName || '—',
      reference: v.badgeNumber || '—',
      detail: `Meeting: ${v.personToMeetName || 'Staff'} (${String(v.purpose || 'VISIT').replace(/_/g, ' ')})`,
      entryTime: v.checkInAt ? new Date(v.checkInAt).toLocaleString('en-IN') : '—',
      exitTime: v.checkOutAt ? new Date(v.checkOutAt).toLocaleString('en-IN') : 'Still On Campus',
      status: v.status || 'CHECKED_IN',
      sortTs: new Date(v.checkInAt || v.createdAt || 0).getTime(),
    }));
    const gateEntries = (data.gateLogs || []).map((g: any) => ({
      id: `GATE-${g._id}`,
      category: String(g.entryType || 'STUDENT_GATE').replace(/_/g, ' '),
      personName: g.subjectName || g.applicantName || 'Student',
      reference: g.rollNo || g.referenceId || '—',
      detail: `${g.gradeClass || ''}${g.reason ? ` • ${g.reason}` : ''}`.trim() || 'Campus Gate Verification',
      entryTime:
        String(g.entryType || '').includes('RETURN') || String(g.entryType || '').includes('IN')
          ? new Date(g.verifiedAt || g.createdAt).toLocaleString('en-IN')
          : '—',
      exitTime:
        String(g.entryType || '').includes('EXIT') || String(g.entryType || '').includes('OUT')
          ? new Date(g.verifiedAt || g.createdAt).toLocaleString('en-IN')
          : '—',
      status: g.verificationStatus || 'VERIFIED',
      sortTs: new Date(g.verifiedAt || g.createdAt || 0).getTime(),
    }));
    return [...visitorEntries, ...gateEntries].sort((a, b) => b.sortTs - a.sortTs);
  }, [data.visitors, data.gateLogs]);

  const handleExportFrontDeskPdf = () => {
    exportInstitutionTablePdf({
      filename: 'FrontDesk_Entry_Out_Visitors_Register',
      title: 'STUDENT & VISITOR ENTRY / EXIT REGISTER',
      subtitle: `Campus Entry & Out Logs (${combinedMovementRows.length}) | On-Campus Visitors: ${data.stats.checkedInVisitors}`,
      orientation: 'landscape',
      columns: [
        { header: 'Type', width: 32, align: 'left', bold: true },
        { header: 'Student / Visitor Name', width: 46, align: 'left', bold: true },
        { header: 'Pass / Roll No', width: 30, align: 'left' },
        { header: 'Purpose / Class', width: 58, align: 'left' },
        { header: 'Entry Time', width: 38, align: 'left' },
        { header: 'Exit / Out Time', width: 38, align: 'left' },
        { header: 'Status', width: 27, align: 'center' },
      ],
      rows: combinedMovementRows.map((row) => [
        row.category,
        row.personName,
        row.reference,
        row.detail,
        row.entryTime,
        row.exitTime,
        row.status,
      ]),
      emptyMessage: 'No student or visitor entry/out records logged yet.',
    });
    flash('Front Desk Entry/Exit & Visitor Register PDF downloaded!');
  };

  const handleCheckInVisitor = async (e: React.FormEvent) => {
    e.preventDefault();
    setVisitorError(null);

    if (!visitorForm.visitorName.trim() || !visitorForm.phone.trim() || !visitorForm.personToMeetName.trim()) {
      setVisitorError('Visitor name, mobile number, and person to meet are required.');
      return;
    }

    setCheckingIn(true);
    try {
      const res = await API.post('/front-desk/visitors/check-in', visitorForm);
      const createdVisitor = res.data?.visitor || res.data?.data || null;
      flash(res.data?.message || 'Visitor checked in & pass generated!');
      if (createdVisitor) {
        setGeneratedPass(createdVisitor);
      }
      setVisitorForm({
        visitorName: '',
        phone: '',
        purpose: 'PARENT_MEETING',
        personToMeetName: '',
        personToMeetRole: 'Principal / Teacher',
        idProofType: 'Aadhaar / Govt ID',
        notes: '',
      });
      await fetchOverview();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || err.message || 'Visitor check-in failed.';
      setVisitorError(errMsg);
      flash(errMsg, 'error');
    } finally {
      setCheckingIn(false);
    }
  };

  const handleCheckOutVisitor = async (id: string) => {
    setActionId(id);
    try {
      const res = await API.patch(`/front-desk/visitors/${id}/check-out`);
      flash(res.data?.message || 'Visitor checked out.');
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Check-out failed.', 'error');
    } finally {
      setActionId(null);
    }
  };

  const handleCreateInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setInquiryError(null);

    if (!inquiryForm.applicantName.trim() || !inquiryForm.parentName.trim() || !inquiryForm.phone.trim()) {
      setInquiryError('Student name, parent name, and phone number are required.');
      return;
    }

    setSavingInquiry(true);
    try {
      const res = await API.post('/front-desk/inquiries', {
        ...inquiryForm,
        targetGrade: inquiryForm.targetGrade || allowedGrades[0] || 'Grade 1',
      });
      flash(res.data?.message || 'Admission inquiry lead saved!');
      setInquiryForm((p) => ({
        ...p,
        applicantName: '',
        parentName: '',
        phone: '',
        email: '',
        followUpDate: '',
        counselingNotes: '',
      }));
      await fetchOverview();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || err.message || 'Could not save inquiry lead.';
      setInquiryError(errMsg);
      flash(errMsg, 'error');
    } finally {
      setSavingInquiry(false);
    }
  };

  const handleConvertInquiry = async (id: string) => {
    setActionId(id);
    try {
      const res = await API.post(`/front-desk/inquiries/${id}/convert`);
      flash(res.data?.message || 'Converted to Admission Application.');
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Conversion failed.', 'error');
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">Front Desk &amp; Admissions Reception</h1>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            Live visitor pass badge issuance, student/visitor entry-exit register &amp; walk-in inquiry pipeline ({gradeMeta.shortLabel})
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4" />}
            onClick={handleExportFrontDeskPdf}
          >
            Export Entry / Out PDF
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<BookOpen className="w-4 h-4" />}
            onClick={() => {
              void exportInstitutionalCurriculumPdf();
              flash('Institutional curriculum PDF downloaded!');
            }}
          >
            Export Curriculum
          </PillButton>
        </div>
      </div>

      {toast && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-bold border flex items-center gap-2 ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Page switcher synced with sidebar ?section=... */}
      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2 text-xs">
        {[
          { key: 'overview' as const, label: 'Front Desk & Reception' },
          { key: 'visitors' as const, label: 'Visitor Check-In & Pass' },
          { key: 'inquiries' as const, label: 'Walk-In Inquiry Leads' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => goToSection(tab.key)}
            className={`px-3.5 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
              activeSection === tab.key
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeSection === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div onClick={() => goToSection('visitors')} className="cursor-pointer">
              <StatCard title="On-Campus Visitors" value={loading ? '...' : String(data.stats.checkedInVisitors)} delayIndex={0} icon={<Users className="w-5 h-5" />} badgeText="Checked In" colorScheme="green" />
            </div>
            <div onClick={() => goToSection('visitors')} className="cursor-pointer">
              <StatCard title="Today Visitor Passes" value={loading ? '...' : String(data.stats.todayVisitors)} delayIndex={1} icon={<UserCheck className="w-5 h-5" />} badgeText="Today" colorScheme="blue" />
            </div>
            <div onClick={() => goToSection('inquiries')} className="cursor-pointer">
              <StatCard title="Open Inquiries" value={loading ? '...' : String(data.stats.openInquiries)} delayIndex={2} icon={<Clock className="w-5 h-5" />} badgeText="Follow-up" colorScheme="amber" />
            </div>
            <div onClick={() => goToSection('inquiries')} className="cursor-pointer">
              <StatCard title="Converted Admissions" value={loading ? '...' : String(data.stats.convertedInquiries)} delayIndex={3} icon={<UserPlus className="w-5 h-5" />} badgeText={`${data.stats.pendingAdmissionsCount} Pending`} colorScheme="indigo" />
            </div>
          </div>

          <ElevatedCard
            title="Reception Desk Modules"
            subtitle="Choose any page below or from the sidebar to open its dedicated view"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2 text-xs">
              <button
                type="button"
                onClick={() => goToSection('visitors')}
                className="text-left p-5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/60 hover:border-emerald-300 transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-slate-900 text-sm">Visitor Check-In &amp; Pass</span>
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-[11px] text-slate-500">
                  Issue visitor gate passes, track on-campus visitors &amp; check-out logs ({(data.visitors || []).length} visitor records).
                </p>
              </button>

              <button
                type="button"
                onClick={() => goToSection('inquiries')}
                className="text-left p-5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-[#ECFDF5] hover:border-[#078653]/50 transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-slate-900 text-sm">Walk-In Inquiry Leads</span>
                  <UserPlus className="w-4 h-4 text-[#078653]" />
                </div>
                <p className="text-[11px] text-slate-500">
                  Capture prospective student/parent leads, follow-ups &amp; convert into admissions ({(data.inquiries || []).length} inquiry leads).
                </p>
              </button>
            </div>
          </ElevatedCard>

          <ElevatedCard
            title="Student & Visitor Entry / Exit Register"
            subtitle="Complete school entry & out log for all visitors and students with instant PDF export"
            action={
              <PillButton
                variant="green"
                size="sm"
                icon={<FileDown className="w-4 h-4" />}
                onClick={handleExportFrontDeskPdf}
              >
                Export Entry / Out PDF
              </PillButton>
            }
          >
            {combinedMovementRows.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No student or visitor entry/exit movements recorded yet. Check in a visitor or verify a gate pass to populate this register.
              </p>
            ) : (
              <div className="overflow-x-auto mt-2">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500 bg-slate-50/80">
                      <th className="py-3.5 px-4 rounded-l-xl">Type</th>
                      <th className="py-3.5 px-4">Student / Visitor</th>
                      <th className="py-3.5 px-4">Pass / Roll No</th>
                      <th className="py-3.5 px-4">Purpose / Class</th>
                      <th className="py-3.5 px-4">Entry Time</th>
                      <th className="py-3.5 px-4">Exit / Out Time</th>
                      <th className="py-3.5 px-4 rounded-r-xl text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {combinedMovementRows.map((row) => (
                      <tr key={row.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <Badge variant={row.category === 'Visitor' ? 'green' : 'blue'} size="sm">
                            {row.category}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#292D32]">{row.personName}</td>
                        <td className="py-3.5 px-4 font-mono font-semibold text-slate-700 whitespace-nowrap">{row.reference}</td>
                        <td className="py-3.5 px-4 text-slate-600">{row.detail}</td>
                        <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">{row.entryTime}</td>
                        <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">{row.exitTime}</td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <Badge variant={row.status === 'CHECKED_IN' || row.status === 'VERIFIED' ? 'green' : 'amber'} size="sm">
                            {row.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ElevatedCard>
        </div>
      )}

      {activeSection === 'visitors' && (
        <div id="section-visitors" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
          <ElevatedCard title="Issue Visitor Check-In Pass" subtitle="Syncs live to Gate Security &amp; Administration">
            {visitorError && (
              <div className="mt-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{visitorError}</span>
              </div>
            )}
            <form onSubmit={handleCheckInVisitor} className="space-y-3 text-xs mt-2">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Visitor Full Name *"
                  value={visitorForm.visitorName}
                  onChange={(e) => setVisitorForm({ ...visitorForm, visitorName: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <input
                  type="tel"
                  required
                  placeholder="Mobile Number *"
                  value={visitorForm.phone}
                  onChange={(e) => setVisitorForm({ ...visitorForm, phone: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={visitorForm.purpose}
                  onChange={(e) => setVisitorForm({ ...visitorForm, purpose: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  <option value="PARENT_MEETING">Parent Meeting</option>
                  <option value="ADMISSION_INQUIRY">Admission Inquiry</option>
                  <option value="VENDOR">Vendor / Maintenance</option>
                  <option value="DELIVERY">Delivery</option>
                  <option value="OFFICIAL">Official Inspection</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="Person to Meet *"
                  value={visitorForm.personToMeetName}
                  onChange={(e) => setVisitorForm({ ...visitorForm, personToMeetName: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <input
                type="text"
                placeholder="Notes / ID verified"
                value={visitorForm.notes}
                onChange={(e) => setVisitorForm({ ...visitorForm, notes: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
              <PillButton
                type="submit"
                variant="green"
                size="md"
                className="w-full"
                disabled={checkingIn}
                icon={checkingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
              >
                {checkingIn ? 'Generating Pass...' : 'Check In & Generate Pass'}
              </PillButton>
            </form>
          </ElevatedCard>
          </div>

          <div className="lg:col-span-7">
          <ElevatedCard title="Active &amp; Recent Campus Visitors" subtitle="Live front-desk badge log">
            {data.visitors.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No visitors logged yet today.</p>
            ) : (
              <div className="space-y-2.5 text-xs mt-2">
                {data.visitors.map((v: any) => (
                  <div key={v._id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-black text-slate-900">
                        {v.visitorName} <span className="font-mono text-emerald-700">[{v.badgeNumber}]</span>
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Meeting: {v.personToMeetName} • {String(v.purpose || 'VISIT').replace('_', ' ')} • {v.phone}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={v.status === 'CHECKED_IN' ? 'green' : 'blue'}>{v.status}</Badge>
                      <button
                        type="button"
                        onClick={() => setGeneratedPass(v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold cursor-pointer"
                      >
                        <BadgeCheck className="w-3 h-3" /> View Pass
                      </button>
                      {v.status === 'CHECKED_IN' && (
                        <button
                          type="button"
                          disabled={actionId === v._id}
                          onClick={() => void handleCheckOutVisitor(v._id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer disabled:opacity-50"
                        >
                          <LogOut className="w-3 h-3" /> Check Out
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ElevatedCard>
          </div>
        </div>
      )}

      {activeSection === 'inquiries' && (
        <div id="section-inquiries" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
          <ElevatedCard title="Log Walk-In Admission Inquiry" subtitle="Convert qualified leads directly into Admissions">
            {inquiryError && (
              <div className="mt-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{inquiryError}</span>
              </div>
            )}
            <form onSubmit={handleCreateInquiry} className="space-y-3 text-xs mt-2">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Student Name *"
                  value={inquiryForm.applicantName}
                  onChange={(e) => setInquiryForm({ ...inquiryForm, applicantName: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <input
                  type="text"
                  required
                  placeholder="Parent Name *"
                  value={inquiryForm.parentName}
                  onChange={(e) => setInquiryForm({ ...inquiryForm, parentName: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="tel"
                  required
                  placeholder="Parent Phone *"
                  value={inquiryForm.phone}
                  onChange={(e) => setInquiryForm({ ...inquiryForm, phone: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <select
                  value={inquiryForm.targetGrade}
                  onChange={(e) => setInquiryForm({ ...inquiryForm, targetGrade: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  {allowedGrades.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="email"
                  placeholder="Email (optional)"
                  value={inquiryForm.email}
                  onChange={(e) => setInquiryForm({ ...inquiryForm, email: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <input
                  type="date"
                  value={inquiryForm.followUpDate}
                  onChange={(e) => setInquiryForm({ ...inquiryForm, followUpDate: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <input
                type="text"
                placeholder="Counseling notes / previous school (optional)"
                value={inquiryForm.counselingNotes}
                onChange={(e) => setInquiryForm({ ...inquiryForm, counselingNotes: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
              <PillButton
                type="submit"
                variant="blue"
                size="md"
                className="w-full"
                disabled={savingInquiry}
                icon={savingInquiry ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              >
                {savingInquiry ? 'Saving Lead...' : 'Save Inquiry Lead'}
              </PillButton>
            </form>
          </ElevatedCard>
          </div>

          <div className="lg:col-span-7">
          <ElevatedCard title="Walk-In Admission Inquiries" subtitle="1-click conversion pushes straight into Admissions workflow">
            {data.inquiries.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No admission inquiries logged yet.</p>
            ) : (
              <div className="space-y-2.5 text-xs mt-2">
                {data.inquiries.map((inq: any) => (
                  <div key={inq._id} className="p-3.5 rounded-2xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">
                        {inq.applicantName} ({inq.targetGrade})
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Parent: {inq.parentName} • {inq.phone} {inq.followUpDate ? `• Follow-up: ${inq.followUpDate}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={inq.status === 'CONVERTED' ? 'green' : 'amber'}>{inq.status}</Badge>
                      {inq.status !== 'CONVERTED' && (
                        <button
                          type="button"
                          disabled={actionId === inq._id}
                          onClick={() => void handleConvertInquiry(inq._id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                        >
                          <ArrowRightCircle className="w-3 h-3" /> {actionId === inq._id ? 'Converting...' : 'Convert'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ElevatedCard>
          </div>
        </div>
      )}

      {/* Generated Visitor Gate Pass Modal */}
      {generatedPass && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <BadgeCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-black text-slate-900">Official Visitor Gate Pass</h3>
              </div>
              <button
                type="button"
                onClick={() => setGeneratedPass(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-[#D1FAE5]/50 border-2 border-emerald-200 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                    {institution?.name || 'Campus Institution'}
                  </p>
                  <p className="text-lg font-black text-slate-900 mt-0.5">{generatedPass.visitorName}</p>
                </div>
                <span className="px-3 py-1 rounded-xl bg-slate-900 text-white font-mono font-black text-xs">
                  {generatedPass.badgeNumber}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-emerald-200/70">
                <div>
                  <span className="text-[10px] text-slate-500 block font-semibold">Mobile</span>
                  <span className="font-bold text-slate-800">{generatedPass.phone}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block font-semibold">Purpose</span>
                  <span className="font-bold text-slate-800">{String(generatedPass.purpose || '').replace('_', ' ')}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block font-semibold">Person to Meet</span>
                  <span className="font-bold text-slate-800">{generatedPass.personToMeetName}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block font-semibold">Status</span>
                  <span className="font-black text-emerald-700">{generatedPass.status}</span>
                </div>
              </div>

              {generatedPass.notes && (
                <p className="text-[11px] text-slate-600 pt-1">
                  <strong>Notes / ID:</strong> {generatedPass.notes}
                </p>
              )}
              <p className="text-[10px] text-slate-400">
                Checked In: {generatedPass.checkInAt ? new Date(generatedPass.checkInAt).toLocaleString() : 'Just now'}
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <PillButton type="button" variant="outline" size="sm" onClick={() => setGeneratedPass(null)}>
                Close
              </PillButton>
              <PillButton
                type="button"
                variant="green"
                size="sm"
                icon={<Printer className="w-3.5 h-3.5" />}
                onClick={() => window.print()}
              >
                Print Pass
              </PillButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
