import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { AnimatedKpiContainer } from '../../components/ui/AnimatedKpiContainer';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { StatCard } from '../../components/ui/StatCard';
import {
  Plus,
  Search,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  UserCheck,
  AlertCircle,
  ShieldCheck,
  X,
  Send,
  FileText,
  Eye,
  Ban
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

interface LeaveRequestItem {
  _id: string;
  leaveId: string;
  applicantName: string;
  applicantEmail: string;
  role: string;
  leaveType: string;
  fromDate: string;
  toDate: string;
  days: number;
  reason: string;
  substitute?: string;
  targetRoles?: string[];
  targetLabel?: string;
  assignedTeacherEmail?: string;
  assignedTeacherName?: string;
  studentType?: string;
  gradeClass?: string;
  section?: string;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  reviewedBy?: string;
  decisionBy?: string;
  cancelledBy?: string;
  reviewedAt?: string;
  remarks?: string;
  createdAt?: string;
}

interface RecipientOption {
  key: string;
  label: string;
  targetRoles: string[];
}

const isCancelledByApplicant = (item: LeaveRequestItem) => {
  if (item.status !== 'CANCELLED') return false;
  if (item.cancelledBy && item.cancelledBy.toLowerCase().includes('applicant')) return true;
  if (item.remarks && item.remarks.toLowerCase().includes('applicant')) return true;
  if (item.reviewedBy && item.reviewedBy.toLowerCase().includes('applicant')) return true;
  if (!item.decisionBy && (!item.reviewedBy || !item.reviewedBy.toLowerCase().includes('principal'))) return true;
  return false;
};

export const LeaveRequestsPage: React.FC = () => {
  const { user } = useAuth();

  const [leaves, setLeaves] = useState<LeaveRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'CANCELLED'>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedLeave, setSelectedLeave] = useState<LeaveRequestItem | null>(null);
  const [principalRemarks, setPrincipalRemarks] = useState('');
  const [statusActionSubmitting, setStatusActionSubmitting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Form states
  const [leaveType, setLeaveType] = useState('Casual Leave');
  const [fromDate, setFromDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [toDate, setToDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [reason, setReason] = useState('');
  const [substitute, setSubstitute] = useState('');
  const [recipientOptions, setRecipientOptions] = useState<RecipientOption[]>([]);
  const [recipientKey, setRecipientKey] = useState('');
  const [classTeachers, setClassTeachers] = useState<Array<{ teacherEmail: string; teacherName: string; subject: string }>>([]);
  const [selectedTeacherEmail, setSelectedTeacherEmail] = useState('');
  const [recipientContext, setRecipientContext] = useState<{ studentType?: string; gradeClass?: string; section?: string }>({});

  const isExecutiveApprover = Boolean(user && ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(user.role));
  const isStaffReviewer = Boolean(user && ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'WARDEN'].includes(user.role));
  const isApplicant = Boolean(user && ['STUDENT', 'PARENT'].includes(user.role));

  const isOwnLeave = (item: LeaveRequestItem) =>
    Boolean(user?.email && item.applicantEmail?.toLowerCase().trim() === user.email.toLowerCase().trim());

  const canReviewItem = (item: LeaveRequestItem) => {
    if (!user || isOwnLeave(item)) return false;
    const targets = item.targetRoles || [];
    if (user.role === 'SUPER_ADMIN') return true;
    if (user.role === 'PRINCIPAL') return targets.length === 0 || targets.includes('PRINCIPAL');
    if (user.role === 'INSTITUTION_ADMIN') {
      return targets.length === 0 ? item.role !== 'STUDENT' : targets.includes('INSTITUTION_ADMIN') || targets.includes('ADMIN');
    }
    if (user.role === 'TEACHER') return item.role === 'STUDENT' && targets.includes('TEACHER');
    if (user.role === 'WARDEN') return item.role === 'STUDENT' && targets.includes('WARDEN');
    return false;
  };

  const fetchLeaves = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await API.get('/leaves');
      setLeaves(res.data.leaves || []);
    } catch (err: any) {
      console.error('Error fetching leaves:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const fetchRecipients = async () => {
    try {
      const res = await API.get('/leaves/recipients');
      const opts: RecipientOption[] = res.data?.options || [];
      setRecipientOptions(opts);
      if (opts.length > 0) {
        setRecipientKey((prev) => (opts.some((o) => o.key === prev) ? prev : opts[0].key));
      }
      setClassTeachers(res.data?.classTeachers || []);
      setRecipientContext({
        studentType: res.data?.studentType,
        gradeClass: res.data?.gradeClass,
        section: res.data?.section,
      });
    } catch (err) {
      console.error('Error fetching leave recipients:', err);
    }
  };

  useEffect(() => {
    fetchLeaves();
    fetchRecipients();
  }, []);

  useRealtimeSync(['leave_updated', 'student_updated', 'allocation_updated'], () => {
    fetchLeaves(true);
    fetchRecipients();
  });

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;

    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await API.post('/leaves', {
        leaveType,
        fromDate,
        toDate,
        reason,
        substitute,
        recipientKey,
        selectedTeacherEmail,
        applicantName: user?.name,
        applicantEmail: user?.email,
      });

      setFeedback({
        type: 'success',
        message: res.data.message || 'Leave application submitted successfully!',
      });
      setIsModalOpen(false);
      setReason('');
      setSubstitute('');
      await fetchLeaves(true);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to submit leave request.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (
    id: string,
    newStatus: 'APPROVED' | 'REJECTED' | 'CANCELLED',
    remarksText?: string
  ) => {
    setStatusActionSubmitting(true);
    setFeedback(null);

    try {
      const res = await API.patch(`/leaves/${id}/status`, {
        status: newStatus,
        remarks: remarksText !== undefined ? remarksText : principalRemarks,
      });

      setFeedback({
        type: 'success',
        message: res.data.message || `Leave application decision updated to ${newStatus.toLowerCase()}!`,
      });

      // Update selected leave modal state if open
      if (res.data.leave) {
        setSelectedLeave(res.data.leave);
      } else if (selectedLeave && selectedLeave._id === id) {
        setSelectedLeave({
          ...selectedLeave,
          status: newStatus,
          reviewedBy: newStatus === 'CANCELLED' ? (selectedLeave && canReviewItem(selectedLeave) ? `${user?.name} (${user?.role})` : undefined) : `${user?.name} (${user?.role})`,
          decisionBy: newStatus === 'CANCELLED' ? (selectedLeave && canReviewItem(selectedLeave) ? user?.role : undefined) : user?.role,
          cancelledBy: newStatus === 'CANCELLED' ? (selectedLeave && canReviewItem(selectedLeave) ? `${user?.name} (${user?.role})` : `${user?.name} (Applicant)`) : undefined,
          reviewedAt: new Date().toISOString(),
          remarks: remarksText || principalRemarks,
        });
      }

      await fetchLeaves();
      setTimeout(() => setFeedback(null), 5000);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update leave status.',
      });
    } finally {
      setStatusActionSubmitting(false);
    }
  };

  const filtered = leaves.filter((l) => {
    const matchesSearch =
      l.applicantName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.leaveType.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.leaveId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (l.reason && l.reason.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus = statusFilter === 'ALL' || l.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const pendingCount = leaves.filter((l) => l.status === 'PENDING_APPROVAL').length;
  const approvedCount = leaves.filter((l) => l.status === 'APPROVED').length;
  const rejectedCount = leaves.filter((l) => l.status === 'REJECTED').length;
  const cancelledCount = leaves.filter((l) => l.status === 'CANCELLED').length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Leave Management & Approvals</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <ShieldCheck className="w-3 h-3 text-emerald-600" /> Live Role Routing
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Faculty duty leaves, medical absences, and approval workflows linked directly to the database
          </p>
        </div>

        {/* Apply for Leave Button */}
        <PillButton
          variant="green"
          size="sm"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => setIsModalOpen(true)}
        >
          Apply for Leave
        </PillButton>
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

      {/* Use the shared project stat cards for student and parent views. */}
      {isApplicant ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div role="button" tabIndex={0} className="cursor-pointer rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500" onClick={() => setStatusFilter('PENDING_APPROVAL')} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setStatusFilter('PENDING_APPROVAL'); }}>
            <StatCard title="Pending Review" value={pendingCount} icon={<Clock className="h-5 w-5" />} badgeText="Awaiting decision" colorScheme="amber" />
          </div>
          <div role="button" tabIndex={0} className="cursor-pointer rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500" onClick={() => setStatusFilter('APPROVED')} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setStatusFilter('APPROVED'); }}>
            <StatCard title="Approved Leaves" value={approvedCount} icon={<CheckCircle2 className="h-5 w-5" />} badgeText="Approved" colorScheme="green" />
          </div>
          <div role="button" tabIndex={0} className="cursor-pointer rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500" onClick={() => setStatusFilter('REJECTED')} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setStatusFilter('REJECTED'); }}>
            <StatCard title="Rejected Leaves" value={rejectedCount} icon={<XCircle className="h-5 w-5" />} badgeText="Reviewed" colorScheme="indigo" />
          </div>
          <div role="button" tabIndex={0} className="cursor-pointer rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500" onClick={() => setStatusFilter('ALL')} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setStatusFilter('ALL'); }}>
            <StatCard title="Total Requests" value={leaves.length} icon={<FileText className="h-5 w-5" />} badgeText={`${cancelledCount} cancelled`} colorScheme="blue" />
          </div>
        </div>
      ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <AnimatedKpiContainer
          title="Pending Review"
          numericValue={pendingCount}
          icon={<Clock className="w-6 h-6" />}
          subtitle={isStaffReviewer ? 'Assigned for your review' : 'Pending reviewer decision'}
          badgeText="Action Queue"
          theme="amber"
          loading={loading}
          delayIndex={0}
          progressPercent={leaves.length > 0 ? Math.round((pendingCount / leaves.length) * 100) : 0}
          onClick={() => setStatusFilter('PENDING_APPROVAL')}
        />

        <AnimatedKpiContainer
          title="Approved Leaves"
          numericValue={approvedCount}
          icon={<CheckCircle2 className="w-6 h-6" />}
          subtitle="Cleared & archived"
          badgeText="Approved"
          theme="emerald"
          loading={loading}
          delayIndex={1}
          progressPercent={leaves.length > 0 ? Math.round((approvedCount / leaves.length) * 100) : 0}
          onClick={() => setStatusFilter('APPROVED')}
        />

        <AnimatedKpiContainer
          title="Rejected & Cancelled"
          numericValue={rejectedCount + cancelledCount}
          icon={<XCircle className="w-6 h-6" />}
          subtitle={`${rejectedCount} Rejected · ${cancelledCount} Cancelled`}
          badgeText="Closed"
          theme="rose"
          loading={loading}
          delayIndex={2}
          progressPercent={leaves.length > 0 ? Math.round(((rejectedCount + cancelledCount) / leaves.length) * 100) : 0}
          onClick={() => setStatusFilter('REJECTED')}
        />

        <AnimatedKpiContainer
          title="Routing Rule"
          textValue={
            isExecutiveApprover
              ? user?.role === 'PRINCIPAL'
                ? 'Principal Office'
                : 'Institution Admin'
              : user?.role === 'WARDEN'
              ? 'Hostel Warden'
              : user?.role === 'TEACHER'
              ? 'Faculty Desk'
              : recipientContext.studentType === 'Hostel'
              ? 'Warden & Principal'
              : 'Teacher & Principal'
          }
          icon={<ShieldCheck className="w-6 h-6" />}
          subtitle={
            user?.role === 'TEACHER'
              ? 'Leaves → Principal & Admin'
              : user?.role === 'WARDEN'
              ? 'Hostel student requests'
              : isExecutiveApprover
              ? 'Role-targeted approvals'
              : recipientContext.studentType === 'Hostel'
              ? 'Hostel → Warden & Principal'
              : 'Day Scholar → Teacher & Principal'
          }
          badgeText="Active Policy"
          theme="blue"
          loading={loading}
          delayIndex={3}
        />
      </div>
      )}

      {/* Main Table */}
      <ElevatedCard hoverable={false} className="overflow-hidden p-0">
        <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row items-center justify-between gap-4">
          <div className="relative w-full lg:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by applicant, ref, type, reason..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1.5 flex-wrap w-full lg:w-auto">
            {(['ALL', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CANCELLED'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st === 'ALL'
                  ? `All (${leaves.length})`
                  : st === 'PENDING_APPROVAL'
                  ? `Pending (${pendingCount})`
                  : st === 'APPROVED'
                  ? `Approved (${approvedCount})`
                  : st === 'REJECTED'
                  ? `Rejected (${rejectedCount})`
                  : `Cancelled (${cancelledCount})`}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-xs font-bold text-slate-500">
            Loading leave applications...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <FileText className="w-10 h-10 text-slate-300 mx-auto" />
            <h4 className="text-sm font-bold text-slate-800">No Leave Requests Found</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {statusFilter !== 'ALL'
                ? `No leave applications matching status "${statusFilter}".`
                : "Click 'Apply for Leave' to submit your first leave application."}
            </p>
          </div>
        ) : isApplicant ? (
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item) => (
              <article key={item._id || item.leaveId} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">{item.leaveId}</p>
                    <h3 className="mt-1 text-base font-black text-slate-900">{item.leaveType}</h3>
                  </div>
                  <Badge variant={item.status === 'APPROVED' ? 'green' : item.status === 'REJECTED' ? 'red' : item.status === 'CANCELLED' ? 'neutral' : 'amber'}>
                    {item.status === 'PENDING_APPROVAL' ? 'Pending review' : item.status.charAt(0) + item.status.slice(1).toLowerCase()}
                  </Badge>
                </div>
                <div className="mt-4 flex items-center gap-3 rounded-xl bg-emerald-50/70 p-3 text-xs">
                  <Calendar className="h-4 w-4 shrink-0 text-emerald-700" />
                  <div>
                    <p className="font-bold text-slate-800">{item.fromDate} – {item.toDate}</p>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500">{item.days} day(s)</p>
                  </div>
                </div>
                <p className="mt-4 line-clamp-3 min-h-12 text-sm leading-5 text-slate-600">{item.reason}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] font-semibold text-slate-500">
                  {item.targetLabel && <span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-700">To {item.targetLabel}</span>}
                  {item.reviewedBy && <span className="rounded-full bg-slate-100 px-2.5 py-1">Reviewed by {item.reviewedBy}</span>}
                </div>
                <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
                  <PillButton variant="outline" size="sm" icon={<Eye className="h-3.5 w-3.5 text-blue-600" />} onClick={() => { setSelectedLeave(item); setPrincipalRemarks(item.remarks || ''); }}>
                    View details
                  </PillButton>
                  {isOwnLeave(item) && item.status === 'PENDING_APPROVAL' && (
                    <PillButton variant="outline" size="sm" className="border-rose-200 text-rose-600 hover:bg-rose-50" icon={<XCircle className="h-3.5 w-3.5" />} disabled={statusActionSubmitting} onClick={() => {
                      if (window.confirm('Cancel and withdraw this leave application?')) handleUpdateStatus(item._id, 'CANCELLED', 'Cancelled by applicant');
                    }}>
                      Cancel request
                    </PillButton>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-6 py-3.5">Ref #</th>
                  <th className="px-6 py-3.5">Applicant</th>
                  <th className="px-6 py-3.5">Leave Type</th>
                  <th className="px-6 py-3.5">Duration</th>
                  <th className="px-6 py-3.5">Reason & Coverage</th>
                  <th className="px-6 py-3.5 text-center">Status & Principal Decision</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => {
                  const applicantCancelled = isCancelledByApplicant(item);
                  return (
                    <tr
                      key={item._id || item.leaveId}
                      className="hover:bg-slate-50/80 transition-colors font-medium cursor-pointer"
                      onClick={() => {
                        setSelectedLeave(item);
                        setPrincipalRemarks(item.remarks || '');
                      }}
                    >
                      <td className="px-6 py-4 font-mono font-bold text-slate-700">{item.leaveId}</td>
                      <td className="px-6 py-4">
                        <p className="font-black text-slate-900">{item.applicantName}</p>
                        <p className="text-[11px] text-slate-400 font-mono">{item.applicantEmail}</p>
                      </td>
                      <td className="px-6 py-4 font-bold text-emerald-700">{item.leaveType}</td>
                      <td className="px-6 py-4 text-slate-600">
                        <p className="font-bold text-slate-800">{item.fromDate} to {item.toDate}</p>
                        <p className="text-[11px] text-slate-400">{item.days} Day(s)</p>
                      </td>
                      <td className="px-6 py-4 max-w-xs">
                        <p className="text-slate-700 line-clamp-2">{item.reason}</p>
                        {item.targetLabel && (
                          <p className="text-[10px] text-blue-700 font-bold mt-1">
                            Submitted To: {item.targetLabel}
                          </p>
                        )}
                        {item.substitute && item.substitute !== 'N/A' && (
                          <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">
                            Substitute: {item.substitute}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <Badge
                          variant={
                            item.status === 'APPROVED'
                              ? 'green'
                              : item.status === 'REJECTED'
                              ? 'red'
                              : item.status === 'CANCELLED'
                              ? 'neutral'
                              : 'amber'
                          }
                        >
                          {item.status === 'APPROVED'
                            ? `Approved${item.decisionBy ? ` (${item.decisionBy})` : ''}`
                            : item.status === 'REJECTED'
                            ? `Rejected${item.decisionBy ? ` (${item.decisionBy})` : ''}`
                            : item.status === 'CANCELLED'
                            ? applicantCancelled
                              ? 'Cancelled by Applicant'
                              : `Cancelled${item.decisionBy ? ` (${item.decisionBy})` : ''}`
                            : 'Pending Assigned Review'}
                        </Badge>
                        {item.status === 'CANCELLED' ? (
                          <span className="block text-[10px] text-slate-400 mt-1 truncate max-w-[160px] mx-auto font-medium">
                            {applicantCancelled ? 'Withdrawn by applicant' : `Cancelled by ${item.reviewedBy || 'Authority'}`}
                          </span>
                        ) : item.reviewedBy ? (
                          <span className="block text-[10px] text-slate-400 mt-1 truncate max-w-[160px] mx-auto font-medium">
                            Decision by {item.reviewedBy}
                          </span>
                        ) : (
                          <span className="block text-[10px] text-amber-600 mt-1 font-semibold truncate max-w-[180px] mx-auto">
                            {item.targetLabel || 'Pending assigned review'}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <PillButton
                            variant="outline"
                            size="sm"
                            icon={<Eye className="w-3.5 h-3.5 text-blue-600" />}
                            onClick={() => {
                              setSelectedLeave(item);
                              setPrincipalRemarks(item.remarks || '');
                            }}
                          >
                            Details
                          </PillButton>

                          {canReviewItem(item) && item.status === 'PENDING_APPROVAL' && (
                            <>
                              <PillButton
                                variant="outline"
                                size="sm"
                                className="text-rose-600 hover:bg-rose-50 border-rose-200"
                                icon={<XCircle className="w-3.5 h-3.5" />}
                                disabled={statusActionSubmitting}
                                onClick={() => handleUpdateStatus(item._id, 'REJECTED')}
                              >
                                Reject
                              </PillButton>
                              <PillButton
                                variant="green"
                                size="sm"
                                icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                                disabled={statusActionSubmitting}
                                onClick={() => handleUpdateStatus(item._id, 'APPROVED')}
                              >
                                Approve
                              </PillButton>
                            </>
                          )}

                          {isOwnLeave(item) && item.status === 'PENDING_APPROVAL' && (
                            <PillButton
                              variant="outline"
                              size="sm"
                              className="text-rose-600 hover:bg-rose-50 border-rose-200"
                              icon={<XCircle className="w-3.5 h-3.5" />}
                              disabled={statusActionSubmitting}
                              onClick={() => {
                                if (window.confirm('Cancel and withdraw this leave application?')) {
                                  handleUpdateStatus(item._id, 'CANCELLED', 'Cancelled by applicant');
                                }
                              }}
                            >
                              Cancel Request
                            </PillButton>
                          )}

                          {canReviewItem(item) && item.status !== 'PENDING_APPROVAL' && (
                            <PillButton
                              variant="ghost"
                              size="sm"
                              className="text-slate-500 hover:text-slate-900"
                              onClick={() => {
                                setSelectedLeave(item);
                                setPrincipalRemarks(item.remarks || '');
                              }}
                            >
                              Decision Details
                            </PillButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>

      {/* Leave Request Details & Principal Decision Modal */}
      {selectedLeave && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 space-y-5 my-8">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                  <FileText className="w-6 h-6 text-emerald-600" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-slate-900">Leave Request Details</h3>
                    <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {selectedLeave.leaveId}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Category: <strong className="text-slate-700">{selectedLeave.leaveType}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLeave(null)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Principal Decision Status Card */}
            <div
              className={`p-4 rounded-2xl border text-xs ${
                selectedLeave.status === 'APPROVED'
                  ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950'
                  : selectedLeave.status === 'REJECTED'
                  ? 'bg-rose-50/90 border-rose-300 text-rose-950'
                  : selectedLeave.status === 'CANCELLED'
                  ? 'bg-slate-100 border-slate-300 text-slate-800'
                  : 'bg-amber-50/90 border-amber-300 text-amber-950'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {selectedLeave.status === 'APPROVED' ? (
                    <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                  ) : selectedLeave.status === 'REJECTED' ? (
                    <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <XCircle className="w-5 h-5" />
                    </div>
                  ) : selectedLeave.status === 'CANCELLED' ? (
                    <div className="w-9 h-9 rounded-xl bg-slate-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Ban className="w-5 h-5" />
                    </div>
                  ) : (
                    <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Clock className="w-5 h-5" />
                    </div>
                  )}
                  <div>
                    <h4 className="font-black text-sm">
                      {selectedLeave.status === 'APPROVED'
                        ? 'Principal Decision: Approved'
                        : selectedLeave.status === 'REJECTED'
                        ? 'Principal Decision: Rejected'
                        : selectedLeave.status === 'CANCELLED'
                        ? isCancelledByApplicant(selectedLeave)
                          ? 'Application Status: Cancelled / Withdrawn by Applicant'
                          : 'Principal Decision: Cancelled by Principal Office'
                        : 'Principal Decision: Awaiting Decision'}
                    </h4>
                    <p className="text-[11px] opacity-85 mt-0.5">
                      {selectedLeave.status === 'CANCELLED' && isCancelledByApplicant(selectedLeave)
                        ? `The applicant withdrew this leave application. No Principal decision was rendered.`
                        : selectedLeave.reviewedBy
                        ? `Recorded by ${selectedLeave.reviewedBy} on ${
                            selectedLeave.reviewedAt
                              ? new Date(selectedLeave.reviewedAt).toLocaleDateString(undefined, {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : 'N/A'
                          }`
                        : 'Application currently waiting for decision by the Principal Office.'}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider ${
                    selectedLeave.status === 'APPROVED'
                      ? 'bg-emerald-200 text-emerald-900 border border-emerald-300'
                      : selectedLeave.status === 'REJECTED'
                      ? 'bg-rose-200 text-rose-900 border border-rose-300'
                      : selectedLeave.status === 'CANCELLED'
                      ? 'bg-slate-200 text-slate-800 border border-slate-300'
                      : 'bg-amber-200 text-amber-900 border border-amber-300'
                  }`}
                >
                  {selectedLeave.status === 'CANCELLED'
                    ? isCancelledByApplicant(selectedLeave)
                      ? 'Cancelled by Applicant'
                      : 'Cancelled by Principal'
                    : selectedLeave.status === 'PENDING_APPROVAL'
                    ? 'Awaiting Decision'
                    : selectedLeave.status}
                </span>
              </div>

              {selectedLeave.remarks && (
                <div className="mt-3 pt-3 border-t border-slate-200/70 text-xs">
                  <span className="font-bold text-[11px] uppercase tracking-wide opacity-80">
                    {selectedLeave.status === 'CANCELLED' && isCancelledByApplicant(selectedLeave)
                      ? 'Applicant Withdrawal Note:'
                      : "Principal's Remarks / Decision Note:"}
                  </span>
                  <p className="mt-1 font-medium bg-white/80 p-3 rounded-xl border border-slate-200/60 text-slate-800">
                    "{selectedLeave.remarks}"
                  </p>
                </div>
              )}
            </div>

            {/* Applicant & Leave Details Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {/* Applicant Card */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Applicant Information
                </span>
                <div>
                  <p className="text-sm font-black text-slate-900">{selectedLeave.applicantName}</p>
                  <p className="text-[11px] text-slate-500 font-mono mt-0.5">{selectedLeave.applicantEmail}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[10px] font-bold">
                      Role: {selectedLeave.role}
                    </span>
                    {selectedLeave.createdAt && (
                      <span className="text-[10px] text-slate-400">
                        Submitted: {new Date(selectedLeave.createdAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Schedule & Duration Card */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Schedule & Duration
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{selectedLeave.fromDate}</span>
                    <span className="text-slate-400">to</span>
                    <span>{selectedLeave.toDate}</span>
                  </p>
                  <p className="text-base font-black text-emerald-700 mt-1">
                    {selectedLeave.days} Day(s) Total
                  </p>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Substitute Teacher:{' '}
                    <strong className="text-slate-800">{selectedLeave.substitute || 'None Assigned'}</strong>
                  </p>
                </div>
              </div>
            </div>

            {/* Full Reason */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-xs">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                Detailed Reason for Absence
              </span>
              <p className="text-slate-800 font-medium whitespace-pre-wrap leading-relaxed">
                {selectedLeave.reason}
              </p>
            </div>

            {/* Decision Actions Panel */}
            {canReviewItem(selectedLeave) ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-emerald-600" />
                    Reviewer Decision Action Panel
                  </h4>
                  <span className="text-[10px] text-slate-500 font-semibold">
                    Authorized: {user?.name} ({user?.role})
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Principal Remarks / Instructions (Optional):
                  </label>
                  <input
                    type="text"
                    value={principalRemarks}
                    onChange={(e) => setPrincipalRemarks(e.target.value)}
                    placeholder="e.g. Approved. Substitute faculty notified. / Rejected due to exam week schedule."
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1 flex-wrap">
                  <PillButton
                    variant="outline"
                    size="sm"
                    className="text-slate-700 border-slate-300 hover:bg-slate-100"
                    icon={<Ban className="w-3.5 h-3.5 text-slate-600" />}
                    disabled={statusActionSubmitting || selectedLeave.status === 'CANCELLED'}
                    onClick={() => handleUpdateStatus(selectedLeave._id, 'CANCELLED', principalRemarks)}
                  >
                    Mark Cancelled
                  </PillButton>

                  <PillButton
                    variant="outline"
                    size="sm"
                    className="text-rose-600 border-rose-300 hover:bg-rose-50"
                    icon={<XCircle className="w-3.5 h-3.5 text-rose-600" />}
                    disabled={statusActionSubmitting || selectedLeave.status === 'REJECTED'}
                    onClick={() => handleUpdateStatus(selectedLeave._id, 'REJECTED', principalRemarks)}
                  >
                    Reject Leave
                  </PillButton>

                  <PillButton
                    variant="green"
                    size="sm"
                    icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    disabled={statusActionSubmitting || selectedLeave.status === 'APPROVED'}
                    onClick={() => handleUpdateStatus(selectedLeave._id, 'APPROVED', principalRemarks)}
                  >
                    Approve Leave
                  </PillButton>
                </div>
              </div>
            ) : (
              selectedLeave.status === 'PENDING_APPROVAL' && isOwnLeave(selectedLeave) && (
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs">
                  <div>
                    <p className="font-bold text-amber-900">
                      Submitted To: {selectedLeave.targetLabel || 'Assigned Reviewer'}
                    </p>
                    <p className="text-[11px] text-amber-700 mt-0.5">Need to withdraw or cancel your request?</p>
                  </div>
                  <PillButton
                    variant="outline"
                    size="sm"
                    className="text-rose-600 border-rose-300 hover:bg-rose-100"
                    icon={<XCircle className="w-3.5 h-3.5" />}
                    disabled={statusActionSubmitting}
                    onClick={() => handleUpdateStatus(selectedLeave._id, 'CANCELLED', 'Cancelled by applicant')}
                  >
                    Cancel Request
                  </PillButton>
                </div>
              )
            )}

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <PillButton variant="outline" size="sm" onClick={() => setSelectedLeave(null)}>
                Close Details
              </PillButton>
            </div>
          </div>
        </div>
      )}

      {/* Apply for Leave Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-600" />
                Submit Leave Application
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleApplyLeave} className="space-y-4">
              {recipientOptions.length > 0 && (
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Submit Leave Application To
                    </label>
                    <select
                      value={recipientKey}
                      onChange={(e) => setRecipientKey(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-300 focus:outline-none focus:border-emerald-500 bg-white"
                    >
                      {recipientOptions.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <p className="text-[10px] text-slate-500 mt-1">
                      {user?.role === 'STUDENT'
                        ? recipientContext.studentType === 'Hostel'
                          ? 'Hostel students can submit only to their Hostel Warden and Principal.'
                          : 'Day Scholars can submit only to their respective Class Teacher and Principal.'
                        : user?.role === 'TEACHER'
                        ? 'Faculty leave requests are routed strictly to Principal and Institution Admin only.'
                        : 'Routed strictly to assigned approving authorities.'}
                    </p>
                  </div>

                  {user?.role === 'STUDENT' &&
                    recipientContext.studentType !== 'Hostel' &&
                    classTeachers.length > 1 &&
                    recipientKey !== 'PRINCIPAL' && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Select Assigned Class Teacher
                        </label>
                        <select
                          value={selectedTeacherEmail}
                          onChange={(e) => setSelectedTeacherEmail(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-300 focus:outline-none focus:border-emerald-500 bg-white"
                        >
                          <option value="">All Class Teachers ({classTeachers.map((t) => t.teacherName).join(', ')})</option>
                          {classTeachers.map((t) => (
                            <option key={t.teacherEmail} value={t.teacherEmail}>
                              {t.teacherName} ({t.subject})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Leave Type</label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-300 focus:outline-none focus:border-emerald-500 bg-white"
                >
                  <option value="Casual Leave">Casual Leave</option>
                  <option value="Medical Leave">Medical Leave</option>
                  <option value="Duty Leave / Conference">Duty Leave / Conference</option>
                  <option value="Personal / Family">Personal / Family</option>
                  <option value="Maternity / Paternity">Maternity / Paternity</option>
                  <option value="Study Leave">Study Leave</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">From Date</label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">To Date</label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Substitute / Class Coverage (Optional)</label>
                <input
                  type="text"
                  value={substitute}
                  onChange={(e) => setSubstitute(e.target.value)}
                  placeholder="e.g. Assigned to another faculty member"
                  className="w-full px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-300 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Reason for Absence</label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required
                  rows={4}
                  placeholder="State the reason for taking leave..."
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
                  {submitting ? 'Submitting...' : 'Submit Application'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
