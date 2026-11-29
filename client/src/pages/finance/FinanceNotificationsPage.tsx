import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  Bell,
  Plus,
  Send,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export const FinanceNotificationsPage: React.FC = () => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [toastMsg, setToastMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: '',
    message: '',
    type: 'FEE_REMINDER',
    targetAudience: 'ALL_STUDENTS',
    gradeClass: 'ALL',
    priority: 'NORMAL',
  });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 4000);
  };

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const res = await API.get('/finance/notifications');
      setNotifications(res.data?.data || []);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch finance notices', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) {
      showToast('Title and message content are required.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        sentBy: user?.name || 'Accounts Department',
      };
      const res = await API.post('/finance/notifications', payload);
      showToast(res.data?.message || 'Notice broadcasted successfully!');
      setShowModal(false);
      setForm({
        title: '',
        message: '',
        type: 'FEE_REMINDER',
        targetAudience: 'ALL_STUDENTS',
        gradeClass: 'ALL',
        priority: 'NORMAL',
      });
      fetchNotifications();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to broadcast notice.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredNotifs = notifications.filter(
    (n) => typeFilter === 'ALL' || n.type === typeFilter
  );

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Toast Notification */}
      {toastMsg && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl shadow-xl text-xs font-bold text-white transition-all transform duration-300 ${
            toastMsg.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {toastMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toastMsg.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center font-bold">
            <Bell className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Finance Circulars & Notifications</h1>
            <p className="text-xs text-slate-500 font-medium">Broadcast fee deadline warnings, scholarship updates, and account circulars to parents & students</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchNotifications}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowModal(true)}
          >
            Broadcast Notice
          </PillButton>
        </div>
      </div>

      {/* Directory Card */}
      <ElevatedCard
        hoverable={false}
        title="Dispatched Financial Circulars"
        subtitle={`Showing ${filteredNotifs.length} notices`}
        action={
          <div className="flex items-center gap-3">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-orange-500"
            >
              <option value="ALL">All Notice Types</option>
              <option value="FEE_REMINDER">Fee Reminders</option>
              <option value="DEADLINE_NOTICE">Deadline Warnings</option>
              <option value="SCHOLARSHIP_ALERT">Scholarship Alerts</option>
              <option value="GENERAL_CIRCULAR">General Circulars</option>
            </select>
          </div>
        }
      >
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading notices...</div>
        ) : filteredNotifs.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <Bell className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-800">No finance circulars found.</p>
            <p className="text-xs text-slate-400">Click &quot;Broadcast Notice&quot; to dispatch an institutional alert.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredNotifs.map((item) => (
              <div
                key={item._id}
                className={`p-5 rounded-3xl border transition-all ${
                  item.priority === 'URGENT' || item.priority === 'HIGH'
                    ? 'bg-rose-50/50 border-rose-200'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          item.priority === 'URGENT' || item.priority === 'HIGH'
                            ? 'red'
                            : 'blue'
                        }
                      >
                        {item.priority}
                      </Badge>
                      <span className="text-[11px] font-bold text-slate-500 uppercase">
                        {item.type.replace('_', ' ')}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400">{item.sentDate}</span>
                  </div>

                  <h3 className="text-base font-black text-slate-900">{item.title}</h3>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{item.message}</p>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                    <span>Audience: <strong>{item.targetAudience.replace('_', ' ')}</strong></span>
                    <span>Dispatched by: {item.sentBy}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </ElevatedCard>

      {/* Broadcast Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-orange-100 text-orange-800 flex items-center justify-center font-bold">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Broadcast Finance Notice</h3>
                  <p className="text-xs text-slate-500">Publish alerts to students and parent portals</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Notice Headline *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Final Notice: Term II Fee Deadline"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Notice Category</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
                  >
                    <option value="FEE_REMINDER">Fee Reminder</option>
                    <option value="DEADLINE_NOTICE">Deadline Warning</option>
                    <option value="SCHOLARSHIP_ALERT">Scholarship Alert</option>
                    <option value="GENERAL_CIRCULAR">General Circular</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Urgency Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High Priority</option>
                    <option value="URGENT">Urgent (Red Alert)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Target Audience</label>
                <select
                  value={form.targetAudience}
                  onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="ALL_STUDENTS">All Enrolled Students & Parents</option>
                  <option value="FEE_DEFAULTERS">Fee Defaulters Only</option>
                  <option value="PARENTS">Parents Only</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Message Content *</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Type official notification instructions..."
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submitting}
                  icon={<Send className="w-4 h-4" />}
                >
                  {submitting ? 'Broadcasting...' : 'Broadcast Notice'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default FinanceNotificationsPage;
