import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import {
  Calendar,
  CheckCircle2,
  XCircle,
  TrendingUp,
  CalendarCheck,
  Loader2,
  User,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

export const AttendanceReportPage: React.FC = () => {
  const { user } = useAuth();
  const isStaff = user && !['STUDENT', 'PARENT'].includes(user.role);
  const [loading, setLoading] = useState(true);
  const [myAttendance, setMyAttendance] = useState<any>(null);
  const [dailySessions, setDailySessions] = useState<any[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [dateFilter, setDateFilter] = useState('');

  const fetchAttendance = async () => {
    setLoading(true);
    try {
      if (isStaff) {
        const res = await API.get('/attendance/dates');
        const sessions = res.data?.sessions || [];
        setDailySessions(sessions);
        if (sessions.length > 0) {
          setExpandedId((prev) => (prev && sessions.some((s: any) => s.id === prev) ? prev : sessions[0].id));
        }
      } else {
        const res = await API.get('/attendance/my-attendance');
        setMyAttendance(res.data);
      }
    } catch (err) {
      console.error('Error fetching attendance report:', err);
    } finally {
      setLoading(false);
    }
  };

  useRealtimeSync(['attendance_updated', 'student_updated'], () => {
    fetchAttendance();
  });

  useEffect(() => {
    fetchAttendance();
    const handleSync = () => fetchAttendance();
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'eduos_attendance_sync_ts') fetchAttendance();
    };
    window.addEventListener('eduos_attendance_updated', handleSync);
    window.addEventListener('focus', handleSync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('eduos_attendance_updated', handleSync);
      window.removeEventListener('focus', handleSync);
      window.removeEventListener('storage', handleStorage);
    };
  }, [isStaff]);

  const totalDays = myAttendance?.totalDays || 0;
  const presentCount = myAttendance?.presentCount || 0;
  const absentCount = myAttendance?.absentCount || 0;
  const lateCount = myAttendance?.lateCount || 0;
  const percentage = totalDays > 0 && myAttendance?.percentage != null ? myAttendance.percentage : null;
  const records = myAttendance?.records || [];

  const recordedDates = Array.from(new Set(dailySessions.map((s) => s.date).filter(Boolean)));
  const filteredSessions = dateFilter
    ? dailySessions.filter((s) => s.date === dateFilter)
    : dailySessions;

  if (isStaff) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">Daily Attendance History</h1>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                <CalendarCheck className="w-3 h-3 text-emerald-600" /> Verified Logs
              </span>
            </div>
            <p className="text-xs font-semibold text-slate-500 mt-1">
              Student-wise attendance records displayed by selected date from MongoDB
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-bold rounded-full border border-slate-200 bg-white"
            >
              <option value="">All Recorded Dates ({recordedDates.length})</option>
              {recordedDates.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-bold rounded-full border border-slate-200 bg-white"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="text-xs font-bold text-emerald-700 hover:underline px-2 cursor-pointer"
              >
                Show All Dates
              </button>
            )}
          </div>
        </div>

        {recordedDates.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Jump to Date:</span>
            {recordedDates.slice(0, 8).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDateFilter((prev) => (prev === d ? '' : d))}
                className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  dateFilter === d
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        )}

        <ElevatedCard
          hoverable={false}
          title={dateFilter ? `Student Attendance on ${dateFilter}` : 'Completed Daily Attendance by Date'}
          subtitle={`Showing ${filteredSessions.length} completed class session(s)`}
        >
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-600" /> Loading daily attendance logs...
            </div>
          ) : filteredSessions.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-slate-500">
              <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-semibold text-slate-600">
                {dateFilter ? `No student attendance recorded for ${dateFilter}.` : 'No daily attendance sessions recorded yet.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredSessions.map((session) => {
                const isExpanded = Boolean(dateFilter) || expandedId === session.id;
                return (
                  <div key={session.id} className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : session.id)}
                      className="w-full p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-black">
                          <Calendar className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-sm font-black text-slate-900">
                            {session.date} • {session.gradeClass} (Section {session.section})
                          </p>
                          <p className="text-[11px] text-slate-500 font-medium">Marked by {session.markedBy}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Badge variant="green">{session.presentCount} Present</Badge>
                        <Badge variant="red">{session.absentCount} Absent</Badge>
                        <Badge variant="amber">{session.lateCount} Late</Badge>
                        <span className="font-black text-slate-800 ml-1">{session.attendanceRate}%</span>
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-slate-100 bg-slate-50/50 p-4 overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-200">
                              <th className="py-2 px-3">Roll No</th>
                              <th className="py-2 px-3">Student Name</th>
                              <th className="py-2 px-3">Status</th>
                              <th className="py-2 px-3 text-right">Remarks</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {session.records.map((rec: any, idx: number) => (
                              <tr key={rec._id || idx}>
                                <td className="py-2 px-3 font-mono font-bold text-slate-700">{rec.rollNo || '-'}</td>
                                <td className="py-2 px-3 font-semibold text-slate-900">{rec.studentName}</td>
                                <td className="py-2 px-3">
                                  <Badge variant={rec.status === 'Present' ? 'green' : rec.status === 'Absent' ? 'red' : 'amber'}>
                                    {rec.status}
                                  </Badge>
                                </td>
                                <td className="py-2 px-3 text-right text-slate-500">{rec.remarks || '-'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </ElevatedCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">My Attendance Record</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <CalendarCheck className="w-3 h-3 text-emerald-600" /> Live
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Real-time daily attendance recorded and uploaded by faculty members
          </p>
        </div>
      </div>

      {/* Analytics KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Attendance Rate</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{percentage !== null ? `${percentage}%` : 'Not Marked'}</p>
          <p className="text-[11px] font-semibold text-emerald-600 mt-1">{percentage !== null ? 'Overall percentage' : 'Awaiting teacher entry'}</p>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Total Sessions</span>
            <Calendar className="w-4 h-4 text-[#078653]" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{totalDays} Sessions</p>
          <p className="text-[11px] font-semibold text-slate-400 mt-1">Recorded by faculty</p>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Present</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-600 mt-2">{presentCount} Days</p>
          <p className="text-[11px] font-semibold text-emerald-600 mt-1">Attended classes</p>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Absent / Late</span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-black text-slate-700 mt-2">{absentCount} Absent • {lateCount} Late</p>
          <p className="text-[11px] font-semibold text-slate-400 mt-1">Logged by teacher</p>
        </ElevatedCard>
      </div>

      {/* Attendance History Card */}
      <ElevatedCard
        hoverable={false}
        title="Detailed Attendance History"
        subtitle={`Live daily classroom attendance records for ${myAttendance?.studentName || user?.name || 'Student'}`}
      >
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <span>Fetching attendance records...</span>
          </div>
        ) : records.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-semibold text-slate-600">No attendance entries uploaded yet.</p>
            <p className="text-[11px] text-slate-400">Attendance marks will appear here when uploaded by your class teacher.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold py-3 bg-slate-50/50">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Marked By Faculty</th>
                  <th className="py-3 px-4 text-right">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {records.map((r: any) => (
                  <tr key={r._id} className="hover:bg-slate-50/80">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{r.date}</td>
                    <td className="py-3.5 px-4">{r.gradeClass} - {r.section || 'A'}</td>
                    <td className="py-3.5 px-4">
                      <Badge
                        variant={
                          r.status === 'Present'
                            ? 'green'
                            : r.status === 'Absent'
                            ? 'red'
                            : r.status === 'Half Day'
                            ? 'blue'
                            : 'amber'
                        }
                      >
                        {r.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>{r.markedBy || 'Teacher'}</span>
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-500">
                      {r.remarks || 'Regular record'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>
    </div>
  );
};
