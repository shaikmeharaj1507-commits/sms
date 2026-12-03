import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import {
  Calendar,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Sparkles,
  Loader2,
  User
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';

export const AttendanceReportPage: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [myAttendance, setMyAttendance] = useState<any>(null);

  useEffect(() => {
    const fetchAttendance = async () => {
      setLoading(true);
      try {
        const res = await API.get('/attendance/my-attendance');
        setMyAttendance(res.data);
      } catch (err) {
        console.error('Error fetching attendance report:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchAttendance();
  }, []);

  const totalDays = myAttendance?.totalDays || 0;
  const presentCount = myAttendance?.presentCount || 0;
  const absentCount = myAttendance?.absentCount || 0;
  const lateCount = myAttendance?.lateCount || 0;
  const percentage = totalDays > 0 && myAttendance?.percentage != null ? myAttendance.percentage : null;
  const records = myAttendance?.records || [];

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">My Attendance Record</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <Sparkles className="w-3 h-3 text-emerald-600" /> Live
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
            <Calendar className="w-4 h-4 text-blue-600" />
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
