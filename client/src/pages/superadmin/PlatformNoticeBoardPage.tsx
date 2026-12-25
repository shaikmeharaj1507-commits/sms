import React, { useState, useEffect, useCallback, useRef } from 'react';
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
  Search,
  Filter,
  RotateCcw,
  Paperclip,
  FileText,
  Download,
  Save,
  Pencil,
  MessageSquareReply,
  X,
  FileDown,
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { markAlertIdsSeen } from '../../utils/notificationState';
import { exportInstitutionTablePdf } from '../../utils/exportUtils';

interface PlatformAttachment {
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
}

interface PlatformReply {
  _id?: string;
  senderName: string;
  senderEmail?: string;
  senderRole: string;
  institutionName?: string;
  message: string;
  attachments?: PlatformAttachment[];
  createdAt: string;
}

interface PlatformNoticeItem {
  _id: string;
  title: string;
  message: string;
  category: 'PAYMENT_DUE' | 'ACCESS_WARNING' | 'SUBSCRIPTION' | 'SUPPORT' | 'GENERAL' | 'ANNOUNCEMENT';
  priority: 'Normal' | 'Important' | 'Urgent';
  direction: 'SUPER_ADMIN_TO_SCHOOL' | 'SCHOOL_TO_SUPER_ADMIN';
  isDraft?: boolean;
  senderName: string;
  senderEmail: string;
  senderRole: string;
  targetInstitutionId?: string | null;
  targetInstitutionName?: string;
  targetInstitutionCode?: string;
  targetAllInstitutions?: boolean;
  status: 'DRAFT' | 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  attachments?: PlatformAttachment[];
  replies?: PlatformReply[];
  createdAt: string;
  updatedAt?: string;
}

const MAX_FILES = 5;
const MAX_FILE_BYTES = 2 * 1024 * 1024;

function formatFileSize(bytes: number) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function readSelectedFiles(
  fileList: FileList | null,
  existing: PlatformAttachment[]
): Promise<{ next: PlatformAttachment[]; error?: string }> {
  if (!fileList || fileList.length === 0) return { next: existing };
  const files = Array.from(fileList);
  if (existing.length + files.length > MAX_FILES) {
    return {
      next: existing,
      error: `You can attach up to ${MAX_FILES} files per message.`,
    };
  }

  const loaded: PlatformAttachment[] = [];
  for (const file of files) {
    if (file.size > MAX_FILE_BYTES) {
      return {
        next: existing,
        error: `"${file.name}" exceeds the 2 MB file size limit.`,
      };
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error(`Could not read "${file.name}".`));
      reader.readAsDataURL(file);
    });
    loaded.push({
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      dataUrl,
    });
  }

  return { next: [...existing, ...loaded] };
}

export const PlatformNoticeBoardPage: React.FC = () => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const composerFileRef = useRef<HTMLInputElement>(null);

  const [notices, setNotices] = useState<PlatformNoticeItem[]>([]);
  const [institutions, setInstitutions] = useState<Array<{ _id: string; name: string; code: string }>>([]);
  const [directionFilter, setDirectionFilter] = useState<'ALL' | 'SUPER_ADMIN_TO_SCHOOL' | 'SCHOOL_TO_SUPER_ADMIN'>('ALL');
  const [schoolFilter, setSchoolFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [summary, setSummary] = useState({
    total: 0,
    open: 0,
    toSchools: 0,
    fromSchools: 0,
    paymentDue: 0,
    drafts: 0,
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [form, setForm] = useState({
    targetInstitutionId: 'ALL',
    category: isSuperAdmin ? 'PAYMENT_DUE' : 'SUPPORT',
    priority: 'Important',
    title: '',
    message: '',
  });
  const [formAttachments, setFormAttachments] = useState<PlatformAttachment[]>([]);

  // Per-notice reply composer state
  const [openReplyNoticeId, setOpenReplyNoticeId] = useState<string | null>(null);
  const [replyTextMap, setReplyTextMap] = useState<Record<string, string>>({});
  const [replyFilesMap, setReplyFilesMap] = useState<Record<string, PlatformAttachment[]>>({});
  const [sendingReplyId, setSendingReplyId] = useState<string | null>(null);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  };

  const handleExportAlertsPdf = () => {
    exportInstitutionTablePdf({
      filename: isSuperAdmin ? 'Platform_Admin_Notices' : 'Super_Admin_Alerts',
      title: isSuperAdmin ? 'PLATFORM NOTICE BOARD REPORT' : 'SUPER ADMIN ALERTS & SUPPORT BOARD',
      subtitle: `Alerts Logged: ${notices.length} | Open: ${summary.open} | Payment Alerts: ${summary.paymentDue}`,
      orientation: 'landscape',
      columns: [
        { header: 'Direction', width: 34, align: 'left' },
        { header: 'Category', width: 32, align: 'left', bold: true },
        { header: 'Priority', width: 22, align: 'center' },
        { header: 'Subject & Message', width: 108, align: 'left', bold: true },
        { header: 'Status', width: 26, align: 'center' },
        { header: 'Date', width: 47, align: 'right' },
      ],
      rows: notices.map((n) => [
        n.direction === 'SUPER_ADMIN_TO_SCHOOL' ? 'Super Admin -> School' : 'School -> Super Admin',
        n.category,
        n.priority,
        `${n.title}: ${n.message}`,
        n.status,
        n.createdAt ? new Date(n.createdAt).toLocaleString('en-IN') : '—',
      ]),
      emptyMessage: 'No platform notices or alerts recorded yet.',
    });
    showToast('Super Admin Alerts PDF downloaded!');
  };

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchNotices = useCallback(async () => {
    try {
      const res = await API.get('/platform-notices', {
        params: {
          direction: directionFilter !== 'ALL' ? directionFilter : undefined,
          institutionId: isSuperAdmin && schoolFilter !== 'ALL' ? schoolFilter : undefined,
          category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          search: debouncedSearch || undefined,
        },
      });
      const loadedNotices: PlatformNoticeItem[] = res.data?.notices || [];
      setNotices(loadedNotices);
      const publishedIds = loadedNotices
        .filter((n) => !n.isDraft && n.status !== 'DRAFT')
        .map((n) => n._id);
      if (publishedIds.length > 0) {
        const userKey = user?._id || user?.email || user?.role || 'default';
        markAlertIdsSeen('platform', publishedIds, userKey, true);
      }
      if (res.data?.summary) {
        setSummary(res.data.summary);
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to load platform notices.', 'error');
    } finally {
      setLoading(false);
    }
  }, [directionFilter, schoolFilter, categoryFilter, statusFilter, debouncedSearch, isSuperAdmin, user?._id, user?.email, user?.role]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    API.get('/institutions')
      .then((res) => setInstitutions(res.data?.institutions || []))
      .catch(() => {});
  }, [isSuperAdmin]);

  useEffect(() => {
    fetchNotices();
  }, [fetchNotices]);

  const hasActiveFilters =
    directionFilter !== 'ALL' ||
    (isSuperAdmin && schoolFilter !== 'ALL') ||
    categoryFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    searchQuery.trim().length > 0;

  const resetFilters = () => {
    setDirectionFilter('ALL');
    setSchoolFilter('ALL');
    setCategoryFilter('ALL');
    setStatusFilter('ALL');
    setSearchQuery('');
    setDebouncedSearch('');
  };

  useRealtimeSync(['platform_notice_updated'], () => {
    fetchNotices();
  });

  const resetComposer = () => {
    setEditingDraftId(null);
    setForm({
      targetInstitutionId: 'ALL',
      category: isSuperAdmin ? 'PAYMENT_DUE' : 'SUPPORT',
      priority: 'Important',
      title: '',
      message: '',
    });
    setFormAttachments([]);
    if (composerFileRef.current) {
      composerFileRef.current.value = '';
    }
  };

  const handleComposerFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      const { next, error } = await readSelectedFiles(e.target.files, formAttachments);
      if (error) showToast(error, 'error');
      setFormAttachments(next);
    } catch (err: any) {
      showToast(err?.message || 'Could not attach selected file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const submitNotice = async (saveAsDraft: boolean) => {
    if (saveAsDraft) {
      if (!form.title.trim() && !form.message.trim() && formAttachments.length === 0) {
        showToast('Enter a title, message, or attachment before saving a draft.', 'error');
        return;
      }
    } else if (!form.title.trim() || (!form.message.trim() && formAttachments.length === 0)) {
      showToast('Subject title and either message text or an attachment are required.', 'error');
      return;
    }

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
            attachments: formAttachments,
            isDraft: saveAsDraft,
            publish: !saveAsDraft,
          }
        : {
            title: form.title,
            message: form.message,
            category: form.category,
            priority: form.priority,
            attachments: formAttachments,
            isDraft: saveAsDraft,
            publish: !saveAsDraft,
          };

      const res = editingDraftId
        ? await API.put(`/platform-notices/${editingDraftId}`, payload)
        : await API.post('/platform-notices', payload);

      showToast(
        res.data?.message ||
          (saveAsDraft ? 'Draft saved privately.' : 'Notice dispatched successfully.')
      );
      resetComposer();
      window.dispatchEvent(new Event('eduos_platform_notices_updated'));
      await fetchNotices();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to save notice.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitNotice(false);
  };

  const handleEditDraft = (notice: PlatformNoticeItem) => {
    setEditingDraftId(notice._id);
    setForm({
      targetInstitutionId: notice.targetAllInstitutions ? 'ALL' : notice.targetInstitutionId || 'ALL',
      category: notice.category,
      priority: notice.priority,
      title: notice.title === 'Untitled Draft Notice' ? '' : notice.title,
      message: notice.message || '',
    });
    setFormAttachments(notice.attachments || []);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePublishDraft = async (id: string) => {
    try {
      const res = await API.put(`/platform-notices/${id}`, { publish: true, isDraft: false });
      showToast(res.data?.message || 'Draft sent successfully.');
      if (editingDraftId === id) resetComposer();
      window.dispatchEvent(new Event('eduos_platform_notices_updated'));
      await fetchNotices();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Could not dispatch draft.', 'error');
    }
  };

  const handleStatusChange = async (id: string, status: 'ACKNOWLEDGED' | 'RESOLVED') => {
    try {
      await API.patch(`/platform-notices/${id}/status`, { status });
      window.dispatchEvent(new Event('eduos_platform_notices_updated'));
      await fetchNotices();
    } catch {}
  };

  const handleDelete = async (id: string) => {
    try {
      await API.delete(`/platform-notices/${id}`);
      showToast('Platform notice removed.');
      if (editingDraftId === id) resetComposer();
      window.dispatchEvent(new Event('eduos_platform_notices_updated'));
      await fetchNotices();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Could not remove notice.', 'error');
    }
  };

  const handleReplyFilesChange = async (noticeId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const existing = replyFilesMap[noticeId] || [];
    try {
      const { next, error } = await readSelectedFiles(e.target.files, existing);
      if (error) showToast(error, 'error');
      setReplyFilesMap((prev) => ({ ...prev, [noticeId]: next }));
    } catch (err: any) {
      showToast(err?.message || 'Could not attach selected file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleSendReply = async (noticeId: string) => {
    const msg = (replyTextMap[noticeId] || '').trim();
    const files = replyFilesMap[noticeId] || [];
    if (!msg && files.length === 0) {
      showToast('Write a reply or attach a file before sending.', 'error');
      return;
    }

    setSendingReplyId(noticeId);
    try {
      await API.post(`/platform-notices/${noticeId}/replies`, {
        message: msg,
        attachments: files,
      });
      setReplyTextMap((prev) => ({ ...prev, [noticeId]: '' }));
      setReplyFilesMap((prev) => ({ ...prev, [noticeId]: [] }));
      showToast('Reply sent.');
      window.dispatchEvent(new Event('eduos_platform_notices_updated'));
      await fetchNotices();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to send reply.', 'error');
    } finally {
      setSendingReplyId(null);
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

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <BellRing className="w-6 h-6 text-emerald-600" />
            <h1 className="text-2xl font-black text-slate-900">
              {isSuperAdmin ? 'Super Admin ↔ Schools Notice Board' : 'Platform Admin Alerts & Support Board'}
            </h1>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            {isSuperAdmin
              ? 'Two-way channel with threaded replies, private drafts & file attachments — strictly isolated from school-internal campus notices'
              : 'Dedicated two-way channel between your school and Platform Super Admin with replies, drafts & file attachments'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700">
            Total: <strong className="text-slate-900">{summary.total}</strong>
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
            Open: <strong>{summary.open}</strong>
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800">
            Due Alerts: <strong>{summary.paymentDue}</strong>
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#292D32]">
            From Schools: <strong>{summary.fromSchools}</strong>
          </span>
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'DRAFT' ? 'ALL' : 'DRAFT')}
            className={`px-3 py-1.5 rounded-xl border transition-colors cursor-pointer ${
              statusFilter === 'DRAFT'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Drafts: <strong>{summary.drafts}</strong>
          </button>
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4" />}
            onClick={handleExportAlertsPdf}
          >
            Export PDF
          </PillButton>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Composer Card */}
        <div className="lg:col-span-5">
          <ElevatedCard
            title={
              editingDraftId
                ? 'Edit Saved Draft'
                : isSuperAdmin
                  ? 'Send Platform Notice to School(s)'
                  : 'Send Request / Billing Proof to Super Admin'
            }
            subtitle={
              editingDraftId
                ? 'Update your private draft, attach files, save again or dispatch now'
                : isSuperAdmin
                  ? 'Notify unpaid or expiring schools, save drafts, or attach documents'
                  : 'Message the platform owner directly with supporting files or drafts'
            }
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
                        <option value="GENERAL">General Notice</option>
                      </>
                    ) : (
                      <>
                        <option value="SUBSCRIPTION">Subscription / Payment Proof</option>
                        <option value="SUPPORT">Technical Support Request</option>
                        <option value="ANNOUNCEMENT">General Inquiry</option>
                        <option value="GENERAL">General</option>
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
                  placeholder={isSuperAdmin ? 'e.g. Monthly Subscription Renewal Pending' : 'e.g. Yearly Plan UTR Payment Confirmation'}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Message Details</label>
                <textarea
                  rows={4}
                  placeholder="Write your notification details..."
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* File Attachments */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-700 flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                    Attachments ({formAttachments.length}/{MAX_FILES})
                  </label>
                  <span className="text-[10px] font-semibold text-slate-400">PDF, Images, Docs up to 2 MB each</span>
                </div>

                <input
                  ref={composerFileRef}
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.csv,.txt,.xls,.xlsx"
                  onChange={handleComposerFilesChange}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => composerFileRef.current?.click()}
                  disabled={formAttachments.length >= MAX_FILES}
                  className="w-full py-2 px-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>Attach File(s)</span>
                </button>

                {formAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {formAttachments.map((att, idx) => (
                      <div
                        key={`${att.name}-${idx}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700 max-w-full"
                      >
                        <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="truncate max-w-[150px]">{att.name}</span>
                        <span className="text-[10px] text-slate-400 shrink-0">({formatFileSize(att.size)})</span>
                        <button
                          type="button"
                          onClick={() =>
                            setFormAttachments((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Remove file"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <PillButton
                  type="submit"
                  variant="green"
                  size="md"
                  className="flex-1"
                  disabled={submitting}
                  icon={<Send className="w-4 h-4" />}
                >
                  {submitting
                    ? 'Sending...'
                    : editingDraftId
                      ? 'Send Draft Now'
                      : isSuperAdmin
                        ? 'Dispatch Notice'
                        : 'Send to Super Admin'}
                </PillButton>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void submitNotice(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingDraftId ? 'Update Draft' : 'Save Draft'}</span>
                </button>

                {editingDraftId && (
                  <button
                    type="button"
                    onClick={resetComposer}
                    className="px-3 py-2.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </ElevatedCard>
        </div>

        {/* Notices Stream */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setDirectionFilter('ALL');
                    if (statusFilter === 'DRAFT') setStatusFilter('ALL');
                  }}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    directionFilter === 'ALL' && statusFilter !== 'DRAFT'
                      ? 'bg-white shadow-2xs text-slate-900'
                      : 'text-slate-600'
                  }`}
                >
                  All ({summary.total})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDirectionFilter('SUPER_ADMIN_TO_SCHOOL');
                    if (statusFilter === 'DRAFT') setStatusFilter('ALL');
                  }}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    directionFilter === 'SUPER_ADMIN_TO_SCHOOL' && statusFilter !== 'DRAFT'
                      ? 'bg-white shadow-2xs text-slate-900'
                      : 'text-slate-600'
                  }`}
                >
                  {isSuperAdmin ? `Sent to Schools (${summary.toSchools})` : `From Super Admin (${summary.toSchools})`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDirectionFilter('SCHOOL_TO_SUPER_ADMIN');
                    if (statusFilter === 'DRAFT') setStatusFilter('ALL');
                  }}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    directionFilter === 'SCHOOL_TO_SUPER_ADMIN' && statusFilter !== 'DRAFT'
                      ? 'bg-white shadow-2xs text-slate-900'
                      : 'text-slate-600'
                  }`}
                >
                  {isSuperAdmin ? `From Schools (${summary.fromSchools})` : `Sent by School (${summary.fromSchools})`}
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter(statusFilter === 'DRAFT' ? 'ALL' : 'DRAFT')}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    statusFilter === 'DRAFT' ? 'bg-white shadow-2xs text-amber-800' : 'text-slate-600'
                  }`}
                >
                  Drafts ({summary.drafts})
                </button>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Filters
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
              <div className={`relative ${isSuperAdmin ? 'sm:col-span-2 lg:col-span-1' : 'sm:col-span-2'}`}>
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search notice, reply, school..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-semibold text-slate-800 outline-none focus:border-emerald-500"
                />
              </div>

              {isSuperAdmin && (
                <select
                  value={schoolFilter}
                  onChange={(e) => setSchoolFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-700"
                  aria-label="Filter by institution"
                >
                  <option value="ALL">All Institutions</option>
                  <option value="BROADCAST">Broadcasts (All Schools)</option>
                  {institutions.map((i) => (
                    <option key={i._id} value={i._id}>
                      {i.name} ({i.code})
                    </option>
                  ))}
                </select>
              )}

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-700"
                aria-label="Filter by category"
              >
                <option value="ALL">All Categories</option>
                <option value="PAYMENT_DUE">Payment Due</option>
                <option value="ACCESS_WARNING">Access Warning</option>
                <option value="SUBSCRIPTION">Subscription</option>
                <option value="SUPPORT">Support</option>
                <option value="ANNOUNCEMENT">Announcement</option>
                <option value="GENERAL">General</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-700"
                aria-label="Filter by status"
              >
                <option value="ALL">All Statuses</option>
                <option value="DRAFT">Drafts Only</option>
                <option value="OPEN">Open</option>
                <option value="ACKNOWLEDGED">Acknowledged</option>
                <option value="RESOLVED">Resolved</option>
              </select>
            </div>

            {hasActiveFilters && (
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                <Filter className="w-3.5 h-3.5" />
                <span>Showing {notices.length} matching notice{notices.length === 1 ? '' : 's'}</span>
              </div>
            )}
          </div>

          {loading ? (
            <ElevatedCard><p className="text-xs font-bold text-slate-500 text-center py-8">Loading notices...</p></ElevatedCard>
          ) : notices.length === 0 ? (
            <ElevatedCard>
              <div className="text-center py-10 space-y-2 text-xs text-slate-500">
                <Inbox className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="font-bold">
                  {hasActiveFilters ? 'No platform notices match your active filters.' : 'No platform notices yet in this channel.'}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer mt-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Clear all filters
                  </button>
                )}
              </div>
            </ElevatedCard>
          ) : (
            notices.map((n) => {
              const fromSA = n.direction === 'SUPER_ADMIN_TO_SCHOOL';
              const isDraftNotice = Boolean(n.isDraft) || n.status === 'DRAFT';
              const canAuthorEdit = (isSuperAdmin && fromSA) || (!isSuperAdmin && !fromSA);
              const replies = n.replies || [];
              const attachments = n.attachments || [];
              const replyFiles = replyFilesMap[n._id] || [];
              const isReplyOpen = openReplyNoticeId === n._id || replies.length > 0;

              return (
                <ElevatedCard key={n._id} className={`space-y-3 ${isDraftNotice ? 'border-amber-300/90 bg-amber-50/20' : ''}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isDraftNotice && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                            <Save className="w-3 h-3" /> DRAFT (Private)
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                            fromSA ? 'bg-slate-900 text-white' : 'bg-[#D1FAE5] text-[#292D32]'
                          }`}
                        >
                          {fromSA ? <ShieldCheck className="w-3 h-3 text-emerald-400" /> : <Building2 className="w-3 h-3" />}
                          {fromSA
                            ? `Super Admin → ${n.targetAllInstitutions ? 'All Schools' : n.targetInstitutionName || 'School'}`
                            : `${n.targetInstitutionName || 'School'} → Super Admin`}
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
                      {new Date(n.updatedAt || n.createdAt).toLocaleString('en-IN')}
                    </span>
                  </div>

                  {n.message && (
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{n.message}</p>
                  )}

                  {/* Notice Attachments */}
                  {attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {attachments.map((att, idx) => (
                        <a
                          key={`${att.name}-${idx}`}
                          href={att.dataUrl}
                          download={att.name}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-[11px] font-bold text-slate-700 transition-colors"
                        >
                          <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate max-w-[180px]">{att.name}</span>
                          <span className="text-[10px] text-slate-400">({formatFileSize(att.size)})</span>
                          <Download className="w-3 h-3 text-slate-500 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px]">
                    <span className="text-slate-500 font-semibold">
                      By {n.senderName} ({n.senderEmail}) • Status: <strong className="text-slate-800">{n.status}</strong>
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {isDraftNotice && canAuthorEdit ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleEditDraft(n)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" /> Edit Draft
                          </button>
                          <button
                            type="button"
                            onClick={() => void handlePublishDraft(n._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                          >
                            <Send className="w-3 h-3" /> Send Now
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenReplyNoticeId(openReplyNoticeId === n._id ? null : n._id)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#292D32] font-bold cursor-pointer"
                          >
                            <MessageSquareReply className="w-3.5 h-3.5" />
                            <span>Reply ({replies.length})</span>
                          </button>
                          {n.status !== 'RESOLVED' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(n._id, n.status === 'OPEN' ? 'ACKNOWLEDGED' : 'RESOLVED')
                              }
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold cursor-pointer"
                            >
                              {n.status === 'OPEN' ? 'Acknowledge' : 'Mark Resolved'}
                            </button>
                          )}
                        </>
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

                  {/* Replies Thread + Inline Reply Box */}
                  {!isDraftNotice && isReplyOpen && (
                    <div className="pt-3 border-t border-slate-100 space-y-2.5">
                      {replies.length > 0 && (
                        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                          {replies.map((reply, rIdx) => {
                            const replyFromSA = reply.senderRole === 'SUPER_ADMIN';
                            return (
                              <div
                                key={reply._id || `reply-${rIdx}`}
                                className={`p-2.5 rounded-xl border text-xs ${
                                  replyFromSA
                                    ? 'bg-slate-50 border-slate-200'
                                    : 'bg-[#ECFDF5]/80 border-[#A7F3D0]'
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                                        replyFromSA ? 'bg-slate-900 text-white' : 'bg-[#D1FAE5] text-[#292D32]'
                                      }`}
                                    >
                                      {replyFromSA
                                        ? 'Super Admin'
                                        : reply.institutionName || 'School Admin'}
                                    </span>
                                    <span className="font-bold text-slate-800">{reply.senderName}</span>
                                  </div>
                                  <span className="text-[10px] text-slate-400 font-semibold">
                                    {new Date(reply.createdAt).toLocaleString('en-IN')}
                                  </span>
                                </div>
                                {reply.message && (
                                  <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                                    {reply.message}
                                  </p>
                                )}
                                {reply.attachments && reply.attachments.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 mt-2">
                                    {reply.attachments.map((att, aIdx) => (
                                      <a
                                        key={`${att.name}-${aIdx}`}
                                        href={att.dataUrl}
                                        download={att.name}
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-700 hover:border-emerald-400"
                                      >
                                        <FileText className="w-3 h-3 text-emerald-600" />
                                        <span className="truncate max-w-[140px]">{att.name}</span>
                                        <Download className="w-2.5 h-2.5 text-slate-400" />
                                      </a>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Quick Reply Input */}
                      <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-2">
                        <textarea
                          rows={2}
                          placeholder={
                            isSuperAdmin
                              ? 'Write a reply to this institution...'
                              : 'Write a reply to Platform Super Admin...'
                          }
                          value={replyTextMap[n._id] || ''}
                          onChange={(e) =>
                            setReplyTextMap((prev) => ({ ...prev, [n._id]: e.target.value }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:border-emerald-500"
                        />

                        {replyFiles.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {replyFiles.map((att, idx) => (
                              <span
                                key={`${att.name}-${idx}`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-700"
                              >
                                <FileText className="w-3 h-3 text-emerald-600" />
                                <span className="truncate max-w-[130px]">{att.name}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReplyFilesMap((prev) => ({
                                      ...prev,
                                      [n._id]: (prev[n._id] || []).filter((_, i) => i !== idx),
                                    }))
                                  }
                                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer">
                            <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                            <span>Attach ({replyFiles.length}/{MAX_FILES})</span>
                            <input
                              type="file"
                              multiple
                              accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.csv,.txt,.xls,.xlsx"
                              onChange={(e) => void handleReplyFilesChange(n._id, e)}
                              className="hidden"
                            />
                          </label>

                          <button
                            type="button"
                            disabled={sendingReplyId === n._id}
                            onClick={() => void handleSendReply(n._id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            <Send className="w-3 h-3" />
                            <span>{sendingReplyId === n._id ? 'Sending...' : 'Send Reply'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </ElevatedCard>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
