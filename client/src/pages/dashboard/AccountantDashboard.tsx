import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { PillButton } from '../../components/ui/PillButton';
import {
  DollarSign,
  AlertCircle,
  CreditCard,
  Receipt,
  Users,
  Award,
  Wallet,
  RotateCcw,
  BarChart3,
  ShieldCheck,
  Bell,
  RefreshCw,
  Sparkles,
  ArrowRight,
  TrendingUp,
  Building2
} from 'lucide-react';
import API from '../../services/api';

export const AccountantDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>({
    stats: {
      totalCollected: 0,
      totalDues: 0,
      totalExpenses: 0,
      netBalance: 0,
      defaultersCount: 0,
      totalInvoices: 0,
      totalStructures: 0,
      pendingRefunds: 0,
      collectionEfficiency: 0,
    },
    recentPayments: [],
    recentExpenses: [],
  });

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const res = await API.get('/finance/dashboard');
      if (res.data?.data) {
        setData(res.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch accountant dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const stats = data.stats || {};

  const modules = [
    {
      title: 'Student Fee Management',
      desc: 'Student rosters, fee plans, invoices & ledgers',
      icon: Users,
      path: '/finance/student-fees',
      color: 'bg-blue-50 text-blue-600',
    },
    {
      title: 'Fee Structure',
      desc: 'Class-wise fee heads, schedules & fine rates',
      icon: Building2,
      path: '/finance/fee-structure',
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      title: 'Fee Collection & Payments',
      desc: 'Cashier desk, payment counter & receipts',
      icon: CreditCard,
      path: '/finance/collect',
      color: 'bg-indigo-50 text-indigo-600',
    },
    {
      title: 'Fee Receipts',
      desc: 'Official receipt repository & print badges',
      icon: Receipt,
      path: '/finance/receipts',
      color: 'bg-purple-50 text-purple-600',
    },
    {
      title: 'Pending & Due Fees',
      desc: 'Defaulters roster, overdue fines & reminders',
      icon: AlertCircle,
      path: '/finance/dues',
      color: 'bg-amber-50 text-amber-600',
    },
    {
      title: 'Discounts & Scholarships',
      desc: 'Merit, sports & sibling fee concessions',
      icon: Award,
      path: '/finance/scholarships',
      color: 'bg-teal-50 text-teal-600',
    },
    {
      title: 'Expenses',
      desc: 'Campus utilities, supplies & vendor vouchers',
      icon: Wallet,
      path: '/finance/expenses',
      color: 'bg-rose-50 text-rose-600',
    },
    {
      title: 'Refund Management',
      desc: 'Caution deposit returns & fee cancellations',
      icon: RotateCcw,
      path: '/finance/refunds',
      color: 'bg-cyan-50 text-cyan-600',
    },
    {
      title: 'Financial Reports',
      desc: 'P&L, annual statements & CSV exports',
      icon: BarChart3,
      path: '/finance/reports',
      color: 'bg-violet-50 text-violet-600',
    },
    {
      title: 'Transactions & Audit',
      desc: 'Immutable double-entry transaction history',
      icon: ShieldCheck,
      path: '/finance/transactions',
      color: 'bg-slate-100 text-slate-700',
    },
    {
      title: 'Notifications',
      desc: 'Fee deadlines, alerts & parent circulars',
      icon: Bell,
      path: '/finance/notifications',
      color: 'bg-orange-50 text-orange-600',
    },
  ];

  return (
    <div className="space-y-8 p-6 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-slate-900 tracking-tight">Accounts & Finance Command Desk</h1>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                <Sparkles className="w-3 h-3 text-emerald-600" /> Live
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              Institutional treasury, automated fee collections, expenditure audit, and reconciliation
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchDashboardData}
          >
            Refresh Data
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<CreditCard className="w-4 h-4" />}
            onClick={() => navigate('/finance/collect')}
          >
            Fee Collection Desk
          </PillButton>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          title="Total Fee Collected"
          value={`$${(stats.totalCollected || 0).toLocaleString()}`}
          icon={<DollarSign className="w-6 h-6" />}
          colorScheme="green"
          badgeText={`${stats.collectionEfficiency || 0}% Recovery`}
        />
        <StatCard
          title="Outstanding Due Fees"
          value={`$${(stats.totalDues || 0).toLocaleString()}`}
          icon={<AlertCircle className="w-6 h-6" />}
          colorScheme="amber"
          badgeText={`${stats.defaultersCount || 0} Students Due`}
        />
        <StatCard
          title="Campus Expenses"
          value={`$${(stats.totalExpenses || 0).toLocaleString()}`}
          icon={<Wallet className="w-6 h-6" />}
          colorScheme="amber"
          badgeText="Verified Vouchers"
        />
        <StatCard
          title="Net Cash Position"
          value={`$${(stats.netBalance || 0).toLocaleString()}`}
          icon={<TrendingUp className="w-6 h-6" />}
          colorScheme={stats.netBalance >= 0 ? 'indigo' : 'amber'}
          badgeText="Treasury Surplus"
        />
      </div>

      {/* 11 Dedicated Modules Grid */}
      <ElevatedCard
        hoverable={false}
        title="Finance & Accounts Modules"
        subtitle="Access dedicated institutional financial workspaces directly"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {modules.map((mod, idx) => {
            const Icon = mod.icon;
            return (
              <div
                key={idx}
                onClick={() => navigate(mod.path)}
                className="p-4 rounded-2xl border border-slate-200/80 bg-white hover:border-emerald-500 hover:shadow-md transition-all cursor-pointer group flex items-start gap-3.5"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${mod.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-900 group-hover:text-emerald-600 transition-colors">
                      {mod.title}
                    </h4>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-emerald-500 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">{mod.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </ElevatedCard>

      {/* Recent Collections & Expenses Grids */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Collections */}
        <ElevatedCard
          hoverable={false}
          title="Recent Fee Receipts"
          subtitle="Real-time collection payments recorded at the counter"
          action={
            <button
              onClick={() => navigate('/finance/receipts')}
              className="text-xs font-bold text-emerald-600 hover:underline flex items-center gap-1 cursor-pointer"
            >
              All Receipts <ArrowRight className="w-3 h-3" />
            </button>
          }
        >
          {data.recentPayments && data.recentPayments.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {data.recentPayments.map((p: any) => (
                <div key={p._id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-mono font-bold text-[10px]">
                      REC
                    </div>
                    <div>
                      <p className="font-bold text-slate-900">{p.studentName}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {p.receiptNumber} • Roll: {p.studentRoll}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-emerald-700 text-sm">
                      +${(p.amountPaid || 0).toLocaleString()}
                    </span>
                    <p className="text-[10px] text-slate-400">{p.paymentMode} • {p.paymentDate}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-slate-400">No payment receipts recorded yet.</div>
          )}
        </ElevatedCard>

        {/* Recent Expenses */}
        <ElevatedCard
          hoverable={false}
          title="Recent Campus Expenditures"
          subtitle="Latest verified institutional expense vouchers"
          action={
            <button
              onClick={() => navigate('/finance/expenses')}
              className="text-xs font-bold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
            >
              All Expenses <ArrowRight className="w-3 h-3" />
            </button>
          }
        >
          {data.recentExpenses && data.recentExpenses.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {data.recentExpenses.map((e: any) => (
                <div key={e._id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center font-mono font-bold text-[10px]">
                      EXP
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 truncate max-w-[200px]">{e.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {e.voucherNumber} • {e.vendorName}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-rose-600 text-sm">
                      -${(e.amount || 0).toLocaleString()}
                    </span>
                    <p className="text-[10px] text-slate-400">{e.paidDate}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-slate-400">No expense vouchers recorded yet.</div>
          )}
        </ElevatedCard>
      </div>
    </div>
  );
};
export default AccountantDashboard;
