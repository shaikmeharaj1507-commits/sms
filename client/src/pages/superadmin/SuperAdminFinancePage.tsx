import React, { useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
} from 'recharts';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import {
  IndianRupee,
  TrendingUp,
  AlertCircle,
  Wallet,
  FileDown,
  FileSpreadsheet,
  Printer,
  Eye,
  X,
  Lock,
} from 'lucide-react';
import API from '../../services/api';
import { exportRowsToCsv, exportSuperAdminExcel, exportSuperAdminStatementPdf } from '../../utils/exportUtils';

interface SchoolFinanceRow {
  institutionId: string;
  name: string;
  code: string;
  type: string;
  isActive: boolean;
  planName: string;
  billingCycle: string;
  subscriptionPaid: number;
  totalInvoiced: number;
  totalCollected: number;
  totalDue: number;
  totalExpenses: number;
  netProfitLoss: number;
  profitMarginPercent: number;
  status: 'PROFIT' | 'LOSS';
  recentPayments: any[];
  recentInvoices: any[];
  recentExpenses: any[];
}

export const SuperAdminFinancePage: React.FC = () => {
  const [schools, setSchools] = useState<SchoolFinanceRow[]>([]);
  const [institutionsList, setInstitutionsList] = useState<Array<{ _id: string; name: string; code: string }>>([]);
  const [selectedInst, setSelectedInst] = useState<string>('ALL');
  const [totals, setTotals] = useState({
    totalCollected: 0,
    totalDue: 0,
    totalExpenses: 0,
    netProfitLoss: 0,
    subscriptionRevenue: 0,
  });
  const [loading, setLoading] = useState(true);
  const [inspectSchool, setInspectSchool] = useState<SchoolFinanceRow | null>(null);

  const fetchFinance = async (instId: string) => {
    setLoading(true);
    try {
      const res = await API.get('/super-admin/finance', {
        params: instId !== 'ALL' ? { institutionId: instId } : undefined,
      });
      setSchools(res.data?.schools || []);
      setInstitutionsList(res.data?.institutionsList || []);
      if (res.data?.totals) setTotals(res.data.totals);
    } catch (err) {
      console.error('Error loading school-wise finance:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFinance(selectedInst);
  }, [selectedInst]);

  const summaryHeaders = [
    'School Name',
    'Code',
    'Plan',
    'Collected (INR)',
    'Pending Dues (INR)',
    'Expenses (INR)',
    'Net Profit/Loss (INR)',
    'Margin (%)',
  ];

  const formatInrAscii = (val: number) => `INR ${Number(val || 0).toLocaleString('en-IN')}`;

  const summaryRows = schools.map((s) => [
    s.name,
    s.code,
    `${s.planName} (${s.billingCycle})`,
    Number(s.totalCollected || 0).toLocaleString('en-IN'),
    Number(s.totalDue || 0).toLocaleString('en-IN'),
    Number(s.totalExpenses || 0).toLocaleString('en-IN'),
    Number(s.netProfitLoss || 0).toLocaleString('en-IN'),
    `${s.profitMarginPercent}%`,
  ]);

  const rawCsvExcelRows = schools.map((s) => [
    s.name,
    s.code,
    `${s.planName} (${s.billingCycle})`,
    s.totalCollected,
    s.totalDue,
    s.totalExpenses,
    s.netProfitLoss,
    `${s.profitMarginPercent}%`,
  ]);

  const activeScopeLabel =
    selectedInst === 'ALL'
      ? `All Subscribed Schools (${schools.length})`
      : schools[0]
        ? `${schools[0].name} (${schools[0].code})`
        : 'Selected School';

  const summaryTotalsRow = [
    'CONSOLIDATED TOTAL',
    `${schools.length} School(s)`,
    '-',
    totals.totalCollected,
    totals.totalDue,
    totals.totalExpenses,
    totals.netProfitLoss,
    totals.totalCollected > 0 ? `${Math.round((totals.netProfitLoss / totals.totalCollected) * 100)}%` : '0%',
  ];

  const pdfTotalsRow = [
    'CONSOLIDATED TOTAL',
    `${schools.length} School(s)`,
    '-',
    Number(totals.totalCollected || 0).toLocaleString('en-IN'),
    Number(totals.totalDue || 0).toLocaleString('en-IN'),
    Number(totals.totalExpenses || 0).toLocaleString('en-IN'),
    Number(totals.netProfitLoss || 0).toLocaleString('en-IN'),
    totals.totalCollected > 0 ? `${Math.round((totals.netProfitLoss / totals.totalCollected) * 100)}%` : '0%',
  ];

  const buildSummaryPdf = (mode: 'download' | 'print' = 'download') =>
    exportSuperAdminStatementPdf({
      filename: 'school_wise_finance_statement',
      statementType: 'FINANCIAL INVOICE & AUDIT STATEMENT',
      title: 'School-Wise Fees & Profit/Loss Statement',
      subtitle: 'Consolidated Multi-Tenant Fee Collection, Pending Dues, Expenses & Net Margin Audit',
      scopeName: activeScopeLabel,
      scopeDetails: [
        `Platform Subscription Revenue: ${formatInrAscii(totals.subscriptionRevenue)}`,
        `Audit Scope: ${schools.length} Institution Ledger(s) • Read-Only`,
      ],
      headers: summaryHeaders,
      rows: summaryRows,
      totalsRow: pdfTotalsRow,
      metrics: [
        { label: 'Total Collected', value: formatInrAscii(totals.totalCollected), accent: 'emerald' },
        { label: 'Pending Dues', value: formatInrAscii(totals.totalDue), accent: 'amber' },
        { label: 'Total Expenses', value: formatInrAscii(totals.totalExpenses), accent: 'blue' },
        {
          label: 'Net Profit / Loss',
          value: formatInrAscii(totals.netProfitLoss),
          accent: totals.netProfitLoss >= 0 ? 'emerald' : 'rose',
        },
      ],
      rightAlignCols: [3, 4, 5, 6, 7],
      mode,
    });

  const chartData = schools.map((s) => ({
    name: s.code || s.name.slice(0, 10),
    Collected: s.totalCollected,
    Expenses: s.totalExpenses,
    'Pending Dues': s.totalDue,
    'Net P/L': s.netProfitLoss,
    Margin: s.profitMarginPercent,
  }));

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">School-Wise Fees &amp; Profit/Loss</h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold">
              <Lock className="w-3 h-3 text-emerald-400" /> Read-Only + Export
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Divided per school: total collected, pending dues, operating expenses, and net profit/loss margins
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedInst}
            onChange={(e) => setSelectedInst(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
          >
            <option value="ALL">All Schools ({institutionsList.length})</option>
            {institutionsList.map((inst) => (
              <option key={inst._id} value={inst._id}>
                {inst.name} ({inst.code})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void buildSummaryPdf('download')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" /> Statement PDF
          </button>
          <button
            type="button"
            onClick={() => void buildSummaryPdf('print')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
          <button
            type="button"
            onClick={() => exportRowsToCsv('school_wise_finance_pl', summaryHeaders, rawCsvExcelRows, summaryTotalsRow)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#078653] text-xs font-bold cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() =>
              exportSuperAdminExcel(
                'school_wise_finance_pl',
                'School Finance',
                'School-Wise Fees & Profit/Loss Statement',
                activeScopeLabel,
                summaryHeaders,
                rawCsvExcelRows,
                summaryTotalsRow
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          title="Total Fees Collected"
          value={loading ? '...' : `₹${totals.totalCollected.toLocaleString('en-IN')}`}
          icon={<IndianRupee className="w-6 h-6" />}
          colorScheme="green"
        />
        <StatCard
          title="Total Pending Dues"
          value={loading ? '...' : `₹${totals.totalDue.toLocaleString('en-IN')}`}
          icon={<AlertCircle className="w-6 h-6" />}
          colorScheme="amber"
        />
        <StatCard
          title="Total School Expenses"
          value={loading ? '...' : `₹${totals.totalExpenses.toLocaleString('en-IN')}`}
          icon={<Wallet className="w-6 h-6" />}
          colorScheme="blue"
        />
        <StatCard
          title="Net Platform P/L"
          value={loading ? '...' : `₹${totals.netProfitLoss.toLocaleString('en-IN')}`}
          icon={<TrendingUp className="w-6 h-6" />}
          badgeText={totals.netProfitLoss >= 0 ? 'Surplus' : 'Deficit'}
          colorScheme={totals.netProfitLoss >= 0 ? 'indigo' : 'amber'}
        />
      </div>

      {/* Profit / Loss & Collections Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ElevatedCard title="School-Wise Revenue vs Expenses (INR)" subtitle="Collected fees, pending dues & expenditures per school">
          <div className="h-72 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="Collected" fill="#078653" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Pending Dues" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Expenses" fill="#292D32" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ElevatedCard>

        <ElevatedCard title="School-Wise Profit / Loss Margin (%)" subtitle="Net margin percentage per school after operating expenses">
          <div className="h-72 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis unit="%" tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip formatter={(val: any) => `${val}%`} />
                <ReferenceLine y={0} stroke="#64748B" />
                <Bar dataKey="Margin" fill="#166534" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ElevatedCard>
      </div>

      {/* Per-School Financial Table */}
      <ElevatedCard title="School-Wise Financial Statement" subtitle="Inspect any school's payment, invoice, and expense details (Read-Only)">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold">
                <th className="py-3 pr-3">School Name</th>
                <th className="py-3 px-2">Collected (Paid)</th>
                <th className="py-3 px-2">Need to Collect (Dues)</th>
                <th className="py-3 px-2">Expenses</th>
                <th className="py-3 px-2">Profit / Loss Margin</th>
                <th className="py-3 pl-2 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {schools.map((s) => (
                <tr key={s.institutionId} className="hover:bg-slate-50/80">
                  <td className="py-3.5 pr-3">
                    <p className="font-bold text-slate-900">{s.name}</p>
                    <p className="text-[11px] font-mono text-slate-500">{s.code}</p>
                  </td>
                  <td className="py-3.5 px-2 font-bold text-emerald-700">₹{s.totalCollected.toLocaleString('en-IN')}</td>
                  <td className="py-3.5 px-2 font-bold text-amber-700">₹{s.totalDue.toLocaleString('en-IN')}</td>
                  <td className="py-3.5 px-2 font-semibold text-[#078653]">₹{s.totalExpenses.toLocaleString('en-IN')}</td>
                  <td className="py-3.5 px-2">
                    <div className="flex items-center gap-2">
                      <span className={`font-black ${s.netProfitLoss >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {s.netProfitLoss >= 0 ? '+' : ''}₹{s.netProfitLoss.toLocaleString('en-IN')}
                      </span>
                      <Badge variant={s.netProfitLoss >= 0 ? 'green' : 'amber'}>{s.profitMarginPercent}%</Badge>
                    </div>
                  </td>
                  <td className="py-3.5 pl-2 text-right">
                    <button
                      type="button"
                      onClick={() => setInspectSchool(s)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" /> Inspect Ledger
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && schools.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No financial records found across schools.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </ElevatedCard>

      {/* Read-Only School Financial Drilldown Modal */}
      {inspectSchool && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full p-6 my-8 border border-slate-100 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  {inspectSchool.name} ({inspectSchool.code}) — Read-Only Financial Ledger
                </h2>
                <p className="text-xs text-slate-500">
                  Collected: ₹{inspectSchool.totalCollected.toLocaleString('en-IN')} • Dues: ₹
                  {inspectSchool.totalDue.toLocaleString('en-IN')} • Expenses: ₹
                  {inspectSchool.totalExpenses.toLocaleString('en-IN')} • Margin: {inspectSchool.profitMarginPercent}%
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const headers = ['Receipt #', 'Student', 'Roll', 'Class', 'Mode', 'Amount (INR)', 'Date'];
                    const rows = inspectSchool.recentPayments.map((p) => [
                      p.receiptNumber,
                      p.studentName,
                      p.studentRoll,
                      p.gradeClass,
                      p.paymentMode,
                      Number(p.amountPaid || 0).toLocaleString('en-IN'),
                      p.paymentDate,
                    ]);
                    const totalPayments = inspectSchool.recentPayments.reduce(
                      (acc, p) => acc + Number(p.amountPaid || 0),
                      0
                    );
                    void exportSuperAdminStatementPdf({
                      filename: `${inspectSchool.code}_financial_ledger`,
                      statementType: 'INSTITUTION SETTLEMENT STATEMENT',
                      title: `${inspectSchool.name} (${inspectSchool.code}) Ledger`,
                      subtitle: `Read-Only School Financial Settlement & Fee Collection Breakdown`,
                      scopeName: `${inspectSchool.name} (${inspectSchool.code})`,
                      scopeDetails: [
                        `Subscription Plan: ${inspectSchool.planName} (${inspectSchool.billingCycle})`,
                        `Status: ${inspectSchool.status} (${inspectSchool.profitMarginPercent}% Margin)`,
                      ],
                      headers,
                      rows,
                      totalsRow: [
                        'LEDGER TOTAL',
                        `${inspectSchool.recentPayments.length} Payment(s)`,
                        '-',
                        '-',
                        '-',
                        Number(totalPayments).toLocaleString('en-IN'),
                        '-',
                      ],
                      metrics: [
                        { label: 'Total Collected', value: formatInrAscii(inspectSchool.totalCollected), accent: 'emerald' },
                        { label: 'Pending Dues', value: formatInrAscii(inspectSchool.totalDue), accent: 'amber' },
                        { label: 'Approved Expenses', value: formatInrAscii(inspectSchool.totalExpenses), accent: 'blue' },
                        {
                          label: 'Net Profit / Loss',
                          value: formatInrAscii(inspectSchool.netProfitLoss),
                          accent: inspectSchool.netProfitLoss >= 0 ? 'emerald' : 'rose',
                        },
                      ],
                      rightAlignCols: [5],
                    });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                >
                  Statement PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const headers = ['Receipt #', 'Student', 'Roll', 'Class', 'Mode', 'Amount (INR)', 'Date'];
                    const rows = inspectSchool.recentPayments.map((p) => [
                      p.receiptNumber,
                      p.studentName,
                      p.studentRoll,
                      p.gradeClass,
                      p.paymentMode,
                      p.amountPaid,
                      p.paymentDate,
                    ]);
                    exportSuperAdminExcel(
                      `${inspectSchool.code}_payments`,
                      'Payments',
                      `${inspectSchool.name} (${inspectSchool.code}) Fee Ledger`,
                      `Collected: INR ${inspectSchool.totalCollected} | Dues: INR ${inspectSchool.totalDue}`,
                      headers,
                      rows
                    );
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold cursor-pointer"
                >
                  Export Excel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const headers = ['Receipt #', 'Student', 'Roll', 'Class', 'Mode', 'Amount (INR)', 'Date'];
                    const rows = inspectSchool.recentPayments.map((p) => [
                      p.receiptNumber,
                      p.studentName,
                      p.studentRoll,
                      p.gradeClass,
                      p.paymentMode,
                      p.amountPaid,
                      p.paymentDate,
                    ]);
                    exportRowsToCsv(`${inspectSchool.code}_payments`, headers, rows);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#078653] text-xs font-bold cursor-pointer"
                >
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => setInspectSchool(null)}
                  className="p-2 rounded-full hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs max-h-96 overflow-y-auto">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2">
                <p className="font-black text-slate-900">Recent Fee Collections ({inspectSchool.recentPayments.length})</p>
                {inspectSchool.recentPayments.length > 0 ? (
                  inspectSchool.recentPayments.map((p: any) => (
                    <div key={p._id} className="flex justify-between py-1.5 border-b border-slate-200/60">
                      <div>
                        <p className="font-bold text-slate-800">{p.studentName}</p>
                        <p className="text-[10px] text-slate-500">
                          {p.receiptNumber} • {p.paymentMode} • {p.paymentDate}
                        </p>
                      </div>
                      <span className="font-black text-emerald-700">₹{Number(p.amountPaid || 0).toLocaleString('en-IN')}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500">No completed fee payments recorded yet.</p>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2">
                <p className="font-black text-slate-900">Recent Approved Expenses ({inspectSchool.recentExpenses.length})</p>
                {inspectSchool.recentExpenses.length > 0 ? (
                  inspectSchool.recentExpenses.map((e: any) => (
                    <div key={e._id} className="flex justify-between py-1.5 border-b border-slate-200/60">
                      <div>
                        <p className="font-bold text-slate-800">{e.title}</p>
                        <p className="text-[10px] text-slate-500">
                          {e.voucherNumber} • {e.category} • {e.status}
                        </p>
                      </div>
                      <span className="font-black text-[#078653]">₹{Number(e.amount || 0).toLocaleString('en-IN')}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500">No approved expenses recorded yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
