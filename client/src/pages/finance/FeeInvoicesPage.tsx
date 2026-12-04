import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import { CheckCircle2, User, Loader2, Download, IndianRupee } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';
import { downloadReceiptPdf } from '../../utils/receiptPdf';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

export const FeeInvoicesPage: React.FC = () => {
  const { user } = useAuth();
  const [studentData, setStudentData] = useState<any>(null);
  const [awaitingApproval, setAwaitingApproval] = useState(false);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [applicableStructure, setApplicableStructure] = useState<any>(null);
  const [feeSummary, setFeeSummary] = useState<{
    totalAssessed: number;
    totalPaid: number;
    totalPending: number;
    status: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const isStudentOrParent = user?.role === 'STUDENT' || user?.role === 'PARENT';

  const fetchFees = async () => {
    setLoading(true);
    try {
      if (isStudentOrParent) {
        const res = await API.get('/finance/my-invoices');
        setAwaitingApproval(Boolean(res.data?.awaitingApproval));
        setStudentData(res.data?.student || null);
        setInvoices(res.data?.invoices || []);
        setPayments(res.data?.payments || []);
        setApplicableStructure(res.data?.applicableStructure || null);
        setFeeSummary(res.data?.feeSummary || null);
      } else {
        const [invRes, recRes] = await Promise.allSettled([
          API.get('/finance/student-fees'),
          API.get('/finance/receipts'),
        ]);
        if (invRes.status === 'fulfilled') setInvoices(invRes.value.data?.data || []);
        if (recRes.status === 'fulfilled') setPayments(recRes.value.data?.data || []);
      }
    } catch (err) {
      console.error('Error fetching fee invoices:', err);
    } finally {
      setLoading(false);
    }
  };

  useRealtimeSync(['finance_updated', 'student_updated'], () => {
    fetchFees();
  });

  useEffect(() => {
    fetchFees();
    const handleSync = () => fetchFees();
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'eduos_student_profile_sync_ts' || e.key === 'eduos_fee_sync_ts') {
        fetchFees();
      }
    };
    window.addEventListener('eduos_student_profile_updated', handleSync);
    window.addEventListener('eduos_fee_structures_updated', handleSync);
    window.addEventListener('focus', handleSync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('eduos_student_profile_updated', handleSync);
      window.removeEventListener('eduos_fee_structures_updated', handleSync);
      window.removeEventListener('focus', handleSync);
      window.removeEventListener('storage', handleStorage);
    };
  }, [isStudentOrParent, user?._id]);

  const studentName = studentData?.name || user?.name || 'Student';
  const studentRoll = studentData?.rollNo || '';
  const studentClass = studentData
    ? `${studentData.gradeClass || ''}${studentData.section ? `-${studentData.section}` : ''}`
    : '';

  const totalInvoiced =
    feeSummary?.totalAssessed ??
    invoices.reduce((sum, inv) => sum + Math.max(0, Number(inv.totalAmount || 0) - Number(inv.discountAmount || 0)), 0);
  const totalPaid =
    feeSummary?.totalPaid ??
    invoices.reduce((sum, inv) => sum + Number(inv.paidAmount || 0), 0);
  const outstanding =
    feeSummary?.totalPending ??
    invoices.reduce((sum, inv) => sum + Number(inv.dueAmount || 0), 0);
  const effectiveStatus =
    feeSummary?.status ||
    (invoices.length === 0 ? 'NO_FEE_PLAN' : outstanding === 0 ? 'PAID' : totalPaid > 0 ? 'PARTIALLY_PAID' : 'UNPAID');

  const handleDownloadReceipt = (inv: any) => {
    const matchingPayment = payments.find(
      (p) => p.invoiceId === inv._id || (p.studentRoll && p.studentRoll === inv.studentRoll)
    );
    downloadReceiptPdf({
      receiptNumber: matchingPayment?.receiptNumber || `REC-${inv.invoiceNumber}`,
      invoiceId: inv.invoiceNumber,
      studentName: inv.studentName || studentName,
      studentRoll: inv.studentRoll || studentRoll || 'N/A',
      gradeClass: `${inv.gradeClass || ''}${inv.section ? `-${inv.section}` : ''}` || studentClass,
      category: inv.feeStructureName || 'Academic Tuition & Fees',
      amountPaid: inv.paidAmount || inv.totalAmount || 0,
      paymentDate: matchingPayment?.paymentDate || inv.dueDate || new Date().toISOString().split('T')[0],
      paymentMode: matchingPayment?.paymentMode || 'Institutional Accounts Portal',
      collectedBy: matchingPayment?.collectedBy || 'Accounts & Finance Department',
      transactionReference: matchingPayment?.transactionReference || `TXN-${inv.invoiceNumber}`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              {isStudentOrParent ? 'My Fee Invoices & Payment History' : 'Fee Invoices & Payments'}
            </h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Verified Accounts
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            {isStudentOrParent
              ? `Personal fee schedule and payment receipts for ${studentName}${studentClass ? ` (${studentClass})` : ''}`
              : 'Institutional fee structures, invoice generation, and collection ledger'}
          </p>
        </div>

        {isStudentOrParent && (
          <div className="flex items-center gap-2">
            <span className="px-3.5 py-1.5 text-xs font-black rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1.5 shadow-xs">
              <User className="w-3.5 h-3.5 text-emerald-600" />
              Student: {studentName} {studentClass ? `(${studentClass})` : ''}
            </span>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Assessed</span>
          <p className="text-2xl font-black text-slate-900 mt-1">
            ₹{totalInvoiced.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <span className="text-[11px] font-semibold text-slate-500 mt-0.5 block">Current Academic Session</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Paid</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            ₹{totalPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <span className="text-[11px] font-semibold text-emerald-700 mt-0.5 block flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Receipts Verified
          </span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Outstanding Balance</span>
          <p className={`text-2xl font-black mt-1 ${outstanding > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
            ₹{outstanding.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <span className="text-[11px] font-semibold text-slate-500 mt-0.5 block">
            {outstanding > 0 ? 'Balance Due' : 'All Dues Cleared'}
          </span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Account Standing</span>
          <p className={`text-lg font-black mt-1 ${effectiveStatus === 'PAID' ? 'text-emerald-700' : effectiveStatus === 'NO_FEE_PLAN' ? 'text-slate-700' : 'text-amber-700'}`}>
            {effectiveStatus === 'PAID'
              ? 'Paid in Full'
              : effectiveStatus === 'PARTIALLY_PAID'
              ? 'Partially Paid (Due Pending)'
              : effectiveStatus === 'UNPAID'
              ? 'Unpaid / Payment Pending'
              : 'No Invoices Issued'}
          </p>
          <span className="text-[11px] font-semibold text-emerald-700 mt-0.5 block">
            Live Treasury Sync
          </span>
        </ElevatedCard>
      </div>

      {isStudentOrParent && awaitingApproval && (
        <ElevatedCard hoverable={false} className="p-6 text-center space-y-2 border border-amber-200 bg-amber-50/40">
          <p className="text-sm font-black text-slate-900">Parent Account Pending Administrator Approval</p>
          <p className="text-xs text-slate-600">
            Fee invoices and payment status will appear automatically once Administration approves and links your account to your child.
          </p>
        </ElevatedCard>
      )}

      {isStudentOrParent && !awaitingApproval && invoices.length === 0 && applicableStructure && (
        <ElevatedCard hoverable={false} className="p-5 border border-blue-200 bg-blue-50/40">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-black text-slate-900">
                Applicable Class Fee Plan ({studentClass}): {applicableStructure.name}
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Annual Fee: <strong>₹{Number(applicableStructure.totalAmount || 0).toLocaleString('en-IN')}</strong> • Due Date:{' '}
                <strong>{applicableStructure.dueDate || '2026-12-31'}</strong>
              </p>
            </div>
            <Badge variant={outstanding > 0 ? 'amber' : 'green'}>
              {outstanding > 0 ? `Pending: ₹${outstanding.toLocaleString('en-IN')}` : 'Cleared'}
            </Badge>
          </div>
        </ElevatedCard>
      )}

      {/* Invoices Table */}
      <ElevatedCard hoverable={false} className="overflow-hidden p-0">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {isStudentOrParent ? `Fee Invoices for ${studentName}` : 'Institutional Fee Ledger'}
          </h3>
          <span className="text-xs font-semibold text-slate-400">
            {invoices.length} Invoice(s) recorded
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Loading fee invoice details...</span>
          </div>
        ) : invoices.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <IndianRupee className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-700">No Fee Invoices Issued Yet</p>
            <p className="text-[11px] text-slate-400">
              Invoices assigned by the Accounts Office will automatically display here with downloadable PDF receipts.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold py-3 bg-slate-50/50">
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Fee Plan</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Paid</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">PDF Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {invoices.map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">{inv.invoiceNumber}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">{inv.studentName}</td>
                    <td className="py-3.5 px-4">{inv.gradeClass}{inv.section ? `-${inv.section}` : ''}</td>
                    <td className="py-3.5 px-4 text-slate-700">{inv.feeStructureName}</td>
                    <td className="py-3.5 px-4 text-slate-500">{inv.dueDate}</td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">₹{Number(inv.totalAmount || 0).toLocaleString()}</td>
                    <td className="py-3.5 px-4 font-bold text-emerald-700">₹{Number(inv.paidAmount || 0).toLocaleString()}</td>
                    <td className="py-3.5 px-4">
                      <Badge variant={inv.status === 'PAID' ? 'green' : inv.status === 'OVERDUE' ? 'red' : 'amber'}>
                        {inv.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {Number(inv.paidAmount || 0) > 0 || inv.status === 'PAID' ? (
                        <PillButton
                          variant="ghost"
                          size="sm"
                          icon={<Download className="w-3.5 h-3.5 text-emerald-600" />}
                          onClick={() => handleDownloadReceipt(inv)}
                        >
                          Receipt PDF
                        </PillButton>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-400">Pending Payment</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>
    </div>
  );
};
