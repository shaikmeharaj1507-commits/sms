import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  UserCheck,
  Search,
  Plus,
  Printer,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import API from '../../services/api';

export const HostelVisitorsPage: React.FC = () => {
  const [visitors, setVisitors] = useState<any[]>([]);
  const [residents, setResidents] = useState<any[]>([]);
  const [visitorManagementEnabled, setVisitorManagementEnabled] = useState<boolean | null>(null);
  const [visitorRules, setVisitorRules] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'IN_CAMPUS' | 'CHECKED_OUT'>('ALL');

  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Print modal
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [selectedVisitor, setSelectedVisitor] = useState<any>(null);

  const [form, setForm] = useState({
    visitorName: '',
    visitorPhone: '',
    idProofType: 'Aadhaar Card',
    relationship: 'Father',
    residentName: '',
    residentRoll: '',
    roomNo: '',
    blockName: '',
    purpose: '',
  });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchVisitors = async () => {
    setLoading(true);
    try {
      const res = await API.get('/hostel/visitors');
      setVisitors(res.data?.data || res.data?.visitors || []);
    } catch (err) {
      console.error('Failed to load visitors:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    API.get('/hostel/dashboard').then((response) => {
      const data = response.data || {};
      const enabled = Boolean(data.visitorManagementEnabled);
      setVisitorManagementEnabled(enabled);
      setVisitorRules(data.visitorRules || '');
      if (enabled) {
        fetchVisitors();
        API.get('/hostel/residents').then((res) => setResidents(res.data?.data || res.data?.residents || []));
      }
      else setLoading(false);
    }).catch(() => { setVisitorManagementEnabled(false); setLoading(false); });
  }, []);

  const handleCreateVisitor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.visitorName || !form.visitorPhone || !form.residentRoll) {
      showToast('Visitor Name, Phone, and Resident Visited are required.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await API.post('/hostel/visitors', form);
      showToast(res.data?.message || 'Visitor checked in successfully!');
      setShowModal(false);
      setForm({
        visitorName: '',
        visitorPhone: '',
        idProofType: 'Aadhaar Card',
        relationship: 'Father',
        residentName: '',
        residentRoll: '',
        roomNo: '',
        blockName: '',
        purpose: '',
      });
      fetchVisitors();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to check in visitor.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckOut = async (id: string) => {
    try {
      const res = await API.put(`/hostel/visitors/${id}/checkout`);
      showToast(res.data?.message || 'Visitor marked as checked out.');
      fetchVisitors();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to check out visitor.', 'error');
    }
  };

  const inCampusCount = visitors.filter((v) => v.status === 'IN_CAMPUS').length;

  return (
    <div className="space-y-6">
      {visitorManagementEnabled === false ? <div className="rounded-2xl border border-slate-200 bg-white p-6"><h1 className="text-lg font-black text-slate-900">Visitor management is disabled</h1><p className="mt-1 text-sm text-slate-600">Ask your Institution Administrator to enable the visitor desk.</p></div> : <>
      {visitorRules && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4"><h2 className="text-xs font-black text-amber-900">Institution visitor rules</h2><p className="mt-1 whitespace-pre-line text-xs leading-5 text-amber-900">{visitorRules}</p></div>}
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Hostel Visitor & Guest Management</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Gate pass logs, identity verification, parent visitation badges, and campus entry security
          </p>
        </div>

        <div className="flex items-center gap-2">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchVisitors}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowModal(true)}
          >
            Check-In New Visitor
          </PillButton>
        </div>
      </div>

      {/* Notification Toast */}
      {notification && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between shadow-xs ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{notification.text}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Registry Card */}
      <ElevatedCard
        hoverable={false}
        title="Visitor Gate Registry"
        subtitle="Live verified logs of external visitors currently inside campus or previously checked out"
        action={
          <div className="flex flex-wrap items-center gap-3">
            {/* Status Filter */}
            <div className="flex items-center rounded-xl bg-slate-100 p-0.5 text-xs font-bold">
              {(['ALL', 'IN_CAMPUS', 'CHECKED_OUT'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-lg transition-all ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {st === 'ALL' ? 'All Visitors' : st === 'IN_CAMPUS' ? `In Campus (${inCampusCount})` : 'Checked Out'}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search visitors..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        }
      >
        {visitors.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <UserCheck className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-800">No visitor records logged.</p>
            <p className="text-xs text-slate-400">Click &quot;Check-In New Visitor&quot; to issue a gate security pass.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-3">Pass No</th>
                  <th className="py-3 px-3">Visitor Name & Phone</th>
                  <th className="py-3 px-3">Relationship</th>
                  <th className="py-3 px-3">Resident Visited</th>
                  <th className="py-3 px-3">Entry Time</th>
                  <th className="py-3 px-3">Exit Time</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visitors
                  .filter((v) => {
                    const matchStatus = statusFilter === 'ALL' || v.status === statusFilter;
                    const matchSearch =
                      (v.visitorName || '').toLowerCase().includes(search.toLowerCase()) ||
                      (v.residentName || '').toLowerCase().includes(search.toLowerCase()) ||
                      (v.visitorPass || '').toLowerCase().includes(search.toLowerCase());
                    return matchStatus && matchSearch;
                  })
                  .map((item) => (
                    <tr key={item._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-slate-800">{item.visitorPass}</td>
                      <td className="py-3 px-3">
                        <p className="font-bold text-slate-900">{item.visitorName}</p>
                        <a href={`tel:${item.visitorPhone}`} className="text-[11px] text-emerald-600">
                          {item.visitorPhone}
                        </a>
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-700">{item.relationship}</td>
                      <td className="py-3 px-3">
                        <span className="font-bold text-slate-900">{item.residentName}</span>
                        <span className="text-[10px] text-slate-500 block">{item.roomNo}</span>
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        {item.checkInDate} <span className="text-[10px] text-slate-400 block">{item.checkInTime}</span>
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {item.checkOutTime ? (
                          <span>{item.checkOutTime}</span>
                        ) : (
                          <span className="text-[10px] text-emerald-700 font-bold">Inside Campus</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <Badge variant={item.status === 'IN_CAMPUS' ? 'green' : 'neutral'}>
                          {item.status === 'IN_CAMPUS' ? 'In Campus' : 'Checked Out'}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {item.status === 'IN_CAMPUS' && (
                            <button
                              type="button"
                              onClick={() => handleCheckOut(item._id)}
                              className="px-2.5 py-1 rounded-xl bg-slate-900 text-white font-bold text-[10px] hover:bg-slate-800"
                            >
                              Check Out
                            </button>
                          )}
                          <PillButton
                            variant="outline"
                            size="sm"
                            icon={<Printer className="w-3.5 h-3.5" />}
                            onClick={() => {
                              setSelectedVisitor(item);
                              setShowPrintModal(true);
                            }}
                          >
                            Badge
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

      {/* Check-in Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-800 flex items-center justify-center font-bold">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Check-In Guest / Visitor</h3>
                  <p className="text-xs text-slate-500">Record gate security pass for external visitors</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateVisitor} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Visitor Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Visitor Name"
                    value={form.visitorName}
                    onChange={(e) => setForm({ ...form, visitorName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mobile Phone *</label>
                  <input
                    type="text"
                    required
                    placeholder="+91 98765 00000"
                    value={form.visitorPhone}
                    onChange={(e) => setForm({ ...form, visitorPhone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ID Proof Type</label>
                  <select
                    value={form.idProofType}
                    onChange={(e) => setForm({ ...form, idProofType: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Aadhaar Card">Aadhaar Card</option>
                    <option value="Voter ID">Voter ID</option>
                    <option value="Driving License">Driving License</option>
                    <option value="Passport">Passport</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Relationship</label>
                  <select
                    value={form.relationship}
                    onChange={(e) => setForm({ ...form, relationship: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Father">Father</option>
                    <option value="Mother">Mother</option>
                    <option value="Brother">Brother</option>
                    <option value="Sister">Sister</option>
                    <option value="Local Guardian">Local Guardian</option>
                    <option value="Relative">Relative</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Resident Student Visited *</label>
                  <select required value={form.residentRoll} onChange={(e) => {
                    const resident = residents.find((item) => String(item.studentRoll) === e.target.value);
                    setForm({ ...form, residentRoll: e.target.value, residentName: resident?.studentName || '', roomNo: resident?.roomNo || '', blockName: resident?.blockName || '' });
                  }} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                    <option value="">Select hostel resident</option>{residents.map((resident) => <option key={resident._id} value={resident.studentRoll}>{resident.studentName} · {resident.studentRoll} · {resident.blockName}/{resident.roomNo}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Room & Block</label>
                  <input
                    type="text"
                    placeholder="Room 204"
                    readOnly
                    value={form.roomNo}
                    onChange={(e) => setForm({ ...form, roomNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Purpose of Visit</label>
                <input
                  type="text"
                  placeholder="Meeting ward / Delivering clothes & medicines"
                  value={form.purpose}
                  onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submitting}
                  icon={<UserCheck className="w-4 h-4" />}
                >
                  {submitting ? 'Checking In...' : 'Confirm Check-in'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Badge Modal */}
      {showPrintModal && selectedVisitor && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-purple-600" />
                <h3 className="text-base font-black text-slate-900">Campus Visitor Security Pass</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 space-y-4 text-xs font-mono">
              <div className="text-center border-b border-dashed border-slate-300 pb-3 space-y-1">
                <h2 className="text-sm font-black text-slate-900 tracking-tight font-sans">
                  CAMPUS VISITOR IDENTIFICATION
                </h2>
                <div className="inline-block mt-1 font-bold px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px]">
                  PASS: {selectedVisitor.visitorPass}
                </div>
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Visitor:</span>
                  <span className="font-bold text-slate-900">{selectedVisitor.visitorName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Phone:</span>
                  <span className="text-slate-800">{selectedVisitor.visitorPhone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">ID Proof:</span>
                  <span className="font-semibold text-slate-800">{selectedVisitor.idProofType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Relation:</span>
                  <span className="text-slate-800">{selectedVisitor.relationship}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Resident Visited:</span>
                  <span className="font-bold text-slate-900">{selectedVisitor.residentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Room:</span>
                  <span className="text-slate-800">{selectedVisitor.roomNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Check-in:</span>
                  <span className="font-bold text-slate-900">
                    {selectedVisitor.checkInDate} ({selectedVisitor.checkInTime})
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-dashed border-slate-300 text-center text-[10px] text-slate-400 font-sans">
                Please wear badge prominently while inside residential premises.
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <PillButton type="button" variant="outline" size="sm" onClick={() => setShowPrintModal(false)}>
                Close
              </PillButton>
              <PillButton
                type="button"
                variant="green"
                size="sm"
                icon={<Printer className="w-4 h-4" />}
                onClick={() => window.print()}
              >
                Print Visitor Pass
              </PillButton>
            </div>
          </div>
        </div>
      )}
      </>}
    </div>
  );
};
