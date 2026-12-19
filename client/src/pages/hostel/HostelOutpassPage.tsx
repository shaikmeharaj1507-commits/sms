import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  CalendarCheck,
  Search,
  Plus,
  Printer,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import API from '../../services/api';
import { fetchStudentDirectory, lookupStudentByRoll, type LookupStudent } from '../../utils/studentLookup';

export const HostelOutpassPage: React.FC = () => {
  const [outpasses, setOutpasses] = useState<any[]>([]);
  const [residents, setResidents] = useState<any[]>([]);
  const [students, setStudents] = useState<LookupStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [outpassFilter, setOutpassFilter] = useState<'ALL' | 'APPROVED' | 'PENDING' | 'RETURNED' | 'OVERSTAYED'>('ALL');
  const [outpassSearch, setOutpassSearch] = useState('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showOutpassModal, setShowOutpassModal] = useState(false);
  const [submittingOutpass, setSubmittingOutpass] = useState(false);
  const [showPrintPassModal, setShowPrintPassModal] = useState(false);
  const [selectedPass, setSelectedPass] = useState<any>(null);

  const [outpassForm, setOutpassForm] = useState({
    studentName: '',
    studentRoll: '',
    roomNo: '',
    blockName: '',
    outpassType: 'DAY_OUT',
    departureDate: new Date().toISOString().split('T')[0],
    departureTime: '04:00 PM',
    expectedReturnDate: new Date().toISOString().split('T')[0],
    expectedReturnTime: '08:30 PM',
    reason: '',
    guardianContact: '',
  });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchOutpasses = async () => {
    setLoading(true);
    try {
      const res = await API.get('/hostel/outpasses');
      setOutpasses(res.data?.data || res.data?.outpasses || []);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch outpasses', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOutpasses();
    API.get('/hostel/residents').then((res) => setResidents(res.data?.residents || res.data?.data || [])).catch(() => {});
    void fetchStudentDirectory().then(setStudents);
  }, []);

  const handleOutpassRollChange = async (val: string) => {
    setOutpassForm((prev) => ({ ...prev, studentRoll: val }));
    const clean = val.trim().toLowerCase();
    const resMatch = residents.find((r) => String(r.studentRoll || '').trim().toLowerCase() === clean);
    if (resMatch) {
      setOutpassForm((prev) => ({
        ...prev,
        studentRoll: val,
        studentName: resMatch.studentName || prev.studentName,
        roomNo: [resMatch.blockName, resMatch.roomNo].filter(Boolean).join(' / ') || prev.roomNo,
        blockName: resMatch.blockName || prev.blockName,
        guardianContact: resMatch.guardianPhone || resMatch.studentPhone || prev.guardianContact,
      }));
      return;
    }
    const matched = await lookupStudentByRoll(val, students);
    if (matched) {
      setOutpassForm((prev) => ({
        ...prev,
        studentRoll: val,
        studentName: matched.name || prev.studentName,
        roomNo: [matched.hostelBlock, matched.hostelRoom].filter(Boolean).join(' / ') || prev.roomNo,
        blockName: matched.hostelBlock || prev.blockName,
        guardianContact: matched.phone || prev.guardianContact,
      }));
    }
  };

  const handleCreateOutpassSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outpassForm.studentName.trim() || !outpassForm.reason.trim()) {
      showToast('Student name and reason are required.', 'error');
      return;
    }
    setSubmittingOutpass(true);
    try {
      const res = await API.post('/hostel/outpasses', outpassForm);
      showToast(res.data?.message || 'Gate pass issued successfully!');
      setShowOutpassModal(false);
      setOutpassForm({
        studentName: '',
        studentRoll: '',
        roomNo: '',
        blockName: '',
        outpassType: 'DAY_OUT',
        departureDate: new Date().toISOString().split('T')[0],
        departureTime: '04:00 PM',
        expectedReturnDate: new Date().toISOString().split('T')[0],
        expectedReturnTime: '08:30 PM',
        reason: '',
        guardianContact: '',
      });
      fetchOutpasses();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to issue outpass.', 'error');
    } finally {
      setSubmittingOutpass(false);
    }
  };

  const handleUpdateOutpassStatus = async (passId: string, status: string) => {
    try {
      const res = await API.put(`/hostel/outpasses/${passId}/status`, { status });
      showToast(res.data?.message || `Pass status marked as ${status}`);
      fetchOutpasses();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update pass.', 'error');
    }
  };

  const handlePrintPass = (pass: any) => {
    setSelectedPass(pass);
    setShowPrintPassModal(true);
  };

  const filteredOutpasses = outpasses.filter((o) => {
    const matchStatus = outpassFilter === 'ALL' || o.status === outpassFilter;
    const matchSearch =
      (o.studentName || '').toLowerCase().includes(outpassSearch.toLowerCase()) ||
      (o.studentRoll || '').toLowerCase().includes(outpassSearch.toLowerCase()) ||
      (o.passNumber || '').toLowerCase().includes(outpassSearch.toLowerCase());
    return matchStatus && matchSearch;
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
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <CalendarCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Gate Pass & Leave Outpass Registry</h1>
            <p className="text-xs text-slate-500 font-medium">Manage day outs, night outs, weekend home visits, and campus security clearance</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchOutpasses}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowOutpassModal(true)}
          >
            Issue Gate Pass
          </PillButton>
        </div>
      </div>

      {/* Outpass Directory */}
      <ElevatedCard
        hoverable={false}
        title="Active Gate Passes"
        subtitle={`Showing ${filteredOutpasses.length} outpass clearance logs`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-xl bg-slate-100 p-0.5 text-xs font-bold">
              {(['ALL', 'APPROVED', 'PENDING', 'RETURNED', 'OVERSTAYED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOutpassFilter(st)}
                  className={`px-3 py-1 rounded-lg transition-all ${
                    outpassFilter === st
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {st === 'ALL' ? 'All Outpasses' : st}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search outpasses..."
                value={outpassSearch}
                onChange={(e) => setOutpassSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        }
      >
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading outpasses...</div>
        ) : filteredOutpasses.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <CalendarCheck className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-800">Zero active outpass records.</p>
            <p className="text-xs text-slate-400">Click &quot;Issue Gate Pass&quot; to authorize an outpass request.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-3">Pass ID</th>
                  <th className="py-3 px-3">Resident Student</th>
                  <th className="py-3 px-3">Outpass Type</th>
                  <th className="py-3 px-3">Departure</th>
                  <th className="py-3 px-3">Expected In</th>
                  <th className="py-3 px-3">Purpose</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOutpasses.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-slate-800">{item.passNumber}</td>
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">{item.studentName}</p>
                      <p className="text-[11px] text-slate-500">
                        Roll: {item.studentRoll} • {item.roomNo}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-full text-[10px]">
                        {item.outpassType}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      {item.departureDate} <span className="text-[10px] text-slate-400 block">{item.departureTime}</span>
                    </td>
                    <td className="py-3 px-3 font-bold text-slate-900">
                      {item.expectedReturnDate}{' '}
                      <span className="text-[10px] text-amber-700 block">{item.expectedReturnTime}</span>
                    </td>
                    <td className="py-3 px-3 text-slate-600 max-w-xs truncate">{item.reason}</td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          item.status === 'APPROVED'
                            ? 'amber'
                            : item.status === 'RETURNED'
                            ? 'green'
                            : item.status === 'REJECTED'
                            ? 'red'
                            : 'blue'
                        }
                      >
                        {item.status === 'APPROVED' ? 'Out (Approved)' : item.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {item.status === 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateOutpassStatus(item._id, 'RETURNED')}
                            className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white font-bold text-[10px] hover:bg-emerald-700"
                          >
                            Mark In
                          </button>
                        )}
                        <PillButton
                          variant="outline"
                          size="sm"
                          icon={<Printer className="w-3.5 h-3.5" />}
                          onClick={() => handlePrintPass(item)}
                        >
                          Print Pass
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

      {/* Issue Outpass Modal */}
      {showOutpassModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                  <CalendarCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Issue Student Gate Pass</h3>
                  <p className="text-xs text-slate-500">Authorize day out, weekend leave, or emergency exit</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowOutpassModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOutpassSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Roll Number</label>
                  <input
                    type="text"
                    placeholder="Enter roll number (auto-fills student)"
                    value={outpassForm.studentRoll}
                    onChange={(e) => void handleOutpassRollChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Resident student"
                    value={outpassForm.studentName}
                    onChange={(e) => setOutpassForm({ ...outpassForm, studentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Outpass Type</label>
                  <select
                    value={outpassForm.outpassType}
                    onChange={(e) => setOutpassForm({ ...outpassForm, outpassType: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="DAY_OUT">Day Outpass</option>
                    <option value="NIGHT_OUT">Night Outpass</option>
                    <option value="HOME_VISIT">Weekend Home Visit</option>
                    <option value="EMERGENCY_LEAVE">Emergency Leave</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Room & Block</label>
                  <input
                    type="text"
                    value={outpassForm.roomNo}
                    onChange={(e) => setOutpassForm({ ...outpassForm, roomNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Departure Date & Time</label>
                  <input
                    type="date"
                    required
                    value={outpassForm.departureDate}
                    onChange={(e) => setOutpassForm({ ...outpassForm, departureDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white mb-1"
                  />
                  <input
                    type="text"
                    value={outpassForm.departureTime}
                    onChange={(e) => setOutpassForm({ ...outpassForm, departureTime: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-[11px]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Expected Return Date & Time</label>
                  <input
                    type="date"
                    required
                    value={outpassForm.expectedReturnDate}
                    onChange={(e) => setOutpassForm({ ...outpassForm, expectedReturnDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white mb-1"
                  />
                  <input
                    type="text"
                    value={outpassForm.expectedReturnTime}
                    onChange={(e) => setOutpassForm({ ...outpassForm, expectedReturnTime: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-[11px]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Reason / Destination *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Visiting home for festival / Medical appointment"
                  value={outpassForm.reason}
                  onChange={(e) => setOutpassForm({ ...outpassForm, reason: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Parent / Guardian Contact</label>
                <input
                  type="text"
                  value={outpassForm.guardianContact}
                  onChange={(e) => setOutpassForm({ ...outpassForm, guardianContact: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowOutpassModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submittingOutpass}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {submittingOutpass ? 'Issuing...' : 'Issue Gate Pass'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Pass Modal */}
      {showPrintPassModal && selectedPass && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-black text-slate-900">Official Student Gate Pass</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPrintPassModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 space-y-4 text-xs font-mono">
              <div className="text-center border-b border-dashed border-slate-300 pb-3 space-y-1">
                <h2 className="text-sm font-black text-slate-900 tracking-tight font-sans">
                  CAMPUS HOSTEL & RESIDENCY
                </h2>
                <p className="text-[10px] text-slate-500 font-sans">Official Security Gate Exit Clearance</p>
                <div className="inline-block mt-1 font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
                  PASS #: {selectedPass.passNumber}
                </div>
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Student Name:</span>
                  <span className="font-bold text-slate-900">{selectedPass.studentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Roll Number:</span>
                  <span className="font-bold text-slate-800">{selectedPass.studentRoll}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Hostel & Room:</span>
                  <span className="font-semibold text-slate-800">
                    {selectedPass.blockName} - {selectedPass.roomNo}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Outpass Type:</span>
                  <span className="font-bold text-slate-900">{selectedPass.outpassType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Authorized Out:</span>
                  <span className="font-bold text-slate-900">
                    {selectedPass.departureDate} ({selectedPass.departureTime})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Return Deadline:</span>
                  <span className="font-black text-amber-700">
                    {selectedPass.expectedReturnDate} ({selectedPass.expectedReturnTime})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Guardian Phone:</span>
                  <span className="text-slate-700">{selectedPass.guardianContact}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Purpose:</span>
                  <span className="text-slate-700 truncate max-w-[180px]">{selectedPass.reason}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-dashed border-slate-300 flex justify-between items-end text-[10px] text-slate-400 font-sans">
                <span>Warden Seal: VERIFIED ✓</span>
                <span>Gate Officer Signature</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <PillButton type="button" variant="outline" size="sm" onClick={() => setShowPrintPassModal(false)}>
                Close
              </PillButton>
              <PillButton
                type="button"
                variant="green"
                size="sm"
                icon={<Printer className="w-4 h-4" />}
                onClick={() => window.print()}
              >
                Print Gate Pass
              </PillButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default HostelOutpassPage;
