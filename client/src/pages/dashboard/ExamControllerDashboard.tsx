import React, { useState, useEffect, useCallback } from 'react';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { Calendar, ClipboardCheck, FileSearch, Plus, Trash2, Users } from 'lucide-react';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { getAllowedGradesForRange, getGradeRangeMeta } from '../../utils/gradeConfig';

export const ExamControllerDashboard: React.FC = () => {
  const { institution } = useAuth();
  const gradeMeta = getGradeRangeMeta(institution?.gradeRange);
  const allowedGrades = getAllowedGradesForRange(institution?.gradeRange);

  const [data, setData] = useState<any>({
    stats: {
      scheduledExams: 0,
      publishedSlots: 0,
      totalSlots: 0,
      resultsRecorded: 0,
      publishedBatches: 0,
      totalStudents: 0,
      avgPercentage: 0,
      passRate: 0,
    },
    slots: [],
    batches: [],
  });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [slotForm, setSlotForm] = useState({
    term: 'Mid-Term 2026',
    subject: '',
    gradeClass: allowedGrades[0] || 'Grade 1',
    section: 'All',
    examDate: new Date().toISOString().split('T')[0],
    startTime: '09:30 AM',
    endTime: '12:30 PM',
    room: 'Exam Hall A',
    seatRange: 'Roll 1 - 40',
    invigilatorName: '',
    status: 'PUBLISHED',
  });

  const flash = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await API.get('/exams/controller/dashboard');
      if (res.data?.data) setData(res.data.data);
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to load examination controller metrics.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  useRealtimeSync(['exam_updated', 'student_updated'], () => {
    void fetchDashboard();
  });

  const handleCreateSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/exams/slots', slotForm);
      flash(res.data?.message || 'Exam hall slot published.');
      setSlotForm((p) => ({ ...p, subject: '' }));
      await fetchDashboard();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Could not create exam slot.', 'error');
    }
  };

  const handleMarkSlotCompleted = async (id: string) => {
    try {
      const res = await API.patch(`/exams/slots/${id}`, { status: 'COMPLETED' });
      flash(res.data?.message || 'Scheduled exam marked as Completed.');
      await fetchDashboard();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to update exam status.', 'error');
    }
  };

  const handleDeleteSlot = async (id: string) => {
    try {
      await API.delete(`/exams/slots/${id}`);
      flash('Exam slot removed.');
      await fetchDashboard();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to remove slot.', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Examination Controller Desk</h1>
        <p className="text-xs font-semibold text-slate-500 mt-1">
          Live exam hall scheduling &amp; invigilator rosters for {gradeMeta.shortLabel}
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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard title="Exam Slots" value={loading ? '...' : String(data.stats.totalSlots)} delayIndex={0} icon={<Calendar className="w-5 h-5" />} badgeText={`${data.stats.publishedSlots} Live`} colorScheme="green" />
        <StatCard title="Marksheets Recorded" value={loading ? '...' : String(data.stats.resultsRecorded)} delayIndex={1} icon={<FileSearch className="w-5 h-5" />} badgeText={`Avg ${data.stats.avgPercentage}%`} colorScheme="blue" />
        <StatCard title="Overall Pass Rate" value={loading ? '...' : `${data.stats.passRate || 0}%`} delayIndex={2} icon={<ClipboardCheck className="w-5 h-5" />} badgeText="Exam Results" colorScheme="indigo" />
        <StatCard title="Enrolled Examinees" value={loading ? '...' : String(data.stats.totalStudents)} delayIndex={3} icon={<Users className="w-5 h-5" />} badgeText="Active" colorScheme="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-6">
          <ElevatedCard title="Schedule Exam Hall & Invigilator" subtitle="Publishes hall timetable in real time to Students & Parents">
            <form onSubmit={handleCreateSlot} className="space-y-3 text-xs mt-2">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Exam Term"
                  value={slotForm.term}
                  onChange={(e) => setSlotForm({ ...slotForm, term: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <select
                  value={slotForm.gradeClass}
                  onChange={(e) => setSlotForm({ ...slotForm, gradeClass: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  {allowedGrades.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Subject (e.g. Mathematics)"
                  value={slotForm.subject}
                  onChange={(e) => setSlotForm({ ...slotForm, subject: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <input
                  type="date"
                  required
                  value={slotForm.examDate}
                  onChange={(e) => setSlotForm({ ...slotForm, examDate: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Start (09:30 AM)"
                  value={slotForm.startTime}
                  onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <input
                  type="text"
                  required
                  placeholder="End (12:30 PM)"
                  value={slotForm.endTime}
                  onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <input
                  type="text"
                  required
                  placeholder="Room/Hall"
                  value={slotForm.room}
                  onChange={(e) => setSlotForm({ ...slotForm, room: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Seat Range (Roll 1 - 40)"
                  value={slotForm.seatRange}
                  onChange={(e) => setSlotForm({ ...slotForm, seatRange: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <input
                  type="text"
                  placeholder="Invigilator Name"
                  value={slotForm.invigilatorName}
                  onChange={(e) => setSlotForm({ ...slotForm, invigilatorName: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <PillButton type="submit" variant="green" size="md" className="w-full" icon={<Plus className="w-4 h-4" />}>
                Publish Exam Hall Slot
              </PillButton>
            </form>
          </ElevatedCard>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <ElevatedCard title="Scheduled Examination Halls" subtitle="Live hall tickets & seating plans stored in MongoDB">
            {data.slots.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No exam hall slots created yet.</p>
            ) : (
              <div className="space-y-2.5 text-xs mt-2">
                {data.slots.map((slot: any) => (
                  <div key={slot._id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-black text-slate-900">
                        {slot.subject} ({slot.gradeClass}) • {slot.term}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        {slot.examDate} • {slot.startTime}–{slot.endTime} • <strong>{slot.room}</strong>
                        {slot.seatRange ? ` (${slot.seatRange})` : ''} {slot.invigilatorName ? `• Invigilator: ${slot.invigilatorName}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={slot.status === 'COMPLETED' ? 'blue' : slot.status === 'PUBLISHED' ? 'green' : 'amber'}>
                        {slot.status}
                      </Badge>
                      {slot.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          onClick={() => void handleMarkSlotCompleted(slot._id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer transition-colors"
                          title="Mark scheduled exam as completed"
                        >
                          Completed
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeleteSlot(slot._id)}
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                        title="Remove slot"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ElevatedCard>
        </div>
      </div>
    </div>
  );
};
