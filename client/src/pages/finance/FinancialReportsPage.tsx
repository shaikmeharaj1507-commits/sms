import React, { useState, useEffect, useCallback } from 'react';
import { jsPDF } from 'jspdf';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  BarChart3,
  FileDown,
  Printer,
  TrendingUp,
  Wallet,
  IndianRupee,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Receipt
} from 'lucide-react';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { getActiveInstitutionBranding, tryAddLogoToPdf } from '../../utils/receiptPdf';

export const FinancialReportsPage: React.FC = () => {
  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchReports = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await API.get('/finance/reports');
      setReportData(res.data?.data || null);
    } catch (err: any) {
      if (!silent) showToast(err.response?.data?.message || 'Failed to fetch financial report', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'eduos_fee_sync_ts') fetchReports(true);
    };
    const handleFocus = () => fetchReports(true);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleFocus);
    };
  }, [fetchReports]);

  useRealtimeSync(['finance_updated', 'student_updated'], () => {
    fetchReports(true);
  });

  const exportCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.map((x) => `"${(x ?? '').toString().replace(/"/g, '""')}"`).join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Downloaded ${filename} successfully!`);
  };

  const summary = reportData?.summary || {};
  const monthly = reportData?.monthlySummary || [];
  const categories = reportData?.categoryBreakdown || {};
  const recentPayments = reportData?.recentPayments || [];
  const recentExpenses = reportData?.recentExpenses || [];
  const institutionName = reportData?.institutionName || 'Edu Sync AI Campus';
  const academicYear = reportData?.academicYear || `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;

  const exportMonthlyCsv = () => {
    const headers = ['Month / Period', 'Income Collections (INR)', 'Expenditures (INR)', 'Net Operating Surplus (INR)'];
    const rows = monthly.map((m: any) => [m.month, m.income, m.expenses, m.net]);
    exportCsv(`institutional_monthly_financials_${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
  };

  const exportCategoryExpensesCsv = () => {
    const headers = ['Expenditure Head / Category', 'Cumulative Amount (INR)'];
    const rows = Object.entries(categories).map(([k, v]) => [k, v as number]);
    exportCsv(`expenditure_by_category_${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
  };

  const handleDownloadStatementPdf = () => {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const ensureSpace = (needed: number, curY: number) => {
      if (curY + needed > 272) {
        pdf.addPage();
        return 20;
      }
      return curY;
    };

    // Executive Banner Header
    const branding = getActiveInstitutionBranding();
    pdf.setFillColor(5, 150, 105);
    pdf.rect(0, 0, 210, 28, 'F');
    const hasLogo = tryAddLogoToPdf(pdf, branding.logo, 14, 5, 18, 18);
    const titleX = hasLogo ? 36 : 15;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(15);
    pdf.setTextColor(255, 255, 255);
    pdf.text(String(branding.name || institutionName).toUpperCase(), titleX, 12);
    pdf.setFontSize(10);
    pdf.setFont('helvetica', 'normal');
    pdf.text('OFFICIAL FINANCIAL SUMMARY & ACCOUNTS STATEMENT (MIS)', titleX, 20);
    pdf.text(`Session: ${academicYear}`, 195, 12, { align: 'right' });
    pdf.text(`Date: ${new Date().toLocaleDateString('en-IN')}`, 195, 20, { align: 'right' });

    // Executive Snapshot Strip
    pdf.setFillColor(241, 245, 249);
    pdf.roundedRect(15, 34, 180, 14, 2, 2, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(51, 65, 85);
    pdf.text(`Synced Ledger Source: Accountant Desk (${summary.totalPaymentsCount || 0} Receipts | ${summary.totalExpensesCount || 0} Vouchers | ${summary.activeFeeStructures || 0} Fee Structures)`, 20, 40);
    pdf.setFont('helvetica', 'normal');
    pdf.text(`Active Scholarship Schemes: ${summary.totalScholarships || 0}  |  Total Invoices Tracked: ${reportData?.totalInvoices || 0}  |  Currency: INR (Rs.)`, 20, 45);

    // 1. Key Financial Position Table
    let y = 58;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(15, 23, 42);
    pdf.text('1. Executive Financial Position', 15, y);
    y += 5;

    pdf.setFillColor(15, 23, 42);
    pdf.rect(15, y, 180, 8, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(9);
    pdf.text('Account Head / Metric', 19, y + 5.5);
    pdf.text('Amount / Value (INR)', 191, y + 5.5, { align: 'right' });
    y += 8;

    const kpiRows = [
      ['Gross Fee Collections (Completed Receipts)', `Rs. ${(summary.totalIncome || 0).toLocaleString('en-IN')}`],
      ['Outstanding Student Receivables (Pending Dues)', `Rs. ${(summary.totalDues || 0).toLocaleString('en-IN')}`],
      ['Approved & Paid Campus Expenditures', `Rs. ${(summary.totalExpenditure || 0).toLocaleString('en-IN')}`],
      ['Net Operating Surplus', `Rs. ${(summary.netSurplus || 0).toLocaleString('en-IN')}`],
      ['Operating Margin', `${summary.operatingMargin || 0}%`],
    ];

    kpiRows.forEach(([label, val], i) => {
      pdf.setFillColor(i % 2 === 0 ? 248 : 255, i % 2 === 0 ? 250 : 255, i % 2 === 0 ? 252 : 255);
      pdf.rect(15, y, 180, 8, 'F');
      pdf.setDrawColor(226, 232, 240);
      pdf.rect(15, y, 180, 8, 'S');
      pdf.setFont('helvetica', i >= 3 ? 'bold' : 'normal');
      pdf.setTextColor(30, 41, 59);
      pdf.text(label, 19, y + 5.5);
      pdf.setFont('helvetica', 'bold');
      pdf.text(val, 191, y + 5.5, { align: 'right' });
      y += 8;
    });

    // 2. Monthly Reconciliation Statement
    y = ensureSpace(36, y + 10);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(15, 23, 42);
    pdf.text('2. Monthly Income & Expenditure Reconciliation', 15, y);
    y += 5;

    pdf.setFillColor(16, 185, 129);
    pdf.rect(15, y, 180, 8, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(8.5);
    pdf.text('Fiscal Period', 19, y + 5.5);
    pdf.text('Collections (Rs.)', 95, y + 5.5, { align: 'right' });
    pdf.text('Expenses (Rs.)', 140, y + 5.5, { align: 'right' });
    pdf.text('Net Surplus (Rs.)', 191, y + 5.5, { align: 'right' });
    y += 8;

    if (monthly.length === 0) {
      pdf.setTextColor(100, 116, 139);
      pdf.rect(15, y, 180, 8, 'S');
      pdf.text('No monthly ledger entries recorded yet.', 19, y + 5.5);
      y += 8;
    } else {
      monthly.forEach((m: any, i: number) => {
        y = ensureSpace(10, y);
        pdf.setFillColor(i % 2 === 0 ? 248 : 255, i % 2 === 0 ? 250 : 255, i % 2 === 0 ? 252 : 255);
        pdf.rect(15, y, 180, 7.5, 'F');
        pdf.setDrawColor(226, 232, 240);
        pdf.rect(15, y, 180, 7.5, 'S');
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(30, 41, 59);
        pdf.text(String(m.month || ''), 19, y + 5);
        pdf.setFont('helvetica', 'normal');
        pdf.text(`Rs. ${(m.income || 0).toLocaleString('en-IN')}`, 95, y + 5, { align: 'right' });
        pdf.text(`Rs. ${(m.expenses || 0).toLocaleString('en-IN')}`, 140, y + 5, { align: 'right' });
        pdf.setFont('helvetica', 'bold');
        pdf.text(`Rs. ${(m.net || 0).toLocaleString('en-IN')}`, 191, y + 5, { align: 'right' });
        y += 7.5;
      });
    }

    // 3. Expenditure Category Breakdown
    const catEntries = Object.entries(categories);
    y = ensureSpace(30, y + 10);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(15, 23, 42);
    pdf.text('3. Expenditure Breakdown by Operational Head', 15, y);
    y += 5;

    if (catEntries.length === 0) {
      pdf.setFontSize(8.5);
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(100, 116, 139);
      pdf.text('No categorized expense vouchers recorded.', 15, y + 4);
      y += 10;
    } else {
      pdf.setFillColor(51, 65, 85);
      pdf.rect(15, y, 180, 7.5, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(8.5);
      pdf.text('Expense Category', 19, y + 5);
      pdf.text('Total Outflow (INR)', 191, y + 5, { align: 'right' });
      y += 7.5;

      catEntries.forEach(([cat, amt], i) => {
        y = ensureSpace(10, y);
        pdf.setFillColor(i % 2 === 0 ? 248 : 255, i % 2 === 0 ? 250 : 255, i % 2 === 0 ? 252 : 255);
        pdf.rect(15, y, 180, 7.5, 'F');
        pdf.setDrawColor(226, 232, 240);
        pdf.rect(15, y, 180, 7.5, 'S');
        pdf.setFont('helvetica', 'normal');
        pdf.setTextColor(30, 41, 59);
        pdf.text(String(cat), 19, y + 5);
        pdf.setFont('helvetica', 'bold');
        pdf.text(`Rs. ${Number(amt || 0).toLocaleString('en-IN')}`, 191, y + 5, { align: 'right' });
        y += 7.5;
      });
    }

    // Signature & Footer
    y = ensureSpace(28, y + 14);
    pdf.setDrawColor(148, 163, 184);
    pdf.line(15, y + 10, 75, y + 10);
    pdf.line(135, y + 10, 195, y + 10);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(71, 85, 105);
    pdf.text('Accounts Officer / Accountant', 15, y + 15);
    pdf.text('Principal / Authorized Signatory', 195, y + 15, { align: 'right' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(148, 163, 184);
    pdf.text(`Generated via Edu Sync AI Financial MIS • Live Synchronized Data • ${new Date().toISOString()}`, 105, 287, { align: 'center' });

    pdf.save(`Financial_Statement_${new Date().toISOString().split('T')[0]}.pdf`);
    showToast('Downloaded updated executive PDF financial statement!');
  };

  return (
    <div className="space-y-6 pb-8">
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
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Financial Summary & MIS Statements</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Real-time synchronized data from Accountant collections, invoices, and expense ledgers (INR ₹)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => fetchReports(false)}
          >
            Sync Accountant Data
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<Printer className="w-3.5 h-3.5" />}
            onClick={() => window.print()}
          >
            Print
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<FileDown className="w-3.5 h-3.5" />}
            onClick={handleDownloadStatementPdf}
          >
            Download PDF Statement
          </PillButton>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          title="Gross Fee Collections"
          value={`₹${(summary.totalIncome || 0).toLocaleString('en-IN')}`}
          icon={<IndianRupee className="w-6 h-6" />}
          colorScheme="green"
          badgeText={`${summary.totalPaymentsCount || 0} Receipts`}
        />
        <StatCard
          title="Outstanding Fee Dues"
          value={`₹${(summary.totalDues || 0).toLocaleString('en-IN')}`}
          icon={<AlertCircle className="w-6 h-6" />}
          colorScheme="amber"
          badgeText="Pending Receivables"
        />
        <StatCard
          title="Campus Expenditures"
          value={`₹${(summary.totalExpenditure || 0).toLocaleString('en-IN')}`}
          icon={<Wallet className="w-6 h-6" />}
          colorScheme="blue"
          badgeText={`${summary.totalExpensesCount || 0} Vouchers`}
        />
        <StatCard
          title="Net Operating Surplus"
          value={`₹${(summary.netSurplus || 0).toLocaleString('en-IN')}`}
          icon={<TrendingUp className="w-6 h-6" />}
          colorScheme={summary.netSurplus >= 0 ? 'indigo' : 'amber'}
          badgeText={`${summary.operatingMargin || 0}% Margin`}
        />
      </div>

      {/* Export Controls */}
      <ElevatedCard
        hoverable={false}
        title="Institutional Financial Audit Exports"
        subtitle="Download verified monthly statements and expense category breakdowns updated from Accountant Role"
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            <PillButton
              variant="outline"
              size="sm"
              icon={<FileDown className="w-4 h-4 text-emerald-600" />}
              onClick={exportMonthlyCsv}
            >
              Export Monthly CSV
            </PillButton>
            <PillButton
              variant="green"
              size="sm"
              icon={<FileDown className="w-4 h-4" />}
              onClick={exportCategoryExpensesCsv}
            >
              Export Expense Breakdown CSV
            </PillButton>
          </div>
        }
      >
        <p className="text-xs text-slate-500">
          Synced live with <strong>{summary.totalPaymentsCount || 0} completed Accountant receipts</strong>,{' '}
          <strong>{summary.totalExpensesCount || 0} campus expense vouchers</strong>,{' '}
          <strong>{summary.activeFeeStructures || 0} fee structures</strong>, and{' '}
          <strong>{summary.totalScholarships || 0} scholarship schemes</strong>.
        </p>
      </ElevatedCard>

      {/* Monthly Performance Table */}
      <ElevatedCard
        hoverable={false}
        title="Monthly Income & Expenditure Statement"
        subtitle="Chronological aggregation computed directly from Accountant receipts and vendor vouchers"
      >
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400">Loading financial statement...</div>
        ) : monthly.length === 0 ? (
          <div className="py-10 text-center space-y-2 text-slate-400">
            <BarChart3 className="w-8 h-8 mx-auto text-slate-300" />
            <p className="text-xs font-semibold text-slate-600">No monthly financial transactions recorded yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-3">Fiscal Period</th>
                  <th className="py-3 px-3">Income Collections</th>
                  <th className="py-3 px-3">Campus Expenses</th>
                  <th className="py-3 px-3">Net Operating Surplus</th>
                  <th className="py-3 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthly.map((row: any, idx: number) => (
                  <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3 font-bold text-slate-900">{row.month}</td>
                    <td className="py-3 px-3 font-bold text-emerald-800">₹{(row.income || 0).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-3 font-bold text-rose-600">₹{(row.expenses || 0).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-3 font-black">
                      <span className={row.net >= 0 ? 'text-indigo-700' : 'text-rose-700'}>
                        ₹{(row.net || 0).toLocaleString('en-IN')}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        Reconciled
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>

      {/* Live Accountant Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ElevatedCard
          hoverable={false}
          title="Recent Fee Collections (Accountant Desk)"
          subtitle="Latest completed receipts synchronized automatically"
        >
          {recentPayments.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No fee collections recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {recentPayments.slice(0, 5).map((p: any) => (
                <div key={p._id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs">
                  <div className="flex items-center gap-2.5">
                    <Receipt className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <p className="font-bold text-slate-900">{p.studentName} <span className="text-slate-400 font-mono">({p.studentRoll || p.receiptNumber})</span></p>
                      <p className="text-[11px] text-slate-500">{p.paymentMode} • {p.paymentDate}</p>
                    </div>
                  </div>
                  <Badge variant="green" size="sm">+₹{(p.amountPaid || 0).toLocaleString('en-IN')}</Badge>
                </div>
              ))}
            </div>
          )}
        </ElevatedCard>

        <ElevatedCard
          hoverable={false}
          title="Recent Expense Vouchers (Accountant Desk)"
          subtitle="Approved & paid operational expenditures"
        >
          {recentExpenses.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No expense vouchers recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {recentExpenses.slice(0, 5).map((e: any) => (
                <div key={e._id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">{e.title}</p>
                    <p className="text-[11px] text-slate-500">{e.category} • {e.voucherNumber} • {e.paidDate}</p>
                  </div>
                  <Badge variant="red" size="sm">-₹{(e.amount || 0).toLocaleString('en-IN')}</Badge>
                </div>
              ))}
            </div>
          )}
        </ElevatedCard>
      </div>

      {/* Category Expenses Breakdown */}
      <ElevatedCard
        hoverable={false}
        title="Expenditure Breakdown by Category"
        subtitle="Distribution of recorded campus expenses across operational heads"
      >
        {Object.keys(categories).length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No approved or paid expense vouchers recorded yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {Object.entries(categories).map(([cat, amt], idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">{cat}</span>
                <p className="text-lg font-black text-slate-900">₹{(amt as number).toLocaleString('en-IN')}</p>
              </div>
            ))}
          </div>
        )}
      </ElevatedCard>
    </div>
  );
};
export default FinancialReportsPage;
