import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import {
  CheckSquare,
  Calendar,
  Check,
  CheckCircle2,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export const HostelAttendancePage: React.FC = () => {
  const { user } = useAuth();
  const [attendanceDate, setAttendanceDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [attendanceBlockFilter, setAttendanceBlockFilter] = useState('ALL');
  const [attendanceRoomFilter, setAttendanceRoomFilter] = useState('ALL');
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchAttendance = async (dateStr: string) => {
    setLoading(true);
    try {
      const res = await API.get('/hostel/attendance', { params: { date: dateStr } });
      setAttendanceRecords(res.data?.records || []);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch attendance', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendance(attendanceDate);
  }, [attendanceDate]);

  const handleSetStatusForStudent = (
    idx: number,
    status: 'PRESENT' | 'ABSENT' | 'ON_LEAVE' | 'LATE'
  ) => {
    setAttendanceRecords((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], status };
      return next;
    });
  };

  const handleMarkAllPresent = () => {
    setAttendanceRecords((prev) =>
      prev.map((r) => ({ ...r, status: 'PRESENT', remarks: 'Biometric verified at curfew' }))
    );
    showToast('All resident roll-call marked as PRESENT.');
  };

  const handleSaveAttendance = async () => {
    if (attendanceRecords.length === 0) {
      showToast('No attendance records to save.', 'error');
      return;
    }
    setSavingAttendance(true);
    try {
      const res = await API.post('/hostel/attendance', {
        date: attendanceDate,
        records: attendanceRecords,
        verifiedBy: user?.name || 'Chief Hostel Warden',
      });
      showToast(res.data?.message || 'Night roll call saved successfully!');
      fetchAttendance(attendanceDate);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to save attendance.', 'error');
    } finally {
      setSavingAttendance(false);
    }
  };

  const filteredRecords = attendanceRecords.filter((record) =>
    (attendanceBlockFilter === 'ALL' || record.blockName === attendanceBlockFilter) &&
    (attendanceRoomFilter === 'ALL' || record.roomNo === attendanceRoomFilter)
  );

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl shadow-xl text-xs font-bold text-white transition-all transform duration-300 ${
            notification.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{notification.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <CheckSquare className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Hostel Attendance & Roll Call</h1>
            <p className="text-xs text-slate-500 font-medium">Verify physical resident presence before night curfew lockdown</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => fetchAttendance(attendanceDate)}
          >
            Refresh
          </PillButton>
        </div>
      </div>

      {/* Main Attendance Card */}
      <ElevatedCard
        hoverable={false}
        title="Night Curfew Roll Call Verification"
        subtitle={`Roster for ${attendanceDate} — ${filteredRecords.length} records`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="date"
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <select
              value={attendanceBlockFilter}
              onChange={(e) => setAttendanceBlockFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Campus Blocks</option>
              {Array.from(new Set(attendanceRecords.map((r) => r.blockName).filter(Boolean))).map((block) => (
                <option key={block} value={block}>{block}</option>
              ))}
            </select>

            <select value={attendanceRoomFilter} onChange={(event) => setAttendanceRoomFilter(event.target.value)} className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500">
              <option value="ALL">All assigned rooms</option>
              {Array.from(new Set(attendanceRecords.filter((record) => attendanceBlockFilter === 'ALL' || record.blockName === attendanceBlockFilter).map((record) => record.roomNo).filter(Boolean))).map((room) => <option key={room} value={room}>{room}</option>)}
            </select>

            <PillButton
              variant="outline"
              size="sm"
              onClick={handleMarkAllPresent}
              icon={<Check className="w-4 h-4 text-emerald-600" />}
            >
              Mark All Present
            </PillButton>

            <PillButton
              variant="green"
              size="sm"
              disabled={savingAttendance}
              onClick={handleSaveAttendance}
              icon={<CheckCircle2 className="w-4 h-4" />}
            >
              {savingAttendance ? 'Saving...' : 'Save & Submit Attendance'}
            </PillButton>
          </div>
        }
      >
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading attendance roster...</div>
        ) : filteredRecords.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <CheckSquare className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-800">No attendance roster records loaded for this date.</p>
            <p className="text-xs text-slate-400">Ensure active residents exist in the directory.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-3">Roll No</th>
                  <th className="py-3 px-3">Resident Student</th>
                  <th className="py-3 px-3">Room & Block</th>
                  <th className="py-3 px-3">Attendance Status</th>
                  <th className="py-3 px-3">Check Time</th>
                  <th className="py-3 px-3">Warden Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((item) => {
                  const recordIndex = attendanceRecords.findIndex((record) => record.studentRoll === item.studentRoll);
                  return <tr key={item.studentRoll} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-slate-700">{item.studentRoll}</td>
                    <td className="py-3 px-3 font-bold text-slate-900">{item.studentName}</td>
                    <td className="py-3 px-3 text-slate-600">{item.blockName} / {item.roomNo}</td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5">
                        {(['PRESENT', 'ABSENT', 'ON_LEAVE', 'LATE'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleSetStatusForStudent(recordIndex, st)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                              item.status === st
                                ? st === 'PRESENT'
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                : st === 'ABSENT'
                                ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                                : st === 'ON_LEAVE'
                                ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                                : 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {st === 'ON_LEAVE' ? 'Leave' : st}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-500 font-mono">{item.time || '09:30 PM'}</td>
                    <td className="py-3 px-3">
                      <input
                        type="text"
                        value={item.remarks || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAttendanceRecords((prev) => {
                            const next = [...prev];
                            next[recordIndex] = { ...next[recordIndex], remarks: val };
                            return next;
                          });
                        }}
                        placeholder="Notes / Curfew exemption..."
                        className="w-full px-2 py-1 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                      />
                    </td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>
    </div>
  );
};
export default HostelAttendancePage;
