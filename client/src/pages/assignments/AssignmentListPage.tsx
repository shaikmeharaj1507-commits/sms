import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Plus,
  Calendar,
  BookOpen,
  Trash2,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
  Eye
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';

export const AssignmentListPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [assignments, setAssignments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // New assignment form fields
  const [form, setForm] = useState({
    title: '',
    subject: 'Mathematics',
    gradeClass: 'Grade 10',
    section: 'A',
    deadline: '',
    totalPoints: 100,
    description: '',
  });

  const isTeacherOrAdmin = user?.role === 'TEACHER' || user?.role === 'INSTITUTION_ADMIN' || user?.role === 'PRINCIPAL' || user?.role === 'SUPER_ADMIN';

  const fetchAssignments = async () => {
    setLoading(true);
    try {
      const res = await API.get('/assignments');
      setAssignments(res.data.assignments || []);
    } catch (err) {
      console.error('Error fetching assignments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignments();
  }, []);

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await API.post('/assignments', form);
      setFeedback({ type: 'success', message: res.data.message || 'Assignment published successfully!' });
      setShowCreateModal(false);
      setForm({
        title: '',
        subject: 'Mathematics',
        gradeClass: 'Grade 10',
        section: 'A',
        deadline: '',
        totalPoints: 100,
        description: '',
      });
      fetchAssignments();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to publish assignment.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAssignment = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this assignment?')) return;
    try {
      await API.delete(`/assignments/${id}`);
      fetchAssignments();
    } catch (err: any) {
      alert('Failed to delete assignment: ' + (err.response?.data?.message || err.message));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Academic Coursework & Assignments</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <Sparkles className="w-3 h-3 text-emerald-600" /> Live
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            {isTeacherOrAdmin
              ? `Faculty Desk: ${user?.name} — Post coursework and homework directly to student dashboards`
              : `Student Portal: ${user?.name} — View and submit active homework assignments assigned by your teachers`}
          </p>
        </div>

        {/* Create Assignment Button: STRICTLY HIDDEN FOR STUDENTS */}
        {isTeacherOrAdmin && (
          <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setShowCreateModal(true)}>
            Post New Assignment
          </PillButton>
        )}
      </div>

      {feedback && (
        <div className={`p-4 rounded-xl text-xs font-bold flex items-center gap-2.5 ${
          feedback.type === 'success' ? 'bg-emerald-50 border border-emerald-200 text-emerald-900' : 'bg-rose-50 border border-rose-200 text-rose-800'
        }`}>
          {feedback.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" /> : <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Modal for Teacher to Create Assignment */}
      {showCreateModal && isTeacherOrAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Post New Assignment</h3>
                <p className="text-xs text-slate-500">Assignment will immediately show in enrolled students' dashboards</p>
              </div>
              <button onClick={() => setShowCreateModal(false)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Assignment Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Trigonometry & Quadratic Equations"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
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
                  <label className="block font-bold text-slate-700 mb-1">Target Class</label>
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
                  <label className="block font-bold text-slate-700 mb-1">Submission Deadline</label>
                  <input
                    type="date"
                    required
                    value={form.deadline}
                    onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Total Max Points</label>
                  <input
                    type="number"
                    min="10"
                    max="1000"
                    value={form.totalPoints}
                    onChange={(e) => setForm({ ...form, totalPoints: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Instructions / Description</label>
                <textarea
                  rows={3}
                  placeholder="Detail instructions for students..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                ></textarea>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting}>
                  {submitting ? 'Publishing...' : 'Publish Assignment'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Coursework Cards List from Database */}
      {loading ? (
        <div className="py-16 text-center space-y-2 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-600 mx-auto" />
          <p className="text-xs font-bold">Loading assignments...</p>
        </div>
      ) : assignments.length === 0 ? (
        <ElevatedCard hoverable={false} className="py-16 text-center space-y-3">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No Coursework Posted Yet</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {isTeacherOrAdmin
              ? "Click 'Post New Assignment' to upload homework tasks for students."
              : "Assignments will appear here as soon as your teachers publish coursework to your class."}
          </p>
        </ElevatedCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {assignments.map((asg) => (
            <ElevatedCard key={asg._id} hoverable className="space-y-4 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full">
                    {asg.subject}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Badge variant={asg.status === 'Active' ? 'green' : 'blue'}>{asg.status}</Badge>
                    {isTeacherOrAdmin && (
                      <button
                        onClick={() => handleDeleteAssignment(asg._id)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                        title="Delete assignment"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-3">
                  <h3 className="text-sm font-bold text-slate-900 leading-snug">{asg.title}</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {asg.gradeClass} {asg.section ? `- ${asg.section}` : ''} • Points: <strong className="text-slate-800">{asg.totalPoints}</strong>
                  </p>
                  {asg.description && (
                    <p className="text-xs text-slate-600 mt-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      {asg.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-500 font-medium">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" /> Due: {asg.deadline}
                </span>
                {isTeacherOrAdmin ? (
                  <PillButton
                    variant="outline"
                    size="sm"
                    icon={<Eye className="w-3.5 h-3.5" />}
                    onClick={() => navigate(`/assignments/${asg._id}`)}
                  >
                    Submissions
                  </PillButton>
                ) : (
                  <span className="text-[11px] font-bold text-emerald-700">By: {asg.teacherName || 'Faculty'}</span>
                )}
              </div>
            </ElevatedCard>
          ))}
        </div>
      )}
    </div>
  );
};
