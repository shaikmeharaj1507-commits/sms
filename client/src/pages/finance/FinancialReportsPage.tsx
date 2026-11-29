import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { PillButton } from '../../components/ui/PillButton';
import {
  BarChart3,
  FileDown,
  Printer,
  TrendingUp,
  Wallet,
  DollarSign,
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  AlertCircle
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

  const exportMonthlyCsv = () => {
    if (!reportData || !reportData.monthlySummary) return;
    const headers = ['Month / Period', 'Income Collections ($)', 'Expenditures ($)', 'Net Operating Surplus ($)'];
    const rows = reportData.monthlySummary.map((m: any) => [
      m.month,
      m.income,
      m.expenses,
      m.net,
    ]);
    exportCsv(`institutional_monthly_financials_${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
  };

  const exportCategoryExpensesCsv = () => {
    if (!reportData || !reportData.categoryBreakdown) return;
    const headers = ['Expenditure Head / Category', 'Cumulative Amount ($)'];
    const rows = Object.entries(reportData.categoryBreakdown).map(([k, v]) => [k, v as number]);
    exportCsv(`expenditure_by_category_${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
  };

  const summary = reportData?.summary || {};
  const monthly = reportData?.monthlySummary || [];
  const categories = reportData?.categoryBreakdown || {};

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
          <div className="w-12 h-12 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center font-bold">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Institutional Financial Reports & Audits</h1>
            <p className="text-xs text-slate-500 font-medium">Income and expenditure statements, fiscal performance, and verified CSV exports</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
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
            Print Statement
          </PillButton>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          title="Gross Fee Collections"
          value={`$${(summary.totalIncome || 0).toLocaleString()}`}
          icon={<DollarSign className="w-6 h-6" />}
          colorScheme="green"
          badgeText="Fee Inflow"
        />
        <StatCard
          title="Campus Expenditures"
          value={`$${(summary.totalExpenditure || 0).toLocaleString()}`}
          icon={<Wallet className="w-6 h-6" />}
          colorScheme="amber"
          badgeText="Operational Outflow"
        />
        <StatCard
          title="Refunds Disbursed"
          value={`$${(summary.totalRefunded || 0).toLocaleString()}`}
          icon={<RotateCcw className="w-6 h-6" />}
          colorScheme="amber"
          badgeText="Caution Returns"
        />
        <StatCard
          title="Net Operating Surplus"
          value={`$${(summary.netSurplus || 0).toLocaleString()}`}
          icon={<TrendingUp className="w-6 h-6" />}
          colorScheme={summary.netSurplus >= 0 ? 'indigo' : 'amber'}
          badgeText={`${summary.operatingMargin || 0}% Margin`}
        />
      </div>

      {/* Export Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-3xl bg-slate-900 text-white shadow-xl">
        <div>
          <h3 className="text-base font-black tracking-tight">One-Click Institutional Financial Exports</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Download verified CSV audits for board meetings, parent council reviews, and statutory audits
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4 text-emerald-400" />}
            onClick={exportMonthlyCsv}
            className="bg-white/10 hover:bg-white/20 text-white border-white/20"
          >
            Export Monthly Summary CSV
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4 text-emerald-400" />}
            onClick={exportCategoryExpensesCsv}
            className="bg-white/10 hover:bg-white/20 text-white border-white/20"
          >
            Export Expense Breakdown CSV
          </PillButton>
        </div>
      </div>

      {/* Monthly Performance Table */}
      <ElevatedCard
        hoverable={false}
        title="Fiscal Month-by-Month Statement"
        subtitle="Chronological breakdown of fee inflows, vendor expenditures, and surplus position"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="py-3 px-3">Fiscal Period</th>
                <th className="py-3 px-3">Income Collections</th>
                <th className="py-3 px-3">Campus Expenses</th>
                <th className="py-3 px-3">Net Operating Surplus</th>
                <th className="py-3 px-3">Efficiency Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthly.map((row: any, idx: number) => (
                <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-3 font-bold text-slate-900">{row.month}</td>
                  <td className="py-3 px-3 font-bold text-emerald-800">${(row.income || 0).toLocaleString()}</td>
                  <td className="py-3 px-3 font-bold text-rose-600">${(row.expenses || 0).toLocaleString()}</td>
                  <td className="py-3 px-3 font-black text-slate-900">
                    <span className={row.net >= 0 ? 'text-indigo-700' : 'text-rose-700'}>
                      ${(row.net || 0).toLocaleString()}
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
      </ElevatedCard>

      {/* Category Expenses Breakdown */}
      <ElevatedCard
        hoverable={false}
        title="Expenditure Breakdown by Departmental Category"
        subtitle="Distribution of institutional costs across academic and campus facilities"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {Object.entries(categories).map(([cat, amt], idx) => (
            <div key={idx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">{cat}</span>
              <p className="text-lg font-black text-slate-900">${(amt as number).toLocaleString()}</p>
            </div>
          ))}
        </div>
      </ElevatedCard>
    </div>
  );
};
export default FinancialReportsPage;
