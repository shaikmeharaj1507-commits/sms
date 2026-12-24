import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  RotateCcw,
  Search,
  Plus,
  Printer,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { fetchStudentDirectory, lookupStudentByRoll, type LookupStudent } from '../../utils/studentLookup';

export const RefundManagementPage: React.FC = () => {
  const { user } = useAuth();
  const [refunds, setRefunds] = useState<any[]>([]);
  const [students, setStudents] = useState<LookupStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showVoucherModal, setShowVoucherModal] = useState(false);
  const [selectedRefund, setSelectedRefund] = useState<any>(null);

  const [form, setForm] = useState({
    studentName: '',
    studentRoll: '',
    gradeClass: '',
    refundType: 'Caution Deposit Return',
    amount: 0,
    reason: '',
    paymentMode: 'BANK_TRANSFER',
    accountDetails: '',
    remarks: '',
  });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchRefunds = async () => {
    setLoading(true);
    try {
      const res = await API.get('/finance/refunds');
      setRefunds(res.data?.data || []);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch refunds', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRefunds();
    void fetchStudentDirectory().then(setStudents);
  }, []);

  const handleRefundRollChange = async (val: string) => {
    setForm((prev) => ({ ...prev, studentRoll: val }));
    const matched = await lookupStudentByRoll(val, students);
    if (matched) {
      setForm((prev) => ({
        ...prev,
        studentRoll: val,
        studentName: matched.name || prev.studentName,
        gradeClass: matched.gradeClass || prev.gradeClass,
      }));
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.studentName.trim() || !form.studentRoll.trim() || !form.reason.trim()) {
      showToast('Student name, roll number, and reason are required.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await API.post('/finance/refunds', form);
      showToast(res.data?.message || 'Refund request logged for review!');
      setShowModal(false);
      setForm({
        studentName: '',
        studentRoll: '',
        gradeClass: '',
        refundType: 'Caution Deposit Return',
        amount: 0,
        reason: '',
        paymentMode: 'BANK_TRANSFER',
        accountDetails: '',
        remarks: '',
      });
      fetchRefunds();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to submit refund request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleProcessRefund = async (id: string, status: 'APPROVED' | 'DISBURSED' | 'REJECTED') => {
    try {
      const res = await API.put(`/finance/refunds/${id}/process`, {
        status,
        processedBy: user?.name || 'Chief Accountant',
      });
      showToast(res.data?.message || `Refund status set to ${status}`);
      fetchRefunds();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to process refund.', 'error');
    }
  };

  const handlePrintVoucher = (ref: any) => {
    setSelectedRefund(ref);
    setShowVoucherModal(true);
  };

  const filteredRefunds = refunds.filter((r) => {
    const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
    const matchSearch =
      (r.studentName || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.studentRoll || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.refundNumber || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.refundType || '').toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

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
          <div className="w-12 h-12 rounded-2xl bg-cyan-50 text-cyan-600 flex items-center justify-center font-bold">
            <RotateCcw className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Institutional Refund Management</h1>
            <p className="text-xs text-slate-500 font-medium">Caution deposit returns, excess fee reconciliations, and admission cancellation adjustments</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchRefunds}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowModal(true)}
          >
            New Refund Request
          </PillButton>
        </div>
      </div>

      {/* Refunds Directory */}
      <ElevatedCard
        hoverable={false}
        title="Refund Requests Ledger"
        subtitle={`Showing ${filteredRefunds.length} caution & fee refund vouchers`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="REQUESTED">Requested / Pending</option>
              <option value="APPROVED">Approved for Payout</option>
              <option value="DISBURSED">Disbursed</option>
              <option value="REJECTED">Rejected</option>
            </select>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search refund #, student, roll..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>
        }
      >
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading refund ledgers...</div>
        ) : filteredRefunds.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <RotateCcw className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-800">No refund requests found.</p>
            <p className="text-xs text-slate-400">Click &quot;New Refund Request&quot; to log caution deposit return.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-3">Refund #</th>
                  <th className="py-3 px-3">Student Name</th>
                  <th className="py-3 px-3">Refund Type</th>
                  <th className="py-3 px-3">Amount</th>
                  <th className="py-3 px-3">Payout Mode</th>
                  <th className="py-3 px-3">Bank / UPI Info</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRefunds.map((ref) => (
                  <tr key={ref._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-cyan-800">{ref.refundNumber}</td>
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">{ref.studentName}</p>
                      <p className="text-[11px] text-slate-500 font-mono">Roll: {ref.studentRoll} • {ref.gradeClass}</p>
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{ref.refundType}</td>
                    <td className="py-3 px-3 font-black text-rose-600 text-sm">₹{(ref.amount || 0).toLocaleString()}</td>
                    <td className="py-3 px-3 text-slate-600">{ref.paymentMode}</td>
                    <td className="py-3 px-3 text-slate-600 max-w-xs truncate">{ref.accountDetails || 'N/A'}</td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          ref.status === 'DISBURSED'
                            ? 'green'
                            : ref.status === 'APPROVED'
                            ? 'blue'
                            : ref.status === 'REJECTED'
                            ? 'red'
                            : 'amber'
                        }
                      >
                        {ref.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {ref.status === 'REQUESTED' && (
                          <button
                            type="button"
                            onClick={() => handleProcessRefund(ref._id, 'APPROVED')}
                            className="px-2.5 py-1 rounded-xl bg-[#078653] text-white font-bold text-[10px] hover:bg-[#066d43]"
                          >
                            Approve
                          </button>
                        )}
                        {ref.status === 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => handleProcessRefund(ref._id, 'DISBURSED')}
                            className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white font-bold text-[10px] hover:bg-emerald-700"
                          >
                            Disburse
                          </button>
                        )}
                        <PillButton
                          variant="outline"
                          size="sm"
                          icon={<Printer className="w-3.5 h-3.5" />}
                          onClick={() => handlePrintVoucher(ref)}
                        >
                          Voucher
                        </PillButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>

      {/* New Refund Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-cyan-100 text-cyan-800 flex items-center justify-center font-bold">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">New Refund Request</h3>
                  <p className="text-xs text-slate-500">Log deposit return or fee cancellation</p>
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Roll Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter roll number (auto-fills student)"
                    value={form.studentRoll}
                    onChange={(e) => void handleRefundRollChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Student name"
                    value={form.studentName}
                    onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Refund Type</label>
                  <select
                    value={form.refundType}
                    onChange={(e) => setForm({ ...form, refundType: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
                  >
                    <option value="Caution Deposit Return">Caution Deposit Return</option>
                    <option value="Excess Fee Refund">Excess Fee Refund</option>
                    <option value="Admission Cancellation">Admission Cancellation</option>
                    <option value="Hostel Caution Deposit">Hostel Caution Deposit</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Refund Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Reason / NOC Clearance *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Library & Science lab NOC clearance completed"
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payout Mode</label>
                  <select
                    value={form.paymentMode}
                    onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="UPI">UPI / QR</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="CASH">Cash</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bank / UPI Details</label>
                  <input
                    type="text"
                    placeholder="Account # / IFSC / UPI ID"
                    value={form.accountDetails}
                    onChange={(e) => setForm({ ...form, accountDetails: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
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
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {submitting ? 'Submitting...' : 'Log Refund Request'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Voucher Modal */}
      {showVoucherModal && selectedRefund && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-cyan-600" />
                <h3 className="text-base font-black text-slate-900">Refund Disbursement Voucher</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowVoucherModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 space-y-4 text-xs font-mono">
              <div className="text-center border-b border-dashed border-slate-300 pb-3 space-y-1">
                <h2 className="text-sm font-black text-slate-900 tracking-tight font-sans">
                  CAMPUS ACCOUNTS & TREASURY
                </h2>
                <p className="text-[10px] text-slate-500 font-sans">Official Refund & Caution Return Voucher</p>
                <div className="inline-block mt-1 font-bold px-2.5 py-0.5 rounded-full bg-cyan-100 text-cyan-800 text-[10px]">
                  VOUCHER #: {selectedRefund.refundNumber}
                </div>
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Student Name:</span>
                  <span className="font-bold text-slate-900">{selectedRefund.studentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Roll Number:</span>
                  <span className="font-bold text-slate-800">{selectedRefund.studentRoll}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Refund Head:</span>
                  <span className="font-semibold text-slate-800">{selectedRefund.refundType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payout Mode:</span>
                  <span className="font-bold text-slate-900">{selectedRefund.paymentMode}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Bank Details:</span>
                  <span className="text-slate-700 truncate max-w-[170px]">{selectedRefund.accountDetails || 'N/A'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Status:</span>
                  <span className="font-bold text-emerald-700">{selectedRefund.status}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 text-sm">
                  <span className="font-black text-slate-900">Disbursed Sum:</span>
                  <span className="font-black text-rose-700">₹{Number(selectedRefund.amount).toLocaleString()}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-dashed border-slate-300 flex justify-between items-end text-[10px] text-slate-400 font-sans">
                <span>Authorized by: {selectedRefund.processedBy || 'Chief Accountant'}</span>
                <span>Audit Seal: VERIFIED ✓</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <PillButton type="button" variant="outline" size="sm" onClick={() => setShowVoucherModal(false)}>
                Close
              </PillButton>
              <PillButton
                type="button"
                variant="green"
                size="sm"
                icon={<Printer className="w-4 h-4" />}
                onClick={() => window.print()}
              >
                Print Voucher
              </PillButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default RefundManagementPage;
