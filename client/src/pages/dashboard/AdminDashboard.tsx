import React, { useState, useEffect, useMemo } from 'react';
import { motion, MotionConfig, useReducedMotion } from 'framer-motion';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Users,
  GraduationCap,
  CheckCircle2,
  IndianRupee,
  Plus,
  ArrowUpRight,
  Calendar,
  Sparkles,
  Lock,
  ChevronRight,
  BarChart3,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { getGradeRangeMeta } from '../../utils/gradeConfig';

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ value?: number }>;
  label?: string;
}

const AttendanceTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  const pct = Number(payload[0]?.value ?? 0);
  return (
    <div className="rounded-xl bg-[#292D32] text-white px-3.5 py-2 shadow-lg border border-slate-700/80 text-xs">
      <p className="font-semibold text-slate-300">{label}</p>
      <p className="font-extrabold text-emerald-400 tabular-nums mt-0.5">{pct}% Present</p>
    </div>
  );
};

export const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { institution } = useAuth();
  const prefersReducedMotion = useReducedMotion();

  const [students, setStudents] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [adminStats, setAdminStats] = useState<any>({
    totalRevenue: 0,
    attendanceAverage: 0,
  });
  const [attendanceData, setAttendanceData] = useState<any[]>([
    { day: 'Mon', attendance: 0 },
    { day: 'Tue', attendance: 0 },
    { day: 'Wed', attendance: 0 },
    { day: 'Thu', attendance: 0 },
    { day: 'Fri', attendance: 0 },
    { day: 'Sat', attendance: 0 },
  ]);
  const [studentQuota, setStudentQuota] = useState<{
    currentStudents: number;
    studentLimit: number;
    planName?: string;
  } | null>(null);
  const [systemAlerts, setSystemAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = React.useCallback(async () => {
    setLoading(true);
    try {
      const [stuRes, tchRes, adminDashRes] = await Promise.allSettled([
        API.get('/students'),
        API.get('/teachers'),
        API.get('/admin/dashboard'),
      ]);

      if (stuRes.status === 'fulfilled') {
        setStudents(stuRes.value.data.students || []);
        if (stuRes.value.data.quota) {
          setStudentQuota(stuRes.value.data.quota);
        }
      }
      if (tchRes.status === 'fulfilled') {
        setTeachers(tchRes.value.data.teachers || []);
      }
      if (adminDashRes.status === 'fulfilled' && adminDashRes.value.data?.data) {
        const d = adminDashRes.value.data.data;
        if (d.stats) setAdminStats(d.stats);
        if (d.weeklyAttendance && d.weeklyAttendance.length > 0) {
          setAttendanceData(d.weeklyAttendance);
        }
        if (Array.isArray(d.systemAlerts)) {
          setSystemAlerts(d.systemAlerts);
        }
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  useRealtimeSync(
    [
      'leave_updated',
      'student_updated',
      'notice_updated',
      'event_updated',
      'allocation_updated',
      'finance_updated',
      'hostel_updated',
      'entitlements_updated',
      'parent_approval_updated',
      'account_approval_updated',
    ],
    () => {
      fetchDashboardData();
    }
  );

  const gradeMeta = getGradeRangeMeta(institution?.gradeRange);
  const effectiveLimit = studentQuota?.studentLimit || institution?.entitlements?.studentLimit || 300;
  const activePlanName = studentQuota?.planName || institution?.entitlements?.planName || 'Starter School';
  const enrolledCount = studentQuota?.currentStudents ?? students.length;
  const remainingCapacity = Math.max(0, effectiveLimit - enrolledCount);
  const capacityPercent = Math.min(100, Math.round((enrolledCount / Math.max(1, effectiveLimit)) * 100));
  const isAtStudentLimit = enrolledCount >= effectiveLimit;

  const hasAttendanceRecords = useMemo(
    () =>
      attendanceData.some((pt) => Number(pt.attendance || 0) > 0) ||
      Number(adminStats.attendanceAverage || 0) > 0,
    [attendanceData, adminStats.attendanceAverage]
  );

  const sectionFade = (delay: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] as const },
        };

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-7">
        {/* Dashboard Top Header */}
        <motion.div
          {...sectionFade(0)}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">
                Institution Admin Dashboard
              </h1>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#D1FAE5]/75 text-[#078653] border border-[#078653]/20">
                <Sparkles className="w-3.5 h-3.5 text-[#078653]" />
                <span>
                  {activePlanName} • {gradeMeta.shortLabel}
                </span>
              </span>
            </div>
            <p className="text-xs font-semibold text-[#64748B] mt-1.5">
              {institution?.name || 'Institutional Control Center'} — Session{' '}
              {institution?.academicYear || adminStats.academicYear || 'Current'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <PillButton
              variant="outline"
              size="sm"
              icon={<Calendar className="w-4 h-4" />}
              onClick={() => navigate('/timetable/class')}
            >
              Manage Timetable
            </PillButton>
            <PillButton
              variant="green"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => navigate('/students/register')}
            >
              Register Student
            </PillButton>
          </div>
        </motion.div>

        {/* Staggered Count-Up Stat Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          <StatCard
            title="Total Students"
            numericValue={students.length}
            loading={loading}
            delayIndex={0}
            icon={<Users className="w-6 h-6" />}
            badgeText="Active"
            colorScheme="green"
          />
          <StatCard
            title="Faculty Members"
            numericValue={teachers.length}
            loading={loading}
            delayIndex={1}
            icon={<GraduationCap className="w-6 h-6" />}
            badgeText="Staff"
            colorScheme="blue"
          />
          <StatCard
            title="Overall Attendance"
            numericValue={Number(adminStats.attendanceAverage || 0)}
            suffix="%"
            loading={loading}
            delayIndex={2}
            icon={<CheckCircle2 className="w-6 h-6" />}
            badgeText="Live Rate"
            colorScheme="indigo"
          />
          <StatCard
            title="Fee Collection"
            numericValue={Number(adminStats.totalRevenue || 0)}
            prefix="₹"
            loading={loading}
            delayIndex={3}
            icon={<IndianRupee className="w-6 h-6" />}
            badgeText="Collected"
            colorScheme="amber"
          />
        </div>

        {/* Charts & Operational Widgets */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Attendance Analytics Area Chart */}
          <motion.div {...sectionFade(0.18)} className="lg:col-span-2">
            <ElevatedCard
              title="Weekly Attendance Trends"
              subtitle="Percentage of students present Monday to Saturday (Live DB)"
              action={
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#078653] bg-[#ECFDF5] border border-[#078653]/15 px-2.5 py-1 rounded-full tabular-nums">
                  Avg {Number(adminStats.attendanceAverage || 0)}%
                </span>
              }
              className="h-full"
            >
              {!loading && !hasAttendanceRecords ? (
                <div className="h-64 mt-3 rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC]/80 flex flex-col items-center justify-center text-center px-6">
                  <div className="w-11 h-11 rounded-2xl bg-[#D1FAE5]/70 text-[#078653] flex items-center justify-center mb-3">
                    <BarChart3 className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-bold text-[#292D32]">No attendance records logged yet</p>
                  <p className="text-xs text-[#64748B] max-w-sm mt-1 leading-relaxed">
                    Once faculty submit daily class attendance, live Monday–Saturday trends will plot here automatically.
                  </p>
                  <div className="mt-4">
                    <PillButton
                      variant="outline"
                      size="sm"
                      icon={<CheckCircle2 className="w-3.5 h-3.5 text-[#078653]" />}
                      onClick={() => navigate('/attendance/mark')}
                    >
                      Mark Daily Attendance
                    </PillButton>
                  </div>
                </div>
              ) : (
                <div className="h-64 mt-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={attendanceData} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorAttendanceAdmin" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#078653" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#078653" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#E2E8F0" />
                      <XAxis
                        dataKey="day"
                        stroke="#64748B"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        stroke="#64748B"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(val) => `${val}%`}
                      />
                      <Tooltip content={<AttendanceTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="attendance"
                        stroke="#078653"
                        strokeWidth={2.75}
                        fillOpacity={1}
                        fill="url(#colorAttendanceAdmin)"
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
          </motion.div>

          {/* Institutional Quota & Operational Tasks */}
          <motion.div {...sectionFade(0.24)}>
            <ElevatedCard
              title="School Tasks & Plan Quota"
              subtitle="Enrollment seat limit and pending institutional actions"
              action={
                systemAlerts.length > 0 ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 tabular-nums">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    {systemAlerts.length} Pending
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#D1FAE5] text-[#078653]">
                    Up to date
                  </span>
                )
              }
              className="h-full"
            >
              <div className="space-y-3.5 mt-1">
                <div
                  className={`p-4 rounded-xl border space-y-2.5 transition-colors ${
                    isAtStudentLimit
                      ? 'bg-rose-50/90 border-rose-200'
                      : 'bg-[#ECFDF5]/80 border-[#078653]/15'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-bold">
                    <span className={isAtStudentLimit ? 'text-rose-900' : 'text-[#292D32]'}>
                      Student Capacity ({activePlanName})
                    </span>
                    <span className="font-mono tabular-nums text-[#078653]">
                      {enrolledCount} / {effectiveLimit}
                    </span>
                  </div>

                  <div className="w-full h-2.5 rounded-full bg-white overflow-hidden border border-[#E2E8F0]">
                    <motion.div
                      initial={prefersReducedMotion ? false : { width: 0 }}
                      animate={{ width: `${capacityPercent}%` }}
                      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                      className={`h-full rounded-full ${
                        isAtStudentLimit
                          ? 'bg-rose-500'
                          : 'bg-gradient-to-r from-[#078653] to-emerald-500'
                      }`}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
                    <span className={isAtStudentLimit ? 'text-rose-700' : 'text-[#64748B]'}>
                      {remainingCapacity} seat{remainingCapacity === 1 ? '' : 's'} remaining
                    </span>
                    <span className={isAtStudentLimit ? 'text-rose-800 font-bold' : 'text-[#078653] font-bold'}>
                      {capacityPercent}% utilized
                    </span>
                  </div>

                  {isAtStudentLimit && (
                    <button
                      type="button"
                      onClick={() => navigate('/communication/platform-notices')}
                      className="inline-flex items-center gap-1 text-[11px] font-black text-rose-700 hover:underline cursor-pointer pt-0.5"
                    >
                      <Lock className="w-3 h-3" /> Limit reached — Request seat extension from Super Admin →
                    </button>
                  )}
                </div>

                {systemAlerts.length === 0 ? (
                  <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#64748B] font-medium flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#078653] shrink-0" />
                    <span>All campus admissions, library loans, and fee items are up to date.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {systemAlerts.slice(0, 6).map((alertItem) => (
                      <button
                        key={alertItem.id}
                        type="button"
                        onClick={() => alertItem.route && navigate(alertItem.route)}
                        className="group w-full text-left p-3.5 rounded-xl bg-white hover:bg-[#ECFDF5] border border-[#E2E8F0] hover:border-[#078653]/30 flex items-start justify-between gap-2.5 transition-all duration-200 cursor-pointer shadow-2xs"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span className="mt-1.5 w-2 h-2 rounded-full bg-amber-500 ring-4 ring-amber-100 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#292D32] truncate">{alertItem.title}</p>
                            <p className="text-[11px] text-[#078653] font-medium mt-0.5 line-clamp-2">
                              {alertItem.description}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#078653] group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </ElevatedCard>
          </motion.div>
        </div>

        {/* Real Recent Student Enrollments Data Table */}
        <motion.div {...sectionFade(0.3)}>
          <ElevatedCard
            title="Recent Student Enrollments"
            subtitle="Live student records from database"
            action={
              <PillButton
                variant="ghost"
                size="sm"
                icon={<ArrowUpRight className="w-4 h-4" />}
                onClick={() => navigate('/students')}
              >
                View All
              </PillButton>
            }
          >
            <div className="overflow-x-auto">
              {students.length === 0 && !loading ? (
                <div className="py-10 text-center space-y-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center mx-auto text-[#078653]">
                    <Users className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-bold text-[#292D32]">No student records found yet.</p>
                  <p className="text-[11px] text-[#64748B]">
                    Register your first student to populate live campus enrollments.
                  </p>
                  <div className="pt-1">
                    <PillButton
                      variant="green"
                      size="sm"
                      icon={<Plus className="w-3.5 h-3.5" />}
                      onClick={() => navigate('/students/register')}
                    >
                      Register Student
                    </PillButton>
                  </div>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-[11px] font-bold uppercase tracking-wider text-[#64748B] bg-[#F8FAFC]">
                      <th className="py-3 px-4 rounded-l-xl">Student ID</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Class / Program</th>
                      <th className="py-3 px-4">Guardian</th>
                      <th className="py-3 px-4 rounded-r-xl text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                    {students.slice(0, 6).map((stu) => (
                      <tr
                        key={stu._id || stu.studentId}
                        onClick={() => navigate(`/students/${stu.studentId}`)}
                        className="group hover:bg-[#ECFDF5]/45 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 font-bold text-[#292D32] font-mono tabular-nums">
                          {stu.studentId}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-[#292D32] group-hover:text-[#078653] transition-colors">
                          {stu.name}
                        </td>
                        <td className="py-3.5 px-4">
                          {stu.gradeClass} {stu.section ? `- ${stu.section}` : ''}
                        </td>
                        <td className="py-3.5 px-4 text-[#64748B]">{stu.parentName || 'N/A'}</td>
                        <td className="py-3.5 px-4 text-right">
                          <Badge variant={stu.status === 'Active' ? 'green' : 'amber'}>
                            {stu.status || 'Active'}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </ElevatedCard>
        </motion.div>
      </div>
    </MotionConfig>
  );
};
