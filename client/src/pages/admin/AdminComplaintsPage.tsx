import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Search,
  Plus,
  X,
  FileSpreadsheet,
  MessageSquare
} from 'lucide-react';
import API from '../../services/api';

const COMPLAINT_CATEGORIES = ['Transport', 'Hostel', 'Infrastructure', 'Academic', 'Fee', 'General'];

export const AdminComplaintsPage: React.FC = () => {
  const [complaints, setComplaints] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newComplaint, setNewComplaint] = useState({
    complainantName: '',
    complainantRole: 'STUDENT',
    complainantEmail: '',
    category: 'General',
    subject: '',
    description: '',
    priority: 'MEDIUM',
    assignedTo: 'Campus Administration',
  });

  const [resolvingTicket, setResolvingTicket] = useState<any | null>(null);
  const [resolveForm, setResolveForm] = useState({
    status: 'RESOLVED',
    resolutionNote: '',
    assignedTo: '',
  });

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const fetchComplaints = async () => {
    setLoading(true);
    try {
      const res = await API.get('/admin/complaints', {
        params: {
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
          search: searchTerm || undefined,
        },
      });
      setComplaints(res.data?.data || []);
    } catch (err) {
      console.error('Error fetching complaints:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComplaints();
  }, [statusFilter, categoryFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchComplaints();
  };

  const handleCreateComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/admin/complaints', newComplaint);
      if (res.data.success) {
        triggerToast(res.data.message || 'Grievance ticket registered!');
        setShowCreateModal(false);
        setNewComplaint({
          complainantName: '',
          complainantRole: 'STUDENT',
          complainantEmail: '',
          category: 'General',
          subject: '',
          description: '',
          priority: 'MEDIUM',
          assignedTo: 'Campus Administration',
        });
        fetchComplaints();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to log grievance.');
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvingTicket) return;
    try {
      const res = await API.put(`/admin/complaints/${resolvingTicket._id}/resolve`, resolveForm);
      if (res.data.success) {
        triggerToast(res.data.message || 'Ticket updated!');
        setResolvingTicket(null);
        fetchComplaints();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to resolve ticket.');
    }
  };

  const exportComplaintsCSV = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Ticket ID,Complainant,Role,Category,Subject,Priority,Status,Assigned To\n' +
      complaints
        .map(
          (c) =>
            `"${c.ticketId}","${c.complainantName}","${c.complainantRole}","${c.category}","${c.subject}","${c.priority}","${c.status}","${c.assignedTo || ''}"`
        )
        .join('\n');
    const encoded = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encoded);
    link.setAttribute('download', 'Grievance_Tickets_Roster.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerToast('Complaints roster exported successfully!');
  };

  const openCount = complaints.filter((c) => c.status === 'OPEN').length;
  const inProgressCount = complaints.filter((c) => c.status === 'IN_PROGRESS').length;
  const resolvedCount = complaints.filter((c) => c.status === 'RESOLVED').length;

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {toastMsg && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 bg-slate-900 text-white text-xs font-bold rounded-2xl shadow-2xl border border-emerald-500/50">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Complaints & Requests</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Centralized institutional grievance redressal desk, SLA monitoring, and resolution ticketing
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PillButton variant="outline" size="sm" icon={<FileSpreadsheet className="w-4 h-4" />} onClick={exportComplaintsCSV}>
            Export Tickets
          </PillButton>
          <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setShowCreateModal(true)}>
            Register Grievance Ticket
          </PillButton>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Tickets</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{complaints.length}</h3>
              <span className="text-[11px] font-semibold text-slate-500 mt-0.5 inline-block">Registered to Date</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-700">
              <MessageSquare className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Open Tickets</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{openCount}</h3>
              <span className="text-[11px] font-semibold text-red-600 mt-0.5 inline-block">Awaiting Action</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-red-50 flex items-center justify-center text-red-600">
              <AlertCircle className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">In Progress</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{inProgressCount}</h3>
              <span className="text-[11px] font-semibold text-amber-600 mt-0.5 inline-block">Under Investigation</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600">
              <Clock className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Resolved Tickets</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{resolvedCount}</h3>
              <span className="text-[11px] font-semibold text-emerald-600 mt-0.5 inline-block">Verified & Closed</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>
      </div>

      {/* Filter and Search Bar */}
      <ElevatedCard hoverable={false} className="p-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by ticket #, name, or subject..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-slate-50"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 text-xs font-bold rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="RESOLVED">Resolved</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-4 py-2 text-xs font-bold rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
            >
              <option value="ALL">All Categories</option>
              {COMPLAINT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <PillButton type="submit" variant="green" size="sm">
              Filter
            </PillButton>
          </div>
        </form>
      </ElevatedCard>

      {/* Complaints Table */}
      <ElevatedCard title="Grievance Tickets Directory" subtitle="All registered tickets across campus departments">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="text-center py-10 text-xs text-slate-500">Loading grievance tickets...</div>
          ) : complaints.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-500">No tickets found matching criteria.</div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50">
                  <th className="py-3 px-4 rounded-l-xl">Ticket ID</th>
                  <th className="py-3 px-4">Complainant</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Subject & Description</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right rounded-r-xl">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                {complaints.map((ticket) => (
                  <tr key={ticket._id} className="hover:bg-slate-50/80 transition-all">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">{ticket.ticketId}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-800">{ticket.complainantName}</p>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        {ticket.complainantRole}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800">
                        {ticket.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <p className="font-bold text-slate-900 truncate">{ticket.subject}</p>
                      <p className="text-[11px] text-slate-500 line-clamp-1">{ticket.description}</p>
                      {ticket.resolutionNote && (
                        <p className="text-[10px] text-emerald-700 font-semibold mt-0.5">
                          Note: {ticket.resolutionNote}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge
                        variant={
                          ticket.priority === 'HIGH' || ticket.priority === 'URGENT'
                            ? 'amber'
                            : 'blue'
                        }
                      >
                        {ticket.priority}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge
                        variant={
                          ticket.status === 'RESOLVED'
                            ? 'green'
                            : ticket.status === 'IN_PROGRESS'
                            ? 'blue'
                            : 'amber'
                        }
                      >
                        {ticket.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => {
                          setResolvingTicket(ticket);
                          setResolveForm({
                            status: ticket.status === 'OPEN' ? 'IN_PROGRESS' : 'RESOLVED',
                            resolutionNote: ticket.resolutionNote || '',
                            assignedTo: ticket.assignedTo || 'Grievance Committee',
                          });
                        }}
                        className="px-3 py-1.5 text-[11px] font-bold rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 transition-all"
                      >
                        Update
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </ElevatedCard>

      {/* Modal: Register Ticket */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Register Grievance / Request</h3>
              <button onClick={() => setShowCreateModal(false)} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateComplaint} className="space-y-4 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Complainant Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sunil Verma"
                    value={newComplaint.complainantName}
                    onChange={(e) => setNewComplaint({ ...newComplaint, complainantName: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Stakeholder Role</label>
                  <select
                    value={newComplaint.complainantRole}
                    onChange={(e) => setNewComplaint({ ...newComplaint, complainantRole: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="STUDENT">Student</option>
                    <option value="PARENT">Parent</option>
                    <option value="FACULTY">Faculty</option>
                    <option value="STAFF">Staff</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={newComplaint.category}
                    onChange={(e) => setNewComplaint({ ...newComplaint, category: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    {COMPLAINT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Priority</label>
                  <select
                    value={newComplaint.priority}
                    onChange={(e) => setNewComplaint({ ...newComplaint, priority: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Subject / Summary</label>
                <input
                  type="text"
                  required
                  placeholder="Short description of the issue"
                  value={newComplaint.subject}
                  onChange={(e) => setNewComplaint({ ...newComplaint, subject: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Detailed Description</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Provide comprehensive context, room numbers, bus route, dates..."
                  value={newComplaint.description}
                  onChange={(e) => setNewComplaint({ ...newComplaint, description: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Assign To Department / Officer</label>
                <input
                  type="text"
                  placeholder="e.g. Facilities Officer / Hostel Warden"
                  value={newComplaint.assignedTo}
                  onChange={(e) => setNewComplaint({ ...newComplaint, assignedTo: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm">
                  Register Ticket
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Update / Resolve Ticket */}
      {resolvingTicket && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900">Update Ticket #{resolvingTicket.ticketId}</h3>
              <button onClick={() => setResolvingTicket(null)} className="p-1 text-slate-400 hover:text-slate-600 rounded-full">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleResolveSubmit} className="space-y-4 mt-4 text-xs">
              <div>
                <p className="font-bold text-slate-900">{resolvingTicket.subject}</p>
                <p className="text-slate-500 text-[11px] mt-0.5">{resolvingTicket.description}</p>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Update Status</label>
                <select
                  value={resolveForm.status}
                  onChange={(e) => setResolveForm({ ...resolveForm, status: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="RESOLVED">RESOLVED</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Resolution / Action Note</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Record steps taken to address this ticket..."
                  value={resolveForm.resolutionNote}
                  onChange={(e) => setResolveForm({ ...resolveForm, resolutionNote: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Assigned Department / Staff</label>
                <input
                  type="text"
                  value={resolveForm.assignedTo}
                  onChange={(e) => setResolveForm({ ...resolveForm, assignedTo: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setResolvingTicket(null)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm">
                  Save Ticket Update
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
