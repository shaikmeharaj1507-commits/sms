import React, { useState, useEffect, useCallback } from 'react';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { UserCheck, UserPlus, Clock, LogOut, ArrowRightCircle, Users } from 'lucide-react';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { getAllowedGradesForRange, getGradeRangeMeta } from '../../utils/gradeConfig';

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
  });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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

  const flash = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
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

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  useRealtimeSync(['visitor_updated', 'admission_updated'], () => {
    void fetchOverview();
  });

  const handleCheckInVisitor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/front-desk/visitors/check-in', visitorForm);
      flash(res.data?.message || 'Visitor checked in.');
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
      flash(err.response?.data?.message || 'Visitor check-in failed.', 'error');
    }
  };

  const handleCheckOutVisitor = async (id: string) => {
    try {
      const res = await API.patch(`/front-desk/visitors/${id}/check-out`);
      flash(res.data?.message || 'Visitor checked out.');
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Check-out failed.', 'error');
    }
  };

  const handleCreateInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/front-desk/inquiries', inquiryForm);
      flash(res.data?.message || 'Admission inquiry saved.');
      setInquiryForm((p) => ({
        ...p,
        applicantName: '',
        parentName: '',
        phone: '',
        email: '',
        counselingNotes: '',
      }));
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Could not record inquiry.', 'error');
    }
  };

  const handleConvertInquiry = async (id: string) => {
    try {
      const res = await API.post(`/front-desk/inquiries/${id}/convert`);
      flash(res.data?.message || 'Converted to Admission Application.');
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Conversion failed.', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Front Desk &amp; Admissions Reception</h1>
        <p className="text-xs font-semibold text-slate-500 mt-1">
          Live visitor pass badge issuance &amp; walk-in admission inquiry pipeline ({gradeMeta.shortLabel})
        </p>
      </div>

      {toast && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-bold border ${
            toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard title="On-Campus Visitors" value={loading ? '...' : String(data.stats.checkedInVisitors)} icon={<Users className="w-5 h-5" />} badgeText="Checked In" colorScheme="green" />
        <StatCard title="Today Visitor Passes" value={loading ? '...' : String(data.stats.todayVisitors)} icon={<UserCheck className="w-5 h-5" />} badgeText="Today" colorScheme="blue" />
        <StatCard title="Open Inquiries" value={loading ? '...' : String(data.stats.openInquiries)} icon={<Clock className="w-5 h-5" />} badgeText="Follow-up" colorScheme="amber" />
        <StatCard title="Converted Admissions" value={loading ? '...' : String(data.stats.convertedInquiries)} icon={<UserPlus className="w-5 h-5" />} badgeText={`${data.stats.pendingAdmissionsCount} Pending`} colorScheme="indigo" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-6">
          <ElevatedCard title="Issue Visitor Check-In Pass" subtitle="Syncs live to Gate Security &amp; Administration">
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
              <PillButton type="submit" variant="green" size="md" className="w-full" icon={<UserCheck className="w-4 h-4" />}>
                Check In &amp; Generate Pass
              </PillButton>
            </form>
          </ElevatedCard>

          <ElevatedCard title="Log Walk-In Admission Inquiry" subtitle="Convert qualified leads directly into Admissions">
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
              <PillButton type="submit" variant="blue" size="md" className="w-full" icon={<UserPlus className="w-4 h-4" />}>
                Save Inquiry Lead
              </PillButton>
            </form>
          </ElevatedCard>
        </div>

        <div className="lg:col-span-7 space-y-6">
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
                        Meeting: {v.personToMeetName} • {v.purpose.replace('_', ' ')} • {v.phone}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={v.status === 'CHECKED_IN' ? 'green' : 'blue'}>{v.status}</Badge>
                      {v.status === 'CHECKED_IN' && (
                        <button
                          type="button"
                          onClick={() => void handleCheckOutVisitor(v._id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer"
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
                          onClick={() => void handleConvertInquiry(inq._id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                        >
                          <ArrowRightCircle className="w-3 h-3" /> Convert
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
    </div>
  );
};
