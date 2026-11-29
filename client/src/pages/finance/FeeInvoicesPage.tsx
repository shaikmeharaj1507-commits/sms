import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import { CheckCircle2, Sparkles, User, Loader2, Download } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';
import { downloadReceiptPdf } from '../../utils/receiptPdf';

interface FeeInvoice {
  id: string;
  student: string;
  rollNo?: string;
  class: string;
  category: string;
  amount: string;
  dueDate: string;
  paidDate?: string;
  status: 'Paid' | 'Pending' | 'Overdue';
  receiptNo?: string;
}

export const FeeInvoicesPage: React.FC = () => {
  const { user } = useAuth();
  const [studentData, setStudentData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const isStudentOrParent = user?.role === 'STUDENT' || user?.role === 'PARENT';

  useEffect(() => {
    if (isStudentOrParent) {
      API.get('/students/me')
        .then((res) => {
          setStudentData(res.data?.student || null);
        })
        .catch((err) => {
          console.error('Error fetching student fee profile:', err);
        })
        .finally(() => {
          setLoading(false);
        });
    } else {
      setLoading(false);
    }
  }, [isStudentOrParent]);

  const studentName = studentData?.name || user?.name || 'Student';
  const studentRoll = studentData?.rollNo || '1041';
  const studentClass = studentData
    ? `${studentData.gradeClass || 'Grade 10'}${studentData.section ? `-${studentData.section}` : '-A'}`
    : 'Grade 10-A';

  // Invoices specifically for the authenticated student
  const studentInvoices: FeeInvoice[] = [
    {
      id: 'INV-2026-01',
      student: studentName,
      rollNo: studentRoll,
      class: studentClass,
      category: 'Academic Tuition & Instruction Fee (Term 1)',
      amount: '$1,200.00',
      dueDate: '2026-10-15',
      paidDate: '2026-10-10',
      status: 'Paid',
      receiptNo: 'REC-8821',
    },
    {
      id: 'INV-2026-02',
      student: studentName,
      rollNo: studentRoll,
      class: studentClass,
      category: 'Science & Computer Technology Lab Access',
      amount: '$350.00',
      dueDate: '2026-11-20',
      paidDate: '2026-11-18',
      status: 'Paid',
      receiptNo: 'REC-9104',
    },
    {
      id: 'INV-2026-03',
      student: studentName,
      rollNo: studentRoll,
      class: studentClass,
      category: 'Library & Digital Academic Learning Resources',
      amount: '$150.00',
      dueDate: '2026-12-15',
      paidDate: '2026-12-05',
      status: 'Paid',
      receiptNo: 'REC-9340',
    },
    {
      id: 'INV-2026-04',
      student: studentName,
      rollNo: studentRoll,
      class: studentClass,
      category: 'Term 2 Academic Tuition & Lab Dues',
      amount: '$1,200.00',
      dueDate: '2027-02-15',
      status: 'Pending',
      receiptNo: '-',
    },
  ];

  // Invoices for Accountant / Admin view
  const adminInvoices: FeeInvoice[] = studentInvoices;

  const displayedInvoices = isStudentOrParent ? studentInvoices : adminInvoices;

  const totalInvoiced = displayedInvoices.reduce(
    (sum, inv) => sum + parseFloat(inv.amount.replace('$', '').replace(',', '')),
    0
  );
  const totalPaid = displayedInvoices
    .filter((inv) => inv.status === 'Paid')
    .reduce((sum, inv) => sum + parseFloat(inv.amount.replace('$', '').replace(',', '')), 0);
  const outstanding = totalInvoiced - totalPaid;

  const handleDownloadReceipt = (inv: FeeInvoice) => {
    downloadReceiptPdf({
      receiptNumber: inv.receiptNo || `REC-${inv.id}`,
      invoiceId: inv.id,
      studentName: inv.student,
      studentRoll: inv.rollNo || studentRoll,
      gradeClass: inv.class,
      category: inv.category,
      amountPaid: inv.amount,
      paymentDate: inv.paidDate || inv.dueDate || new Date().toISOString().split('T')[0],
      paymentMode: 'Institutional Accounts Portal',
      collectedBy: 'Accounts & Finance Department',
      transactionReference: `TXN-${inv.id}`,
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
              <Sparkles className="w-3 h-3 text-emerald-600" /> Verified Accounts
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            {isStudentOrParent
              ? `Personal fee schedule and payment receipts for ${studentName} (${studentClass})`
              : 'Institutional fee structures, invoice generation, and collection ledger'}
          </p>
        </div>

        {isStudentOrParent && (
          <div className="flex items-center gap-2">
            <span className="px-3.5 py-1.5 text-xs font-black rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1.5 shadow-xs">
              <User className="w-3.5 h-3.5 text-emerald-600" />
              Student: {studentName} ({studentClass})
            </span>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Assessed</span>
          <p className="text-2xl font-black text-slate-900 mt-1">
            ${totalInvoiced.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
          <span className="text-[11px] font-semibold text-slate-500 mt-0.5 block">Session 2026-27</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Paid</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            ${totalPaid.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
          <span className="text-[11px] font-semibold text-emerald-700 mt-0.5 block flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Receipts Verified
          </span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Outstanding Balance</span>
          <p className={`text-2xl font-black mt-1 ${outstanding > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
            ${outstanding.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
          <span className="text-[11px] font-semibold text-slate-500 mt-0.5 block">
            {outstanding > 0 ? 'Upcoming Term 2 Dues' : 'All Dues Cleared'}
          </span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Account Standing</span>
          <p className="text-lg font-black text-blue-700 mt-1">
            {outstanding === 0 ? 'Fully Cleared' : 'Current & In Good Standing'}
          </p>
          <span className="text-[11px] font-semibold text-emerald-700 mt-0.5 block">
            No overdue penalties
          </span>
        </ElevatedCard>
      </div>

      {/* Invoices Table */}
      <ElevatedCard hoverable={false} className="overflow-hidden p-0">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {isStudentOrParent ? `Fee Invoices for ${studentName}` : 'Institutional Fee Ledger'}
          </h3>
          <span className="text-xs font-semibold text-slate-400">
            {displayedInvoices.length} Invoice(s) recorded
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Loading fee invoice details...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold py-3 bg-slate-50/50">
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Fee Category</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {displayedInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">{inv.id}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">{inv.student}</td>
                    <td className="py-3.5 px-4">{inv.class}</td>
                    <td className="py-3.5 px-4 text-slate-700">{inv.category}</td>
                    <td className="py-3.5 px-4 text-slate-500">{inv.dueDate}</td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{inv.amount}</td>
                    <td className="py-3.5 px-4">
                      <Badge variant={inv.status === 'Paid' ? 'green' : inv.status === 'Overdue' ? 'red' : 'amber'}>
                        {inv.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {inv.status === 'Paid' ? (
                        <PillButton
                          variant="ghost"
                          size="sm"
                          icon={<Download className="w-3.5 h-3.5 text-emerald-600" />}
                          onClick={() => handleDownloadReceipt(inv)}
                        >
                          Receipt
                        </PillButton>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-400">Pending</span>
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
