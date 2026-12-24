import React, { useState, useEffect } from 'react';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { Users, GraduationCap, CheckCircle2, IndianRupee, Plus, ArrowUpRight, Calendar, Sparkles, Lock } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { getGradeRangeMeta } from '../../utils/gradeConfig';

export const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { institution } = useAuth();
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
  const [studentQuota, setStudentQuota] = useState<{ currentStudents: number; studentLimit: number; planName?: string } | null>(null);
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
    ['leave_updated', 'student_updated', 'notice_updated', 'event_updated', 'allocation_updated', 'finance_updated', 'hostel_updated', 'entitlements_updated', 'parent_approval_updated', 'account_approval_updated'],
    () => {
      fetchDashboardData();
    }
  );

  const gradeMeta = getGradeRangeMeta(institution?.gradeRange);
  const effectiveLimit = studentQuota?.studentLimit || institution?.entitlements?.studentLimit || 300;
  const activePlanName = studentQuota?.planName || institution?.entitlements?.planName || 'Starter School';
  const isAtStudentLimit = students.length >= effectiveLimit;

  return (
    <div className="space-y-8">
      {/* Dashboard Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Institution Admin Dashboard</h1>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>{activePlanName} • {gradeMeta.shortLabel}</span>
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            {institution?.name || 'Institutional Control Center'} — Session {institution?.academicYear || adminStats.academicYear || 'Current'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <PillButton variant="outline" size="sm" icon={<Calendar className="w-4 h-4" />} onClick={() => navigate('/timetable/class')}>
            Manage Timetable
          </PillButton>
          <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => navigate('/students/register')}>
            Register Student
          </PillButton>
        </div>
      </div>

      {/* 3D Elevated Stat Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Students"
          value={loading ? '...' : String(students.length)}
          icon={<Users className="w-6 h-6" />}
          badgeText="Active"
          colorScheme="green"
        />
        <StatCard
          title="Faculty Members"
          value={loading ? '...' : String(teachers.length)}
          icon={<GraduationCap className="w-6 h-6" />}
          badgeText="Staff"
          colorScheme="blue"
        />
        <StatCard
          title="Overall Attendance"
          value={loading ? '...' : `${adminStats.attendanceAverage || 0}%`}
          icon={<CheckCircle2 className="w-6 h-6" />}
          badgeText="Live Rate"
          colorScheme="indigo"
        />
        <StatCard
          title="Fee Collection"
          value={loading ? '...' : `₹${(adminStats.totalRevenue || 0).toLocaleString()}`}
          icon={<IndianRupee className="w-6 h-6" />}
          badgeText="Collected"
          colorScheme="amber"
        />
      </div>

      {/* Charts & Operational Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Attendance Analytics Area Chart */}
        <ElevatedCard
          title="Weekly Attendance Trends"
          subtitle="Percentage of students present Monday to Saturday (Live DB)"
          className="lg:col-span-2"
        >
          <div className="h-64 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={attendanceData}>
                <defs>
                  <linearGradient id="colorAttendance" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22C55E" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#22C55E" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" stroke="#94A3B8" fontSize={12} />
                <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={12} />
                <Tooltip />
                <Area type="monotone" dataKey="attendance" stroke="#22C55E" strokeWidth={3} fillOpacity={1} fill="url(#colorAttendance)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ElevatedCard>

        {/* Institutional Quota & Operational Tasks (No internal DB exposed) */}
        <ElevatedCard title="School Tasks & Plan Quota" subtitle="Enrollment seat limit and pending institutional actions">
          <div className="space-y-3 mt-2">
            <div
              className={`p-3.5 rounded-xl border space-y-2 ${
                isAtStudentLimit ? 'bg-rose-50 border-rose-200/80' : 'bg-emerald-50/70 border-emerald-200/80'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <span className={isAtStudentLimit ? 'text-rose-900' : 'text-emerald-900'}>
                  Student Enrollment Capacity ({activePlanName})
                </span>
                <span className="font-mono">
                  {students.length} / {effectiveLimit}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/80 overflow-hidden border border-slate-200/60">
                <div
                  className={`h-full rounded-full transition-all ${isAtStudentLimit ? 'bg-rose-500' : 'bg-emerald-500'}`}
                  style={{ width: `${Math.min(100, Math.round((students.length / Math.max(1, effectiveLimit)) * 100))}%` }}
                />
              </div>
              {isAtStudentLimit && (
                <button
                  type="button"
                  onClick={() => navigate('/communication/platform-notices')}
                  className="inline-flex items-center gap-1 text-[11px] font-black text-rose-700 hover:underline cursor-pointer"
                >
                  <Lock className="w-3 h-3" /> Limit reached — Request seat extension from Super Admin →
                </button>
              )}
            </div>

            {systemAlerts.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 font-medium">
                All campus admissions, library loans, and fee items are up to date.
              </div>
            ) : (
              systemAlerts.slice(0, 6).map((alertItem) => (
                <button
                  key={alertItem.id}
                  type="button"
                  onClick={() => alertItem.route && navigate(alertItem.route)}
                  className="w-full text-left p-3.5 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-[#A7F3D0] flex items-start gap-3 transition-colors cursor-pointer"
                >
                  <Calendar className="w-5 h-5 text-[#078653] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-[#292D32]">{alertItem.title}</p>
                    <p className="text-[11px] text-[#078653] mt-0.5">{alertItem.description}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </ElevatedCard>
      </div>

      {/* Real Recent Admissions Data Table */}
      <ElevatedCard
        title="Recent Student Enrollments"
        subtitle="Live student records from database"
        action={
          <PillButton variant="ghost" size="sm" icon={<ArrowUpRight className="w-4 h-4" />} onClick={() => navigate('/students')}>
            View All
          </PillButton>
        }
      >
        <div className="overflow-x-auto">
          {students.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No student records found.</p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50">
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
                    className="hover:bg-slate-50/80 transition-all cursor-pointer"
                  >
                    <td className="py-3.5 px-4 font-bold text-slate-900">{stu.studentId}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{stu.name}</td>
                    <td className="py-3.5 px-4">{stu.gradeClass} {stu.section ? `- ${stu.section}` : ''}</td>
                    <td className="py-3.5 px-4 text-slate-500">{stu.parentName || 'N/A'}</td>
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
    </div>
  );
};
