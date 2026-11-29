import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  AlertCircle,
  Search,
  Bell,
  CreditCard,
  RefreshCw,
  FileDown,
  CheckCircle2,
  Send
} from 'lucide-react';
import API from '../../services/api';

export const PendingFeesPage: React.FC = () => {
  const navigate = useNavigate();
  const [dues, setDues] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [classFilter, setClassFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [sendingReminder, setSendingReminder] = useState<string | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchDues = async () => {
    setLoading(true);
    try {
      const res = await API.get('/finance/dues');
      setDues(res.data?.data || []);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch pending dues', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDues();
  }, []);

  const handleSendReminder = async (item: any) => {
    setSendingReminder(item._id);
    try {
      const res = await API.post('/finance/dues/remind', {
        studentName: item.studentName,
        studentRoll: item.studentRoll,
        dueAmount: item.dueAmount,
        dueDate: item.dueDate,
      });
      showToast(res.data?.message || `Reminder sent to ${item.studentName}!`);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to send reminder.', 'error');
    } finally {
      setSendingReminder(null);
    }
  };

  const handleSendAllReminders = async () => {
    if (!window.confirm(`Broadcast fee payment reminders to all ${filteredDues.length} pending students/parents?`)) return;
    try {
      await API.post('/finance/notifications', {
        title: 'Institutional Reminder: Outstanding Fee Due Clearance',
        message: 'Dear Parents, please ensure all pending fee dues are settled promptly at the counter or via student online portal.',
        type: 'FEE_REMINDER',
        targetAudience: 'FEE_DEFAULTERS',
        priority: 'HIGH',
      });
      showToast('Fee due broadcast successfully dispatched to all defaulters!');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to dispatch mass reminder.', 'error');
    }
  };

  const exportDefaultersCsv = () => {
    const headers = ['Student Name', 'Roll Number', 'Class', 'Plan Name', 'Total Fee ($)', 'Paid ($)', 'Balance Due ($)', 'Due Date', 'Status'];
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

  const filteredDues = dues.filter((d) => {
    const matchClass = classFilter === 'ALL' || d.gradeClass === classFilter;
    const matchSearch =
      (d.studentName || '').toLowerCase().includes(search.toLowerCase()) ||
      (d.studentRoll || '').toLowerCase().includes(search.toLowerCase()) ||
      (d.invoiceNumber || '').toLowerCase().includes(search.toLowerCase());
    return matchClass && matchSearch;
  });

  const totalOutstanding = filteredDues.reduce((sum, d) => sum + (d.dueAmount || 0), 0);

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
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Pending & Due Fees Management</h1>
            <p className="text-xs text-slate-500 font-medium">Defaulters tracking, overdue timeline calculation, late fines, and parent reminders</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchDues}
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
            icon={<Send className="w-4 h-4" />}
            onClick={handleSendAllReminders}
          >
            Broadcast Notice to All
          </PillButton>
        </div>
      </div>

      {/* Total Dues Overview Pill */}
      <div className="p-5 rounded-3xl bg-amber-500 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg shadow-amber-500/20">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-amber-100">Total Unrecovered Dues</span>
          <h2 className="text-2xl font-black tracking-tight">${totalOutstanding.toLocaleString()}</h2>
          <p className="text-xs text-amber-100 mt-0.5">
            Accumulated across {filteredDues.length} students with overdue or pending fee invoices
          </p>
        </div>
        <PillButton
          variant="outline"
          size="sm"
          className="bg-white/20 hover:bg-white/30 text-white border-white/30"
          onClick={() => navigate('/finance/collect')}
        >
          Open Collection Desk
        </PillButton>
      </div>

      {/* Dues Roster */}
      <ElevatedCard
        hoverable={false}
        title="Pending Dues Roster"
        subtitle={`Showing ${filteredDues.length} overdue student fee balances`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-amber-500"
            >
              <option value="ALL">All Grades</option>
              <option value="Grade 10">Grade 10</option>
              <option value="Grade 11">Grade 11</option>
              <option value="Grade 12">Grade 12</option>
            </select>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search student, roll #..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-amber-500"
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
            <p className="text-xs font-bold text-slate-800">Zero outstanding dues!</p>
            <p className="text-xs text-slate-400">All institutional student accounts are currently paid in full.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-3">Student Name</th>
                  <th className="py-3 px-3">Roll & Class</th>
                  <th className="py-3 px-3">Total Plan</th>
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
                    <td className="py-3 px-3 font-semibold text-slate-700">${(d.totalAmount || 0).toLocaleString()}</td>
                    <td className="py-3 px-3 text-emerald-700 font-semibold">${(d.paidAmount || 0).toLocaleString()}</td>
                    <td className="py-3 px-3 font-black text-amber-700 text-sm">
                      ${(d.dueAmount || 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-slate-600 font-medium">{d.dueDate}</td>
                    <td className="py-3 px-3">
                      <Badge variant={d.status === 'OVERDUE' ? 'red' : 'amber'}>
                        {d.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <PillButton
                          variant="outline"
                          size="sm"
                          disabled={sendingReminder === d._id}
                          icon={<Bell className="w-3.5 h-3.5" />}
                          onClick={() => handleSendReminder(d)}
                        >
                          {sendingReminder === d._id ? 'Sending...' : 'Remind'}
                        </PillButton>
                        <PillButton
                          variant="green"
                          size="sm"
                          icon={<CreditCard className="w-3.5 h-3.5" />}
                          onClick={() => navigate(`/finance/collect?roll=${d.studentRoll}&amount=${d.dueAmount}`)}
                        >
                          Collect
                        </PillButton>
                      </div>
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
