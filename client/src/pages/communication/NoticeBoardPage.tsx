import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Plus,
  Bell,
  Trash2,
  Calendar,
  User,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Megaphone,
  X,
  Send
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';

interface NoticeItem {
  _id: string;
  title: string;
  content: string;
  audience: string;
  author: string;
  authorEmail?: string;
  priority: 'Normal' | 'Important' | 'Urgent';
  date: string;
  createdAt?: string;
}

export const NoticeBoardPage: React.FC = () => {
  const { user } = useAuth();

  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [audience, setAudience] = useState('All Students & Faculty');
  const [priority, setPriority] = useState<'Normal' | 'Important' | 'Urgent'>('Normal');

  const canPostCircular = user && ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(user.role);

  const fetchNotices = async () => {
    setLoading(true);
    try {
      const res = await API.get('/notices');
      setNotices(res.data.notices || []);
    } catch (err: any) {
      console.error('Error loading notices:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotices();
  }, []);

  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await API.post('/notices', {
        title,
        content,
        audience,
        priority,
      });

      setFeedback({
        type: 'success',
        message: res.data.message || 'Notice circular published successfully!',
      });
      setTitle('');
      setContent('');
      setAudience('All Students & Faculty');
      setPriority('Normal');
      setIsModalOpen(false);
      await fetchNotices();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to publish circular.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteNotice = async (id: string, noticeTitle: string) => {
    if (!window.confirm(`Are you sure you want to delete circular "${noticeTitle}"?`)) return;

    try {
      await API.delete(`/notices/${id}`);
      setFeedback({ type: 'success', message: 'Notice circular removed successfully.' });
      await fetchNotices();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to delete notice.',
      });
    }
  };

  const getPriorityBadge = (p: string) => {
    switch (p) {
      case 'Urgent':
        return <Badge variant="red">Urgent</Badge>;
      case 'Important':
        return <Badge variant="amber">Important</Badge>;
      default:
        return <Badge variant="blue">Normal</Badge>;
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Institutional Notice Board</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <Sparkles className="w-3 h-3 text-emerald-600" /> Active
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Official announcements, circulars, and academic broadcasts from the Principal & Administration
          </p>
        </div>

        {/* Post New Circular Button - ONLY for Principal or Admin */}
        {canPostCircular && (
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setIsModalOpen(true)}
          >
            Post New Circular
          </PillButton>
        )}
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
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700 font-black">
            ×
          </button>
        </div>
      )}

      {/* Notices Feed */}
      {loading ? (
        <div className="py-16 text-center text-xs font-bold text-slate-500">
          Loading official circulars...
        </div>
      ) : notices.length === 0 ? (
        <ElevatedCard hoverable={false} className="py-16 text-center space-y-3">
          <Megaphone className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No Circulars Published</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            There are currently no active circulars or announcements posted on the institutional board.
          </p>
        </ElevatedCard>
      ) : (
        <div className="space-y-4">
          {notices.map((n) => (
            <ElevatedCard key={n._id} hoverable className="space-y-3.5 p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                      n.priority === 'Urgent'
                        ? 'bg-rose-100 text-rose-700'
                        : n.priority === 'Important'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    <Bell className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm md:text-base font-black text-slate-900">{n.title}</h3>
                      {getPriorityBadge(n.priority)}
                    </div>
                    <p className="text-[11px] text-slate-400 flex items-center gap-2 flex-wrap">
                      <span className="flex items-center gap-1 font-semibold text-slate-600">
                        <User className="w-3.5 h-3.5 text-slate-400" /> {n.author}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1 font-medium">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" /> {n.date}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="neutral" size="sm">{n.audience}</Badge>
                  {canPostCircular && (
                    <button
                      type="button"
                      onClick={() => handleDeleteNotice(n._id, n.title)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Delete Circular"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                {n.content}
              </div>
            </ElevatedCard>
          ))}
        </div>
      )}

      {/* Post Circular Modal (Restricted to Principal/Admin) */}
      {isModalOpen && canPostCircular && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-emerald-600" />
                Publish Institutional Circular
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNotice} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Circular Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  placeholder="e.g. Schedule of Annual Sports Meet 2026"
                  className="w-full px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-300 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Target Audience</label>
                  <select
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 focus:outline-none focus:border-emerald-500 bg-white"
                  >
                    <option value="All Students & Faculty">All Students & Faculty</option>
                    <option value="Teachers Only">Teachers Only</option>
                    <option value="Students & Parents">Students & Parents</option>
                    <option value="All Institution">All Institution</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as any)}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 focus:outline-none focus:border-emerald-500 bg-white"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Important">Important</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Notice Content</label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required
                  rows={5}
                  placeholder="Type the official message or circular details..."
                  className="w-full px-3.5 py-2.5 text-xs font-normal rounded-xl border border-slate-300 focus:outline-none focus:border-emerald-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <PillButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submitting}
                  icon={<Send className="w-4 h-4" />}
                >
                  {submitting ? 'Publishing...' : 'Publish to Notice Board'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
