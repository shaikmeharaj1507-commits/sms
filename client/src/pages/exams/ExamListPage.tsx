import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import { X, Calendar, CheckCircle2, AlertCircle, Plus, Trash2, Loader2, Award } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';

export const ExamListPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const canManage = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'].includes(user?.role || '');

  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [form, setForm] = useState({
    term: 'Mid-Term Examinations 2026',
    subject: '',
    gradeClass: 'Grade 10-A',
    date: new Date().toISOString().split('T')[0],
    room: 'Hall A',
    totalMarks: 100,
    status: 'Scheduled' as 'Scheduled' | 'Completed' | 'In-Progress',
  });

  const fetchExams = async () => {
    setLoading(true);
    try {
      const res = await API.get('/exams');
      setExams(res.data?.data || res.data?.exams || []);
    } catch (err) {
      console.error('Error fetching exams:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExams();
  }, []);

  const handleScheduleExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim()) {
      setFeedback({ type: 'error', message: 'Please provide a subject name.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await API.post('/exams', form);
      setFeedback({ type: 'success', message: res.data?.message || `Exam scheduled successfully!` });
      setShowModal(false);
      setForm({
        term: 'Mid-Term Examinations 2026',
        subject: '',
        gradeClass: 'Grade 10-A',
        date: new Date().toISOString().split('T')[0],
        room: 'Hall A',
        totalMarks: 100,
        status: 'Scheduled',
      });
      fetchExams();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to schedule exam.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteExam = async (id: string) => {
    if (!window.confirm('Delete this scheduled examination?')) return;
    try {
      await API.delete(`/exams/${id}`);
      fetchExams();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to delete exam.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Examinations & Marksheet Desk</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">Exam schedules, marks entry, and student report card publishing</p>
        </div>

        <div className="flex items-center gap-3">
          <PillButton variant="outline" size="sm" icon={<Award className="w-4 h-4" />} onClick={() => navigate('/exams/results')}>
            Marksheets & Gradebook
          </PillButton>
          {canManage && (
            <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setShowModal(true)}>
              Schedule Examination
            </PillButton>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl text-xs font-bold flex items-center justify-between shadow-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700 font-black text-sm">
            ×
          </button>
        </div>
      )}

      {/* Schedule Exam Modal */}
      {showModal && canManage && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Schedule New Examination</h3>
                <p className="text-xs text-slate-500">Configure examination date, grade class, and room</p>
              </div>
              <button onClick={() => setShowModal(false)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleScheduleExam} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Examination Term / Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mid-Term Examinations 2026"
                  value={form.term}
                  onChange={(e) => setForm({ ...form, term: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subject *</label>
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
                  <label className="block font-bold text-slate-700 mb-1">Class / Section *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Grade 10-A"
                    value={form.gradeClass}
                    onChange={(e) => setForm({ ...form, gradeClass: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Exam Date</label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Room / Hall</label>
                  <input
                    type="text"
                    placeholder="e.g. Hall A"
                    value={form.room}
                    onChange={(e) => setForm({ ...form, room: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Max Marks</label>
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    required
                    value={form.totalMarks}
                    onChange={(e) => setForm({ ...form, totalMarks: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                >
                  <option value="Scheduled">Scheduled</option>
                  <option value="In-Progress">In-Progress</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting} icon={<Calendar className="w-4 h-4" />}>
                  {submitting ? 'Saving...' : 'Save & Schedule Exam'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      <ElevatedCard hoverable={false}>
        {loading ? (
          <div className="py-12 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> Loading examination timetable...
          </div>
        ) : exams.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-semibold text-slate-700">No examinations scheduled yet.</p>
            <p className="text-[11px] text-slate-400">
              When faculty or administration schedule an examination, the timetable and venue will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold py-3 bg-slate-50/50">
                  <th className="py-3 px-4">Exam Term</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Date & Room</th>
                  <th className="py-3 px-4">Max Marks</th>
                  <th className="py-3 px-4 text-right">Status & Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {exams.map((ex) => (
                  <tr key={ex._id} className="hover:bg-slate-50">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{ex.term}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{ex.subject}</td>
                    <td className="py-3.5 px-4">{ex.gradeClass || ex.class}</td>
                    <td className="py-3.5 px-4">{ex.date} ({ex.room})</td>
                    <td className="py-3.5 px-4 font-bold">{ex.totalMarks} Marks</td>
                    <td className="py-3.5 px-4 text-right flex items-center justify-end gap-2">
                      <Badge variant={ex.status === 'Completed' ? 'green' : ex.status === 'In-Progress' ? 'amber' : 'blue'}>
                        {ex.status}
                      </Badge>
                      {canManage && (
                        <button onClick={() => handleDeleteExam(ex._id)} className="p-1 text-slate-300 hover:text-rose-600" title="Delete Exam">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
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
