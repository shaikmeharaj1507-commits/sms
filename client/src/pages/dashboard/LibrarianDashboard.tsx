import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Library,
  BookOpen,
  AlertCircle,
  CheckCircle2,
  Plus,
  ArrowRight,
  Folders,
  RotateCcw,
  Clock,
  AlertTriangle,
  IndianRupee,
  BarChart3
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';

export const LibrarianDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [memberCount, setMemberCount] = useState(0);
  const [bookCount, setBookCount] = useState(0);
  const [issues, setIssues] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [stuRes, bookRes, issRes] = await Promise.allSettled([
        API.get('/students'),
        API.get('/library/books'),
        API.get('/library/issues'),
      ]);

      if (stuRes.status === 'fulfilled') {
        setMemberCount(stuRes.value.data.count || stuRes.value.data.students?.length || 0);
      }
      if (bookRes.status === 'fulfilled') {
        setBookCount(bookRes.value.data.count || bookRes.value.data.books?.length || 0);
      }
      if (issRes.status === 'fulfilled') {
        setIssues(issRes.value.data.issues || []);
      }
    } catch (err) {
      console.error('Error fetching librarian dashboard stats:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const activeLoans = issues.filter((i) => i.status === 'ISSUED');
  const overdueCount = issues.filter((i) => i.status === 'OVERDUE').length;

  const handleReturnQuick = async (id: string) => {
    try {
      await API.put(`/library/issues/${id}/return`);
      fetchDashboardData();
    } catch (err) {
      alert('Failed to process return.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">Library Operations Portal</h1>
            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Live
            </span>
          </div>
          <p className="text-sm font-semibold text-slate-500 mt-1">Catalog Management &amp; Circulation Desk</p>
        </div>

        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            onClick={() => navigate('/library/books')}
          >
            Manage Catalog
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => navigate('/library/issue-return')}
          >
            Issue Book to Student
          </PillButton>
        </div>
      </div>

      {/* Real KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Catalog Books"
          value={`${bookCount} Titles`}
          delayIndex={0}
          icon={<Library className="w-6 h-6" />}
          colorScheme="blue"
        />
        <StatCard
          title="Registered Members"
          value={String(memberCount)}
          delayIndex={1}
          icon={<BookOpen className="w-6 h-6" />}
          colorScheme="green"
        />
        <StatCard
          title="Currently on Loan"
          value={`${activeLoans.length} Books`}
          delayIndex={2}
          icon={<CheckCircle2 className="w-6 h-6" />}
          colorScheme="indigo"
        />
        <StatCard
          title="Overdue Items"
          value={`${overdueCount} Books`}
          delayIndex={3}
          icon={<AlertCircle className="w-6 h-6" />}
          colorScheme="amber"
        />
      </div>

      {/* 7 Library Suite Operational Modules Quick Access */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <button
          onClick={() => navigate('/library/categories')}
          className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-400 hover:shadow-xs transition-all text-left group cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
            <Folders className="w-4 h-4" />
          </div>
          <h4 className="text-xs font-bold text-slate-800">Categories</h4>
          <p className="text-[10px] text-slate-400">Classifications</p>
        </button>

        <button
          onClick={() => navigate('/library/issue-return')}
          className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-400 hover:shadow-xs transition-all text-left group cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-[#ECFDF5] text-[#078653] flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
            <RotateCcw className="w-4 h-4" />
          </div>
          <h4 className="text-xs font-bold text-slate-800">Issue & Return</h4>
          <p className="text-[10px] text-slate-400">Circulation desk</p>
        </button>

        <button
          onClick={() => navigate('/library/issued')}
          className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-400 hover:shadow-xs transition-all text-left group cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-[#F1F5F9] text-[#292D32] flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
            <BookOpen className="w-4 h-4" />
          </div>
          <h4 className="text-xs font-bold text-slate-800">Issued Books</h4>
          <p className="text-[10px] text-slate-400">Active loans</p>
        </button>

        <button
          onClick={() => navigate('/library/overdue')}
          className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-400 hover:shadow-xs transition-all text-left group cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
            <Clock className="w-4 h-4" />
          </div>
          <h4 className="text-xs font-bold text-slate-800">Overdue Books</h4>
          <p className="text-[10px] text-slate-400">Deadlines</p>
        </button>

        <button
          onClick={() => navigate('/library/lost-damaged')}
          className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-400 hover:shadow-xs transition-all text-left group cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <h4 className="text-xs font-bold text-slate-800">Lost & Damaged</h4>
          <p className="text-[10px] text-slate-400">Incident desk</p>
        </button>

        <button
          onClick={() => navigate('/library/fines')}
          className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-400 hover:shadow-xs transition-all text-left group cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
            <IndianRupee className="w-4 h-4" />
          </div>
          <h4 className="text-xs font-bold text-slate-800">Fine Management</h4>
          <p className="text-[10px] text-slate-400">Settlements</p>
        </button>

        <button
          onClick={() => navigate('/library/analytics')}
          className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-400 hover:shadow-xs transition-all text-left group cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
            <BarChart3 className="w-4 h-4" />
          </div>
          <h4 className="text-xs font-bold text-slate-800">Reports & Analytics</h4>
          <p className="text-[10px] text-slate-400">Audits & CSV</p>
        </button>
      </div>

      {/* Active Circulation Desk */}
      <ElevatedCard
        title="Active Student Book Loans"
        subtitle="Manage student loans, due dates, and return processing"
        action={
          <PillButton
            variant="ghost"
            size="sm"
            onClick={() => navigate('/library/issue-return')}
            icon={<ArrowRight className="w-3.5 h-3.5" />}
          >
            Full Circulation Desk
          </PillButton>
        }
      >
        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500">Loading active loans...</div>
        ) : activeLoans.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 space-y-1">
            <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="font-semibold text-slate-700">No active book loans recorded.</p>
            <p className="text-[11px] text-slate-400">
              Click &quot;Issue Book to Student&quot; to issue books directly into student accounts.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-3">Accession #</th>
                  <th className="px-4 py-3">Book Title</th>
                  <th className="px-4 py-3">Borrower / Student</th>
                  <th className="px-4 py-3">Issue Date</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {activeLoans.slice(0, 6).map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-bold text-slate-700">{item.accessionNo}</td>
                    <td className="px-4 py-3 font-bold text-slate-900">{item.bookTitle}</td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-slate-800">{item.studentName}</span>
                      <span className="text-[10px] text-slate-400 block">Roll: {item.rollNo}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{item.issueDate}</td>
                    <td className="px-4 py-3 font-bold text-amber-700">{item.dueDate}</td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant="blue">On Loan</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <PillButton
                        variant="green"
                        size="sm"
                        onClick={() => handleReturnQuick(item._id)}
                      >
                        Return
                      </PillButton>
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
