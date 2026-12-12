import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, CheckCircle2, Clock, Plus, Users, Video, XCircle } from 'lucide-react';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { getAllowedGradesForRange } from '../../utils/gradeConfig';

export const PtmSchedulerPage: React.FC = () => {
  const { user, institution } = useAuth();
  const role = user?.role || 'PARENT';
  const allowedGrades = getAllowedGradesForRange(institution?.gradeRange);

  const [data, setData] = useState<any>({ sessions: [], slots: [], teachers: [], awaitingApproval: false });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [agendaBySlot, setAgendaBySlot] = useState<Record<string, string>>({});
  const [outcomeBySlot, setOutcomeBySlot] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    title: 'Parent-Teacher Review Meeting',
    date: new Date().toISOString().split('T')[0],
    mode: 'IN_PERSON',
    gradeClass: 'All',
    section: 'All',
    startTime: '09:00',
    endTime: '12:00',
    slotDurationMinutes: 15,
    venueOrLink: 'Academic Block Room 101',
    teacherId: '',
  });

  const flash = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchOverview = useCallback(async () => {
    try {
      const res = await API.get('/ptm/overview');
      setData(res.data || { sessions: [], slots: [], teachers: [] });
    } catch (err) {
      console.error('Failed to load PTM overview', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  useRealtimeSync(['ptm_updated'], fetchOverview);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/ptm/sessions', form);
      flash(res.data?.message || 'PTM slots published!');
      fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to create PTM slots', 'error');
    }
  };

  const handleBookSlot = async (slotId: string) => {
    try {
      const res = await API.post(`/ptm/slots/${slotId}/book`, { agendaNotes: agendaBySlot[slotId] || '' });
      flash(res.data?.message || 'Slot booked!');
      fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Unable to book slot', 'error');
    }
  };

  const handleCompleteSlot = async (slotId: string) => {
    try {
      const res = await API.patch(`/ptm/slots/${slotId}/complete`, { meetingOutcomeNotes: outcomeBySlot[slotId] || '' });
      flash(res.data?.message || 'Outcome recorded!');
      fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Unable to complete slot', 'error');
    }
  };

  const handleCancelSlot = async (slotId: string) => {
    try {
      const res = await API.patch(`/ptm/slots/${slotId}/cancel`);
      flash(res.data?.message || 'Slot cancelled!');
      fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Unable to cancel slot', 'error');
    }
  };

  const slots: any[] = data.slots || [];
  const availableSlots = slots.filter((s) => s.status === 'AVAILABLE');
  const bookedSlots = slots.filter((s) => s.status === 'BOOKED');
  const completedSlots = slots.filter((s) => s.status === 'COMPLETED');
  const canManage = ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'].includes(role);

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">PTM Slot Scheduler &amp; Live Queue</h1>
        <p className="text-xs font-semibold text-slate-500 mt-1">
          Atomic 1-on-1 Parent-Teacher appointments synced live with Campus Reception &amp; Outcomes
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
            Your parent account is awaiting Institution Admin approval before PTM booking unlocks.
          </p>
        </ElevatedCard>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <StatCard title="Available Slots" value={availableSlots.length} icon={<Clock size={20} />} />
            <StatCard title="Booked Meetings" value={bookedSlots.length} icon={<Calendar size={20} />} />
            <StatCard title="Completed PTMs" value={completedSlots.length} icon={<CheckCircle2 size={20} />} />
            <StatCard title="Total Sessions" value={(data.sessions || []).length} icon={<Users size={20} />} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {canManage && (
              <ElevatedCard title="Publish PTM Session &amp; Slots" subtitle="Auto-generates contiguous bookable slots">
                <form onSubmit={handleCreateSession} className="space-y-3 text-xs">
                  <input
                    type="text"
                    required
                    placeholder="Session Title"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                  {role !== 'TEACHER' && (
                    <select
                      required
                      value={form.teacherId}
                      onChange={(e) => setForm({ ...form, teacherId: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      <option value="">-- Select Teacher --</option>
                      {(data.teachers || []).map((t: any) => (
                        <option key={t._id} value={t._id}>{t.name} ({t.department || 'Faculty'})</option>
                      ))}
                    </select>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      required
                      value={form.date}
                      onChange={(e) => setForm({ ...form, date: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-200"
                    />
                    <select
                      value={form.mode}
                      onChange={(e) => setForm({ ...form, mode: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      <option value="IN_PERSON">In-Person Campus</option>
                      <option value="ONLINE">Online Video Link</option>
                      <option value="HYBRID">Hybrid</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="time"
                      required
                      value={form.startTime}
                      onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                      className="px-2 py-2 rounded-xl border border-slate-200"
                    />
                    <input
                      type="time"
                      required
                      value={form.endTime}
                      onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                      className="px-2 py-2 rounded-xl border border-slate-200"
                    />
                    <select
                      value={form.slotDurationMinutes}
                      onChange={(e) => setForm({ ...form, slotDurationMinutes: Number(e.target.value) })}
                      className="px-2 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      <option value={10}>10m</option>
                      <option value={15}>15m</option>
                      <option value={20}>20m</option>
                      <option value={30}>30m</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={form.gradeClass}
                      onChange={(e) => setForm({ ...form, gradeClass: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      <option value="All">All Classes</option>
                      {allowedGrades.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="Section (or All)"
                      value={form.section}
                      onChange={(e) => setForm({ ...form, section: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Room No / Video Meet URL"
                    value={form.venueOrLink}
                    onChange={(e) => setForm({ ...form, venueOrLink: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                  <PillButton type="submit" variant="green" className="w-full" icon={<Plus size={14} />}>
                    Generate Bookable Slots
                  </PillButton>
                </form>
              </ElevatedCard>
            )}

            <ElevatedCard
              title={role === 'PARENT' ? 'Available & My Booked PTM Slots' : 'Live PTM Slots & Appointments'}
              subtitle="Real-time status synced from MongoDB"
              className={canManage ? 'lg:col-span-2' : 'lg:col-span-3'}
            >
              {loading ? (
                <p className="text-xs text-slate-400 py-8 text-center">Loading live PTM slots...</p>
              ) : slots.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">No PTM slots published yet.</p>
              ) : (
                <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
                  {slots.map((s: any) => (
                    <div key={s._id} className="p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-slate-900">
                              {s.date} • {s.startTime} - {s.endTime}
                            </span>
                            <Badge variant={s.status === 'BOOKED' ? 'blue' : s.status === 'COMPLETED' ? 'green' : s.status === 'CANCELLED' ? 'red' : 'neutral'}>
                              {s.status}
                            </Badge>
                          </div>
                          <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                            Faculty: {s.teacherName} • Class: {s.gradeClass} {s.section !== 'All' ? `-${s.section}` : ''} •{' '}
                            <span className="inline-flex items-center gap-1"><Video size={11} /> {s.venueOrLink || s.mode}</span>
                          </p>
                        </div>
                      </div>

                      {s.parentName && (
                        <div className="p-2.5 rounded-xl bg-white border border-slate-200/70 text-[11px]">
                          <p className="font-bold text-slate-800">
                            Parent: {s.parentName} (Student: {s.studentName})
                          </p>
                          {s.agendaNotes && <p className="text-slate-600 mt-0.5">Agenda: {s.agendaNotes}</p>}
                          {s.meetingOutcomeNotes && (
                            <p className="text-emerald-700 font-semibold mt-1">Outcome Summary: {s.meetingOutcomeNotes}</p>
                          )}
                        </div>
                      )}

                      {role === 'PARENT' && s.status === 'AVAILABLE' && (
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            placeholder="Optional discussion agenda..."
                            value={agendaBySlot[s._id] || ''}
                            onChange={(e) => setAgendaBySlot({ ...agendaBySlot, [s._id]: e.target.value })}
                            className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
                          />
                          <PillButton size="sm" variant="green" onClick={() => handleBookSlot(s._id)}>
                            Book Slot
                          </PillButton>
                        </div>
                      )}

                      {role === 'PARENT' && s.status === 'BOOKED' && (
                        <div className="flex justify-end">
                          <PillButton size="sm" variant="outline" icon={<XCircle size={13} />} onClick={() => handleCancelSlot(s._id)}>
                            Release Booking
                          </PillButton>
                        </div>
                      )}

                      {canManage && s.status === 'BOOKED' && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <input
                            type="text"
                            placeholder="Meeting outcome notes..."
                            value={outcomeBySlot[s._id] || ''}
                            onChange={(e) => setOutcomeBySlot({ ...outcomeBySlot, [s._id]: e.target.value })}
                            className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
                          />
                          <PillButton size="sm" variant="green" onClick={() => handleCompleteSlot(s._id)}>
                            Mark Completed
                          </PillButton>
                          <PillButton size="sm" variant="outline" onClick={() => handleCancelSlot(s._id)}>
                            Cancel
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
