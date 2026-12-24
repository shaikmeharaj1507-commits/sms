import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  Users,
  Search,
  Plus,
  CreditCard,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  FileText
} from 'lucide-react';
import API from '../../services/api';
import { fetchStudentDirectory, lookupStudentByRoll, type LookupStudent } from '../../utils/studentLookup';

export const StudentFeeManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [students, setStudents] = useState<LookupStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [submittingAssign, setSubmittingAssign] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [showBreakdownModal, setShowBreakdownModal] = useState(false);

  const [assignForm, setAssignForm] = useState({
    studentName: '',
    studentRoll: '',
    gradeClass: '',
    section: '',
    feeStructureName: '',
    totalAmount: 0,
    discountAmount: 0,
    dueDate: '',
  });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      const [feeRes, clsRes] = await Promise.allSettled([
        API.get('/finance/student-fees'),
        API.get('/academics/classes'),
      ]);
      if (feeRes.status === 'fulfilled') {
        setInvoices(feeRes.value.data?.data || []);
      } else {
        showToast('Failed to fetch student fees', 'error');
      }
      if (clsRes.status === 'fulfilled') {
        const list = clsRes.value.data?.classes || clsRes.value.data?.data || [];
        setClasses(
          Array.from(
            new Set(list.map((c: any) => String(c.name || c.gradeClass || '').trim()).filter(Boolean))
          )
        );
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch student fees', 'error');
    } finally {
      setLoading(false);
    }
  };

  const gradeOptions = Array.from(
    new Set([...classes, ...invoices.map((inv) => inv.gradeClass)].filter(Boolean))
  );

  useEffect(() => {
    fetchInvoices();
    void fetchStudentDirectory().then(setStudents);
  }, []);

  const handleAssignRollChange = async (val: string) => {
    setAssignForm((prev) => ({ ...prev, studentRoll: val }));
    const matched = await lookupStudentByRoll(val, students);
    if (matched) {
      setAssignForm((prev) => ({
        ...prev,
        studentRoll: val,
        studentName: matched.name || prev.studentName,
        gradeClass: matched.gradeClass || prev.gradeClass,
        section: matched.section || prev.section,
      }));
    }
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignForm.studentName.trim() || !assignForm.studentRoll.trim()) {
      showToast('Student name and roll number are required.', 'error');
      return;
    }
    setSubmittingAssign(true);
    try {
      const res = await API.post('/finance/student-fees/assign', assignForm);
      showToast(res.data?.message || 'Fee plan assigned successfully!');
      setShowAssignModal(false);
      setAssignForm({
        studentName: '',
        studentRoll: '',
        gradeClass: '',
        section: '',
        feeStructureName: '',
        totalAmount: 0,
        discountAmount: 0,
        dueDate: '',
      });
      fetchInvoices();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to assign fee plan.', 'error');
    } finally {
      setSubmittingAssign(false);
    }
  };

  const filteredInvoices = invoices.filter((inv) => {
    const matchClass = classFilter === 'ALL' || inv.gradeClass === classFilter;
    const matchStatus = statusFilter === 'ALL' || inv.status === statusFilter;
    const matchSearch =
      (inv.studentName || '').toLowerCase().includes(search.toLowerCase()) ||
      (inv.studentRoll || '').toLowerCase().includes(search.toLowerCase()) ||
      (inv.invoiceNumber || '').toLowerCase().includes(search.toLowerCase());
    return matchClass && matchStatus && matchSearch;
  });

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
          <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] text-[#078653] flex items-center justify-center font-bold">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Student Fee Management</h1>
            <p className="text-xs text-slate-500 font-medium">Individual student fee accounts, assigned fee schedules, and ledger balances</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchInvoices}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowAssignModal(true)}
          >
            Assign Fee Plan
          </PillButton>
        </div>
      </div>

      {/* Directory Card */}
      <ElevatedCard
        hoverable={false}
        title="Student Fee Accounts Roster"
        subtitle={`Showing ${filteredInvoices.length} student fee ledgers`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Grades</option>
              {gradeOptions.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="PAID">Paid in Full</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="UNPAID">Unpaid</option>
              <option value="OVERDUE">Overdue</option>
            </select>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search student, roll #, invoice..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        }
      >
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading student fee records...</div>
        ) : filteredInvoices.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <Users className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-800">No student fee records found.</p>
            <p className="text-xs text-slate-400">Click &quot;Assign Fee Plan&quot; to register a student invoice.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-3">Invoice #</th>
                  <th className="py-3 px-3">Student Name</th>
                  <th className="py-3 px-3">Class / Roll</th>
                  <th className="py-3 px-3">Total Fee</th>
                  <th className="py-3 px-3">Discount</th>
                  <th className="py-3 px-3">Paid Amount</th>
                  <th className="py-3 px-3">Due Balance</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-slate-800">{inv.invoiceNumber}</td>
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">{inv.studentName}</p>
                      <p className="text-[11px] text-slate-500 truncate max-w-[180px]">{inv.feeStructureName}</p>
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-semibold text-slate-800">{inv.gradeClass} ({inv.section || 'A'})</span>
                      <span className="block text-[11px] font-mono text-slate-400">Roll: {inv.studentRoll}</span>
                    </td>
                    <td className="py-3 px-3 font-bold text-slate-900">₹{(inv.totalAmount || 0).toLocaleString()}</td>
                    <td className="py-3 px-3 text-emerald-700 font-semibold">
                      {inv.discountAmount > 0 ? `-₹${inv.discountAmount.toLocaleString()}` : '₹0'}
                    </td>
                    <td className="py-3 px-3 font-bold text-emerald-800">₹{(inv.paidAmount || 0).toLocaleString()}</td>
                    <td className="py-3 px-3">
                      <span className={`font-bold ${inv.dueAmount > 0 ? 'text-amber-700' : 'text-slate-400'}`}>
                        ₹{(inv.dueAmount || 0).toLocaleString()}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          inv.status === 'PAID'
                            ? 'green'
                            : inv.status === 'PARTIALLY_PAID'
                            ? 'amber'
                            : inv.status === 'OVERDUE'
                            ? 'red'
                            : 'blue'
                        }
                      >
                        {inv.status === 'PARTIALLY_PAID' ? 'Partial' : inv.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <PillButton
                          variant="outline"
                          size="sm"
                          icon={<FileText className="w-3.5 h-3.5" />}
                          onClick={() => {
                            setSelectedInvoice(inv);
                            setShowBreakdownModal(true);
                          }}
                        >
                          Breakdown
                        </PillButton>
                        {inv.dueAmount > 0 && (
                          <PillButton
                            variant="green"
                            size="sm"
                            icon={<CreditCard className="w-3.5 h-3.5" />}
                            onClick={() => navigate(`/finance/collect?roll=${inv.studentRoll}&amount=${inv.dueAmount}`)}
                          >
                            Collect
                          </PillButton>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>

      {/* Assign Fee Plan Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#D1FAE5] text-[#292D32] flex items-center justify-center font-bold">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Assign Fee Plan to Student</h3>
                  <p className="text-xs text-slate-500">Create academic billing account for student</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAssignModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Roll Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter roll number (auto-fills details)"
                    value={assignForm.studentRoll}
                    onChange={(e) => void handleAssignRollChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter student name"
                    value={assignForm.studentName}
                    onChange={(e) => setAssignForm({ ...assignForm, studentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Class / Grade *</label>
                  <input
                    type="text"
                    required
                    list="fee-grade-options"
                    placeholder="Enter or select class"
                    value={assignForm.gradeClass}
                    onChange={(e) => setAssignForm({ ...assignForm, gradeClass: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
                  />
                  <datalist id="fee-grade-options">
                    {gradeOptions.map((g) => (
                      <option key={g} value={g} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Section</label>
                  <input
                    type="text"
                    value={assignForm.section}
                    onChange={(e) => setAssignForm({ ...assignForm, section: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Fee Structure Plan</label>
                <input
                  type="text"
                  value={assignForm.feeStructureName}
                  onChange={(e) => setAssignForm({ ...assignForm, feeStructureName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Total Fee Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={assignForm.totalAmount}
                    onChange={(e) => setAssignForm({ ...assignForm, totalAmount: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Discount / Concession (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={assignForm.discountAmount}
                    onChange={(e) => setAssignForm({ ...assignForm, discountAmount: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Due Date</label>
                <input
                  type="date"
                  value={assignForm.dueDate}
                  onChange={(e) => setAssignForm({ ...assignForm, dueDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowAssignModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submittingAssign}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {submittingAssign ? 'Assigning...' : 'Assign Plan'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Breakdown Modal */}
      {showBreakdownModal && selectedInvoice && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">Fee Head Breakdown</h3>
                <p className="text-xs text-slate-500 font-mono">Invoice #{selectedInvoice.invoiceNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowBreakdownModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100 font-bold text-slate-700">
                <span>Fee Component</span>
                <span>Amount (₹)</span>
              </div>
              {selectedInvoice.breakdown && selectedInvoice.breakdown.length > 0 ? (
                selectedInvoice.breakdown.map((b: any, idx: number) => (
                  <div key={idx} className="flex justify-between py-1 text-slate-600">
                    <span>{b.head}</span>
                    <span className="font-mono font-bold">₹{Number(b.amount).toLocaleString()}</span>
                  </div>
                ))
              ) : (
                <div className="flex justify-between py-1 text-slate-600">
                  <span>Tuition & Campus Composite</span>
                  <span className="font-mono font-bold">₹{Number(selectedInvoice.totalAmount).toLocaleString()}</span>
                </div>
              )}
              <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-slate-900 text-sm">
                <span>Gross Total</span>
                <span>₹{(selectedInvoice.totalAmount || 0).toLocaleString()}</span>
              </div>
              {selectedInvoice.discountAmount > 0 && (
                <div className="flex justify-between font-bold text-emerald-700">
                  <span>Scholarship Benefit</span>
                  <span>-₹{(selectedInvoice.discountAmount || 0).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-emerald-800">
                <span>Paid So Far</span>
                <span>₹{(selectedInvoice.paidAmount || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between font-black text-amber-700 text-sm">
                <span>Net Balance Due</span>
                <span>₹{(selectedInvoice.dueAmount || 0).toLocaleString()}</span>
              </div>
            </div>

            <div className="flex items-center justify-end pt-3 border-t border-slate-100">
              <PillButton type="button" variant="outline" size="sm" onClick={() => setShowBreakdownModal(false)}>
                Close
              </PillButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default StudentFeeManagementPage;
