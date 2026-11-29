import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  ShieldCheck,
  Search,
  FileDown,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Ban
} from 'lucide-react';
import API from '../../services/api';

export const TransactionsAuditPage: React.FC = () => {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [selectedTxn, setSelectedTxn] = useState<any>(null);
  const [showVoidModal, setShowVoidModal] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [submittingVoid, setSubmittingVoid] = useState(false);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchTransactions = async () => {
    setLoading(true);
    try {
      const res = await API.get('/finance/transactions');
      setTransactions(res.data?.data || []);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch transaction audit ledger', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  const handleOpenVoidModal = (txn: any) => {
    setSelectedTxn(txn);
    setVoidReason('');
    setShowVoidModal(true);
  };

  const handleConfirmVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTxn) return;
    setSubmittingVoid(true);
    try {
      const res = await API.post('/finance/transactions/void', {
        refNumber: selectedTxn.refNumber,
        voidReason,
      });
      showToast(res.data?.message || 'Transaction voided and ledger reversed!');
      setShowVoidModal(false);
      fetchTransactions();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to void transaction.', 'error');
    } finally {
      setSubmittingVoid(false);
    }
  };

  const exportAuditCsv = () => {
    const headers = ['Ref / Txn Number', 'Txn Type', 'Category', 'Entity / Counterparty', 'Amount ($)', 'Mode', 'Transaction Date', 'Recorded By', 'Status', 'Audit Notes'];
    const rows = transactions.map((t) => [
      t.refNumber,
      t.txnType,
      t.category,
      t.entity,
      t.amount,
      t.mode,
      t.date,
      t.handler,
      t.status,
      t.remarks || '',
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.map((x) => `"${(x ?? '').toString().replace(/"/g, '""')}"`).join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `financial_audit_ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Downloaded institutional transaction audit log CSV!');
  };

  const filteredTransactions = transactions.filter((t) => {
    const matchType = typeFilter === 'ALL' || t.txnType === typeFilter;
    const matchSearch =
      (t.refNumber || '').toLowerCase().includes(search.toLowerCase()) ||
      (t.entity || '').toLowerCase().includes(search.toLowerCase()) ||
      (t.category || '').toLowerCase().includes(search.toLowerCase());
    return matchType && matchSearch;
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
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-800 flex items-center justify-center font-bold">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Financial Transactions & Audit Trail</h1>
            <p className="text-xs text-slate-500 font-medium">Double-entry audit log of all fee receipts, vendor expenses, refund payouts, and void reversals</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchTransactions}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4" />}
            onClick={exportAuditCsv}
          >
            Export Audit CSV
          </PillButton>
        </div>
      </div>

      {/* Audit Log Table */}
      <ElevatedCard
        hoverable={false}
        title="Double-Entry Audit Ledger"
        subtitle={`Showing ${filteredTransactions.length} recorded financial events`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-slate-500"
            >
              <option value="ALL">All Entries (Credit & Debit)</option>
              <option value="CREDIT">Credits Only (Fee Collections)</option>
              <option value="DEBIT">Debits Only (Expenses & Refunds)</option>
            </select>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search ref #, entity, category..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-slate-500"
              />
            </div>
          </div>
        }
      >
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading audit history...</div>
        ) : filteredTransactions.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <ShieldCheck className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-800">No transaction records found.</p>
            <p className="text-xs text-slate-400">Recorded financial actions will be tracked here in chronological order.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-3">Reference #</th>
                  <th className="py-3 px-3">Flow Type</th>
                  <th className="py-3 px-3">Financial Category</th>
                  <th className="py-3 px-3">Entity / Payee</th>
                  <th className="py-3 px-3">Amount</th>
                  <th className="py-3 px-3">Mode</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map((t, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-slate-800">{t.refNumber}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                          t.txnType === 'CREDIT'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {t.txnType}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900">{t.category}</td>
                    <td className="py-3 px-3 text-slate-700 truncate max-w-xs">{t.entity}</td>
                    <td className="py-3 px-3 font-black text-sm">
                      <span className={t.txnType === 'CREDIT' ? 'text-emerald-700' : 'text-rose-600'}>
                        {t.txnType === 'CREDIT' ? '+' : '-'}${Number(t.amount).toLocaleString()}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-600 text-[11px]">{t.mode}</td>
                    <td className="py-3 px-3 text-slate-600">{t.date}</td>
                    <td className="py-3 px-3">
                      <Badge variant={t.status === 'COMPLETED' || t.status === 'PAID' ? 'green' : t.status === 'VOIDED' || t.status === 'CANCELLED' ? 'red' : 'amber'}>
                        {t.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-right">
                      {t.status !== 'VOIDED' && t.status !== 'CANCELLED' && t.status !== 'REJECTED' && (
                        <button
                          type="button"
                          onClick={() => handleOpenVoidModal(t)}
                          className="text-xs font-bold text-rose-600 hover:text-rose-800 px-2 py-1 rounded-lg hover:bg-rose-50 flex items-center gap-1 ml-auto"
                        >
                          <Ban className="w-3 h-3" /> Void
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>

      {/* Void Modal */}
      {showVoidModal && selectedTxn && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Ban className="w-5 h-5 text-rose-600" />
                <h3 className="text-base font-black text-slate-900">Void / Reverse Transaction</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowVoidModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-100 text-xs space-y-1">
              <p className="font-bold text-rose-900">Warning: Reversal Impact</p>
              <p className="text-rose-700">
                Voiding <strong>{selectedTxn.refNumber}</strong> (${Number(selectedTxn.amount).toLocaleString()}) will automatically revert the ledger balances and mark this voucher as voided in institutional audit history.
              </p>
            </div>

            <form onSubmit={handleConfirmVoid} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Reason for Reversal / Void *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Enter audited justification (e.g. Cheque bounce / Duplicate counter entry)..."
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowVoidModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submittingVoid}
                  className="bg-rose-600 hover:bg-rose-700 text-white"
                >
                  {submittingVoid ? 'Reversing...' : 'Confirm Void'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default TransactionsAuditPage;
