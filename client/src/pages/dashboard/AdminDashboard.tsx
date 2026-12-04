import React, { useState, useEffect } from 'react';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { Users, GraduationCap, CheckCircle2, IndianRupee, Plus, ArrowUpRight, Calendar, Check } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

export const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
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
  const [dbStatus, setDbStatus] = useState<{ connected: boolean; host?: string; database?: string } | null>(null);
  const [systemAlerts, setSystemAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = React.useCallback(async () => {
    setLoading(true);
    try {
      const [stuRes, tchRes, statusRes, adminDashRes] = await Promise.allSettled([
        API.get('/students'),
        API.get('/teachers'),
        API.get('/db-status'),
        API.get('/admin/dashboard'),
      ]);

      if (stuRes.status === 'fulfilled') {
        setStudents(stuRes.value.data.students || []);
      }
      if (tchRes.status === 'fulfilled') {
        setTeachers(tchRes.value.data.teachers || []);
      }
      if (statusRes.status === 'fulfilled') {
        setDbStatus(statusRes.value.data);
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
    ['leave_updated', 'student_updated', 'notice_updated', 'event_updated', 'allocation_updated', 'finance_updated', 'hostel_updated'],
    () => {
      fetchDashboardData();
    }
  );

  return (
    <div className="space-y-8">
      {/* Dashboard Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Institution Admin Dashboard</h1>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span>{dbStatus?.connected !== false ? 'System Online' : 'System Offline'}</span>
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">Institutional Control Center — Live Academic Overview</p>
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
          badgeText="Live DB"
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

        {/* Action Needed Alerts */}
        <ElevatedCard title="System Action Alerts" subtitle="Live operational tasks & DB status">
          <div className="space-y-3 mt-2">
            <div className={`p-3.5 rounded-xl border flex items-start gap-3 ${
              dbStatus?.connected
                ? 'bg-emerald-50 border-emerald-200/80'
                : 'bg-amber-50 border-amber-200/80'
            }`}>
              <CheckCircle2 className={`w-5 h-5 shrink-0 mt-0.5 ${dbStatus?.connected ? 'text-emerald-600' : 'text-amber-600'}`} />
              <div>
                <p className={`text-xs font-bold ${dbStatus?.connected ? 'text-emerald-900' : 'text-amber-900'}`}>
                  {dbStatus?.connected ? 'Database Connected' : 'Database Status Pending'}
                </p>
                <p className={`text-[11px] mt-0.5 ${dbStatus?.connected ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {dbStatus?.connected
                    ? `Connected to ${dbStatus.database || 'MongoDB'}${adminStats.academicYear ? ` • Session ${adminStats.academicYear}` : ''}`
                    : 'Waiting for live database health confirmation.'}
                </p>
              </div>
            </div>

            {systemAlerts.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 font-medium">
                No urgent pending operational alerts in database.
              </div>
            ) : (
              systemAlerts.slice(0, 3).map((alertItem) => (
                <button
                  key={alertItem.id}
                  type="button"
                  onClick={() => alertItem.route && navigate(alertItem.route)}
                  className="w-full text-left p-3.5 rounded-xl bg-blue-50 hover:bg-blue-100/70 border border-blue-200/80 flex items-start gap-3 transition-colors"
                >
                  <Calendar className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-blue-900">{alertItem.title}</p>
                    <p className="text-[11px] text-blue-700 mt-0.5">{alertItem.description}</p>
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
