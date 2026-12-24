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
import { useNavigate } from 'react-router-dom';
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
  isRead?: boolean;
}

export const NoticeBoardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [audience, setAudience] = useState('All Students & Faculty');
  const [priority, setPriority] = useState<'Normal' | 'Important' | 'Urgent'>('Normal');
  const [noticeDate, setNoticeDate] = useState(() => new Date().toISOString().split('T')[0]);

  const canPostCircular =
    user && ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(String(user.role).toUpperCase());

  const fetchNotices = async () => {
    setLoading(true);
    try {
      const res = await API.get('/notices');
      const items: NoticeItem[] = res.data.notices || [];
      setNotices(items);
      if ((Number(res.data?.unreadCount) || 0) > 0) {
        await API.patch('/notices/read-all');
        setNotices((current) => current.map((notice) => ({ ...notice, isRead: true })));
        window.dispatchEvent(new Event('eduos_notice_reads_updated'));
      }
    } catch (err: any) {
      console.error('Error loading notices:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotices();
    const handleSync = () => fetchNotices();
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'eduos_notices_sync_ts') fetchNotices();
    };
    window.addEventListener('eduos_notices_updated', handleSync);
    window.addEventListener('eduos_events_updated', handleSync);
    window.addEventListener('focus', handleSync);
    window.addEventListener('storage', handleStorage);
    const interval = setInterval(fetchNotices, 20000);
    return () => {
      window.removeEventListener('eduos_notices_updated', handleSync);
      window.removeEventListener('eduos_events_updated', handleSync);
      window.removeEventListener('focus', handleSync);
      window.removeEventListener('storage', handleStorage);
      clearInterval(interval);
    };
  }, []);

  const handleOpenModal = () => {
    setModalError('');
    setNoticeDate(new Date().toISOString().split('T')[0]);
    setIsModalOpen(true);
  };

  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setModalError('Circular Title and Notice Content are required.');
      return;
    }

    setSubmitting(true);
    setModalError('');
    setFeedback(null);

    try {
      const res = await API.post('/notices', {
        title: title.trim(),
        content: content.trim(),
        audience,
        priority,
        date: noticeDate || new Date().toISOString().split('T')[0],
      });

      setFeedback({
        type: 'success',
        message: res.data.message || 'Notice circular published successfully to Notice Board & Calendar!',
      });
      setTitle('');
      setContent('');
      setAudience('All Students & Faculty');
      setPriority('Normal');
      setNoticeDate(new Date().toISOString().split('T')[0]);
      setIsModalOpen(false);
      localStorage.setItem('eduos_notices_sync_ts', String(Date.now()));
      window.dispatchEvent(new Event('eduos_notices_updated'));
      await fetchNotices();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to publish circular. Check permissions and try again.';
      setModalError(msg);
      setFeedback({
        type: 'error',
        message: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteNotice = async (id: string, noticeTitle: string) => {
    if (!window.confirm(`Are you sure you want to delete circular "${noticeTitle}"?`)) return;

    try {
      await API.delete(`/notices/${id}`);
      setFeedback({ type: 'success', message: 'Notice circular removed from Notice Board & Calendar.' });
      localStorage.setItem('eduos_notices_sync_ts', String(Date.now()));
      window.dispatchEvent(new Event('eduos_notices_updated'));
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
              <Sparkles className="w-3 h-3 text-emerald-600" /> Synced with Calendar
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Official announcements and dated circulars (automatically synced with the Events & Academic Calendar)
          </p>
        </div>

        {/* Post New Circular Button */}
        {canPostCircular && (
          <div className="flex items-center gap-2">
            {user?.role === 'INSTITUTION_ADMIN' ? (
              <PillButton
                variant="outline"
                size="sm"
                icon={<Calendar className="w-4 h-4" />}
                onClick={() => navigate('/admin/events')}
              >
                View Calendar
              </PillButton>
            ) : (
              <PillButton
                variant="outline"
                size="sm"
                icon={<Calendar className="w-4 h-4" />}
                onClick={() => navigate('/events')}
              >
                Academic Calendar
              </PillButton>
            )}
            <PillButton
              variant="green"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={handleOpenModal}
            >
              Post New Circular
            </PillButton>
          </div>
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
          <button type="button" onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700 font-black">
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
                        : 'bg-[#D1FAE5] text-[#078653]'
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
                      <span className="flex items-center gap-1 font-bold text-emerald-700">
                        <Calendar className="w-3.5 h-3.5 text-emerald-600" /> Scheduled Date: {n.date}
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
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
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

      {/* Post Circular Modal */}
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
                className="p-1 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleCreateNotice} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Circular Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  placeholder="e.g. Schedule of Annual Sports Meet 2026"
                  className="w-full px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-300 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Notice Date *</label>
                  <input
                    type="date"
                    value={noticeDate}
                    onChange={(e) => setNoticeDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>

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
                <label className="block text-xs font-bold text-slate-700 mb-1">Notice Content *</label>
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
