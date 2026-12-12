import React, { useState, useEffect, useCallback } from 'react';
import { Award, CheckCircle2, Medal, Plus, ShieldAlert, Trophy } from 'lucide-react';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

export const ConductMeritPage: React.FC = () => {
  const { user } = useAuth();
  const role = user?.role || 'STUDENT';
  const canLog = ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'WARDEN'].includes(role);

  const [data, setData] = useState<any>({ records: [], leaderboard: [], students: [], netStudentPoints: 0, awaitingApproval: false });
  const [commentById, setCommentById] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [form, setForm] = useState({
    studentId: '',
    house: 'Blue House',
    category: 'MERIT',
    points: 10,
    title: '',
    description: '',
  });

  const flash = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchOverview = useCallback(async () => {
    try {
      const res = await API.get('/conduct/overview');
      setData(res.data || { records: [], leaderboard: [], students: [] });
    } catch (err) {
      console.error('Failed to load conduct ledger', err);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  useRealtimeSync(['conduct_updated'], fetchOverview);

  const handleLog = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/conduct', form);
      flash(res.data?.message || 'Conduct entry saved!');
      setForm({ ...form, title: '', description: '' });
      fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Unable to log conduct entry', 'error');
    }
  };

  const handleAcknowledge = async (id: string) => {
    try {
      const res = await API.patch(`/conduct/${id}/acknowledge`, { parentComment: commentById[id] || '' });
      flash(res.data?.message || 'Acknowledged!');
      fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Unable to acknowledge record', 'error');
    }
  };

  const records: any[] = data.records || [];
  const leaderboard: any[] = data.leaderboard || [];
  const meritsTotal = records.filter((r) => ['MERIT', 'ACHIEVEMENT'].includes(r.category)).length;
  const warningsTotal = records.filter((r) => ['WARNING', 'DISCIPLINE'].includes(r.category)).length;

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Student Merit Points &amp; Conduct Ledger</h1>
        <p className="text-xs font-semibold text-slate-500 mt-1">
          Live MongoDB house standings, positive achievements &amp; transparent parent acknowledgements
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

      {data.awaitingApproval ? (
        <ElevatedCard title="Parent Approval Required">
          <p className="text-xs font-semibold text-amber-700">
            Parent account approval is pending. Conduct notices and merit badges unlock once approved.
          </p>
        </ElevatedCard>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatCard title="Merits & Achievements" value={meritsTotal} icon={<Medal size={20} />} />
            <StatCard title="Conduct Advisories" value={warningsTotal} icon={<ShieldAlert size={20} />} />
            <StatCard
              title={role === 'STUDENT' || role === 'PARENT' ? 'Student Net Points' : 'Top House Leader'}
              value={role === 'STUDENT' || role === 'PARENT' ? data.netStudentPoints ?? 0 : leaderboard[0]?.house || 'No records yet'}
              icon={<Trophy size={20} />}
            />
          </div>

          {leaderboard.length > 0 && (
            <ElevatedCard title="Live House Points Leaderboard" subtitle="Aggregated live from MongoDB ConductRecords">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                {leaderboard.map((h: any, idx: number) => (
                  <div key={h.house} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-slate-900">#{idx + 1} {h.house}</span>
                      <Award size={16} className="text-emerald-600" />
                    </div>
                    <p className="text-xl font-black text-emerald-700 mt-1">{h.netPoints} pts</p>
                    <p className="text-[11px] font-semibold text-slate-500">
                      +{h.meritsCount} merits • {h.warningsCount} advisories
                    </p>
                  </div>
                ))}
              </div>
            </ElevatedCard>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {canLog && (
              <ElevatedCard title="Award Merit or Log Conduct Notice" subtitle="Updates House Board & notifies parents">
                <form onSubmit={handleLog} className="space-y-3 text-xs">
                  <select
                    required
                    value={form.studentId}
                    onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    <option value="">-- Select Student --</option>
                    {(data.students || []).map((s: any) => (
                      <option key={s._id} value={s._id}>
                        {s.name} ({s.gradeClass} {s.section})
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      <option value="MERIT">Positive Merit</option>
                      <option value="ACHIEVEMENT">Achievement / Award</option>
                      <option value="WARNING">Behavioral Warning</option>
                      <option value="DISCIPLINE">Disciplinary Action</option>
                    </select>
                    <select
                      value={form.house}
                      onChange={(e) => setForm({ ...form, house: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      <option value="Blue House">Blue House</option>
                      <option value="Red House">Red House</option>
                      <option value="Green House">Green House</option>
                      <option value="Yellow House">Yellow House</option>
                      <option value="General">General</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={form.points}
                      onChange={(e) => setForm({ ...form, points: Number(e.target.value) })}
                      className="px-3 py-2 rounded-xl border border-slate-200"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Title (e.g. Science Fair Winner)"
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      className="col-span-2 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Details / Remarks..."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                  <PillButton type="submit" variant="green" className="w-full" icon={<Plus size={14} />}>
                    Record Conduct Entry
                  </PillButton>
                </form>
              </ElevatedCard>
            )}

            <ElevatedCard
              title="Conduct &amp; Recognition Feed"
              subtitle={`${records.length} live entries`}
              className={canLog ? 'lg:col-span-2' : 'lg:col-span-3'}
            >
              {records.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">No conduct or merit entries recorded yet.</p>
              ) : (
                <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                  {records.map((r: any) => (
                    <div key={r._id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-slate-900">{r.title}</span>
                            <Badge variant={r.points >= 0 ? 'green' : 'red'}>
                              {r.category} ({r.points >= 0 ? `+${r.points}` : r.points} pts)
                            </Badge>
                          </div>
                          <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                            Student: {r.studentName} ({r.gradeClass} {r.section}) • {r.house} • By {r.recordedByName}
                          </p>
                        </div>
                        {r.parentAcknowledged && (
                          <Badge variant="blue">Parent Acknowledged</Badge>
                        )}
                      </div>
                      {r.description && <p className="text-xs text-slate-600">{r.description}</p>}
                      {r.parentComment && (
                        <p className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-xl">
                          Parent Note: {r.parentComment}
                        </p>
                      )}
                      {role === 'PARENT' && !r.parentAcknowledged && (
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            placeholder="Optional parent remark..."
                            value={commentById[r._id] || ''}
                            onChange={(e) => setCommentById({ ...commentById, [r._id]: e.target.value })}
                            className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
                          />
                          <PillButton size="sm" variant="green" icon={<CheckCircle2 size={13} />} onClick={() => handleAcknowledge(r._id)}>
                            Acknowledge
                          </PillButton>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </ElevatedCard>
          </div>
        </>
      )}
    </div>
  );
};
