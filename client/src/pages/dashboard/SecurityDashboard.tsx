import React, { useState, useEffect, useCallback } from 'react';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { ShieldCheck, Search, LogOut, LogIn, Ban, Users } from 'lucide-react';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

export const SecurityDashboard: React.FC = () => {
  const [data, setData] = useState<any>({
    stats: {
      verifiedExits: 0,
      verifiedReturns: 0,
      deniedAttempts: 0,
      approvedLeavesReady: 0,
      approvedOutpassesReady: 0,
      activeVisitors: 0,
    },
    logs: [],
    approvedLeaves: [],
    approvedOutpasses: [],
    activeVisitors: [],
  });
  const [loading, setLoading] = useState(true);
  const [verifyQuery, setVerifyQuery] = useState('');
  const [verifyMatches, setVerifyMatches] = useState<any | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const flash = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchOverview = useCallback(async () => {
    try {
      const res = await API.get('/gate/overview');
      if (res.data?.data) setData(res.data.data);
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to load gate control status.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  useRealtimeSync(['gate_updated', 'leave_updated', 'hostel_updated', 'visitor_updated'], () => {
    void fetchOverview();
  });

  const handleVerifySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyQuery.trim()) return;
    try {
      const res = await API.get('/gate/verify', { params: { q: verifyQuery.trim() } });
      setVerifyMatches(res.data?.matches || null);
    } catch (err: any) {
      flash(err.response?.data?.message || 'Verification lookup failed.', 'error');
    }
  };

  const handleRecordGate = async (payload: any) => {
    try {
      const res = await API.post('/gate/logs', payload);
      flash(res.data?.message || 'Gate action logged.');
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to log gate verification.', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">Campus Gate Security &amp; Pass Verifier</h1>
        <p className="text-sm font-semibold text-slate-500 mt-1">
          Verify approved Leave Requests, Hostel Outpasses &amp; Front-Desk Visitor Badges against live MongoDB records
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
        <StatCard title="Verified Exits Today" value={loading ? '...' : String(data.stats.verifiedExits)} delayIndex={0} icon={<LogOut className="w-5 h-5" />} badgeText="Today" colorScheme="green" />
        <StatCard title="Verified Returns" value={loading ? '...' : String(data.stats.verifiedReturns)} delayIndex={1} icon={<LogIn className="w-5 h-5" />} badgeText="Today" colorScheme="blue" />
        <StatCard title="Approved Passes Ready" value={loading ? '...' : String((data.stats.approvedLeavesReady || 0) + (data.stats.approvedOutpassesReady || 0))} delayIndex={2} icon={<ShieldCheck className="w-5 h-5" />} badgeText="Live Queue" colorScheme="indigo" />
        <StatCard title="Active Gate Visitors" value={loading ? '...' : String(data.stats.activeVisitors)} delayIndex={3} icon={<Users className="w-5 h-5" />} badgeText={`${data.stats.deniedAttempts} Denied`} colorScheme="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-6">
          <ElevatedCard title="Instant Gate Pass Lookup" subtitle="Search by Leave ID, Student Name/Roll No, or Visitor Badge">
            <form onSubmit={handleVerifySearch} className="flex gap-2 mt-2 text-xs">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Enter Leave ID, Roll No, Name, or VIS-..."
                  value={verifyQuery}
                  onChange={(e) => setVerifyQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
              <PillButton type="submit" variant="green" size="sm">
                Verify
              </PillButton>
            </form>

            {verifyMatches && (
              <div className="mt-4 space-y-3 text-xs">
                {verifyMatches.leaves.length === 0 &&
                verifyMatches.outpasses.length === 0 &&
                verifyMatches.visitors.length === 0 ? (
                  <p className="text-slate-500 text-center py-4">No matching pass or visitor record found.</p>
                ) : (
                  <>
                    {verifyMatches.leaves.map((l: any) => (
                      <div key={l._id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">{l.applicantName} • {l.leaveId}</span>
                          <Badge variant={l.status === 'APPROVED' ? 'green' : 'amber'}>{l.status}</Badge>
                        </div>
                        <p className="text-[11px] text-slate-500">{l.leaveType} ({l.fromDate} → {l.toDate})</p>
                        <div className="flex gap-2">
                          {l.status === 'APPROVED' ? (
                            <button
                              type="button"
                              onClick={() =>
                                void handleRecordGate({
                                  entryType: 'STUDENT_EXIT',
                                  referenceCode: l.leaveId,
                                  referenceModel: 'LeaveRequest',
                                  referenceId: l._id,
                                  personName: l.applicantName,
                                  gradeOrRole: l.gradeClass || l.applicantRole || '',
                                  studentEmail: l.applicantEmail,
                                  verificationStatus: 'VERIFIED',
                                })
                              }
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                            >
                              Verify Exit
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                void handleRecordGate({
                                  entryType: 'STUDENT_EXIT',
                                  referenceCode: l.leaveId,
                                  referenceModel: 'LeaveRequest',
                                  referenceId: l._id,
                                  personName: l.applicantName,
                                  verificationStatus: 'DENIED',
                                  notes: `Leave status is ${l.status}`,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                            >
                              <Ban className="w-3 h-3" /> Log Denied
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    {verifyMatches.visitors.map((v: any) => (
                      <div key={v._id} className="p-3 rounded-xl border border-slate-200 bg-[#ECFDF5]/80 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">{v.visitorName} • {v.badgeNumber}</span>
                          <Badge variant={v.status === 'CHECKED_IN' ? 'green' : 'blue'}>{v.status}</Badge>
                        </div>
                        <p className="text-[11px] text-slate-600">Meeting {v.personToMeetName}</p>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}
          </ElevatedCard>

          <ElevatedCard title="Approved Hostel Outpasses" subtitle="Ready for gate exit/return scan">
            {data.approvedOutpasses.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No approved hostel outpasses right now.</p>
            ) : (
              <div className="space-y-2 text-xs mt-2">
                {data.approvedOutpasses.map((o: any) => (
                  <div key={o._id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{o.studentName} ({o.roomNo || o.rollNo})</p>
                      <p className="text-[11px] text-slate-500">{o.destination || o.reason} • {o.status}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void handleRecordGate({
                          entryType: o.status === 'OUT' ? 'STUDENT_RETURN' : 'STUDENT_EXIT',
                          referenceCode: `OUTPASS-${o.rollNo || ''}`,
                          referenceModel: 'HostelOutpass',
                          referenceId: o._id,
                          personName: o.studentName,
                          gradeOrRole: `Room ${o.roomNo || '-'}`,
                          studentEmail: o.studentEmail,
                          verificationStatus: 'VERIFIED',
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                    >
                      {o.status === 'OUT' ? 'Verify Return' : 'Verify Exit'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </ElevatedCard>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <ElevatedCard title="Real-Time Gate Verification Log" subtitle="Every exit, return &amp; visitor checkpoint verified by Security">
            {data.logs.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No gate logs recorded yet today.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs mt-2">
                {data.logs.map((log: any) => (
                  <div key={log._id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">
                        {log.personName} • {log.entryType.replace('_', ' ')}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {log.referenceCode ? `Ref: ${log.referenceCode} • ` : ''}
                        {new Date(log.verifiedAt).toLocaleString('en-IN')} • By {log.verifiedBy || 'Security'}
                      </p>
                    </div>
                    <Badge variant={log.verificationStatus === 'VERIFIED' ? 'green' : 'amber'}>
                      {log.verificationStatus}
                    </Badge>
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
