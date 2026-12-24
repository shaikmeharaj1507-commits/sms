import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  UserCheck,
  UserX,
  Clock,
  Users,
  Search,
  CheckCircle2,
  XCircle,
  AlertCircle,
  BellRing,
  Loader2,
  ShieldCheck,
  Mail,
  Phone,
  GraduationCap,
} from 'lucide-react';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';

interface ParentRequestItem {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  createdAt?: string;
  parentApproved?: boolean;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  parentApprovalRemark?: string;
  parentReviewedBy?: string;
  parentReviewedAt?: string;
  linkedStudentId?: {
    _id: string;
    name: string;
    rollNo?: string;
    studentId?: string;
    gradeClass?: string;
    section?: string;
    studentType?: string;
    email?: string;
  } | null;
  suggestedStudent?: {
    _id: string;
    name: string;
    rollNo?: string;
    gradeClass?: string;
    section?: string;
  } | null;
}

interface StudentOption {
  _id: string;
  name: string;
  rollNo?: string;
  studentId?: string;
  gradeClass?: string;
  section?: string;
  parentEmail?: string;
}

export const ParentApprovalsPage: React.FC = () => {
  const { institution } = useAuth();
  const [parents, setParents] = useState<ParentRequestItem[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [summary, setSummary] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [selectedStudents, setSelectedStudents] = useState<Record<string, string>>({});
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [cardErrors, setCardErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const fetchApprovals = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await API.get('/admin/parent-approvals');
      const list: ParentRequestItem[] = res.data?.data || [];
      const stuList: StudentOption[] = res.data?.students || [];
      const sum = res.data?.summary || {
        total: list.length,
        pending: list.filter((p) => p.approvalStatus === 'PENDING').length,
        approved: list.filter((p) => p.approvalStatus === 'APPROVED').length,
        rejected: list.filter((p) => p.approvalStatus === 'REJECTED').length,
      };
      setParents(list);
      setStudents(stuList);
      setSummary(sum);

      // Auto-select linked or suggested student for smooth 1-click approval
      setSelectedStudents((prev) => {
        const next = { ...prev };
        for (const p of list) {
          if (!next[p._id]) {
            const matchId = p.linkedStudentId?._id || p.suggestedStudent?._id || '';
            if (matchId) next[p._id] = matchId;
          }
        }
        return next;
      });
    } catch (err: any) {
      console.error('Failed to load parent approvals:', err);
      showFeedback('error', err.response?.data?.message || 'Unable to load parent requests.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApprovals();
    const bgTimer = setInterval(() => fetchApprovals(true), 20000);
    return () => clearInterval(bgTimer);
  }, [fetchApprovals]);

  useRealtimeSync(['parent_approval_updated', 'student_updated'], () => {
    fetchApprovals(true);
    window.dispatchEvent(new Event('eduos_parent_approvals_changed'));
  });

  const handleDecision = async (parent: ParentRequestItem, action: 'APPROVE' | 'REJECT') => {
    const studentId =
      selectedStudents[parent._id] ||
      parent.linkedStudentId?._id ||
      parent.suggestedStudent?._id ||
      '';

    setCardErrors((prev) => {
      const next = { ...prev };
      delete next[parent._id];
      return next;
    });
    setProcessingId(parent._id);
    try {
      const res = await API.put(`/admin/users/${parent._id}/approve-parent`, {
        approved: action === 'APPROVE',
        action,
        ...(action === 'APPROVE' && studentId ? { studentId } : {}),
        remark: remarksMap[parent._id] || '',
      });
      showFeedback('success', res.data?.message || `Parent visit ${action.toLowerCase()}d.`);
      await fetchApprovals(true);
      window.dispatchEvent(new Event('eduos_parent_approvals_changed'));
    } catch (err: any) {
      const errMsg =
        err.response?.data?.message ||
        err.message ||
        `Failed to ${action.toLowerCase()} parent access.`;
      setCardErrors((prev) => ({ ...prev, [parent._id]: errMsg }));
      showFeedback('error', errMsg);
    } finally {
      setProcessingId(null);
    }
  };

  const filteredParents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return parents.filter((p) => {
      const statusMatch = statusFilter === 'ALL' || p.approvalStatus === statusFilter;
      if (!statusMatch) return false;
      if (!q) return true;
      return (
        (p.name || '').toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q) ||
        (p.linkedStudentId?.name || '').toLowerCase().includes(q) ||
        (p.linkedStudentId?.rollNo || '').toLowerCase().includes(q)
      );
    });
  }, [parents, searchTerm, statusFilter]);

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Parent Portal Visit Approvals
            </h1>
            {summary.pending > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
                <BellRing className="w-3.5 h-3.5 text-amber-600" />
                {summary.pending} Awaiting Review
              </span>
            )}
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            {institution?.name ? `${institution.name} (${institution.code})` : 'Your Institution'} — Review registered parents for your school only and link them to verified students
          </p>
        </div>

        <PillButton
          variant="outline"
          size="sm"
          icon={<ShieldCheck className="w-4 h-4" />}
          onClick={() => fetchApprovals(false)}
        >
          Refresh Queue
        </PillButton>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Consistent KPI Stat Cards matching project design */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div onClick={() => setStatusFilter('PENDING')} className="cursor-pointer">
          <StatCard
            title="Pending Requests"
            value={loading ? '...' : String(summary.pending)}
            icon={<Clock className="w-6 h-6" />}
            badgeText={summary.pending > 0 ? 'Action Needed' : 'Clear'}
            colorScheme="amber"
          />
        </div>
        <div onClick={() => setStatusFilter('APPROVED')} className="cursor-pointer">
          <StatCard
            title="Approved Parents"
            value={loading ? '...' : String(summary.approved)}
            icon={<UserCheck className="w-6 h-6" />}
            badgeText="Verified Link"
            colorScheme="green"
          />
        </div>
        <div onClick={() => setStatusFilter('REJECTED')} className="cursor-pointer">
          <StatCard
            title="Rejected Requests"
            value={loading ? '...' : String(summary.rejected)}
            icon={<UserX className="w-6 h-6" />}
            badgeText="Restricted"
            colorScheme="indigo"
          />
        </div>
        <div onClick={() => setStatusFilter('ALL')} className="cursor-pointer">
          <StatCard
            title="Total Parents"
            value={loading ? '...' : String(summary.total)}
            icon={<Users className="w-6 h-6" />}
            badgeText="School Registry"
            colorScheme="blue"
          />
        </div>
      </div>

      {/* Live Pending Notification Banner */}
      {summary.pending > 0 && statusFilter !== 'PENDING' && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <BellRing className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-black text-amber-900">
                {summary.pending} new parent account(s) waiting for website access approval
              </p>
              <p className="text-[11px] font-semibold text-amber-700">
                Approve to unlock their child&apos;s records in background or reject unauthorized requests.
              </p>
            </div>
          </div>
          <PillButton variant="green" size="sm" onClick={() => setStatusFilter('PENDING')}>
            Review Pending ({summary.pending})
          </PillButton>
        </div>
      )}

      {/* Search, Filter Tabs & List */}
      <ElevatedCard hoverable={false} className="overflow-hidden p-0">
        <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row items-center justify-between gap-4">
          <div className="relative w-full lg:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search parent name, email, phone, or student..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap w-full lg:w-auto">
            {(
              [
                { key: 'PENDING', label: `Pending (${summary.pending})` },
                { key: 'APPROVED', label: `Approved (${summary.approved})` },
                { key: 'REJECTED', label: `Rejected (${summary.rejected})` },
                { key: 'ALL', label: `All (${summary.total})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                  statusFilter === tab.key
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" /> Loading parent approval queue...
          </div>
        ) : filteredParents.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <UserCheck className="w-10 h-10 text-slate-300 mx-auto" />
            <h4 className="text-sm font-bold text-slate-800">No Parent Requests in This View</h4>
            <p className="text-xs text-slate-500">
              {statusFilter === 'PENDING'
                ? 'All registered parent profiles have been reviewed.'
                : 'No matching parent accounts found.'}
            </p>
          </div>
        ) : (
          <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredParents.map((parent) => {
              const isBusy = processingId === parent._id;
              const selectedStudentId =
                selectedStudents[parent._id] ||
                parent.linkedStudentId?._id ||
                parent.suggestedStudent?._id ||
                '';

              return (
                <div
                  key={parent._id}
                  className="p-5 rounded-2xl border border-slate-200/80 bg-white hover:border-emerald-300 shadow-xs transition-all flex flex-col justify-between gap-4"
                >
                  {/* Card Header: Parent Profile & Status */}
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 font-black flex items-center justify-center shrink-0 text-sm">
                          {parent.name?.charAt(0)?.toUpperCase() || 'P'}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-black text-slate-900 truncate">{parent.name}</h3>
                          {parent.createdAt && (
                            <p className="text-[10px] font-semibold text-slate-400">
                              Registered {new Date(parent.createdAt).toLocaleDateString()}
                            </p>
                          )}
                        </div>
                      </div>

                      <Badge
                        variant={
                          parent.approvalStatus === 'APPROVED'
                            ? 'green'
                            : parent.approvalStatus === 'REJECTED'
                            ? 'red'
                            : 'amber'
                        }
                        size="sm"
                      >
                        {parent.approvalStatus === 'APPROVED'
                          ? 'Approved'
                          : parent.approvalStatus === 'REJECTED'
                          ? 'Rejected'
                          : 'Waiting Approval'}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 pt-1">
                      <span className="inline-flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-slate-400" /> {parent.email}
                      </span>
                      {parent.phone && (
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-slate-400" /> {parent.phone}
                        </span>
                      )}
                    </div>

                    {parent.linkedStudentId && (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
                        <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Linked Child: {parent.linkedStudentId.name} ({parent.linkedStudentId.gradeClass}
                          {parent.linkedStudentId.section ? `-${parent.linkedStudentId.section}` : ''}, Roll #
                          {parent.linkedStudentId.rollNo || 'N/A'})
                        </span>
                      </div>
                    )}

                    {parent.parentReviewedBy && (
                      <p className="text-[11px] text-slate-500">
                        Reviewed by <strong>{parent.parentReviewedBy}</strong>
                        {parent.parentApprovalRemark ? ` — "${parent.parentApprovalRemark}"` : ''}
                      </p>
                    )}
                  </div>

                  {/* Card Footer: Child Verification & Action Controls */}
                  <div className="pt-3 border-t border-slate-100 space-y-2.5 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <select
                        value={selectedStudentId}
                        onChange={(e) =>
                          setSelectedStudents((prev) => ({ ...prev, [parent._id]: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 font-bold text-slate-700 focus:outline-none focus:border-emerald-500"
                      >
                        <option value="">
                          {students.length === 0
                            ? 'No enrolled students yet (approve portal access directly)'
                            : 'Optional: Select Child to Link...'}
                        </option>
                        {students.map((s) => (
                          <option key={s._id} value={s._id}>
                            {s.name} ({s.gradeClass || 'Class'}{s.section ? `-${s.section}` : ''}, Roll #{s.rollNo || 'N/A'})
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        placeholder="Optional approval remark..."
                        value={remarksMap[parent._id] ?? ''}
                        onChange={(e) =>
                          setRemarksMap((prev) => ({ ...prev, [parent._id]: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-[#078653]"
                      />
                    </div>

                    {cardErrors[parent._id] && (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{cardErrors[parent._id]}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2">
                      {(parent.approvalStatus !== 'APPROVED' ||
                        (Boolean(selectedStudentId) && selectedStudentId !== parent.linkedStudentId?._id)) && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDecision(parent, 'APPROVE')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          {parent.approvalStatus === 'APPROVED' ? 'Link Selected Child' : 'Approve Parent'}
                        </button>
                      )}

                      {parent.approvalStatus !== 'REJECTED' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDecision(parent, 'REJECT')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ElevatedCard>
    </div>
  );
};
