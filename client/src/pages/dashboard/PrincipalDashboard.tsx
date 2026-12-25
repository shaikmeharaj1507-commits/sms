import React, { useState, useEffect, useCallback } from 'react';
import { AnimatedKpiContainer } from '../../components/ui/AnimatedKpiContainer';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Users,
  GraduationCap,
  CheckCircle2,
  IndianRupee,
  Calendar,
  CalendarCheck,
  Bell,
  FileSearch,
  BarChart3,
  UserPlus,
  Check,
  X,
  ArrowUpRight,
  ShieldCheck,
  Send,
  Home,
  BookOpen,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

export const PrincipalDashboard: React.FC = () => {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [processingLeaveId, setProcessingLeaveId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Quick circular modal
  const [showCircularModal, setShowCircularModal] = useState(false);
  const [circularForm, setCircularForm] = useState({
    title: '',
    content: '',
    audience: 'All Students & Faculty',
    priority: 'Normal',
    date: new Date().toISOString().split('T')[0],
  });
  const [postingCircular, setPostingCircular] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const fetchDashboard = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await API.get('/principal/dashboard');
      setData(res.data?.data || null);
    } catch (err) {
      console.error('Failed to load principal dashboard:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useRealtimeSync(
    ['leave_updated', 'student_updated', 'notice_updated', 'event_updated', 'allocation_updated', 'finance_updated', 'hostel_updated', 'parent_approval_updated'],
    () => {
      fetchDashboard(true);
    }
  );

  const handleLeaveDecision = async (leaveId: string, status: 'APPROVED' | 'REJECTED') => {
    setProcessingLeaveId(leaveId);
    try {
      const res = await API.patch(`/leaves/${leaveId}/status`, {
        status,
        remarks: status === 'APPROVED' ? 'Approved via Principal Executive Desk' : 'Reviewed by Principal Office',
      });
      showToast(res.data?.message || `Leave request ${status.toLowerCase()}.`);
      await fetchDashboard(true);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Unable to update leave status.');
    } finally {
      setProcessingLeaveId(null);
    }
  };

  const handlePostCircular = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!circularForm.title.trim() || !circularForm.content.trim()) return;
    setPostingCircular(true);
    try {
      const res = await API.post('/notices', circularForm);
      showToast(res.data?.message || 'Official circular published to Notice Board & Calendar.');
      setShowCircularModal(false);
      setCircularForm({
        title: '',
        content: '',
        audience: 'All Students & Faculty',
        priority: 'Normal',
        date: new Date().toISOString().split('T')[0],
      });
      await fetchDashboard(true);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to publish circular.');
    } finally {
      setPostingCircular(false);
    }
  };

  const stats = data?.stats || {};
  const weeklyAttendance = data?.weeklyAttendance || [
    { day: 'Mon', attendance: 0 },
    { day: 'Tue', attendance: 0 },
    { day: 'Wed', attendance: 0 },
    { day: 'Thu', attendance: 0 },
    { day: 'Fri', attendance: 0 },
    { day: 'Sat', attendance: 0 },
  ];
  const pendingLeaves = data?.pendingLeaves || [];
  const recentAttendanceDates = data?.recentAttendanceDates || [];
  const admissionsSummary = data?.admissionsSummary || {};
  const recentNotices = data?.recentNotices || [];
  const upcomingEvents = data?.upcomingEvents || [];
  const recentExamResults = data?.recentExamResults || [];
  const classDistribution = data?.classDistribution || [];

  return (
    <div className="space-y-8">
      {toast && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 bg-slate-900 text-white text-xs font-bold rounded-2xl shadow-2xl border border-emerald-500/50">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Executive Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">Principal Executive Dashboard</h1>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>{data?.institution?.institutionName || 'Academic & Campus Governance'}</span>
            </span>
          </div>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            Real-time institutional oversight — Approvals, Academic Performance, Financial MIS & Circulars
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton variant="outline" size="sm" icon={<BarChart3 className="w-4 h-4" />} onClick={() => navigate('/finance/reports')}>
            Financial MIS
          </PillButton>
          <PillButton variant="outline" size="sm" icon={<CalendarCheck className="w-4 h-4" />} onClick={() => navigate('/leave/requests')}>
            Approvals Desk
          </PillButton>
          <PillButton variant="green" size="sm" icon={<Send className="w-4 h-4" />} onClick={() => setShowCircularModal(true)}>
            Dispatch Circular
          </PillButton>
        </div>
      </div>

      {/* Primary KPI Row (Animated Borders + Live Count-Up Counters) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <AnimatedKpiContainer
          title="Enrolled Students"
          numericValue={stats.totalStudents || 0}
          icon={<Users className="w-6 h-6" />}
          subtitle={`${stats.dayScholars || 0} Day · ${stats.hostelStudents || 0} Hostel`}
          badgeText="Campus Strength"
          theme="emerald"
          loading={loading}
          delayIndex={0}
          progressPercent={stats.totalStudents ? 100 : 0}
          onClick={() => navigate('/students')}
        />
        <AnimatedKpiContainer
          title="Active Faculty"
          numericValue={stats.activeFaculty || 0}
          icon={<GraduationCap className="w-6 h-6" />}
          subtitle="Verified Teaching Staff"
          badgeText="Educators"
          theme="blue"
          loading={loading}
          delayIndex={1}
          progressPercent={stats.activeFaculty ? 100 : 0}
          onClick={() => navigate('/faculty')}
        />
        <AnimatedKpiContainer
          title="Attendance Average"
          numericValue={stats.attendanceAverage || 0}
          decimals={1}
          suffix="%"
          icon={<CheckCircle2 className="w-6 h-6" />}
          subtitle="Daily Attendance Rate"
          badgeText="Live DB"
          theme="indigo"
          loading={loading}
          delayIndex={2}
          progressPercent={stats.attendanceAverage || 0}
          onClick={() => navigate('/attendance/report')}
        />
        <AnimatedKpiContainer
          title="Pending Approvals"
          numericValue={(stats.pendingLeavesCount || 0) + (stats.pendingAdmissionsCount || 0) + (stats.pendingParentsCount || 0)}
          icon={<CalendarCheck className="w-6 h-6" />}
          subtitle={`${stats.pendingLeavesCount || 0} Leaves · ${stats.pendingParentsCount || 0} Parents`}
          badgeText={`${stats.pendingAdmissionsCount || 0} Adm Review`}
          theme="amber"
          loading={loading}
          delayIndex={3}
          progressPercent={Math.min(100, ((stats.pendingLeavesCount || 0) + (stats.pendingParentsCount || 0)) * 12)}
          onClick={() => navigate((stats.pendingParentsCount || 0) > 0 && (stats.pendingLeavesCount || 0) === 0 ? '/approvals/parents' : '/leave/requests')}
        />
      </div>

      {/* Executive Financial & Exam Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <AnimatedKpiContainer title="Fee Collected" textValue={`INR ${(stats.totalFeeCollected || 0).toLocaleString('en-IN')}`} icon={<IndianRupee className="w-6 h-6" />} subtitle="Received this academic year" badgeText="Collections" theme="emerald" delayIndex={0} />
        <AnimatedKpiContainer title="Pending Fee Dues" textValue={`INR ${(stats.pendingFeeDues || 0).toLocaleString('en-IN')}`} icon={<IndianRupee className="w-6 h-6" />} subtitle="Outstanding balance" badgeText="Receivables" theme="amber" delayIndex={1} />
        <AnimatedKpiContainer title="Exam Pass Rate" textValue={`${stats.examPassRate || 0}%`} icon={<FileSearch className="w-6 h-6" />} subtitle={`${stats.averageExamPercentage || 0}% average score`} badgeText="Results" theme="blue" delayIndex={2} />
        <AnimatedKpiContainer title="Hostel Residents" numericValue={stats.activeHostelResidents || 0} icon={<Home className="w-6 h-6" />} subtitle="Active residential students" badgeText="Hostel" theme="indigo" delayIndex={3} />
      </div>
      {/* Charts & Pending Leave Approvals */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ElevatedCard
          title="Weekly Attendance Trend"
          subtitle="Institution-wide Monday–Saturday presence percentage (Live DB)"
          action={
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#078653] bg-[#ECFDF5] border border-[#078653]/15 px-2.5 py-1 rounded-full tabular-nums">
              Avg {Number(stats.attendanceAverage || 0).toFixed(1)}%
            </span>
          }
          className="lg:col-span-2"
        >
          {!loading &&
          !weeklyAttendance.some((d: any) => Number(d.attendance || 0) > 0) &&
          Number(stats.attendanceAverage || 0) === 0 ? (
            <div className="h-64 mt-3 rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC]/80 flex flex-col items-center justify-center text-center px-6">
              <div className="w-11 h-11 rounded-2xl bg-[#D1FAE5]/70 text-[#078653] flex items-center justify-center mb-3">
                <BarChart3 className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold text-[#292D32]">No attendance records logged yet</p>
              <p className="text-xs text-[#64748B] max-w-sm mt-1">
                Daily attendance sessions marked by faculty will automatically populate this chart.
              </p>
            </div>
          ) : (
            <div className="h-64 mt-3">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weeklyAttendance} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="principalAttGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#078653" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#078653" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="day" stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis domain={[0, 100]} stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#292D32',
                      borderColor: '#334155',
                      borderRadius: '0.75rem',
                      color: '#FFFFFF',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="attendance"
                    stroke="#078653"
                    strokeWidth={2.75}
                    fillOpacity={1}
                    fill="url(#principalAttGrad)"
                    isAnimationActive={!prefersReducedMotion}
                    animationDuration={1100}
                    animationEasing="ease-out"
                    activeDot={{ r: 5, fill: '#078653', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </ElevatedCard>

        {/* Principal Leave Approval Queue */}
        <ElevatedCard
          title="Pending Approvals Desk"
          subtitle="Leave applications awaiting Principal review"
          action={
            <button
              onClick={() => navigate('/leave/requests')}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
            >
              <span>All Requests</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          }
        >
          <div className="space-y-3 mt-2 max-h-64 overflow-y-auto pr-1">
            {pendingLeaves.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No pending leave approvals right now.
              </div>
            ) : (
              pendingLeaves.slice(0, 4).map((leave: any) => (
                <div key={leave._id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-800">{leave.applicantName}</p>
                      <p className="text-[11px] text-slate-500">
                        {leave.role} · {leave.leaveType} ({leave.days || 1}d)
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {leave.fromDate} → {leave.toDate}
                      </p>
                    </div>
                    <Badge variant="amber" size="sm">PENDING</Badge>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      disabled={processingLeaveId === leave._id}
                      onClick={() => handleLeaveDecision(leave._id, 'APPROVED')}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      disabled={processingLeaveId === leave._id}
                      onClick={() => handleLeaveDecision(leave._id, 'REJECTED')}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </ElevatedCard>
      </div>

      {/* Daily Attendance Oversight & Examination Results */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ElevatedCard
          title="Recent Daily Attendance Logs"
          subtitle="Latest class-wise completed attendance sessions"
          action={
            <button
              onClick={() => navigate('/attendance/report')}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
            >
              <span>Full Logs</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          }
        >
          {recentAttendanceDates.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">No attendance sessions recorded yet.</div>
          ) : (
            <div className="overflow-x-auto mt-2">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Class</th>
                    <th className="py-2 pr-3">P / L / A</th>
                    <th className="py-2 text-right">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {recentAttendanceDates.map((row: any, idx: number) => (
                    <tr key={`${row.date}-${row.gradeClass}-${idx}`} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-3 font-semibold text-slate-700">{row.date}</td>
                      <td className="py-2.5 pr-3 font-bold text-slate-800">{row.gradeClass} ({row.section})</td>
                      <td className="py-2.5 pr-3 text-slate-600">{row.present} / {row.late} / {row.absent}</td>
                      <td className="py-2.5 text-right">
                        <Badge variant={row.rate >= 75 ? 'green' : row.rate >= 50 ? 'amber' : 'red'} size="sm">
                          {row.rate}%
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ElevatedCard>

        <ElevatedCard
          title="Examination Outcomes & Class Strength"
          subtitle="Recent student assessment scores & grade enrollment"
          action={
            <button
              onClick={() => navigate('/exams/results')}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
            >
              <span>Exam Desk</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          }
        >
          <div className="space-y-4 mt-2">
            {classDistribution.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {classDistribution.map((cls: any) => (
                  <span
                    key={cls.gradeClass}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700"
                  >
                    <BookOpen className="w-3 h-3 text-emerald-600" />
                    {cls.gradeClass}: {cls.count}
                  </span>
                ))}
              </div>
            )}

            {recentExamResults.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">No examination results uploaded yet.</div>
            ) : (
              <div className="space-y-2">
                {recentExamResults.slice(0, 4).map((resItem: any) => (
                  <div key={resItem._id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs">
                    <div>
                      <p className="font-bold text-slate-800">{resItem.studentName} <span className="text-slate-400 font-normal">({resItem.gradeClass})</span></p>
                      <p className="text-[11px] text-slate-500">{resItem.examTerm}</p>
                    </div>
                    <div className="text-right">
                      <Badge variant={resItem.status === 'Passed' ? 'green' : 'red'} size="sm">
                        {resItem.percentage}% · {resItem.grade}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </ElevatedCard>
      </div>

      {/* Admissions Pipeline, Official Circulars & Upcoming Events */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ElevatedCard
          title="Admissions Pipeline"
          subtitle="Current intake funnel & status distribution"
          action={
            <button
              onClick={() => navigate('/admissions/applications')}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
            >
              <span>Review Portal</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          }
        >
          <div className="grid grid-cols-2 gap-3 mt-2">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] font-bold uppercase text-slate-400">Under Review</p>
              <p className="text-xl font-black text-slate-800 mt-0.5">{admissionsSummary.underReview || 0}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]">
              <p className="text-[10px] font-bold uppercase text-[#078653]">Total Applicants</p>
              <p className="text-xl font-black text-[#292D32] mt-0.5">{admissionsSummary.total || 0}</p>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <p className="text-[10px] font-bold uppercase text-emerald-700">Enrolled / Accepted</p>
              <p className="text-xl font-black text-emerald-800 mt-0.5">{admissionsSummary.accepted || 0}</p>
            </div>
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
              <p className="text-[10px] font-bold uppercase text-rose-600">Rejected</p>
              <p className="text-xl font-black text-rose-800 mt-0.5">{admissionsSummary.rejected || 0}</p>
            </div>
          </div>
          <div className="mt-4">
            <PillButton variant="outline" size="sm" icon={<UserPlus className="w-4 h-4" />} onClick={() => navigate('/admissions/applications')} className="w-full">
              Manage Admissions ({admissionsSummary.total || 0} Total)
            </PillButton>
          </div>
        </ElevatedCard>

        <ElevatedCard
          title="Active Official Circulars"
          subtitle="Broadcasts published to Notice Board"
          action={
            <button
              onClick={() => navigate('/communication/notices')}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
            >
              <span>Notice Board</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          }
        >
          <div className="space-y-2.5 mt-2">
            {recentNotices.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No active notices posted.</p>
            ) : (
              recentNotices.slice(0, 4).map((notice: any) => (
                <div key={notice._id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-slate-800 line-clamp-1">{notice.title}</p>
                    <Badge variant={notice.priority === 'High' ? 'red' : 'blue'} size="sm">{notice.priority || 'Normal'}</Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5">
                    <Bell className="w-3 h-3 text-emerald-600" /> {notice.audience} · {notice.date}
                  </p>
                </div>
              ))
            )}
          </div>
        </ElevatedCard>

        <ElevatedCard
          title="Upcoming Calendar Events"
          subtitle="Scheduled holidays, meetings & exams"
          action={
            <button
              onClick={() => navigate('/events')}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
            >
              <span>Calendar</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          }
        >
          <div className="space-y-2.5 mt-2">
            {upcomingEvents.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No upcoming calendar events scheduled.</p>
            ) : (
              upcomingEvents.slice(0, 4).map((ev: any) => (
                <div key={ev._id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-800">{ev.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-[#078653]" /> {ev.startDate} · {ev.location || 'Main Campus'}
                    </p>
                  </div>
                  <Badge variant={ev.isHoliday ? 'amber' : 'green'} size="sm">{ev.category}</Badge>
                </div>
              ))
            )}
          </div>
        </ElevatedCard>
      </div>

      {/* Quick Circular Modal */}
      {showCircularModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">Dispatch Principal Circular</h3>
              <button onClick={() => setShowCircularModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handlePostCircular} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Circular Title *</label>
                <input
                  type="text"
                  required
                  value={circularForm.title}
                  onChange={(e) => setCircularForm({ ...circularForm, title: e.target.value })}
                  placeholder="e.g. Annual Academic Review & Parent Meet"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={circularForm.date}
                    onChange={(e) => setCircularForm({ ...circularForm, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Priority</label>
                  <select
                    value={circularForm.priority}
                    onChange={(e) => setCircularForm({ ...circularForm, priority: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Important">Important</option>
                    <option value="High">High / Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Audience</label>
                  <select
                    value={circularForm.audience}
                    onChange={(e) => setCircularForm({ ...circularForm, audience: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  >
                    <option value="All Students & Faculty">Everyone</option>
                    <option value="Faculty & Staff">Faculty Only</option>
                    <option value="All Students">Students Only</option>
                    <option value="Parents">Parents Only</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Circular Message *</label>
                <textarea
                  rows={4}
                  required
                  value={circularForm.content}
                  onChange={(e) => setCircularForm({ ...circularForm, content: e.target.value })}
                  placeholder="Enter full circular instructions..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowCircularModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={postingCircular}>
                  {postingCircular ? 'Publishing...' : 'Publish Circular'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
