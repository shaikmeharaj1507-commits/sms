import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Wallet,
  Plus,
  FileDown,
  Search,
  CheckCircle2,
  X,
  RefreshCw,
  AlertCircle,
  IndianRupee
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export const ExpensesPage: React.FC = () => {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: '',
    category: 'Campus Utilities',
    amount: 0,
    paymentMode: 'BANK_TRANSFER',
    vendorName: '',
    paidDate: new Date().toISOString().split('T')[0],
    remarks: '',
  });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchExpenses = async () => {
    setLoading(true);
    try {
      const res = await API.get('/finance/expenses');
      setExpenses(res.data?.data || []);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch expenses', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, []);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.vendorName.trim()) {
      showToast('Title and vendor name are required.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        recordedBy: user?.name || 'Accounts Officer',
      };
      const res = await API.post('/finance/expenses', payload);
      showToast(res.data?.message || 'Expense voucher registered successfully!');
      setShowModal(false);
      setForm({
        title: '',
        category: 'Campus Utilities',
        amount: 0,
        paymentMode: 'BANK_TRANSFER',
        vendorName: '',
        paidDate: new Date().toISOString().split('T')[0],
        remarks: '',
      });
      fetchExpenses();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to record expense.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (id: string) => {
    try {
      const res = await API.put(`/finance/expenses/${id}/approve`);
      showToast(res.data?.message || 'Voucher approved.');
      fetchExpenses();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to approve voucher.', 'error');
    }
  };

  const exportExpenseLedger = () => {
    const headers = ['Voucher Number', 'Title / Description', 'Category', 'Vendor / Payee', 'Amount (₹)', 'Payment Mode', 'Disbursement Date', 'Recorded By', 'Status'];
    const rows = expenses.map((e) => [
      e.voucherNumber,
      e.title,
      e.category,
      e.vendorName,
      e.amount,
      e.paymentMode,
      e.paidDate,
      e.recordedBy,
      e.status,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.map((x) => `"${(x ?? '').toString().replace(/"/g, '""')}"`).join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `expense_ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Downloaded expense audit ledger CSV!');
  };

  const filteredExpenses = expenses.filter((e) => {
    const matchCat = categoryFilter === 'ALL' || e.category === categoryFilter;
    const matchStatus = statusFilter === 'ALL' || e.status === statusFilter;
    const matchSearch =
      (e.title || '').toLowerCase().includes(search.toLowerCase()) ||
      (e.vendorName || '').toLowerCase().includes(search.toLowerCase()) ||
      (e.voucherNumber || '').toLowerCase().includes(search.toLowerCase());
    return matchCat && matchStatus && matchSearch;
  });

  const totalOutflow = filteredExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

  return (
    <div className="space-y-6 pb-8">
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Institutional Expenses & Vouchers</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Vendor disbursements, campus utility bills, laboratory requisitions, and audit trails (INR ₹)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchExpenses}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4" />}
            onClick={exportExpenseLedger}
          >
            Export Ledger CSV
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowModal(true)}
          >
            Record New Expense
          </PillButton>
        </div>
      </div>

      {/* Consistent Website KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <StatCard
          title="Total Filtered Outflow"
          value={`₹${totalOutflow.toLocaleString()}`}
          icon={<IndianRupee className="w-6 h-6" />}
          colorScheme="amber"
          badgeText={`${filteredExpenses.length} Vouchers`}
        />
        <StatCard
          title="Approved & Paid Vouchers"
          value={String(filteredExpenses.filter((e) => e.status === 'PAID' || e.status === 'APPROVED').length)}
          icon={<CheckCircle2 className="w-6 h-6" />}
          colorScheme="green"
          badgeText="Verified Disbursals"
        />
        <StatCard
          title="Pending Approvals"
          value={String(filteredExpenses.filter((e) => e.status === 'PENDING_APPROVAL').length)}
          icon={<Wallet className="w-6 h-6" />}
          colorScheme="indigo"
          badgeText="Awaiting Action"
        />
      </div>

      {/* Expense Ledger Directory */}
      <ElevatedCard
        hoverable={false}
        title="Expenditure Vouchers Ledger"
        subtitle={`Showing ${filteredExpenses.length} institutional vouchers`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-rose-500"
            >
              <option value="ALL">All Categories</option>
              <option value="Campus Utilities">Campus Utilities</option>
              <option value="Laboratory Supplies">Laboratory Supplies</option>
              <option value="Library Books">Library Books</option>
              <option value="Hostel & Mess Provisions">Hostel & Mess</option>
              <option value="Staff Honorarium">Staff Honorarium</option>
              <option value="Sports Equipment">Sports Equipment</option>
              <option value="Maintenance & Repairs">Maintenance</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-rose-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="PAID">Disbursed / Paid</option>
              <option value="APPROVED">Approved</option>
              <option value="PENDING_APPROVAL">Pending Approval</option>
            </select>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search voucher #, title, payee..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>
        }
      >
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading expense vouchers...</div>
        ) : filteredExpenses.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <Wallet className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-800">No expense vouchers found.</p>
            <p className="text-xs text-slate-400">Click &quot;Record New Expense&quot; to log a facility voucher.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-3">Voucher #</th>
                  <th className="py-3 px-3">Expense Head</th>
                  <th className="py-3 px-3">Payee / Purpose</th>
                  <th className="py-3 px-3">Amount</th>
                  <th className="py-3 px-3">Payment Mode</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredExpenses.map((exp) => (
                  <tr key={exp._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-slate-700">{exp.voucherNumber}</td>
                    <td className="py-3 px-3 font-semibold text-slate-900">{exp.category}</td>
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900 truncate max-w-xs">{exp.title}</p>
                      <p className="text-[11px] text-slate-500">Payee: {exp.vendorName}</p>
                    </td>
                    <td className="py-3 px-3 font-black text-rose-600 text-sm">
                      ₹{(exp.amount || 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {exp.paymentMode}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-600">{exp.paidDate}</td>
                    <td className="py-3 px-3">
                      <Badge variant={exp.status === 'PAID' ? 'green' : exp.status === 'APPROVED' ? 'blue' : 'amber'}>
                        {exp.status === 'PAID' ? 'Disbursed' : exp.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-right">
                      {exp.status === 'PENDING_APPROVAL' && (
                        <PillButton
                          variant="green"
                          size="sm"
                          onClick={() => handleApprove(exp._id)}
                        >
                          Approve
                        </PillButton>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>

      {/* Record New Expense Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-800 flex items-center justify-center font-bold">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Record Institutional Expense</h3>
                  <p className="text-xs text-slate-500">Log vendor voucher and procurement payment</p>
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
                <label className="block font-bold text-slate-700 mb-1">Expense Title / Description *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Physics Lab Chemistry Reagents Refill"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Expense Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
                  >
                    <option value="Campus Utilities">Campus Utilities</option>
                    <option value="Laboratory Supplies">Laboratory Supplies</option>
                    <option value="Library Books">Library Books</option>
                    <option value="Hostel & Mess Provisions">Hostel & Mess</option>
                    <option value="Staff Honorarium">Staff Honorarium</option>
                    <option value="Sports Equipment">Sports Equipment</option>
                    <option value="Maintenance & Repairs">Maintenance</option>
                    <option value="Administrative">Administrative</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Disbursement Amount (₹) *</label>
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payee / Vendor Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. State Electricity Board"
                    value={form.vendorName}
                    onChange={(e) => setForm({ ...form, vendorName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payment Mode</label>
                  <select
                    value={form.paymentMode}
                    onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="BANK_TRANSFER">Bank Transfer (NEFT/RTGS)</option>
                    <option value="CASH">Cash</option>
                    <option value="CHEQUE">Cheque / DD</option>
                    <option value="UPI / QR">UPI / QR</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Disbursement Date</label>
                <input
                  type="date"
                  value={form.paidDate}
                  onChange={(e) => setForm({ ...form, paidDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Voucher Notes</label>
                <input
                  type="text"
                  placeholder="Optional billing reference or PO number"
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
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
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {submitting ? 'Recording...' : 'Authorize Voucher'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default ExpensesPage;
