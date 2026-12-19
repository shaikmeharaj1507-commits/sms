import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import {
  CreditCard,
  Search,
  CheckCircle2,
  Printer,
  X,
  AlertCircle,
  Receipt,
  User,
  FileDown
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { downloadReceiptPdf } from '../../utils/receiptPdf';
import { fetchStudentDirectory, findStudentInList, type LookupStudent } from '../../utils/studentLookup';

export const FeeCollectionPage: React.FC = () => {
  const { user, institution } = useAuth();
  const [searchParams] = useSearchParams();
  const prefillRoll = searchParams.get('roll') || '';
  const prefillAmount = searchParams.get('amount') || '';

  const [searchRoll, setSearchRoll] = useState(prefillRoll);
  const [cachedStudents, setCachedStudents] = useState<LookupStudent[]>([]);
  const [studentInvoice, setStudentInvoice] = useState<any>(null);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Generated receipt for modal preview
  const [generatedReceipt, setGeneratedReceipt] = useState<any>(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);

  const [collectionForm, setCollectionForm] = useState({
    amountPaid: prefillAmount || '',
    paymentMode: 'CASH',
    transactionReference: '',
    remarks: 'Counter fee collection received in good order',
  });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const handleSearchStudent = async (overrideQuery?: string, silent = false) => {
    const q = (overrideQuery !== undefined ? overrideQuery : searchRoll).trim();
    if (!q) {
      if (!silent) showToast('Please enter a student roll number.', 'error');
      return;
    }
    setSearching(true);
    try {
      const [feeRes, stuRes] = await Promise.allSettled([
        API.get('/finance/student-fees', { params: { search: q } }),
        API.get('/students', { params: { search: q } }),
      ]);

      const invoices: any[] = feeRes.status === 'fulfilled' ? (feeRes.value.data?.data || []) : [];
      const students: any[] = stuRes.status === 'fulfilled' ? (stuRes.value.data?.students || []) : [];

      const qLower = q.toLowerCase();
      const matchedStudent =
        students.find((s: any) => String(s.rollNo || '').toLowerCase() === qLower) ||
        students.find((s: any) => String(s.studentId || '').toLowerCase() === qLower) ||
        students.find((s: any) =>
          String(s.name || '').toLowerCase().includes(qLower) ||
          String(s.rollNo || '').toLowerCase().includes(qLower)
        ) ||
        null;

      const matchedInvoice =
        invoices.find((inv: any) => String(inv.studentRoll || '').toLowerCase() === qLower) ||
        invoices[0] ||
        null;

      if (matchedInvoice) {
        const merged = {
          ...matchedInvoice,
          studentId: matchedStudent?.studentId || matchedInvoice.studentId,
          email: matchedStudent?.email || '',
          phone: matchedStudent?.phone || '',
          parentName: matchedStudent?.parentName || '',
          studentType: matchedStudent?.studentType || 'Day Scholar',
          section: matchedInvoice.section || matchedStudent?.section || '',
          hasInvoice: true,
        };
        setStudentInvoice(merged);
        setCollectionForm((prev) => ({
          ...prev,
          amountPaid: String(merged.dueAmount > 0 ? merged.dueAmount : merged.totalAmount || ''),
        }));
        if (!silent) showToast(`Located account for ${merged.studentName} (Roll: ${merged.studentRoll})`);
      } else if (matchedStudent) {
        const directAccount = {
          _id: null,
          hasInvoice: false,
          studentName: matchedStudent.name,
          studentRoll: matchedStudent.rollNo || q,
          studentId: matchedStudent.studentId,
          gradeClass: matchedStudent.gradeClass || '',
          section: matchedStudent.section || '',
          email: matchedStudent.email || '',
          phone: matchedStudent.phone || '',
          parentName: matchedStudent.parentName === 'Not specified' ? '' : matchedStudent.parentName || '',
          studentType: matchedStudent.studentType || 'Day Scholar',
          feeStructureName: 'Direct Counter Payment (No prior invoice)',
          totalAmount: 0,
          paidAmount: 0,
          dueAmount: 0,
        };
        setStudentInvoice(directAccount);
        setCollectionForm((prev) => ({ ...prev, amountPaid: prefillAmount || prev.amountPaid || '' }));
        if (!silent) showToast(`Located student ${matchedStudent.name} (Roll: ${matchedStudent.rollNo})`);
      } else {
        setStudentInvoice(null);
        if (!silent) showToast('No student found matching that roll number or name.', 'error');
      }
    } catch (err: any) {
      if (!silent) showToast(err.response?.data?.message || 'Error searching student ledger.', 'error');
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    void fetchStudentDirectory().then(setCachedStudents);
    if (prefillRoll) {
      void handleSearchStudent(prefillRoll);
    }
  }, [prefillRoll]);

  const handleRollInputChange = (val: string) => {
    setSearchRoll(val);
    const localMatch = findStudentInList(val, cachedStudents);
    if (localMatch) {
      void handleSearchStudent(val, true);
    }
  };

  const handleCollectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentInvoice) {
      showToast('Search and select a student fee ledger first.', 'error');
      return;
    }
    const amt = Number(collectionForm.amountPaid);
    if (!amt || amt <= 0) {
      showToast('Enter a valid collection amount.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        invoiceId: studentInvoice._id || null,
        studentName: studentInvoice.studentName,
        studentRoll: studentInvoice.studentRoll,
        gradeClass: studentInvoice.gradeClass || '',
        section: studentInvoice.section || '',
        amountPaid: amt,
        paymentMode: collectionForm.paymentMode,
        transactionReference: collectionForm.transactionReference || 'Counter Cash Desk',
        remarks: collectionForm.remarks,
        collectedBy: user?.name || 'Chief Cashier Desk',
      };

      const res = await API.post('/finance/collect', payload);
      showToast(res.data?.message || 'Payment collected successfully!');
      setGeneratedReceipt(res.data?.data);
      setShowReceiptModal(true);

      // Re-fetch updated ledger cleanly
      await handleSearchStudent();
    } catch (err: any) {
      showToast(err.response?.data?.message || err.response?.data?.error || 'Failed to record payment.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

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
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
            <CreditCard className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Fee Collection & Payments Counter</h1>
            <p className="text-xs text-slate-500 font-medium">Real-time payment receipting terminal, multi-mode cashier desk & ledger reconciliations</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Search & Student Account Card */}
        <div className="space-y-6 lg:col-span-1">
          <ElevatedCard hoverable={false} title="Student Account Lookup" subtitle="Enter student institutional roll number">
            <div className="space-y-4">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Enter roll number..."
                    value={searchRoll}
                    onChange={(e) => handleRollInputChange(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && void handleSearchStudent()}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <PillButton
                  variant="green"
                  size="sm"
                  onClick={() => void handleSearchStudent()}
                  disabled={searching}
                >
                  {searching ? 'Finding...' : 'Search'}
                </PillButton>
              </div>

              {studentInvoice ? (
                <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                      <User className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-black text-slate-900 truncate">{studentInvoice.studentName}</h4>
                      <p className="text-xs text-slate-600 font-mono">
                        Roll: {studentInvoice.studentRoll} • {studentInvoice.gradeClass} ({studentInvoice.section || 'A'})
                      </p>
                      {studentInvoice.studentId && (
                        <p className="text-[11px] text-slate-500 font-mono">ID: {studentInvoice.studentId}</p>
                      )}
                    </div>
                  </div>

                  {(studentInvoice.parentName || studentInvoice.phone || studentInvoice.email) && (
                    <div className="pt-2 border-t border-emerald-200/60 text-[11px] space-y-1 text-slate-600">
                      {studentInvoice.parentName && (
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Guardian:</span>
                          <span className="font-semibold text-slate-800">{studentInvoice.parentName}</span>
                        </div>
                      )}
                      {studentInvoice.phone && (
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Contact:</span>
                          <span className="font-semibold text-slate-800">{studentInvoice.phone}</span>
                        </div>
                      )}
                      {studentInvoice.email && (
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Email:</span>
                          <span className="font-semibold text-slate-800 truncate">{studentInvoice.email}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="pt-2 border-t border-emerald-200/60 text-xs space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Plan:</span>
                      <span className="font-semibold text-slate-800 truncate max-w-[165px]">{studentInvoice.feeStructureName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Total Fee (INR):</span>
                      <span className="font-bold text-slate-900">₹{(studentInvoice.totalAmount || 0).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Paid Amount:</span>
                      <span className="font-bold text-emerald-700">₹{(studentInvoice.paidAmount || 0).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-sm pt-1 border-t border-emerald-200/60">
                      <span className="font-black text-amber-800">Balance Due:</span>
                      <span className="font-black text-amber-800">₹{(studentInvoice.dueAmount || 0).toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                  Search a student roll number above to load their active billing ledger.
                </div>
              )}
            </div>
          </ElevatedCard>
        </div>

        {/* Right Column: Payment Collection Desk */}
        <div className="lg:col-span-2">
          <ElevatedCard hoverable={false} title="Cashier Payment Desk" subtitle="Process fee collection and dispatch verified receipt">
            <form onSubmit={handleCollectSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Amount to Collect (₹) *</label>
                <div className="flex items-center gap-3">
                  <div className="relative flex-1">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-slate-400">₹</span>
                    <input
                      type="number"
                      required
                      min="1"
                      placeholder="Enter collection amount"
                      value={collectionForm.amountPaid}
                      onChange={(e) => setCollectionForm({ ...collectionForm, amountPaid: e.target.value })}
                      className="w-full pl-8 pr-4 py-2.5 text-base font-black rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  {studentInvoice && studentInvoice.dueAmount > 0 && (
                    <button
                      type="button"
                      onClick={() => setCollectionForm({ ...collectionForm, amountPaid: String(studentInvoice.dueAmount) })}
                      className="px-3 py-2 text-xs font-bold rounded-xl bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                    >
                      Clear Full Due (₹{studentInvoice.dueAmount.toLocaleString()})
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payment Mode *</label>
                  <select
                    value={collectionForm.paymentMode}
                    onChange={(e) => setCollectionForm({ ...collectionForm, paymentMode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium focus:outline-none focus:border-emerald-500"
                  >
                    <option value="CASH">Cash at Counter</option>
                    <option value="UPI / QR">UPI / QR (Instant Digital)</option>
                    <option value="BANK_TRANSFER">Bank Transfer (NEFT / IMPS)</option>
                    <option value="CHEQUE">Demand Draft / Cheque</option>
                    <option value="CARD">Debit / Credit Card</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Transaction Ref / Cheque No.</label>
                  <input
                    type="text"
                    placeholder="e.g. UPI/4892189 / CHQ#0021"
                    value={collectionForm.transactionReference}
                    onChange={(e) => setCollectionForm({ ...collectionForm, transactionReference: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Counter Notes / Remarks</label>
                <input
                  type="text"
                  placeholder="e.g. Received full installment clearance"
                  value={collectionForm.remarks}
                  onChange={(e) => setCollectionForm({ ...collectionForm, remarks: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  Receipt will be automatically archived into institutional audit ledger.
                </span>
                <PillButton
                  type="submit"
                  variant="green"
                  size="md"
                  disabled={submitting || !studentInvoice}
                  icon={<Receipt className="w-4 h-4" />}
                >
                  {submitting ? 'Recording...' : 'Collect & Issue Official Receipt'}
                </PillButton>
              </div>
            </form>
          </ElevatedCard>
        </div>
      </div>

      {/* Official Printable Receipt Modal */}
      {showReceiptModal && generatedReceipt && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-black text-slate-900">Official Payment Receipt</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowReceiptModal(false)}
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
                <p className="text-[10px] text-slate-500 font-sans">Official Fee Collection Acknowledgment</p>
                <div className="inline-block mt-1 font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
                  RECEIPT #: {generatedReceipt.receiptNumber}
                </div>
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Student Name:</span>
                  <span className="font-bold text-slate-900">{generatedReceipt.studentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Roll Number:</span>
                  <span className="font-bold text-slate-800">{generatedReceipt.studentRoll}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Grade / Class:</span>
                  <span className="font-semibold text-slate-800">{generatedReceipt.gradeClass}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Date:</span>
                  <span className="text-slate-800">{generatedReceipt.paymentDate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Mode:</span>
                  <span className="font-bold text-slate-900">{generatedReceipt.paymentMode}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Ref / Cheque:</span>
                  <span className="text-slate-700">{generatedReceipt.transactionReference || 'Cash'}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 text-sm">
                  <span className="font-black text-slate-900">Total Collected:</span>
                  <span className="font-black text-emerald-800">₹{Number(generatedReceipt.amountPaid).toLocaleString()}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-dashed border-slate-300 flex justify-between items-end text-[10px] text-slate-400 font-sans">
                <span>Cashier: {generatedReceipt.collectedBy}</span>
                <span>Accounts Seal: PAID ✓</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <PillButton type="button" variant="outline" size="sm" onClick={() => setShowReceiptModal(false)}>
                Close
              </PillButton>
              <PillButton
                type="button"
                variant="green"
                size="sm"
                icon={<FileDown className="w-4 h-4" />}
                onClick={() => {
                  downloadReceiptPdf({
                    receiptNumber: generatedReceipt.receiptNumber,
                    studentName: generatedReceipt.studentName,
                    studentRoll: generatedReceipt.studentRoll,
                    gradeClass: generatedReceipt.gradeClass,
                    amountPaid: generatedReceipt.amountPaid,
                    paymentMode: generatedReceipt.paymentMode,
                    paymentDate: generatedReceipt.paymentDate,
                    transactionReference: generatedReceipt.transactionReference,
                    collectedBy: generatedReceipt.collectedBy,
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
export default FeeCollectionPage;
