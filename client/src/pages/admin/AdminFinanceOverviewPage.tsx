import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  IndianRupee,
  TrendingUp,
  Receipt,
  AlertCircle,
  FileSpreadsheet,
  ArrowUpRight,
  ShieldCheck,
  Building2,
  Users,
  Plus,
  X,
  Trash2,
  CheckCircle2
} from 'lucide-react';
import API from '../../services/api';

export const AdminFinanceOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({
    totalBilled: 0,
    totalCollected: 0,
    totalDues: 0,
    totalExpenses: 0,
    netSurplus: 0,
    collectionRate: '0%',
  });
  const [recentReceipts, setRecentReceipts] = useState<any[]>([]);
  const [feeStructures, setFeeStructures] = useState<any[]>([]);
  const [showSlabModal, setShowSlabModal] = useState(false);
  const [savingSlab, setSavingSlab] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const currentAcademicYear = `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;
  const [slabForm, setSlabForm] = useState({
    name: '',
    academicYear: currentAcademicYear,
    gradeClass: '',
    frequency: 'ANNUAL',
    dueDate: new Date().toISOString().split('T')[0],
    lateFinePerDay: 50,
    heads: [{ name: 'Tuition Fee', amount: 0 }],
  });

  const fetchFinanceData = async () => {
    setLoading(true);
    try {
      const [repRes, dashRes, recRes, fsRes] = await Promise.allSettled([
        API.get('/finance/reports'),
        API.get('/finance/dashboard'),
        API.get('/finance/receipts'),
        API.get('/finance/fee-structures'),
      ]);

      const dashStats = dashRes.status === 'fulfilled' ? dashRes.value.data?.data?.stats : null;
      const repSummary = repRes.status === 'fulfilled' ? repRes.value.data?.data?.summary : null;

      const totalCollected = dashStats?.totalCollected ?? repSummary?.totalIncome ?? 0;
      const totalDues = dashStats?.totalDues ?? repSummary?.totalDues ?? 0;
      const totalExpenses = dashStats?.totalExpenses ?? repSummary?.totalExpenditure ?? 0;
      const totalBilled = totalCollected + totalDues;
      const rate = totalBilled > 0 ? `${Math.round((totalCollected / totalBilled) * 100)}%` : '0%';

      setSummary({
        totalBilled,
        totalCollected,
        totalDues,
        totalExpenses,
        netSurplus: totalCollected - totalExpenses,
        collectionRate: rate,
      });

      if (recRes.status === 'fulfilled' && recRes.value.data?.data) {
        setRecentReceipts(recRes.value.data.data.slice(0, 6));
      }
      if (fsRes.status === 'fulfilled' && fsRes.value.data?.data) {
        setFeeStructures(fsRes.value.data.data);
      }
    } catch (err) {
      console.error('Error fetching finance overview:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFinanceData();
  }, []);

  const handleSaveSlab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slabForm.name.trim()) return;
    setSavingSlab(true);
    try {
      const res = await API.post('/finance/fee-structures', slabForm);
      if (res.data?.success) {
        setShowSlabModal(false);
        setSlabForm({
          name: '',
          academicYear: currentAcademicYear,
          gradeClass: '',
          frequency: 'ANNUAL',
          dueDate: new Date().toISOString().split('T')[0],
          lateFinePerDay: 50,
          heads: [{ name: 'Tuition Fee', amount: 0 }],
        });
        setToastMsg('Fee structure uploaded and synced to Accountant Portal!');
        setTimeout(() => setToastMsg(null), 3500);
        localStorage.setItem('eduos_fee_sync_ts', String(Date.now()));
        window.dispatchEvent(new Event('eduos_fee_structures_updated'));
        fetchFinanceData();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save fee structure.');
    } finally {
      setSavingSlab(false);
    }
  };

  const handleDeleteSlab = async (id: string) => {
    if (!window.confirm('Remove this fee structure?')) return;
    try {
      await API.delete(`/finance/fee-structures/${id}`);
      localStorage.setItem('eduos_fee_sync_ts', String(Date.now()));
      window.dispatchEvent(new Event('eduos_fee_structures_updated'));
      fetchFinanceData();
    } catch {}
  };

  const exportTreasuryCSV = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Metric,Amount (INR)\n' +
      `"Total Tuition & Institutional Billed","${summary.totalBilled}"\n` +
      `"Total Fee Collections Received","${summary.totalCollected}"\n` +
      `"Total Pending Dues Receivable","${summary.totalDues}"\n` +
      `"Total Operational Expenses","${summary.totalExpenses}"\n` +
      `"Net Treasury Surplus","${summary.netSurplus}"\n` +
      `"Collection Efficiency","${summary.collectionRate}"\n`;

    const encoded = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encoded);
    link.setAttribute('download', 'Institutional_Treasury_Summary.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 pb-8">
      {toastMsg && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 bg-slate-900 text-white text-xs font-bold rounded-2xl shadow-2xl border border-emerald-500/50">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Fees & Financial Overview</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Executive institutional treasury, fee structure uploads (synced with Accountant), and expense oversight (INR ₹)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PillButton variant="outline" size="sm" icon={<FileSpreadsheet className="w-4 h-4" />} onClick={exportTreasuryCSV}>
            Export Treasury Summary
          </PillButton>
          <PillButton variant="outline" size="sm" icon={<Building2 className="w-4 h-4" />} onClick={() => navigate('/finance/fee-structure')}>
            Fee Structures Page
          </PillButton>
          <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setShowSlabModal(true)}>
            Upload Fee Structure
          </PillButton>
        </div>
      </div>

      {/* Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Collected</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">₹{summary.totalCollected.toLocaleString()}</h3>
              <span className="text-[11px] font-semibold text-emerald-600 mt-0.5 inline-block">
                {summary.collectionRate} Efficiency
              </span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <IndianRupee className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Outstanding Dues</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">₹{summary.totalDues.toLocaleString()}</h3>
              <span className="text-[11px] font-semibold text-amber-600 mt-0.5 inline-block">Pending Collection</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600">
              <AlertCircle className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Expenses</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">₹{summary.totalExpenses.toLocaleString()}</h3>
              <span className="text-[11px] font-semibold text-[#078653] mt-0.5 inline-block">Approved Outflows</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] flex items-center justify-center text-[#078653]">
              <TrendingUp className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Net Operating Surplus</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">₹{summary.netSurplus.toLocaleString()}</h3>
              <span className="text-[11px] font-semibold text-emerald-600 mt-0.5 inline-block">Campus Treasury Liquid</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <ShieldCheck className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>
      </div>

      {/* Operational Fast Links */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <button
          onClick={() => navigate('/finance/student-fees')}
          className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-emerald-500/50 hover:shadow-md transition-all text-left group"
        >
          <Users className="w-5 h-5 text-emerald-600 mb-2 group-hover:scale-110 transition-transform" />
          <h4 className="text-xs font-bold text-slate-900">Student Fee Plans</h4>
          <p className="text-[11px] text-slate-500 mt-0.5">Assign tuition & terms</p>
        </button>

        <button
          onClick={() => navigate('/finance/dues')}
          className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-amber-500/50 hover:shadow-md transition-all text-left group"
        >
          <AlertCircle className="w-5 h-5 text-amber-600 mb-2 group-hover:scale-110 transition-transform" />
          <h4 className="text-xs font-bold text-slate-900">Dues & Defaulters</h4>
          <p className="text-[11px] text-slate-500 mt-0.5">Send reminders & notices</p>
        </button>

        <button
          onClick={() => navigate('/finance/expenses')}
          className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-[#078653]/50 hover:shadow-md transition-all text-left group"
        >
          <TrendingUp className="w-5 h-5 text-[#078653] mb-2 group-hover:scale-110 transition-transform" />
          <h4 className="text-xs font-bold text-slate-900">Disbursements</h4>
          <p className="text-[11px] text-slate-500 mt-0.5">Campus vendor vouchers</p>
        </button>

        <button
          onClick={() => navigate('/finance/receipts')}
          className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-[#292D32]/50 hover:shadow-md transition-all text-left group"
        >
          <Receipt className="w-5 h-5 text-[#292D32] mb-2 group-hover:scale-110 transition-transform" />
          <h4 className="text-xs font-bold text-slate-900">Payment Receipts</h4>
          <p className="text-[11px] text-slate-500 mt-0.5">Tax invoices & audits</p>
        </button>
      </div>

      {/* Recent Payment Receipts Table */}
      <ElevatedCard
        title="Recent Real-Time Fee Collections"
        subtitle="Live payment records processed by institutional cashiers"
        action={
          <PillButton variant="ghost" size="sm" icon={<ArrowUpRight className="w-4 h-4" />} onClick={() => navigate('/finance/receipts')}>
            View All Receipts
          </PillButton>
        }
      >
        <div className="overflow-x-auto">
          {loading ? (
            <div className="text-center py-8 text-xs text-slate-500">
              Loading recent receipts from database...
            </div>
          ) : recentReceipts.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              No recent payment transactions found in database.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50">
                  <th className="py-3 px-4 rounded-l-xl">Receipt ID</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Amount Paid</th>
                  <th className="py-3 px-4">Payment Method</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right rounded-r-xl">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                {recentReceipts.map((rcpt) => (
                  <tr key={rcpt._id || rcpt.receiptNumber} className="hover:bg-slate-50/80 transition-all">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">{rcpt.receiptNumber || rcpt._id.slice(-8)}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">
                      {rcpt.studentId?.name || rcpt.studentName || 'Student'}
                      <span className="block text-[11px] text-slate-400 font-normal">
                        Roll: {rcpt.studentId?.rollNumber || rcpt.studentRoll || rcpt.studentRollNumber || 'N/A'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-emerald-700">₹{(rcpt.amountPaid || 0).toLocaleString()}</td>
                    <td className="py-3.5 px-4 text-slate-600">{rcpt.paymentMode || rcpt.paymentMethod || 'Online'}</td>
                    <td className="py-3.5 px-4 text-slate-500">{rcpt.paymentDate || '-'}</td>
                    <td className="py-3.5 px-4 text-right">
                      <Badge variant="green">COMPLETED</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </ElevatedCard>

      {/* Published Fee Structures Section (Synced to Accountant Portal) */}
      <ElevatedCard
        title="Published Institutional Fee Structures"
        subtitle="Uploaded by Administration and automatically synchronized into the Accountant Fee Structure workspace"
        action={
          <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setShowSlabModal(true)}>
            Add Fee Plan
          </PillButton>
        }
      >
        {feeStructures.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No fee structures uploaded yet. Click &quot;Upload Fee Structure&quot; to publish class fees.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {feeStructures.map((fs: any) => (
              <div key={fs._id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      {fs.gradeClass}
                    </span>
                    <h4 className="font-black text-slate-900 mt-1">{fs.name}</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteSlab(fs._id)}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Delete Fee Structure"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-200/70">
                  <span className="font-black text-slate-900 text-sm">₹{(fs.totalAmount || 0).toLocaleString()}</span>
                  <span className="text-[11px] text-slate-500">{fs.frequency} • Due: {fs.dueDate}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </ElevatedCard>

      {/* Upload Fee Structure Modal */}
      {showSlabModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900">Upload Institutional Fee Structure (INR)</h3>
              <button type="button" onClick={() => setShowSlabModal(false)} className="p-1 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveSlab} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Fee Structure Plan Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Grade 10 Annual Tuition & Lab Fee"
                  value={slabForm.name}
                  onChange={(e) => setSlabForm({ ...slabForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Class / Grade *</label>
                  <input
                    type="text"
                    required
                    value={slabForm.gradeClass}
                    onChange={(e) => setSlabForm({ ...slabForm, gradeClass: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Frequency</label>
                  <select
                    value={slabForm.frequency}
                    onChange={(e) => setSlabForm({ ...slabForm, frequency: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="ANNUAL">Annual</option>
                    <option value="SEMESTER">Semester</option>
                    <option value="QUARTERLY">Quarterly</option>
                    <option value="MONTHLY">Monthly</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={slabForm.dueDate}
                    onChange={(e) => setSlabForm({ ...slabForm, dueDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700">Fee Components (INR ₹)</span>
                  <button
                    type="button"
                    onClick={() => setSlabForm({ ...slabForm, heads: [...slabForm.heads, { name: '', amount: 0 }] })}
                    className="text-[11px] font-bold text-emerald-600 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add Component
                  </button>
                </div>
                {slabForm.heads.map((h, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Component Name"
                      value={h.name}
                      onChange={(e) => {
                        const next = [...slabForm.heads];
                        next[i] = { ...next[i], name: e.target.value };
                        setSlabForm({ ...slabForm, heads: next });
                      }}
                      className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white"
                    />
                    <input
                      type="number"
                      min="0"
                      required
                      value={h.amount}
                      onChange={(e) => {
                        const next = [...slabForm.heads];
                        next[i] = { ...next[i], amount: Number(e.target.value) };
                        setSlabForm({ ...slabForm, heads: next });
                      }}
                      className="w-28 px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-mono font-bold"
                    />
                  </div>
                ))}
                <div className="pt-1 flex justify-between font-bold text-slate-900">
                  <span>Total Fee:</span>
                  <span className="text-emerald-700">₹{slabForm.heads.reduce((s, h) => s + (Number(h.amount) || 0), 0).toLocaleString()}</span>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowSlabModal(false)}>Cancel</PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={savingSlab}>
                  {savingSlab ? 'Uploading...' : 'Publish Fee Structure'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
