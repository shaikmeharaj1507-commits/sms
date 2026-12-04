import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { Search, Plus, Filter, Eye, Edit3, Trash2, RefreshCw, Lock, Send, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getAllowedGradesForRange, getGradeRangeMeta } from '../../utils/gradeConfig';

export const StudentListPage: React.FC = () => {
  const { user, institution } = useAuth();
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'INSTITUTION_ADMIN' || user?.role === 'PRINCIPAL';
  const isTeacher = user?.role === 'TEACHER';
  const gradeRangeMeta = getGradeRangeMeta(institution?.gradeRange);
  const allowedGrades = getAllowedGradesForRange(institution?.gradeRange);

  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('ALL');
  const [assignedClassLabel, setAssignedClassLabel] = useState<string | null>(null);
  const [availableGrades, setAvailableGrades] = useState<string[]>(allowedGrades);
  const [quota, setQuota] = useState<{ currentStudents: number; studentLimit: number; remainingStudents: number; planName?: string } | null>(null);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [requestedSeats, setRequestedSeats] = useState('100');
  const [requestNote, setRequestNote] = useState('');
  const [sendingRequest, setSendingRequest] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    setAvailableGrades(allowedGrades);
  }, [institution?.gradeRange]);

  // For teachers: automatically default to their assigned class from administration
  useEffect(() => {
    API.get('/academics/classes')
      .then((res) => {
        const apiAllowed = res.data?.allowedGrades;
        if (Array.isArray(apiAllowed) && apiAllowed.length > 0) {
          setAvailableGrades(apiAllowed);
        }
      })
      .catch(() => {});

    if (isTeacher && user?.email) {
      API.get('/allocations', { params: { teacherEmail: user.email } })
        .then((res) => {
          const allocs = res.data?.allocations || [];
          if (allocs.length > 0 && allocs[0].className) {
            setSelectedGrade(allocs[0].className);
            setAssignedClassLabel(`${allocs[0].className} - ${allocs[0].section || 'Section A'}`);
          }
        })
        .catch(() => {});
    }
  }, [isTeacher, user?.email]);

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const res = await API.get('/students', {
        params: { search: searchTerm, grade: selectedGrade }
      });
      setStudents(res.data.students || []);
      if (res.data?.quota) {
        setQuota(res.data.quota);
      }
    } catch (err) {
      console.error('Failed to fetch students from API:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [searchTerm, selectedGrade]);

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to remove this student record?')) {
      try {
        await API.delete(`/students/${id}`);
        fetchStudents();
      } catch (err) {
        alert('Failed to delete student.');
      }
    }
  };

  const effectiveLimit = quota?.studentLimit || institution?.entitlements?.studentLimit || 300;
  const currentTotal = quota?.currentStudents ?? students.length;
  const isLimitReached = currentTotal >= effectiveLimit;

  const handleRequestSeatExtension = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingRequest(true);
    try {
      await API.post('/platform-notices', {
        title: `Student Limit Extension Request (+${requestedSeats} Seats)`,
        message:
          requestNote.trim() ||
          `${institution?.name || 'Our institution'} (${institution?.code || ''}) has reached ${currentTotal}/${effectiveLimit} enrolled students and requests +${requestedSeats} additional student seats from Super Admin.`,
        category: 'SUBSCRIPTION',
        priority: 'Urgent',
      });
      setShowRequestModal(false);
      setRequestNote('');
      setToastMsg({ type: 'success', text: 'Limit extension request sent to Super Admin!' });
      setTimeout(() => setToastMsg(null), 4000);
      window.dispatchEvent(new Event('eduos_platform_notices_updated'));
    } catch (err: any) {
      setToastMsg({ type: 'error', text: err.response?.data?.message || 'Failed to send request.' });
      setTimeout(() => setToastMsg(null), 4000);
    } finally {
      setSendingRequest(false);
    }
  };

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl text-xs font-bold shadow-xl text-white ${toastMsg.type === 'success' ? 'bg-slate-900 border border-emerald-500/50' : 'bg-rose-700'}`}>
          {toastMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertCircle className="w-4 h-4" />}
          <span>{toastMsg.text}</span>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Student Directory</h1>
            <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              {gradeRangeMeta.shortLabel}
            </span>
            {assignedClassLabel && (
              <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                Assigned: {assignedClassLabel}
              </span>
            )}
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            {isTeacher
              ? 'Enrolled student roster for your allocated teaching classes'
              : `Active student enrollment: ${currentTotal} / ${effectiveLimit} seats (${quota?.planName || institution?.entitlements?.planName || 'Active Plan'})`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <PillButton variant="outline" size="sm" icon={<RefreshCw className="w-4 h-4" />} onClick={fetchStudents}>
            Refresh
          </PillButton>
          {isAdmin && isLimitReached ? (
            <PillButton variant="outline" size="sm" icon={<Lock className="w-4 h-4 text-amber-600" />} onClick={() => setShowRequestModal(true)}>
              Limit Reached ({currentTotal}/{effectiveLimit}) • Request Extension
            </PillButton>
          ) : isAdmin ? (
            <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => navigate('/students/register')}>
              Register New Student
            </PillButton>
          ) : null}
        </div>
      </div>

      {isAdmin && isLimitReached && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <Lock className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <p className="font-black text-amber-900">
                Student Plan Limit Reached ({currentTotal} / {effectiveLimit} Students)
              </p>
              <p className="text-amber-700 font-medium">
                No new students can be enrolled until Super Admin extends your student quota.
              </p>
            </div>
          </div>
          <PillButton variant="green" size="sm" icon={<Send className="w-3.5 h-3.5" />} onClick={() => setShowRequestModal(true)}>
            Request Seat Extension
          </PillButton>
        </div>
      )}

      {/* Filter and Search Bar Card */}
      <ElevatedCard hoverable={false} className="p-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, ID, or Roll No..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-blue-500 bg-slate-50"
            />
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5 text-slate-400" /> Filter Grade:
            </span>
            <select
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(e.target.value)}
              className="px-3 py-2 text-xs font-semibold rounded-full border border-slate-200 bg-white focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="ALL">All Grades ({gradeRangeMeta.shortLabel})</option>
              {availableGrades.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
        </div>
      </ElevatedCard>

      {/* Real Data Table */}
      <ElevatedCard hoverable={false}>
        {loading ? (
          <div className="py-12 text-center text-xs font-bold text-slate-500 space-y-2">
            <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p>Loading student records...</p>
          </div>
        ) : students.length === 0 ? (
          <div className="py-12 text-center text-xs font-bold text-slate-500">
            No student records found matching filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold py-3 bg-slate-50/50">
                  <th className="py-3 px-4">Student ID</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Roll No</th>
                  <th className="py-3 px-4">Class / Section</th>
                  <th className="py-3 px-4">Guardian</th>
                  <th className="py-3 px-4">Attendance</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {students.map((stu) => (
                  <tr key={stu._id || stu.studentId} className="hover:bg-slate-50/80 transition-all">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{stu.studentId}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{stu.name}</td>
                    <td className="py-3.5 px-4">{stu.rollNo}</td>
                    <td className="py-3.5 px-4">{stu.gradeClass} {stu.section ? `- ${stu.section}` : ''}</td>
                    <td className="py-3.5 px-4">{stu.parentName}</td>
                    <td className="py-3.5 px-4">
                      {stu.attendancePercent !== null && stu.attendancePercent !== undefined ? (
                        <span className="font-bold text-emerald-700">{stu.attendancePercent}%</span>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-400">Not Marked</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant={stu.status === 'Active' ? 'green' : 'amber'}>
                        {stu.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => navigate(`/students/${stu.studentId}`)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-all cursor-pointer"
                          title="View Profile"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {isAdmin && (
                          <button
                            onClick={() => navigate(`/students/${stu.studentId}?edit=true`)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition-all cursor-pointer"
                            title="Edit Student"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            onClick={() => handleDelete(stu._id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                            title="Delete Record"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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
      {/* Request Seat Extension Modal */}
      {showRequestModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h2 className="text-base font-black text-slate-900">Request Student Seat Extension</h2>
                <p className="text-[11px] text-slate-500">
                  Sends an official request directly to Platform Super Admin
                </p>
              </div>
              <button type="button" onClick={() => setShowRequestModal(false)} className="p-1.5 rounded-full hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRequestSeatExtension} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Additional Student Seats Needed</label>
                <input
                  type="number"
                  min={10}
                  max={5000}
                  required
                  value={requestedSeats}
                  onChange={(e) => setRequestedSeats(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Note for Super Admin</label>
                <textarea
                  rows={3}
                  placeholder="Optional reason or billing confirmation..."
                  value={requestNote}
                  onChange={(e) => setRequestNote(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowRequestModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" icon={<Send className="w-3.5 h-3.5" />} disabled={sendingRequest}>
                  {sendingRequest ? 'Sending...' : 'Send Request'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
