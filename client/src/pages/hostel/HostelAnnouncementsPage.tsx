import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  Bell,
  Plus,
  Trash2,
  Pin,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export const HostelAnnouncementsPage: React.FC = () => {
  const { user } = useAuth();
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [hostelBlocks, setHostelBlocks] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [announcementCategoryFilter, setAnnouncementCategoryFilter] = useState('ALL');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);
  const [submittingAnnouncement, setSubmittingAnnouncement] = useState(false);

  const [announcementForm, setAnnouncementForm] = useState({
    title: '',
    content: '',
    category: 'Curfew & Rules',
    priority: 'NORMAL',
    targetAudience: 'ALL_RESIDENTS',
    isPinned: false,
  });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchAnnouncements = async () => {
    setLoading(true);
    try {
      const res = await API.get('/hostel/announcements');
      setAnnouncements(res.data?.data || res.data?.announcements || []);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch announcements', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
    API.get('/hostel/rooms').then((res) => {
      const rooms = res.data?.rooms || res.data?.data || [];
      setHostelBlocks(Array.from(new Set(rooms.map((room: any) => room.blockName).filter(Boolean))));
    }).catch(() => setHostelBlocks([]));
  }, []);

  const handleCreateAnnouncementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementForm.title.trim() || !announcementForm.content.trim()) {
      showToast('Title and announcement content are required.', 'error');
      return;
    }
    setSubmittingAnnouncement(true);
    try {
      const payload = {
        ...announcementForm,
        postedBy: user?.name || 'Chief Hostel Warden',
      };
      const res = await API.post('/hostel/announcements', payload);
      showToast(res.data?.message || 'Notice broadcasted to all residents!');
      setShowAnnouncementModal(false);
      setAnnouncementForm({
        title: '',
        content: '',
        category: 'Curfew & Rules',
        priority: 'NORMAL',
        targetAudience: 'ALL_RESIDENTS',
        isPinned: false,
      });
      fetchAnnouncements();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to post announcement.', 'error');
    } finally {
      setSubmittingAnnouncement(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!window.confirm('Delete this notice?')) return;
    try {
      const res = await API.delete(`/hostel/announcements/${id}`);
      showToast(res.data?.message || 'Notice removed.');
      fetchAnnouncements();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to delete notice.', 'error');
    }
  };

  const filteredAnnouncements = announcements.filter(
    (a) => announcementCategoryFilter === 'ALL' || a.category === announcementCategoryFilter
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
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
            <Bell className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Hostel Announcements & Circulars</h1>
            <p className="text-xs text-slate-500 font-medium">Publish room inspection notices, curfew revisions, maintenance blackouts, and emergency instructions</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchAnnouncements}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowAnnouncementModal(true)}
          >
            Post Announcement
          </PillButton>
        </div>
      </div>

      {/* Directory Card */}
      <ElevatedCard
        hoverable={false}
        title="Hostel Circulars"
        subtitle={`Showing ${filteredAnnouncements.length} posted circulars`}
        action={
          <div className="flex items-center gap-3">
            <select
              value={announcementCategoryFilter}
              onChange={(e) => setAnnouncementCategoryFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Categories</option>
              <option value="Curfew & Rules">Curfew & Rules</option>
              <option value="Maintenance Alert">Maintenance Alert</option>
              <option value="Mess & Dining">Mess & Dining</option>
              <option value="Room Inspection">Room Inspection</option>
            </select>
          </div>
        }
      >
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading announcements...</div>
        ) : filteredAnnouncements.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <Bell className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-800">No hostel announcements posted.</p>
            <p className="text-xs text-slate-400">Click &quot;Post Announcement&quot; to broadcast a notice to residents.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredAnnouncements.map((item) => (
              <div
                key={item._id}
                className={`p-5 rounded-3xl border transition-all ${
                  item.priority === 'URGENT'
                    ? 'bg-rose-50/50 border-rose-200'
                    : item.isPinned
                    ? 'bg-amber-50/50 border-amber-200'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {item.isPinned && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                          <Pin className="w-3 h-3" /> Pinned
                        </span>
                      )}
                      <Badge
                        variant={
                          item.priority === 'URGENT'
                            ? 'red'
                            : item.priority === 'HIGH'
                            ? 'amber'
                            : 'blue'
                        }
                      >
                        {item.priority}
                      </Badge>
                      <span className="text-[11px] font-bold text-slate-500 uppercase">
                        {item.category}
                      </span>
                    </div>
                    <h3 className="text-base font-black text-slate-900">{item.title}</h3>
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{item.content}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteAnnouncement(item._id)}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Delete notice"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                  <span>Audience: <strong>{item.targetAudience}</strong></span>
                  <span>
                    Posted by: {item.postedBy} • {item.date}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </ElevatedCard>

      {/* Post Modal */}
      {showAnnouncementModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-800 flex items-center justify-center font-bold">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Broadcast Notice</h3>
                  <p className="text-xs text-slate-500">Publish hostel alert to resident students</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAnnouncementModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAnnouncementSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Circular Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Strict Curfew Alert for Midterm Examination Week"
                  value={announcementForm.title}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={announcementForm.category}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
                  >
                    <option value="Curfew & Rules">Curfew & Rules</option>
                    <option value="Maintenance Alert">Maintenance Alert</option>
                    <option value="Mess & Dining">Mess & Dining</option>
                    <option value="Room Inspection">Room Inspection</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Urgency Priority</label>
                  <select
                    value={announcementForm.priority}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, priority: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent (Instant Pop-up)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Resident Audience</label>
                <select value={announcementForm.targetAudience} onChange={(e) => setAnnouncementForm({ ...announcementForm, targetAudience: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2">
                  <option value="ALL_RESIDENTS">All hostel residents</option>
                  {hostelBlocks.map((block) => <option key={block} value={block}>{block} residents</option>)}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Announcement Details *</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Type official notification instructions..."
                  value={announcementForm.content}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, content: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="pinCheck"
                  checked={announcementForm.isPinned}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, isPinned: e.target.checked })}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <label htmlFor="pinCheck" className="text-xs font-semibold text-slate-700 cursor-pointer">
                  Pin this circular to top of notice board
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowAnnouncementModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submittingAnnouncement}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {submittingAnnouncement ? 'Posting...' : 'Broadcast Circular'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default HostelAnnouncementsPage;
