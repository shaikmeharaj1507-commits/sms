import React, { useState, useEffect } from 'react';
import { jsPDF } from 'jspdf';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { PillButton } from '../../components/ui/PillButton';
import {
  BarChart3,
  FileDown,
  Printer,
  TrendingUp,
  Wallet,
  IndianRupee,
  AlertCircle,
  RefreshCw,
  CheckCircle2
} from 'lucide-react';
import API from '../../services/api';

export const FinancialReportsPage: React.FC = () => {
  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchReports = async () => {
    setLoading(true);
    try {
      const res = await API.get('/finance/reports');
      setReportData(res.data?.data || null);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch financial report', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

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
    pdf.setFillColor(16, 185, 129);
    pdf.rect(0, 0, 210, 10, 'F');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(16);
    pdf.setTextColor(15, 23, 42);
    pdf.text('INSTITUTIONAL FINANCIAL STATEMENT (INR)', 105, 25, { align: 'center' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(71, 85, 105);
    pdf.text(`Generated on: ${new Date().toLocaleDateString()} | Live Accounts Audit`, 105, 33, { align: 'center' });

    const lines = [
      ['Gross Fee Collections (INR)', `Rs. ${(summary.totalIncome || 0).toLocaleString()}`],
      ['Outstanding Student Dues (INR)', `Rs. ${(summary.totalDues || 0).toLocaleString()}`],
      ['Campus Expenditures (INR)', `Rs. ${(summary.totalExpenditure || 0).toLocaleString()}`],
      ['Net Operating Surplus (INR)', `Rs. ${(summary.netSurplus || 0).toLocaleString()}`],
      ['Operating Margin', `${summary.operatingMargin || 0}%`],
    ];

    let y = 50;
    lines.forEach(([k, v]) => {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(25, y - 5, 160, 10, 'F');
      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(71, 85, 105);
      pdf.text(k, 30, y + 1);
      pdf.setTextColor(15, 23, 42);
      pdf.text(v, 140, y + 1);
      y += 12;
    });

    pdf.save(`Financial_Statement_${new Date().toISOString().split('T')[0]}.pdf`);
    showToast('Downloaded official PDF financial statement!');
  };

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
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Financial Reports & Statements</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Real-time income and expenditure statements computed from MongoDB ledgers (INR ₹)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchReports}
          >
            Refresh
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
            Download PDF
          </PillButton>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          title="Gross Fee Collections"
          value={`₹${(summary.totalIncome || 0).toLocaleString()}`}
          icon={<IndianRupee className="w-6 h-6" />}
          colorScheme="green"
          badgeText="Fee Inflow"
        />
        <StatCard
          title="Outstanding Fee Dues"
          value={`₹${(summary.totalDues || 0).toLocaleString()}`}
          icon={<AlertCircle className="w-6 h-6" />}
          colorScheme="amber"
          badgeText="Pending Receivables"
        />
        <StatCard
          title="Campus Expenditures"
          value={`₹${(summary.totalExpenditure || 0).toLocaleString()}`}
          icon={<Wallet className="w-6 h-6" />}
          colorScheme="blue"
          badgeText="Verified Vouchers"
        />
        <StatCard
          title="Net Operating Surplus"
          value={`₹${(summary.netSurplus || 0).toLocaleString()}`}
          icon={<TrendingUp className="w-6 h-6" />}
          colorScheme={summary.netSurplus >= 0 ? 'indigo' : 'amber'}
          badgeText={`${summary.operatingMargin || 0}% Margin`}
        />
      </div>

      {/* Light Website-Matching Export Card */}
      <ElevatedCard
        hoverable={false}
        title="Institutional Financial Audit Exports"
        subtitle="Download verified monthly statements and expense category breakdowns (CSV)"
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
          Every figure is aggregated live from completed fee payment receipts and approved/paid campus expense vouchers in INR.
        </p>
      </ElevatedCard>

      {/* Monthly Performance Table */}
      <ElevatedCard
        hoverable={false}
        title="Monthly Income & Expenditure Statement"
        subtitle="Chronological aggregation computed directly from payment receipts and vendor vouchers"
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
                    <td className="py-3 px-3 font-bold text-emerald-800">₹{(row.income || 0).toLocaleString()}</td>
                    <td className="py-3 px-3 font-bold text-rose-600">₹{(row.expenses || 0).toLocaleString()}</td>
                    <td className="py-3 px-3 font-black">
                      <span className={row.net >= 0 ? 'text-indigo-700' : 'text-rose-700'}>
                        ₹{(row.net || 0).toLocaleString()}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        Reconciled ✓
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>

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
                <p className="text-lg font-black text-slate-900">₹{(amt as number).toLocaleString()}</p>
              </div>
            ))}
          </div>
        )}
      </ElevatedCard>
    </div>
  );
};
export default FinancialReportsPage;
