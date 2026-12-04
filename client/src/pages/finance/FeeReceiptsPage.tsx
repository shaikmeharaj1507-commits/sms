import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import {
  Receipt,
  Search,
  Printer,
  X,
  RefreshCw,
  FileDown,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import API from '../../services/api';
import { downloadReceiptPdf } from '../../utils/receiptPdf';
import { useAuth } from '../../context/AuthContext';

export const FeeReceiptsPage: React.FC = () => {
  const { institution } = useAuth();
  const [receipts, setReceipts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modeFilter, setModeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [selectedReceipt, setSelectedReceipt] = useState<any>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchReceipts = async () => {
    setLoading(true);
    try {
      const res = await API.get('/finance/receipts');
      setReceipts(res.data?.data || []);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch receipts', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReceipts();
  }, []);

  const handleOpenPrintModal = (rec: any) => {
    setSelectedReceipt(rec);
    setShowPrintModal(true);
  };

  const exportReceiptsCsv = () => {
    const headers = ['Receipt Number', 'Student Name', 'Roll Number', 'Class', 'Amount Paid (₹)', 'Payment Mode', 'Reference', 'Payment Date', 'Collected By', 'Status'];
    const rows = receipts.map((r) => [
      r.receiptNumber,
      r.studentName,
      r.studentRoll,
      r.gradeClass,
      r.amountPaid,
      r.paymentMode,
      r.transactionReference || '',
      r.paymentDate,
      r.collectedBy,
      r.status,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.map((x) => `"${(x ?? '').toString().replace(/"/g, '""')}"`).join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `fee_receipts_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Downloaded fee receipts CSV archive!');
  };

  const filteredReceipts = receipts.filter((r) => {
    const matchMode = modeFilter === 'ALL' || r.paymentMode === modeFilter;
    const matchSearch =
      (r.receiptNumber || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.studentName || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.studentRoll || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.transactionReference || '').toLowerCase().includes(search.toLowerCase());
    return matchMode && matchSearch;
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
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
            <Receipt className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Institutional Fee Receipts Archive</h1>
            <p className="text-xs text-slate-500 font-medium">Search, reprint, and verify official payment vouchers and digital acknowledgments</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchReceipts}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4" />}
            onClick={exportReceiptsCsv}
          >
            Export Receipts CSV
          </PillButton>
        </div>
      </div>

      {/* Receipts Table */}
      <ElevatedCard
        hoverable={false}
        title="Fee Receipts Directory"
        subtitle={`Showing ${filteredReceipts.length} payment receipts`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-purple-500"
            >
              <option value="ALL">All Payment Modes</option>
              <option value="CASH">Cash</option>
              <option value="UPI / QR">UPI / QR</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CHEQUE">Cheque / DD</option>
              <option value="CARD">Card</option>
            </select>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search receipt #, student, roll..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-purple-500"
              />
            </div>
          </div>
        }
      >
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading receipts archive...</div>
        ) : filteredReceipts.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <Receipt className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-800">No payment receipts found.</p>
            <p className="text-xs text-slate-400">Fee collections recorded at the cashier counter will be displayed here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-3">Receipt #</th>
                  <th className="py-3 px-3">Student Name</th>
                  <th className="py-3 px-3">Roll & Class</th>
                  <th className="py-3 px-3">Amount Paid</th>
                  <th className="py-3 px-3">Payment Mode</th>
                  <th className="py-3 px-3">Transaction Ref</th>
                  <th className="py-3 px-3">Payment Date</th>
                  <th className="py-3 px-3">Cashier Desk</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReceipts.map((rec) => (
                  <tr key={rec._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-purple-700">{rec.receiptNumber}</td>
                    <td className="py-3 px-3 font-bold text-slate-900">{rec.studentName}</td>
                    <td className="py-3 px-3 text-slate-600">
                      <span className="font-mono font-semibold">{rec.studentRoll}</span> • {rec.gradeClass}
                    </td>
                    <td className="py-3 px-3 font-black text-emerald-800">₹{(rec.amountPaid || 0).toLocaleString()}</td>
                    <td className="py-3 px-3">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {rec.paymentMode}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-500 max-w-[140px] truncate">
                      {rec.transactionReference || 'N/A'}
                    </td>
                    <td className="py-3 px-3 text-slate-600">{rec.paymentDate}</td>
                    <td className="py-3 px-3 text-slate-500">{rec.collectedBy}</td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <PillButton
                          variant="outline"
                          size="sm"
                          icon={<FileDown className="w-3.5 h-3.5 text-emerald-600" />}
                          onClick={() => {
                            downloadReceiptPdf({
                              receiptNumber: rec.receiptNumber,
                              studentName: rec.studentName,
                              studentRoll: rec.studentRoll,
                              gradeClass: rec.gradeClass,
                              amountPaid: rec.amountPaid,
                              paymentMode: rec.paymentMode,
                              paymentDate: rec.paymentDate,
                              transactionReference: rec.transactionReference,
                              collectedBy: rec.collectedBy,
                            });
                          }}
                        >
                          Download PDF
                        </PillButton>
                        <PillButton
                          variant="ghost"
                          size="sm"
                          icon={<Printer className="w-3.5 h-3.5" />}
                          onClick={() => handleOpenPrintModal(rec)}
                        >
                          View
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

      {/* Official Receipt Modal */}
      {showPrintModal && selectedReceipt && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-purple-600" />
                <h3 className="text-base font-black text-slate-900">Official Institutional Receipt</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 space-y-4 text-xs font-mono">
              <div className="text-center border-b border-dashed border-slate-300 pb-3 space-y-1">
                {institution?.logo && (
                  <img
                    src={institution.logo}
                    alt={institution.name}
                    className="w-12 h-12 rounded-xl object-contain bg-white border border-slate-200 p-1 mx-auto mb-1"
                  />
                )}
                <h2 className="text-sm font-black text-slate-900 tracking-tight font-sans">
                  {(institution?.name || 'CAMPUS INSTITUTION').toUpperCase()}
                </h2>
                {(institution?.affiliation || institution?.address || institution?.phone || institution?.email) && (
                  <p className="text-[10px] text-slate-500 font-sans">
                    {[institution?.affiliation, institution?.address, institution?.phone, institution?.email]
                      .filter(Boolean)
                      .join(' • ')}
                  </p>
                )}
                <p className="text-[10px] text-slate-500 font-sans">Official Institutional Fee Receipt</p>
                <div className="inline-block mt-1 font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
                  RECEIPT #: {selectedReceipt.receiptNumber}
                </div>
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Student Name:</span>
                  <span className="font-bold text-slate-900">{selectedReceipt.studentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Roll Number:</span>
                  <span className="font-bold text-slate-800">{selectedReceipt.studentRoll}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Class:</span>
                  <span className="text-slate-800">{selectedReceipt.gradeClass}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Date:</span>
                  <span className="text-slate-800">{selectedReceipt.paymentDate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Mode:</span>
                  <span className="font-bold text-slate-900">{selectedReceipt.paymentMode}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Transaction Ref:</span>
                  <span className="text-slate-700">{selectedReceipt.transactionReference || 'N/A'}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 text-sm">
                  <span className="font-black text-slate-900">Amount Received:</span>
                  <span className="font-black text-emerald-800">₹{Number(selectedReceipt.amountPaid).toLocaleString()}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-dashed border-slate-300 flex justify-between items-end text-[10px] text-slate-400 font-sans">
                <span>Verified by: {selectedReceipt.collectedBy}</span>
                <span>Accounts Seal: PAID ✓</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <PillButton type="button" variant="outline" size="sm" onClick={() => setShowPrintModal(false)}>
                Close
              </PillButton>
              <PillButton
                type="button"
                variant="green"
                size="sm"
                icon={<FileDown className="w-4 h-4" />}
                onClick={() => {
                  downloadReceiptPdf({
                    receiptNumber: selectedReceipt.receiptNumber,
                    studentName: selectedReceipt.studentName,
                    studentRoll: selectedReceipt.studentRoll,
                    gradeClass: selectedReceipt.gradeClass,
                    amountPaid: selectedReceipt.amountPaid,
                    paymentMode: selectedReceipt.paymentMode,
                    paymentDate: selectedReceipt.paymentDate,
                    transactionReference: selectedReceipt.transactionReference,
                    collectedBy: selectedReceipt.collectedBy,
                  });
                }}
              >
                Download PDF
              </PillButton>
              <PillButton
                type="button"
                variant="outline"
                size="sm"
                icon={<Printer className="w-4 h-4" />}
                onClick={() => window.print()}
              >
                Print
              </PillButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default FeeReceiptsPage;
