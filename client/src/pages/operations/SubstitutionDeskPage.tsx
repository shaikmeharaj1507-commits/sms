import React, { useState, useEffect, useCallback } from 'react';
import { CalendarCheck, CheckCircle2, Clock, UserCheck, Users } from 'lucide-react';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

export const SubstitutionDeskPage: React.FC = () => {
  const { user } = useAuth();
  const role = user?.role || 'TEACHER';
  const canAssign = ['INSTITUTION_ADMIN', 'PRINCIPAL'].includes(role);

  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [overview, setOverview] = useState<any>({ substitutions: [], teachers: [] });
  const [suggestions, setSuggestions] = useState<any>({ uncoveredPeriods: [], absentLeaves: [], dayOfWeek: '' });
  const [selectedSubByKey, setSelectedSubByKey] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const flash = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchAll = useCallback(async () => {
    try {
      const ovRes = await API.get('/substitutions/overview', { params: { date: selectedDate } });
      setOverview(ovRes.data || { substitutions: [], teachers: [] });
      if (canAssign) {
        const sugRes = await API.get('/substitutions/suggestions', { params: { date: selectedDate } });
        setSuggestions(sugRes.data || { uncoveredPeriods: [], absentLeaves: [] });
      }
    } catch (err) {
      console.error('Failed to load substitution desk', err);
    }
  }, [selectedDate, canAssign]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useRealtimeSync(['substitution_updated', 'leave_updated'], fetchAll);

  const handleAssign = async (periodSlot: any, key: string) => {
    const substituteTeacherId = selectedSubByKey[key];
    if (!substituteTeacherId) {
      flash('Please select a free teacher to assign cover.', 'error');
      return;
    }
    try {
      const res = await API.post('/substitutions', {
        ...periodSlot,
        substituteTeacherId,
      });
      flash(res.data?.message || 'Proxy cover assigned!');
      fetchAll();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Unable to assign substitution', 'error');
    }
  };

  const handleUpdateStatus = async (id: string, status: string) => {
    try {
      const res = await API.patch(`/substitutions/${id}/status`, { status });
      flash(res.data?.message || `Updated status to ${status}`);
      fetchAll();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Unable to update substitution status', 'error');
    }
  };

  const subs: any[] = overview.substitutions || [];
  const uncovered: any[] = suggestions.uncoveredPeriods || [];

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Teacher Substitution &amp; Proxy Cover Desk</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Matches approved Teacher Leave Requests against Timetable periods &amp; conflict-free faculty in MongoDB
          </p>
        </div>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold"
        />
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Teachers On Approved Leave" value={(suggestions.absentLeaves || []).length} icon={<Clock size={20} />} />
        <StatCard title="Uncovered Class Periods" value={uncovered.length} icon={<Users size={20} />} />
        <StatCard title="Assigned Proxy Covers" value={subs.length} icon={<CalendarCheck size={20} />} />
      </div>

      {canAssign && (
        <ElevatedCard
          title={`Uncovered Timetable Periods (${selectedDate} • ${suggestions.dayOfWeek || ''})`}
          subtitle="Free teachers shown below have zero overlapping Timetable or Substitution slots"
        >
          {uncovered.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              All scheduled periods for teachers on approved leave on {selectedDate} are covered (or none scheduled).
            </p>
          ) : (
            <div className="space-y-3">
              {uncovered.map((u: any, idx: number) => {
                const key = `${u.absentTeacherEmail}-${u.period}-${u.gradeClass}-${idx}`;
                return (
                  <div key={key} className="p-3.5 rounded-2xl border border-amber-200 bg-amber-50/40 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-black text-slate-900">
                        {u.gradeClass}-{u.section} • {u.subject} ({u.period} / {u.timeSlot})
                      </p>
                      <p className="text-[11px] font-semibold text-slate-600">
                        Absent Faculty: {u.absentTeacherName} • Free Candidates Found: {u.freeTeachers?.length || 0}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedSubByKey[key] || ''}
                        onChange={(e) => setSelectedSubByKey({ ...selectedSubByKey, [key]: e.target.value })}
                        className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                      >
                        <option value="">-- Choose Free Teacher --</option>
                        {(u.freeTeachers || []).map((t: any) => (
                          <option key={t._id} value={t._id}>
                            {t.name} ({t.department || 'Faculty'})
                          </option>
                        ))}
                      </select>
                      <PillButton size="sm" variant="green" icon={<UserCheck size={13} />} onClick={() => handleAssign(u, key)}>
                        Assign Proxy
                      </PillButton>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ElevatedCard>
      )}

      <ElevatedCard title={`Substitution Schedule (${selectedDate})`} subtitle="Real-time cover roster">
        {subs.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">No substitutions recorded for {selectedDate}.</p>
        ) : (
          <div className="space-y-2.5">
            {subs.map((s: any) => (
              <div key={s._id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-slate-900">
                      {s.gradeClass}-{s.section} • {s.subject}
                    </span>
                    <Badge variant={s.status === 'COMPLETED' ? 'green' : s.status === 'ACKNOWLEDGED' ? 'blue' : 'amber'}>
                      {s.status}
                    </Badge>
                  </div>
                  <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                    {s.period} ({s.timeSlot || s.dayOfWeek}) • Cover: <strong className="text-emerald-700">{s.substituteTeacherName}</strong> (for {s.absentTeacherName})
                  </p>
                </div>
                {role === 'TEACHER' && s.status !== 'COMPLETED' && s.status !== 'CANCELLED' && (
                  <div className="flex gap-2">
                    {s.status === 'ASSIGNED' && (
                      <PillButton size="sm" variant="outline" onClick={() => handleUpdateStatus(s._id, 'ACKNOWLEDGED')}>
                        Acknowledge Cover
                      </PillButton>
                    )}
                    <PillButton size="sm" variant="green" icon={<CheckCircle2 size={13} />} onClick={() => handleUpdateStatus(s._id, 'COMPLETED')}>
                      Mark Covered
                    </PillButton>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </ElevatedCard>
    </div>
  );
};
