import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  AlertCircle,
  Search,
  CreditCard,
  RefreshCw,
  FileDown,
  CheckCircle2,
  User,
  Phone,
  Mail,
  IndianRupee,
  Plus
} from 'lucide-react';
import API from '../../services/api';

export const PendingFeesPage: React.FC = () => {
  const navigate = useNavigate();
  const [dues, setDues] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [classFilter, setClassFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchDuesAndStudents = async () => {
    setLoading(true);
    try {
      const [dueRes, stuRes] = await Promise.allSettled([
        API.get('/finance/dues'),
        API.get('/students'),
      ]);
      if (dueRes.status === 'fulfilled') {
        setDues(dueRes.value.data?.data || []);
      }
      if (stuRes.status === 'fulfilled') {
        setStudents(stuRes.value.data?.students || []);
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch pending dues', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDuesAndStudents();
  }, []);

  const exportDefaultersCsv = () => {
    const headers = ['Student Name', 'Roll Number', 'Class', 'Plan Name', 'Total Fee (INR)', 'Paid (INR)', 'Balance Due (INR)', 'Due Date', 'Status'];
    const rows = dues.map((d) => [
      d.studentName,
      d.studentRoll,
      `${d.gradeClass} (${d.section || 'A'})`,
      d.feeStructureName,
      d.totalAmount,
      d.paidAmount,
      d.dueAmount,
      d.dueDate,
      d.status,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.map((x) => `"${(x ?? '').toString().replace(/"/g, '""')}"`).join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `fee_defaulters_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Downloaded fee defaulters roster CSV!');
  };

  const q = search.trim().toLowerCase();

  const availableGrades = useMemo(
    () => Array.from(new Set([...dues.map((d) => d.gradeClass), ...students.map((s) => s.gradeClass)].filter(Boolean))),
    [dues, students]
  );

  // Build map from Roll No / Name -> Student profile for instant lookup & Roll No matching
  const matchedStudents = useMemo(() => {
    if (!q) return [];
    return students.filter((s) => {
      const matchClass = classFilter === 'ALL' || s.gradeClass === classFilter;
      const matchQ =
        String(s.rollNo || '').trim().toLowerCase().includes(q) ||
        String(s.studentId || '').trim().toLowerCase().includes(q) ||
        String(s.name || '').trim().toLowerCase().includes(q) ||
        String(s.email || '').trim().toLowerCase().includes(q);
      return matchClass && matchQ;
    });
  }, [students, q, classFilter]);

  const filteredDues = useMemo(() => {
    return dues.filter((d) => {
      const matchClass = classFilter === 'ALL' || d.gradeClass === classFilter;
      if (!q) return matchClass;
      const directMatch =
        String(d.studentName || '').toLowerCase().includes(q) ||
        String(d.studentRoll || '').toLowerCase().includes(q) ||
        String(d.studentId || '').toLowerCase().includes(q) ||
        String(d.invoiceNumber || '').toLowerCase().includes(q);

      const linkedStudentMatch = matchedStudents.some(
        (s) =>
          (s.rollNo && String(s.rollNo).trim().toLowerCase() === String(d.studentRoll || '').trim().toLowerCase()) ||
          (s.name && String(s.name).trim().toLowerCase() === String(d.studentName || '').trim().toLowerCase())
      );

      return matchClass && (directMatch || linkedStudentMatch);
    });
  }, [dues, classFilter, q, matchedStudents]);

  const totalOutstanding = filteredDues.reduce((sum, d) => sum + (d.dueAmount || 0), 0);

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
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Pending & Due Fees</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Search pending student fee balances by Roll Number, Name, or Invoice ID (INR ₹)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchDuesAndStudents}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4" />}
            onClick={exportDefaultersCsv}
          >
            Export Defaulters CSV
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<CreditCard className="w-4 h-4" />}
            onClick={() => navigate('/finance/collect')}
          >
            Open Collection Desk
          </PillButton>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <StatCard
          title="Total Unrecovered Dues"
          value={`₹${totalOutstanding.toLocaleString()}`}
          icon={<IndianRupee className="w-6 h-6" />}
          colorScheme="amber"
          badgeText="INR Receivables"
        />
        <StatCard
          title="Students with Dues"
          value={String(filteredDues.length)}
          icon={<AlertCircle className="w-6 h-6" />}
          colorScheme="indigo"
          badgeText="Pending Ledgers"
        />
        <StatCard
          title="Total Registered Students"
          value={String(students.length)}
          icon={<User className="w-6 h-6" />}
          colorScheme="green"
          badgeText="Searchable by Roll No"
        />
      </div>

      {/* Search Matched Student Details (Whenever user searches by Roll No / Name) */}
      {q && matchedStudents.length > 0 && (
        <ElevatedCard
          hoverable={false}
          title={`Student Lookup Results for "${search}"`}
          subtitle="Verified student identity and corresponding fee balance status"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {matchedStudents.map((stu) => {
              const stuDues = dues.filter(
                (d) =>
                  (stu.rollNo && String(d.studentRoll || '').trim().toLowerCase() === String(stu.rollNo).trim().toLowerCase()) ||
                  (stu.name && String(d.studentName || '').trim().toLowerCase() === String(stu.name).trim().toLowerCase())
              );
              const totalDue = stuDues.reduce((s, d) => s + (d.dueAmount || 0), 0);

              return (
                <div
                  key={stu._id}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col justify-between space-y-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white font-black flex items-center justify-center shrink-0">
                        {(stu.name || 'S').charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-slate-900">{stu.name}</h4>
                        <p className="text-[11px] font-semibold text-slate-500">
                          Roll No: <strong className="text-slate-800">{stu.rollNo || '-'}</strong> • ID: {stu.studentId} • {stu.gradeClass} {stu.section ? `- ${stu.section}` : ''}
                        </p>
                      </div>
                    </div>
                    <Badge variant={totalDue > 0 ? 'amber' : 'green'}>
                      {totalDue > 0 ? `Due: ₹${totalDue.toLocaleString()}` : 'No Due'}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600">
                    <p className="flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>Guardian: {stu.parentName || 'Not specified'}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span>{stu.phone || 'Not provided'}</span>
                    </p>
                    <p className="col-span-2 flex items-center gap-1.5 truncate">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      <span>{stu.email}</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/70">
                    {totalDue > 0 ? (
                      <PillButton
                        variant="green"
                        size="sm"
                        icon={<CreditCard className="w-3.5 h-3.5" />}
                        onClick={() => navigate(`/finance/collect?roll=${stu.rollNo}&amount=${totalDue}`)}
                      >
                        Collect ₹{totalDue.toLocaleString()}
                      </PillButton>
                    ) : (
                      <PillButton
                        variant="outline"
                        size="sm"
                        icon={<Plus className="w-3.5 h-3.5" />}
                        onClick={() => navigate('/finance/student-fees')}
                      >
                        Assign Fee Plan
                      </PillButton>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </ElevatedCard>
      )}

      {/* Pending Dues Roster */}
      <ElevatedCard
        hoverable={false}
        title="Pending Dues Roster"
        subtitle={`Showing ${filteredDues.length} student fee invoices with balance due`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Grades</option>
              {availableGrades.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search by Roll No, Name, or Invoice..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500 w-56"
              />
            </div>
          </div>
        }
      >
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading pending dues ledger...</div>
        ) : filteredDues.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <p className="text-xs font-bold text-slate-800">
              {q
                ? matchedStudents.length > 0
                  ? `No pending dues invoice for "${search}" (student details shown above).`
                  : `No student or pending invoice found matching "${search}".`
                : 'Zero outstanding dues!'}
            </p>
            <p className="text-xs text-slate-400">
              {q ? 'Try checking the Roll Number or assign a fee plan in Student Fee Management.' : 'All institutional student fee invoices are currently settled.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-3">Student Name</th>
                  <th className="py-3 px-3">Roll & Class</th>
                  <th className="py-3 px-3">Total Fee</th>
                  <th className="py-3 px-3">Already Paid</th>
                  <th className="py-3 px-3">Outstanding Due</th>
                  <th className="py-3 px-3">Due Deadline</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDues.map((d) => (
                  <tr key={d._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">{d.studentName}</p>
                      <p className="text-[11px] text-slate-500 font-mono">{d.invoiceNumber}</p>
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      <span className="font-mono font-bold text-slate-800">Roll: {d.studentRoll}</span>
                      <span className="block text-[11px]">{d.gradeClass} ({d.section || 'A'})</span>
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-700">₹{(d.totalAmount || 0).toLocaleString()}</td>
                    <td className="py-3 px-3 text-emerald-700 font-semibold">₹{(d.paidAmount || 0).toLocaleString()}</td>
                    <td className="py-3 px-3 font-black text-amber-700 text-sm">
                      ₹{(d.dueAmount || 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-slate-600 font-medium">{d.dueDate}</td>
                    <td className="py-3 px-3">
                      <Badge variant={d.status === 'OVERDUE' ? 'red' : 'amber'}>
                        {d.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <PillButton
                        variant="green"
                        size="sm"
                        icon={<CreditCard className="w-3.5 h-3.5" />}
                        onClick={() => navigate(`/finance/collect?roll=${d.studentRoll}&amount=${d.dueAmount}`)}
                      >
                        Collect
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
export default PendingFeesPage;
