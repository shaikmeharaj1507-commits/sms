import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Search,
  Plus,
  Loader2,
  UserPlus,
  Trash2,
  Calendar
} from 'lucide-react';
import API from '../../services/api';

export const AdmissionsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [applications, setApplications] = useState<any[]>([]);
  const [stats, setStats] = useState({ total: 0, accepted: 0, interviews: 0, underReview: 0 });
  const [loading, setLoading] = useState(true);

  const fetchAdmissions = async () => {
    setLoading(true);
    try {
      const res = await API.get('/admissions');
      setApplications(res.data?.data || res.data?.applications || []);
      if (res.data?.stats) {
        setStats(res.data.stats);
      }
    } catch (err) {
      console.error('Error loading admissions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmissions();
  }, []);

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      await API.put(`/admissions/${id}/status`, { status: newStatus });
      fetchAdmissions();
    } catch (err) {
      console.error('Failed to update admission status:', err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this admission application?')) return;
    try {
      await API.delete(`/admissions/${id}`);
      fetchAdmissions();
    } catch (err) {
      console.error('Failed to delete application:', err);
    }
  };

  const filtered = applications.filter((a) =>
    ((a.applicantName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
     (a.applicationId || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
     (a.parentName || '').toLowerCase().includes(searchTerm.toLowerCase())) &&
    (statusFilter === 'ALL' || a.status === statusFilter)
  );

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Admissions & Intake Portal</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Student applicant registry, entrance test evaluations, interviews, and enrollment offers
          </p>
        </div>

        <div className="flex items-center gap-3">
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => navigate('/admissions/apply')}
          >
            New Application Intake Form
          </PillButton>
        </div>
      </div>

      {/* Live KPI Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Total Applications</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{stats.total} Received</p>
          <span className="text-[11px] font-semibold text-emerald-600 mt-0.5 block">Live Intake Registry</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Offers Accepted</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">{stats.accepted} Students</p>
          <span className="text-[11px] font-semibold text-slate-400 mt-0.5 block">Enrollment confirmed</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Interviews Scheduled</span>
          <p className="text-2xl font-black text-blue-600 mt-1">{stats.interviews} Applicants</p>
          <span className="text-[11px] font-semibold text-blue-600 mt-0.5 block">Scheduled evaluations</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Under Review</span>
          <p className="text-2xl font-black text-amber-600 mt-1">{stats.underReview} Applicants</p>
          <span className="text-[11px] font-semibold text-amber-600 mt-0.5 block">Verification in progress</span>
        </ElevatedCard>
      </div>

      {/* Filters & Table */}
      <ElevatedCard hoverable={false} className="overflow-hidden p-0">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search applicant name, ID, or parent..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 text-xs font-bold rounded-full border border-slate-200 bg-white text-slate-700"
          >
            <option value="ALL">All Application Statuses</option>
            <option value="UNDER_REVIEW">Under Review</option>
            <option value="INTERVIEW_SCHEDULED">Interview Scheduled</option>
            <option value="OFFER_ACCEPTED">Offer Accepted</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> Loading admission applications...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center space-y-2 text-slate-500">
            <UserPlus className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-700">No admission applications recorded yet.</p>
            <p className="text-[11px] text-slate-400">Click &quot;New Application Intake Form&quot; to register an applicant.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-6 py-3.5">App ID</th>
                  <th className="px-6 py-3.5">Applicant Name</th>
                  <th className="px-6 py-3.5">Applying For</th>
                  <th className="px-6 py-3.5">Parent Contact</th>
                  <th className="px-6 py-3.5 text-center">Previous % / Score</th>
                  <th className="px-6 py-3.5 text-center">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((app) => (
                  <tr key={app._id} className="hover:bg-slate-50/80 transition-colors font-medium">
                    <td className="px-6 py-4 font-bold text-slate-700">{app.applicationId}</td>
                    <td className="px-6 py-4">
                      <p className="font-black text-slate-900">{app.applicantName}</p>
                      <p className="text-[11px] text-slate-400">Prev: {app.previousSchool}</p>
                    </td>
                    <td className="px-6 py-4 font-bold text-emerald-700">{app.applyingFor}</td>
                    <td className="px-6 py-4">
                      <p className="font-bold text-slate-800">{app.parentName}</p>
                      <p className="text-[11px] text-slate-400">{app.parentPhone}</p>
                    </td>
                    <td className="px-6 py-4 text-center font-black text-slate-800">{app.entranceScore || app.previousMarks || 'Pending'}</td>
                    <td className="px-6 py-4 text-center">
                      <Badge variant={
                        app.status === 'OFFER_ACCEPTED' ? 'green' :
                        app.status === 'INTERVIEW_SCHEDULED' ? 'blue' :
                        app.status === 'REJECTED' ? 'red' : 'amber'
                      }>
                        {app.status === 'OFFER_ACCEPTED' ? 'Offer Accepted' :
                         app.status === 'INTERVIEW_SCHEDULED' ? 'Interview Set' :
                         app.status === 'REJECTED' ? 'Rejected' : 'Under Review'}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {app.status === 'UNDER_REVIEW' && (
                          <PillButton
                            variant="outline"
                            size="sm"
                            icon={<Calendar className="w-3 h-3" />}
                            onClick={() => handleUpdateStatus(app._id, 'INTERVIEW_SCHEDULED')}
                          >
                            Schedule Interview
                          </PillButton>
                        )}
                        {app.status !== 'OFFER_ACCEPTED' ? (
                          <PillButton
                            variant="green"
                            size="sm"
                            onClick={() => handleUpdateStatus(app._id, 'OFFER_ACCEPTED')}
                          >
                            Accept & Enroll
                          </PillButton>
                        ) : (
                          <span className="text-xs font-bold text-emerald-600">Enrolled</span>
                        )}
                        <button
                          onClick={() => handleDelete(app._id)}
                          className="p-1.5 text-slate-300 hover:text-rose-600 transition-colors"
                          title="Delete Application"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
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
