import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import {
  Clock,
  User,
  Building,
  CheckCircle2,
  Plus,
  Loader2,
  Sparkles,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';

export const TimetableSchedulePage: React.FC = () => {
  const { user } = useAuth();
  const [teachers, setTeachers] = useState<any[]>([]);
  const [selectedFaculty, setSelectedFaculty] = useState('');
  const [slots, setSlots] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    day: 'Monday',
    timeSlot: '',
    periodNumber: 1,
    subject: '',
    gradeClass: '',
    section: '',
    room: '',
    teacherName: user?.name || 'Faculty Member',
  });

  const canManageSchedule = user?.role === 'INSTITUTION_ADMIN' || user?.role === 'PRINCIPAL';

  const loadData = async () => {
    setLoading(true);
    try {
      const [tchRes, timeRes] = await Promise.all([
        API.get('/teachers'),
        API.get('/timetable'),
      ]);

      const tchList = tchRes.data.teachers || [];
      setTeachers(tchList);
      if (tchList.length > 0 && !selectedFaculty) {
        setSelectedFaculty(tchList[0].name);
      }

      setSlots(timeRes.data.timetable || []);
    } catch (err) {
      console.error('Error fetching schedule data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingSlotId) await API.put(`/timetable/${editingSlotId}`, form);
      else await API.post('/timetable', form);
      setShowAddModal(false);
      setEditingSlotId(null);
      setForm({ day: 'Monday', timeSlot: '', periodNumber: 1, subject: '', gradeClass: '', section: '', room: '', teacherName: user?.name || 'Faculty Member' });
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to schedule period');
    } finally {
      setSubmitting(false);
    }
  };

  const editSlot = (slot: any) => {
    setForm({ day: slot.day, timeSlot: slot.timeSlot || '', periodNumber: slot.periodNumber || 1, subject: slot.subject || '', gradeClass: slot.gradeClass || '', section: slot.section || '', room: slot.room || '', teacherName: slot.teacherName || user?.name || 'Faculty Member' });
    setEditingSlotId(slot._id);
    setShowAddModal(true);
  };

  const deleteSlot = async (slot: any) => {
    if (!window.confirm(`Remove ${slot.subject} from ${slot.day} at ${slot.timeSlot}?`)) return;
    try { await API.delete(`/timetable/${slot._id}`); await loadData(); }
    catch (err: any) { alert(err.response?.data?.message || 'Unable to delete this timetable period.'); }
  };

  const filteredSlots = selectedFaculty
    ? slots.filter(s => s.teacherName?.toLowerCase().includes(selectedFaculty.toLowerCase()))
    : slots;

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Faculty & Room Schedule Master</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <Sparkles className="w-3 h-3 text-emerald-600" /> Active
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Weekly teaching load distributions and room allocations
          </p>
        </div>

        {canManageSchedule && (
          <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setShowAddModal(true)}>
            Schedule Period
          </PillButton>
        )}
      </div>

      {/* Modal for Scheduling Slot */}
      {showAddModal && canManageSchedule && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">{editingSlotId ? 'Edit Timetable Period' : 'Schedule New Lecture Period'}</h3>
                <p className="text-xs text-slate-500">Set the day, start and end time, and class details.</p>
              </div>
              <button onClick={() => { setShowAddModal(false); setEditingSlotId(null); }} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSlot} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Day of Week</label>
                  <select
                    value={form.day}
                    onChange={(e) => setForm({ ...form, day: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  >
                    {days.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Time Slot</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 09:00 AM - 09:45 AM"
                    value={form.timeSlot}
                    onChange={(e) => setForm({ ...form, timeSlot: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subject</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mathematics"
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Class / Section</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Grade 10"
                    value={form.gradeClass}
                    onChange={(e) => setForm({ ...form, gradeClass: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Classroom / Room</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Room 204"
                    value={form.room}
                    onChange={(e) => setForm({ ...form, room: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Instructor</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Faculty Name"
                    value={form.teacherName}
                    onChange={(e) => setForm({ ...form, teacherName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <PillButton type="button" variant="outline" size="sm" onClick={() => { setShowAddModal(false); setEditingSlotId(null); }}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting}>
                  {submitting ? 'Saving...' : editingSlotId ? 'Save Changes' : 'Save Period'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Selector & Status Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <ElevatedCard hoverable={false} className="md:col-span-2 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <User className="w-5 h-5 text-emerald-600 shrink-0" />
            <div className="flex-1">
              <label className="block text-xs font-bold text-slate-700 mb-1">Filter by Instructor</label>
              {teachers.length > 0 ? (
                <select
                  value={selectedFaculty}
                  onChange={(e) => setSelectedFaculty(e.target.value)}
                  className="w-full px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-emerald-500"
                >
                  <option value="">All Instructors</option>
                  {teachers.map(t => (
                    <option key={t._id || t.email} value={t.name}>
                      {t.name} ({t.department || 'Faculty'})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  placeholder="Filter by instructor name..."
                  value={selectedFaculty}
                  onChange={(e) => setSelectedFaculty(e.target.value)}
                  className="w-full px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-800"
                />
              )}
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-4 flex items-center gap-3 bg-emerald-50/50 border border-emerald-200/60">
          <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0" />
          <div>
            <p className="text-xs font-black text-emerald-900">Live Schedule</p>
            <p className="text-[11px] text-emerald-700 font-medium">{slots.length} period(s) scheduled.</p>
          </div>
        </ElevatedCard>
      </div>

      {/* Schedule Grid by Day */}
      {loading ? (
        <div className="py-16 text-center space-y-2 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-600 mx-auto" />
          <p className="text-xs font-bold">Loading schedule slots...</p>
        </div>
      ) : filteredSlots.length === 0 ? (
        <ElevatedCard hoverable={false} className="py-16 text-center space-y-2 text-slate-500">
          <Clock className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-800">No scheduled periods found.</p>
          <p className="text-xs text-slate-400">
            {canManageSchedule
              ? "Click 'Schedule Period' to allocate lecture hours."
              : "Faculty schedules will show here once configured."}
          </p>
        </ElevatedCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredSlots.map((slot) => (
            <ElevatedCard key={slot._id} hoverable className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-100/80 px-2.5 py-0.5 rounded-full">
                    {slot.day}
                  </span>
                  <span className="flex items-center gap-1 text-xs font-bold text-slate-500">
                    <Clock className="w-3.5 h-3.5 text-[#078653]" /> {slot.timeSlot}
                  </span>
                </div>

                <h3 className="text-base font-black text-slate-900 mt-2">{slot.subject}</h3>
                <p className="text-xs font-semibold text-slate-600 mt-0.5">{slot.gradeClass} {slot.section ? `- ${slot.section}` : ''}</p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-500 font-medium">
                  <Building className="w-4 h-4 text-emerald-600" /> Venue: <strong className="text-slate-800">{slot.room}</strong>
                </span>
                <span className="font-bold text-emerald-700">{slot.teacherName}</span>
              </div>
              {canManageSchedule && <div className="mt-3 flex justify-end gap-2"><button type="button" onClick={() => editSlot(slot)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:border-emerald-300 hover:text-emerald-700">Edit Period</button><button type="button" onClick={() => deleteSlot(slot)} className="rounded-lg border border-rose-200 px-3 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-50">Delete</button></div>}
            </ElevatedCard>
          ))}
        </div>
      )}
    </div>
  );
};
