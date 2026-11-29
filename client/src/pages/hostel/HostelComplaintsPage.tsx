import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  Wrench,
  Search,
  Plus,
  AlertTriangle,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import API from '../../services/api';

export const HostelComplaintsPage: React.FC = () => {
  const [complaints, setComplaints] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [complaintCategoryFilter, setComplaintCategoryFilter] = useState('ALL');
  const [complaintStatusFilter, setComplaintStatusFilter] = useState('ALL');
  const [complaintSearch, setComplaintSearch] = useState('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [submittingComplaint, setSubmittingComplaint] = useState(false);

  const [complaintForm, setComplaintForm] = useState({
    residentName: '',
    roomNo: '',
    category: 'Electrical',
    priority: 'MEDIUM',
    description: '',
    assignedStaff: 'Campus Maintenance Team',
  });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchComplaints = async () => {
    setLoading(true);
    try {
      const res = await API.get('/hostel/complaints');
      setComplaints(res.data?.data || res.data?.complaints || []);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch complaints', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComplaints();
  }, []);

  const handleCreateComplaintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaintForm.residentName.trim() || !complaintForm.roomNo.trim() || !complaintForm.description.trim()) {
      showToast('Resident name, room number, and description are required.', 'error');
      return;
    }
    setSubmittingComplaint(true);
    try {
      const res = await API.post('/hostel/complaints', complaintForm);
      showToast(res.data?.message || 'Complaint registered successfully!');
      setShowComplaintModal(false);
      setComplaintForm({
        residentName: '',
        roomNo: '',
        category: 'Electrical',
        priority: 'MEDIUM',
        description: '',
        assignedStaff: 'Campus Maintenance Team',
      });
      fetchComplaints();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to log complaint.', 'error');
    } finally {
      setSubmittingComplaint(false);
    }
  };

  const handleResolveComplaint = async (id: string) => {
    const note = window.prompt('Enter maintenance resolution notes:', 'Fixed by electrical/plumbing staff and verified in working condition.') || 'Resolved';
    try {
      const res = await API.put(`/hostel/complaints/${id}/status`, {
        status: 'RESOLVED',
        resolutionNote: note,
      });
      showToast(res.data?.message || 'Complaint marked as resolved.');
      fetchComplaints();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update complaint.', 'error');
    }
  };

  const filteredComplaints = complaints.filter((c) => {
    const matchCat = complaintCategoryFilter === 'ALL' || c.category === complaintCategoryFilter;
    const matchStatus = complaintStatusFilter === 'ALL' || c.status === complaintStatusFilter;
    const matchSearch =
      (c.ticketId || '').toLowerCase().includes(complaintSearch.toLowerCase()) ||
      (c.residentName || '').toLowerCase().includes(complaintSearch.toLowerCase()) ||
      (c.roomNo || '').toLowerCase().includes(complaintSearch.toLowerCase());
    return matchCat && matchStatus && matchSearch;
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
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
            <Wrench className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Hostel Complaints & Maintenance</h1>
            <p className="text-xs text-slate-500 font-medium">Track electrical, plumbing, carpentry, and housekeeping issues with technician assignment</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchComplaints}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowComplaintModal(true)}
          >
            Log Complaint
          </PillButton>
        </div>
      </div>

      {/* Complaints Directory */}
      <ElevatedCard
        hoverable={false}
        title="Maintenance Tickets Directory"
        subtitle={`Showing ${filteredComplaints.length} hostel facility complaints`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={complaintCategoryFilter}
              onChange={(e) => setComplaintCategoryFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Categories</option>
              <option value="Electrical">Electrical</option>
              <option value="Plumbing">Plumbing</option>
              <option value="Carpentry">Carpentry</option>
              <option value="Wi-Fi">Wi-Fi / Internet</option>
              <option value="Cleanliness">Cleanliness</option>
            </select>

            <select
              value={complaintStatusFilter}
              onChange={(e) => setComplaintStatusFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="OPEN">Open Tickets</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="RESOLVED">Resolved</option>
            </select>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search tickets..."
                value={complaintSearch}
                onChange={(e) => setComplaintSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        }
      >
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading complaints...</div>
        ) : filteredComplaints.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <p className="text-xs font-bold text-slate-800">Zero maintenance complaints.</p>
            <p className="text-xs text-slate-400">All campus hostel facilities and utilities are fully functional.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-3">Ticket ID</th>
                  <th className="py-3 px-3">Resident & Room</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Priority</th>
                  <th className="py-3 px-3">Description</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Assigned Staff</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredComplaints.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-slate-800">{item.ticketId}</td>
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">{item.residentName}</p>
                      <p className="text-[11px] text-slate-500">{item.roomNo}</p>
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{item.category}</td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          item.priority === 'URGENT'
                            ? 'red'
                            : item.priority === 'HIGH'
                            ? 'amber'
                            : 'blue'
                        }
                      >
                        {item.priority}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-slate-700 max-w-xs">{item.description}</td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          item.status === 'OPEN'
                            ? 'red'
                            : item.status === 'IN_PROGRESS'
                            ? 'amber'
                            : 'green'
                        }
                      >
                        {item.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-slate-600 text-[11px]">{item.assignedStaff || 'Maintenance Team'}</td>
                    <td className="py-3 px-3 text-right">
                      {item.status !== 'RESOLVED' && item.status !== 'CLOSED' ? (
                        <PillButton
                          variant="green"
                          size="sm"
                          onClick={() => handleResolveComplaint(item._id)}
                        >
                          Mark Resolved
                        </PillButton>
                      ) : (
                        <span className="text-[11px] text-emerald-700 font-bold">Resolved ✓</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>

      {/* Log Complaint Modal */}
      {showComplaintModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-800 flex items-center justify-center font-bold">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Log Facility Complaint</h3>
                  <p className="text-xs text-slate-500">Record a resident maintenance issue</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowComplaintModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateComplaintSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Resident Student Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Resident Name"
                    value={complaintForm.residentName}
                    onChange={(e) => setComplaintForm({ ...complaintForm, residentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Room Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Room 204"
                    value={complaintForm.roomNo}
                    onChange={(e) => setComplaintForm({ ...complaintForm, roomNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={complaintForm.category}
                    onChange={(e) => setComplaintForm({ ...complaintForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
                  >
                    <option value="Electrical">Electrical</option>
                    <option value="Plumbing">Plumbing</option>
                    <option value="Carpentry">Carpentry / Furniture</option>
                    <option value="Wi-Fi">Wi-Fi / Internet</option>
                    <option value="Cleanliness">Cleanliness</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Priority</label>
                  <select
                    value={complaintForm.priority}
                    onChange={(e) => setComplaintForm({ ...complaintForm, priority: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent (Safety Risk)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Complaint Description *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Explain the issue (e.g. Geyser switch malfunctioning / Water leakage under basin)..."
                  value={complaintForm.description}
                  onChange={(e) => setComplaintForm({ ...complaintForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Assigned Maintenance Staff</label>
                <input
                  type="text"
                  value={complaintForm.assignedStaff}
                  onChange={(e) => setComplaintForm({ ...complaintForm, assignedStaff: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowComplaintModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submittingComplaint}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {submittingComplaint ? 'Registering...' : 'Register Complaint'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default HostelComplaintsPage;
