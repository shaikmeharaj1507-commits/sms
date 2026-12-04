import React, { useState, useEffect, useCallback } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  BellRing,
  Send,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Building2,
  ShieldCheck,
  Inbox,
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

interface PlatformNoticeItem {
  _id: string;
  title: string;
  message: string;
  category: 'PAYMENT_DUE' | 'ACCESS_WARNING' | 'SUBSCRIPTION' | 'SUPPORT' | 'GENERAL' | 'ANNOUNCEMENT';
  priority: 'Normal' | 'Important' | 'Urgent';
  direction: 'SUPER_ADMIN_TO_SCHOOL' | 'SCHOOL_TO_SUPER_ADMIN';
  senderName: string;
  senderEmail: string;
  senderRole: string;
  targetInstitutionId?: string | null;
  targetInstitutionName?: string;
  targetInstitutionCode?: string;
  targetAllInstitutions?: boolean;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  createdAt: string;
}

export const PlatformNoticeBoardPage: React.FC = () => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const [notices, setNotices] = useState<PlatformNoticeItem[]>([]);
  const [institutions, setInstitutions] = useState<Array<{ _id: string; name: string; code: string }>>([]);
  const [directionFilter, setDirectionFilter] = useState<'ALL' | 'SUPER_ADMIN_TO_SCHOOL' | 'SCHOOL_TO_SUPER_ADMIN'>('ALL');
  const [schoolFilter, setSchoolFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [form, setForm] = useState({
    targetInstitutionId: 'ALL',
    category: isSuperAdmin ? 'PAYMENT_DUE' : 'SUPPORT',
    priority: 'Important',
    title: '',
    message: '',
  });

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchNotices = useCallback(async () => {
    try {
      const res = await API.get('/platform-notices', {
        params: {
          direction: directionFilter !== 'ALL' ? directionFilter : undefined,
          institutionId: isSuperAdmin && schoolFilter !== 'ALL' ? schoolFilter : undefined,
        },
      });
      setNotices(res.data?.notices || []);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to load platform notices.', 'error');
    } finally {
      setLoading(false);
    }
  }, [directionFilter, schoolFilter, isSuperAdmin]);

  useEffect(() => {
    fetchNotices();
    if (isSuperAdmin) {
      API.get('/institutions')
        .then((res) => setInstitutions(res.data?.institutions || []))
        .catch(() => {});
    }
  }, [fetchNotices, isSuperAdmin]);

  useRealtimeSync(['platform_notice_updated'], () => {
    fetchNotices();
  });

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = isSuperAdmin
        ? {
            title: form.title,
            message: form.message,
            category: form.category,
            priority: form.priority,
            targetAllInstitutions: form.targetInstitutionId === 'ALL',
            targetInstitutionId: form.targetInstitutionId === 'ALL' ? null : form.targetInstitutionId,
          }
        : {
            title: form.title,
            message: form.message,
            category: form.category,
            priority: form.priority,
          };

      const res = await API.post('/platform-notices', payload);
      showToast(res.data?.message || 'Notice dispatched successfully.');
      setForm((prev) => ({ ...prev, title: '', message: '' }));
      await fetchNotices();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to send notice.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id: string, status: 'ACKNOWLEDGED' | 'RESOLVED') => {
    try {
      await API.patch(`/platform-notices/${id}/status`, { status });
      await fetchNotices();
    } catch {}
  };

  const handleDelete = async (id: string) => {
    try {
      await API.delete(`/platform-notices/${id}`);
      showToast('Platform notice removed.');
      await fetchNotices();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Could not remove notice.', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl text-xs font-bold shadow-2xl border ${
            toast.type === 'success' ? 'bg-slate-900 text-white border-emerald-500/50' : 'bg-rose-900 text-white border-rose-500/60'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertCircle className="w-4 h-4 text-rose-300" />}
          <span>{toast.msg}</span>
        </div>
      )}

      <div>
        <div className="flex items-center gap-2.5">
          <BellRing className="w-6 h-6 text-emerald-600" />
          <h1 className="text-2xl font-black text-slate-900">
            {isSuperAdmin ? 'Super Admin ↔ Schools Notice Board' : 'Platform Admin Alerts & Support Board'}
          </h1>
        </div>
        <p className="text-xs font-semibold text-slate-500 mt-1">
          {isSuperAdmin
            ? 'Two-way channel for subscription payment reminders, access alerts & incoming school requests — strictly separate from school-internal campus notices'
            : 'Dedicated two-way channel between your school and Platform Super Admin (completely separate from your internal Student/Parent/Staff circulars)'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Composer Card */}
        <div className="lg:col-span-5">
          <ElevatedCard
            title={isSuperAdmin ? 'Send Platform Notice to School(s)' : 'Send Request / Billing Proof to Super Admin'}
            subtitle={isSuperAdmin ? 'Notify unpaid or expiring schools or broadcast updates' : 'Message the platform owner directly'}
          >
            <form onSubmit={handleSend} className="space-y-3.5 text-xs mt-2">
              {isSuperAdmin && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Institution</label>
                  <select
                    value={form.targetInstitutionId}
                    onChange={(e) => setForm({ ...form, targetInstitutionId: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-bold"
                  >
                    <option value="ALL">All Institutions (Broadcast)</option>
                    {institutions.map((inst) => (
                      <option key={inst._id} value={inst._id}>
                        {inst.name} ({inst.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    {isSuperAdmin ? (
                      <>
                        <option value="PAYMENT_DUE">Payment / Fee Due</option>
                        <option value="ACCESS_WARNING">Access Suspension Warning</option>
                        <option value="SUBSCRIPTION">Subscription Renewal</option>
                        <option value="ANNOUNCEMENT">Platform Announcement</option>
                      </>
                    ) : (
                      <>
                        <option value="SUBSCRIPTION">Subscription / Payment Proof</option>
                        <option value="SUPPORT">Technical Support Request</option>
                        <option value="ANNOUNCEMENT">General Inquiry</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Important">Important</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Subject / Title *</label>
                <input
                  type="text"
                  required
                  placeholder={isSuperAdmin ? 'e.g. Monthly Subscription Renewal Pending' : 'e.g. Yearly Plan UTR Payment Confirmation'}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Message Details *</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Write your notification details..."
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <PillButton type="submit" variant="green" size="md" className="w-full" disabled={submitting} icon={<Send className="w-4 h-4" />}>
                {submitting ? 'Sending...' : isSuperAdmin ? 'Dispatch Notice to School' : 'Send to Super Admin'}
              </PillButton>
            </form>
          </ElevatedCard>
        </div>

        {/* Notices Stream */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-3.5 rounded-2xl border border-slate-200/80">
            <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => setDirectionFilter('ALL')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${directionFilter === 'ALL' ? 'bg-white shadow-2xs text-slate-900' : 'text-slate-600'}`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setDirectionFilter('SUPER_ADMIN_TO_SCHOOL')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${directionFilter === 'SUPER_ADMIN_TO_SCHOOL' ? 'bg-white shadow-2xs text-slate-900' : 'text-slate-600'}`}
              >
                From Super Admin
              </button>
              <button
                type="button"
                onClick={() => setDirectionFilter('SCHOOL_TO_SUPER_ADMIN')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${directionFilter === 'SCHOOL_TO_SUPER_ADMIN' ? 'bg-white shadow-2xs text-slate-900' : 'text-slate-600'}`}
              >
                From Schools
              </button>
            </div>

            {isSuperAdmin && (
              <select
                value={schoolFilter}
                onChange={(e) => setSchoolFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
              >
                <option value="ALL">All Schools</option>
                {institutions.map((i) => (
                  <option key={i._id} value={i._id}>
                    {i.name} ({i.code})
                  </option>
                ))}
              </select>
            )}
          </div>

          {loading ? (
            <ElevatedCard><p className="text-xs font-bold text-slate-500 text-center py-8">Loading notices...</p></ElevatedCard>
          ) : notices.length === 0 ? (
            <ElevatedCard>
              <div className="text-center py-10 space-y-2 text-xs text-slate-500">
                <Inbox className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="font-bold">No platform notices yet in this channel.</p>
              </div>
            </ElevatedCard>
          ) : (
            notices.map((n) => {
              const fromSA = n.direction === 'SUPER_ADMIN_TO_SCHOOL';
              return (
                <ElevatedCard key={n._id} className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                            fromSA ? 'bg-slate-900 text-white' : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {fromSA ? <ShieldCheck className="w-3 h-3 text-emerald-400" /> : <Building2 className="w-3 h-3" />}
                          {fromSA ? 'Super Admin → School' : `${n.targetInstitutionName || 'School'} → Super Admin`}
                        </span>
                        <Badge variant={n.priority === 'Urgent' || n.category === 'PAYMENT_DUE' ? 'amber' : 'green'}>
                          {n.category} • {n.priority}
                        </Badge>
                        {n.targetInstitutionCode && (
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                            {n.targetAllInstitutions ? 'ALL SCHOOLS' : n.targetInstitutionCode}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-black text-slate-900">{n.title}</h3>
                    </div>

                    <span className="text-[10px] font-bold text-slate-400">
                      {new Date(n.createdAt).toLocaleString('en-IN')}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{n.message}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px]">
                    <span className="text-slate-500 font-semibold">
                      By {n.senderName} ({n.senderEmail}) • Status: <strong className="text-slate-800">{n.status}</strong>
                    </span>
                    <div className="flex items-center gap-2">
                      {n.status !== 'RESOLVED' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(n._id, n.status === 'OPEN' ? 'ACKNOWLEDGED' : 'RESOLVED')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold cursor-pointer"
                        >
                          {n.status === 'OPEN' ? 'Acknowledge' : 'Mark Resolved'}
                        </button>
                      )}
                      {(isSuperAdmin || !fromSA) && (
                        <button
                          type="button"
                          onClick={() => handleDelete(n._id)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                          title="Delete notice"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </ElevatedCard>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
