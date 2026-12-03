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
  Calendar,
  CheckCircle2,
  AlertCircle,
  X
} from 'lucide-react';
import API from '../../services/api';

export const AdmissionsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [applications, setApplications] = useState<any[]>([]);
  const [stats, setStats] = useState({ total: 0, accepted: 0, interviews: 0, underReview: 0 });
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Schedule Interview Modal state
  const [interviewApp, setInterviewApp] = useState<any | null>(null);
  const [interviewForm, setInterviewForm] = useState({
    interviewDate: new Date().toISOString().split('T')[0],
    interviewTime: '10:30 AM',
    interviewMode: 'In-Person (Campus Admissions Office)',
    interviewNotes: '',
  });

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4500);
  };

  const fetchAdmissions = async () => {
    setLoading(true);
    try {
      const res = await API.get('/admissions');
      setApplications(res.data?.data || res.data?.applications || []);
      if (res.data?.stats) {
        setStats(res.data.stats);
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Error loading admissions.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmissions();
  }, []);

  const handleOpenInterviewModal = (app: any) => {
    setInterviewApp(app);
    setInterviewForm({
      interviewDate: app.interviewDate || new Date().toISOString().split('T')[0],
      interviewTime: app.interviewTime || '10:30 AM',
      interviewMode: app.interviewMode || 'In-Person (Campus Admissions Office)',
      interviewNotes: app.interviewNotes || '',
    });
  };

  const handleConfirmInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interviewApp) return;
    setUpdatingId(interviewApp._id);
    try {
      const res = await API.put(`/admissions/${interviewApp._id}/status`, {
        status: 'INTERVIEW_SCHEDULED',
        ...interviewForm,
      });
      showToast(res.data?.message || 'Interview scheduled successfully!');
      setInterviewApp(null);
      await fetchAdmissions();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to schedule interview.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleAcceptAndEnroll = async (app: any) => {
    setUpdatingId(app._id);
    try {
      const res = await API.put(`/admissions/${app._id}/status`, { status: 'OFFER_ACCEPTED' });
      showToast(res.data?.message || `${app.applicantName} accepted & enrolled!`);
      localStorage.setItem('eduos_students_sync_ts', String(Date.now()));
      window.dispatchEvent(new Event('eduos_students_updated'));
      await fetchAdmissions();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to enroll applicant.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this admission application?')) return;
    try {
      await API.delete(`/admissions/${id}`);
      showToast('Admission application deleted.');
      fetchAdmissions();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to delete application.', 'error');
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
      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl shadow-xl text-xs font-bold text-white ${
            feedback.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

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
                      {app.status === 'INTERVIEW_SCHEDULED' && app.interviewDate && (
                        <p className="text-[10px] font-semibold text-blue-700 mt-1">
                          {app.interviewDate} • {app.interviewTime || '10:30 AM'}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {app.status === 'UNDER_REVIEW' && (
                          <PillButton
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={updatingId === app._id}
                            icon={<Calendar className="w-3 h-3" />}
                            onClick={() => handleOpenInterviewModal(app)}
                          >
                            Schedule Interview
                          </PillButton>
                        )}
                        {app.status !== 'OFFER_ACCEPTED' ? (
                          <PillButton
                            type="button"
                            variant="green"
                            size="sm"
                            disabled={updatingId === app._id}
                            onClick={() => handleAcceptAndEnroll(app)}
                          >
                            {updatingId === app._id ? 'Processing...' : 'Accept & Enroll'}
                          </PillButton>
                        ) : (
                          <span className="text-xs font-bold text-emerald-600">Enrolled</span>
                        )}
                        <button
                          type="button"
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

      {/* Schedule Interview Modal */}
      {interviewApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">Schedule Admission Interview</h3>
                <p className="text-xs text-slate-500">
                  Applicant: <strong>{interviewApp.applicantName}</strong> ({interviewApp.applicationId})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInterviewApp(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmInterview} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Interview Date *</label>
                  <input
                    type="date"
                    required
                    value={interviewForm.interviewDate}
                    onChange={(e) => setInterviewForm({ ...interviewForm, interviewDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Time Slot *</label>
                  <input
                    type="text"
                    required
                    value={interviewForm.interviewTime}
                    onChange={(e) => setInterviewForm({ ...interviewForm, interviewTime: e.target.value })}
                    placeholder="e.g. 10:30 AM"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Mode / Venue</label>
                <select
                  value={interviewForm.interviewMode}
                  onChange={(e) => setInterviewForm({ ...interviewForm, interviewMode: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="In-Person (Campus Admissions Office)">In-Person (Campus Admissions Office)</option>
                  <option value="Video Conference (Online)">Video Conference (Online)</option>
                  <option value="Principal Interaction Desk">Principal Interaction Desk</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Instructions / Notes</label>
                <textarea
                  rows={2}
                  value={interviewForm.interviewNotes}
                  onChange={(e) => setInterviewForm({ ...interviewForm, interviewNotes: e.target.value })}
                  placeholder="Carry original marksheets and parent ID proof..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setInterviewApp(null)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={updatingId === interviewApp._id}>
                  {updatingId === interviewApp._id ? 'Saving...' : 'Confirm Schedule'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
