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
  CheckCircle2,
  AlertCircle,
  Lock,
  FileDown,
  BookOpen
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { exportInstitutionTablePdf, exportInstitutionalCurriculumPdf } from '../../utils/exportUtils';

export const AdmissionsPage: React.FC = () => {
  const navigate = useNavigate();
  const { institution } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [applications, setApplications] = useState<any[]>([]);
  const [stats, setStats] = useState({ total: 0, accepted: 0, underReview: 0 });
  const [quota, setQuota] = useState<{ currentStudents: number; studentLimit: number; planName?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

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
      if (res.data?.quota) {
        setQuota(res.data.quota);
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
            Student applicant registry, entrance test evaluations, and enrollment offers
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4" />}
            onClick={() => {
              exportInstitutionTablePdf({
                filename: 'Admissions_Intake_Report',
                title: 'ADMISSIONS & INTAKE APPLICATIONS',
                subtitle: `Applications: ${filtered.length} | Accepted: ${stats.accepted} | Under Review: ${stats.underReview}`,
                orientation: 'landscape',
                columns: [
                  { header: 'App ID', width: 32, align: 'left', bold: true },
                  { header: 'Applicant Name', width: 52, align: 'left', bold: true },
                  { header: 'Class Applied', width: 34, align: 'left' },
                  { header: 'Parent / Guardian', width: 48, align: 'left' },
                  { header: 'Contact Phone', width: 36, align: 'left' },
                  { header: 'Status', width: 34, align: 'center' },
                  { header: 'Applied Date', width: 33, align: 'right' },
                ],
                rows: filtered.map((a) => [
                  a.applicationId || '—',
                  a.applicantName || '—',
                  a.gradeApplied || a.gradeClass || '—',
                  a.parentName || '—',
                  a.phone || a.contactPhone || '—',
                  a.status || 'UNDER_REVIEW',
                  a.createdAt ? new Date(a.createdAt).toLocaleDateString('en-IN') : '—',
                ]),
                emptyMessage: 'No admission applications recorded yet.',
              });
              showToast('Admissions PDF downloaded!');
            }}
          >
            Export PDF
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<BookOpen className="w-4 h-4" />}
            onClick={() => {
              void exportInstitutionalCurriculumPdf();
              showToast('Institutional curriculum PDF downloaded!');
            }}
          >
            Export Curriculum
          </PillButton>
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

      {/* Quota Banner if limit reached */}
      {quota && quota.currentStudents >= quota.studentLimit && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <Lock className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <p className="font-black text-amber-900">
                Enrollment Limit Reached ({quota.currentStudents} / {quota.studentLimit} under {quota.planName || institution?.entitlements?.planName || 'Plan'})
              </p>
              <p className="text-amber-700 font-medium">
                New applicant enrollment is paused until Platform Super Admin extends your student quota.
              </p>
            </div>
          </div>
          <PillButton variant="green" size="sm" onClick={() => navigate('/communication/platform-notices')}>
            Request Extension from Super Admin
          </PillButton>
        </div>
      )}

      {/* Live KPI Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
                        app.status === 'REJECTED' ? 'red' : 'amber'
                      }>
                        {app.status === 'OFFER_ACCEPTED' ? 'Offer Accepted' :
                         app.status === 'REJECTED' ? 'Rejected' : 'Under Review'}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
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
    </div>
  );
};
