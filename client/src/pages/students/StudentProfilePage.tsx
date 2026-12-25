import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  ArrowLeft,
  Phone,
  Mail,
  Loader2,
  AlertCircle,
  Edit3,
  Save,
  X,
  CheckCircle2,
  Calendar,
  BookOpen,
  IndianRupee,
  Receipt,
  FileDown,
  Award,
  User
} from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getAllowedGradesForRange } from '../../utils/gradeConfig';
import { downloadReceiptPdf } from '../../utils/receiptPdf';
import { fetchAvailableTransportOptions, type TransportOption } from '../../utils/transportOptions';

export const StudentProfilePage: React.FC = () => {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { institution } = useAuth();
  const allowedGrades = getAllowedGradesForRange(institution?.gradeRange);

  const [activeTab, setActiveTab] = useState<'overview' | 'attendance' | 'academics' | 'fees'>('overview');
  const [student, setStudent] = useState<any>(null);
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [examResults, setExamResults] = useState<any[]>([]);
  const [studentFees, setStudentFees] = useState<any[]>([]);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [transportOptions, setTransportOptions] = useState<TransportOption[]>([]);
  const [transportBusCount, setTransportBusCount] = useState<number>(0);
  const [hostelBlocks, setHostelBlocks] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isEditing, setIsEditing] = useState(searchParams.get('edit') === 'true');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');

  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    phone: '',
    gradeClass: '',
    section: '',
    rollNo: '',
    parentName: '',
    parentEmail: '',
    studentPassword: '',
    parentPassword: '',
    address: '',
    studentType: 'Day Scholar',
    busRoute: '',
    busNumber: '',
    hostelBlock: '',
    hostelRoom: '',
    status: 'Active',
  });

  const populateEditForm = (s: any) => {
    if (!s) return;
    setEditForm({
      name: s.name || '',
      email: s.email || '',
      phone: s.phone || '',
      gradeClass: s.gradeClass || '',
      section: s.section || '',
      rollNo: s.rollNo || '',
      parentName: s.parentName === 'Not specified' ? '' : s.parentName || '',
      parentEmail: s.parentEmail || '',
      studentPassword: '',
      parentPassword: '',
      address: s.address || '',
      studentType: s.studentType || 'Day Scholar',
      busRoute: s.busRoute || '',
      busNumber: s.busNumber || '',
      hostelBlock: s.hostelBlock || '',
      hostelRoom: s.hostelRoom || '',
      status: s.status || 'Active',
    });
  };

  const fetchStudentAndRelated = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await API.get(`/students/${id}`);
      const s = res.data.student;
      setStudent(s);
      populateEditForm(s);

      const [attRes, asgRes, exmRes, feeRes, recRes, rRes, hRes] = await Promise.allSettled([
        API.get('/attendance', { params: { studentEmail: s.email } }),
        API.get('/assignments'),
        API.get('/exams/results'),
        API.get('/finance/student-fees'),
        API.get('/finance/receipts'),
        fetchAvailableTransportOptions(),
        API.get('/hostel/rooms'),
      ]);

      if (attRes.status === 'fulfilled') {
        setAttendanceRecords(attRes.value.data?.records || []);
      }
      if (asgRes.status === 'fulfilled') {
        const allAsg = asgRes.value.data?.assignments || [];
        const matchedAsg = allAsg.filter((a: any) => {
          const matchClass =
            !a.gradeClass ||
            String(a.gradeClass).toUpperCase() === 'ALL' ||
            String(a.gradeClass).toLowerCase().trim() === String(s.gradeClass || '').toLowerCase().trim();
          const matchSec =
            !a.section ||
            String(a.section).toUpperCase() === 'ALL' ||
            String(a.section).toLowerCase().trim() === String(s.section || '').toLowerCase().trim();
          return matchClass && matchSec;
        });
        setAssignments(matchedAsg);
      }
      if (exmRes.status === 'fulfilled') {
        const allRes = exmRes.value.data?.data || exmRes.value.data?.results || [];
        setExamResults(
          allRes.filter(
            (r: any) =>
              (r.studentEmail && r.studentEmail.toLowerCase() === (s.email || '').toLowerCase()) ||
              (r.rollNo && r.rollNo === s.rollNo) ||
              (r.studentName && r.studentName.toLowerCase() === (s.name || '').toLowerCase())
          )
        );
      }
      if (feeRes.status === 'fulfilled') {
        const allFees = feeRes.value.data?.fees || feeRes.value.data?.data || [];
        setStudentFees(
          allFees.filter(
            (f: any) =>
              (f.studentId && (String(f.studentId) === String(s._id) || f.studentId === s.studentId)) ||
              (f.studentRoll && s.rollNo && String(f.studentRoll).trim() === String(s.rollNo).trim()) ||
              (f.studentEmail && f.studentEmail.toLowerCase() === (s.email || '').toLowerCase()) ||
              (f.studentName && f.studentName.toLowerCase() === (s.name || '').toLowerCase())
          )
        );
      }
      if (recRes.status === 'fulfilled') {
        const allRec = recRes.value.data?.receipts || recRes.value.data?.data || [];
        setReceipts(
          allRec.filter(
            (r: any) =>
              (r.studentId && (String(r.studentId) === String(s._id) || r.studentId === s.studentId)) ||
              (r.studentRoll && s.rollNo && String(r.studentRoll).trim() === String(s.rollNo).trim()) ||
              (r.studentEmail && r.studentEmail.toLowerCase() === (s.email || '').toLowerCase()) ||
              (r.studentName && r.studentName.toLowerCase() === (s.name || '').toLowerCase())
          )
        );
      }
      if (rRes.status === 'fulfilled') {
        setTransportOptions(rRes.value.options);
        setTransportBusCount(rRes.value.busCount);
      }
      if (hRes.status === 'fulfilled') {
        const rooms = hRes.value.data?.rooms || [];
        setHostelBlocks(Array.from(new Set(rooms.map((rm: any) => rm.blockName).filter(Boolean))));
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load student details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchStudentAndRelated();
    }
  }, [id]);

  useEffect(() => {
    if (searchParams.get('edit') === 'true') {
      setIsEditing(true);
    }
  }, [searchParams]);

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess('');
    try {
      const payload = {
        ...editForm,
        section: editForm.section.replace(/^Section\s+/i, '').trim(),
      };
      const res = await API.put(`/students/${id}`, payload);
      setStudent(res.data.student);
      populateEditForm(res.data.student);
      setIsEditing(false);
      if (searchParams.get('edit')) {
        searchParams.delete('edit');
        setSearchParams(searchParams);
      }
      setSaveSuccess('Student details updated successfully!');

      if (res.data?.student) {
        const s = res.data.student;
        if (s.studentType) {
          localStorage.setItem('eduos_student_type', s.studentType);
          window.dispatchEvent(
            new CustomEvent('eduos_student_type_changed', { detail: { studentType: s.studentType } })
          );
        }
        localStorage.setItem('eduos_student_profile', JSON.stringify(s));
        localStorage.setItem('eduos_student_profile_sync_ts', String(Date.now()));
        window.dispatchEvent(
          new CustomEvent('eduos_student_profile_updated', { detail: { student: s } })
        );
      }

      setTimeout(() => setSaveSuccess(''), 4000);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update student profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center space-y-3">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin mx-auto" />
        <p className="text-xs font-bold text-slate-500">Loading student profile...</p>
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => navigate('/students')}
          className="p-2 rounded-full hover:bg-slate-100 text-slate-600 transition-all cursor-pointer flex items-center gap-2 text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Students
        </button>
        <div className="p-8 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-2">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
          <h3 className="text-sm font-bold text-rose-900">{error || 'Student record not found.'}</h3>
        </div>
      </div>
    );
  }

  const attendanceCount = attendanceRecords.length;
  const presentCount = attendanceRecords.filter((r) => r.status === 'Present').length;
  const lateCount = attendanceRecords.filter((r) => r.status === 'Late').length;
  const absentCount = attendanceRecords.filter((r) => r.status === 'Absent').length;
  const computedAttendance =
    attendanceCount > 0
      ? `${Number((((presentCount + lateCount) / attendanceCount) * 100).toFixed(1))}%`
      : student.attendancePercent !== null && student.attendancePercent !== undefined
      ? `${student.attendancePercent}%`
      : 'Not Marked';

  const avgExamScore =
    examResults.length > 0
      ? `${(
          examResults.reduce((acc, r) => acc + ((r.marksObtained || 0) / (r.maxMarks || 100)) * 100, 0) /
          examResults.length
        ).toFixed(1)}%`
      : 'No Grades Yet';

  const studentDisplay = {
    id: student.studentId || student._id,
    name: student.name || 'Student',
    rollNo: student.rollNo || 'N/A',
    grade: `${student.gradeClass || ''}${student.section ? ` - ${student.section}` : ''}`,
    email: student.email,
    parentName: student.parentName || 'Not specified',
    phone: student.phone || 'Not provided',
    attendancePercent: computedAttendance,
    gpa: avgExamScore,
    status: student.status || 'Active',
    address: student.address || 'Not specified',
    studentType: student.studentType || 'Day Scholar',
    busRoute: student.busRoute || 'Not assigned',
    hostelBlock: student.hostelBlock || 'Not assigned',
    hostelRoom: student.hostelRoom || 'Not assigned',
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/students')}
            className="p-2 rounded-full hover:bg-slate-100 text-slate-600 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">{studentDisplay.name}</h1>
            <p className="text-xs font-semibold text-slate-500 mt-0.5">
              ID: {studentDisplay.id} • {studentDisplay.grade} • Roll No: {studentDisplay.rollNo}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <PillButton
            variant={isEditing ? 'outline' : 'green'}
            size="sm"
            icon={isEditing ? <X className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
            onClick={() => setIsEditing(!isEditing)}
          >
            {isEditing ? 'Cancel Editing' : 'Edit Student Profile'}
          </PillButton>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {/* Consistent Light Summary Banner Matching Rest of Institution Portal */}
      <ElevatedCard hoverable={false} className="p-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-[#292D32] text-white font-black text-2xl flex items-center justify-center shadow-md shrink-0">
              {studentDisplay.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-black text-slate-900">{studentDisplay.name}</h2>
                <Badge variant={studentDisplay.status === 'Active' ? 'green' : 'amber'}>
                  {studentDisplay.status}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 font-semibold mt-1 flex flex-wrap items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-emerald-600" /> {studentDisplay.email}
                </span>
                <span className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#078653]" /> {studentDisplay.phone}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 border-t md:border-t-0 md:border-l border-slate-100 pt-4 md:pt-0 md:pl-6 w-full md:w-auto">
            <div className="px-4 py-2.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/70">
              <p className="text-[10px] uppercase font-bold text-emerald-700">Attendance</p>
              <p className="text-lg font-black text-emerald-800">{studentDisplay.attendancePercent}</p>
            </div>
            <div className="px-4 py-2.5 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0]">
              <p className="text-[10px] uppercase font-bold text-[#078653]">Exam Average</p>
              <p className="text-lg font-black text-[#292D32]">{studentDisplay.gpa}</p>
            </div>
          </div>
        </div>
      </ElevatedCard>

      {!isEditing && (
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
          {(['overview', 'attendance', 'academics', 'fees'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 text-xs font-bold rounded-full capitalize transition-all cursor-pointer whitespace-nowrap ${
                activeTab === tab
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      )}

      {isEditing ? (
        <ElevatedCard title="Edit Student Profile Details" subtitle="Update student academic, contact, and enrollment records">
          <form onSubmit={handleSaveStudent} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Full Student Name</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Student Login Email</label>
                <input
                  type="email"
                  required
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Class / Grade</label>
                <select
                  required
                  value={editForm.gradeClass}
                  onChange={(e) => setEditForm({ ...editForm, gradeClass: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                >
                  <option value="">-- Select Class --</option>
                  {editForm.gradeClass && !allowedGrades.includes(editForm.gradeClass) && (
                    <option value={editForm.gradeClass}>{editForm.gradeClass}</option>
                  )}
                  {allowedGrades.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Section</label>
                <input
                  type="text"
                  value={editForm.section}
                  onChange={(e) => setEditForm({ ...editForm, section: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Roll Number</label>
                <input
                  type="text"
                  value={editForm.rollNo}
                  onChange={(e) => setEditForm({ ...editForm, rollNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Parent / Guardian Name</label>
                <input
                  type="text"
                  value={editForm.parentName}
                  onChange={(e) => setEditForm({ ...editForm, parentName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Parent Login Email (Must Match Login)</label>
                <input
                  type="email"
                  placeholder="parent@gmail.com"
                  value={editForm.parentEmail}
                  onChange={(e) => setEditForm({ ...editForm, parentEmail: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Parent Portal opens only when this exact email &amp; password are used at login.
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Set / Reset Student Password</label>
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder="Leave blank to keep existing"
                  value={editForm.studentPassword}
                  onChange={(e) => setEditForm({ ...editForm, studentPassword: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Set / Reset Parent Password</label>
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder="Leave blank to keep existing"
                  value={editForm.parentPassword}
                  onChange={(e) => setEditForm({ ...editForm, parentPassword: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Enrollment Category</label>
                <select
                  value={editForm.studentType}
                  onChange={(e) => setEditForm({ ...editForm, studentType: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                >
                  <option value="Day Scholar">Day Scholar</option>
                  <option value="Hostel">Hostel Resident</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Enrollment Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                >
                  <option value="Active">Active</option>
                  <option value="Warning">Warning</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div className="sm:col-span-2 md:col-span-3">
                <label className="block font-bold text-slate-700 mb-1">Residential Address</label>
                <input
                  type="text"
                  value={editForm.address}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              {editForm.studentType === 'Day Scholar' ? (
                <div className="sm:col-span-2 md:col-span-3">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block font-bold text-slate-700">Allocated Bus Route</label>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {transportBusCount} {transportBusCount === 1 ? 'Bus' : 'Buses'} Added in Transport
                    </span>
                  </div>
                  <select
                    value={editForm.busRoute}
                    onChange={(e) => {
                      const val = e.target.value;
                      const matched = transportOptions.find((opt) => opt.value === val);
                      setEditForm({
                        ...editForm,
                        busRoute: val,
                        busNumber: matched ? matched.busNumber : val ? editForm.busNumber : '',
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  >
                    <option value="">
                      {transportOptions.length > 0
                        ? `-- Select Bus (${transportBusCount} ${transportBusCount === 1 ? 'Bus' : 'Buses'} Available) --`
                        : '-- No Buses Added in Transportation Yet --'}
                    </option>
                    {editForm.busRoute && !transportOptions.some((opt) => opt.value === editForm.busRoute) && (
                      <option value={editForm.busRoute}>{editForm.busRoute}</option>
                    )}
                    {transportOptions.map((opt) => (
                      <option key={opt.key} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Hostel Block</label>
                    <input
                      type="text"
                      list="edit-hostel-blocks"
                      placeholder="Select or enter hostel block"
                      value={editForm.hostelBlock}
                      onChange={(e) => setEditForm({ ...editForm, hostelBlock: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                    />
                    <datalist id="edit-hostel-blocks">
                      {hostelBlocks.map((blk) => (
                        <option key={blk} value={blk} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Hostel Room</label>
                    <input
                      type="text"
                      placeholder="e.g. Room 101"
                      value={editForm.hostelRoom}
                      onChange={(e) => setEditForm({ ...editForm, hostelRoom: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <PillButton type="button" variant="outline" size="sm" onClick={() => setIsEditing(false)}>
                Cancel
              </PillButton>
              <PillButton type="submit" variant="green" size="sm" disabled={saving} icon={<Save className="w-4 h-4" />}>
                {saving ? 'Saving...' : 'Save Changes'}
              </PillButton>
            </div>
          </form>
        </ElevatedCard>
      ) : activeTab === 'overview' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <ElevatedCard title="Personal Details">
            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-bold">Full Name</span>
                <span className="font-semibold text-slate-800">{studentDisplay.name}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-bold">Student ID</span>
                <span className="font-semibold text-slate-800">{studentDisplay.id}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-bold">Class Section</span>
                <span className="font-semibold text-slate-800">{studentDisplay.grade}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-bold">Roll Number</span>
                <span className="font-semibold text-slate-800">{studentDisplay.rollNo}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-bold">Enrollment Type</span>
                <span className="font-bold text-emerald-700">{studentDisplay.studentType}</span>
              </div>
              {studentDisplay.studentType === 'Hostel' ? (
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-bold">Hostel Residency</span>
                  <span className="font-semibold text-purple-700">
                    {studentDisplay.hostelBlock} • {studentDisplay.hostelRoom}
                  </span>
                </div>
              ) : (
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-bold">Bus Commute</span>
                  <span className="font-semibold text-amber-700">{studentDisplay.busRoute}</span>
                </div>
              )}
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500 font-bold">Residential Address</span>
                <span className="font-semibold text-slate-800 text-right">{studentDisplay.address}</span>
              </div>
            </div>
          </ElevatedCard>

          <ElevatedCard title="Guardian Information">
            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-bold">Primary Guardian</span>
                <span className="font-semibold text-slate-800">{studentDisplay.parentName}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-bold">Contact Phone</span>
                <span className="font-semibold text-slate-800">{studentDisplay.phone}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500 font-bold">Student Email</span>
                <span className="font-semibold text-slate-800">{studentDisplay.email}</span>
              </div>
            </div>
          </ElevatedCard>
        </div>
      ) : activeTab === 'attendance' ? (
        <ElevatedCard
          title="Student Attendance Log"
          subtitle="Live classroom attendance history marked by assigned faculty"
        >
          {attendanceRecords.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-slate-500">
              <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-bold text-slate-700">No attendance marked by teachers yet.</p>
              <p className="text-[11px] text-slate-400">
                Attendance entries will appear here automatically once faculty mark class attendance.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Total Sessions</span>
                  <span className="text-base font-black text-slate-900">{attendanceCount}</span>
                </div>
                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100">
                  <span className="text-[10px] font-bold uppercase text-emerald-700 block">Present</span>
                  <span className="text-base font-black text-emerald-800">{presentCount}</span>
                </div>
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-100">
                  <span className="text-[10px] font-bold uppercase text-amber-700 block">Late</span>
                  <span className="text-base font-black text-amber-800">{lateCount}</span>
                </div>
                <div className="p-3 bg-rose-50 rounded-xl border border-rose-100">
                  <span className="text-[10px] font-bold uppercase text-rose-700 block">Absent</span>
                  <span className="text-base font-black text-rose-800">{absentCount}</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold bg-slate-50/50">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Class & Section</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Marked By</th>
                      <th className="py-3 px-4 text-right">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {attendanceRecords.map((r: any) => (
                      <tr key={r._id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-bold text-slate-900">{r.date}</td>
                        <td className="py-3 px-4">{r.gradeClass} - {r.section}</td>
                        <td className="py-3 px-4">
                          <Badge variant={r.status === 'Present' ? 'green' : r.status === 'Absent' ? 'red' : 'amber'}>
                            {r.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          <span>{r.markedBy || 'Faculty'}</span>
                        </td>
                        <td className="py-3 px-4 text-right text-slate-500">{r.remarks || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </ElevatedCard>
      ) : activeTab === 'academics' ? (
        <div className="space-y-6">
          <ElevatedCard title="Examination Results & Marksheets" subtitle="Verified examination scores for this student">
            {examResults.length === 0 ? (
              <div className="py-8 text-center space-y-1.5 text-slate-500">
                <Award className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-700">No examination marksheets published yet.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold bg-slate-50/50">
                      <th className="py-3 px-4">Examination</th>
                      <th className="py-3 px-4">Subject</th>
                      <th className="py-3 px-4 text-center">Score</th>
                      <th className="py-3 px-4 text-center">Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {examResults.map((res: any) => (
                      <tr key={res._id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-bold text-slate-900">{res.examTitle}</td>
                        <td className="py-3 px-4">{res.subject}</td>
                        <td className="py-3 px-4 text-center font-bold">{res.marksObtained} / {res.maxMarks}</td>
                        <td className="py-3 px-4 text-center">
                          <Badge variant="green">{res.grade || 'Pass'}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ElevatedCard>

          <ElevatedCard title="Class Coursework & Assignments" subtitle={`Assignments published for ${studentDisplay.grade}`}>
            {assignments.length === 0 ? (
              <div className="py-8 text-center space-y-1.5 text-slate-500">
                <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-700">No active assignments uploaded for this class.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {assignments.map((asg: any) => (
                  <div key={asg._id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <Badge variant="blue">{asg.subject}</Badge>
                      <span className="text-[11px] font-bold text-slate-500">Due: {asg.deadline}</span>
                    </div>
                    <h4 className="font-black text-slate-900 text-sm">{asg.title}</h4>
                    <p className="text-slate-600 line-clamp-2">{asg.description || 'No instructions attached.'}</p>
                  </div>
                ))}
              </div>
            )}
          </ElevatedCard>
        </div>
      ) : (
        <div className="space-y-6">
          <ElevatedCard title="Assigned Fee Ledgers" subtitle="Institutional fee allocations and balances">
            {studentFees.length === 0 ? (
              <div className="py-8 text-center space-y-1.5 text-slate-500">
                <IndianRupee className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-700">No fee ledgers assigned for this student yet.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold bg-slate-50/50">
                      <th className="py-3 px-4">Fee Category</th>
                      <th className="py-3 px-4">Total Fee</th>
                      <th className="py-3 px-4">Paid</th>
                      <th className="py-3 px-4">Balance Due</th>
                      <th className="py-3 px-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {studentFees.map((f: any) => (
                      <tr key={f._id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-bold text-slate-900">{f.feeCategory || f.feeType || 'Tuition Fee'}</td>
                        <td className="py-3 px-4">₹{(f.totalFee || 0).toLocaleString()}</td>
                        <td className="py-3 px-4 text-emerald-700 font-bold">₹{(f.paidAmount || 0).toLocaleString()}</td>
                        <td className="py-3 px-4 text-rose-700 font-bold">₹{(f.dueAmount || 0).toLocaleString()}</td>
                        <td className="py-3 px-4 text-right">
                          <Badge variant={f.status === 'Paid' ? 'green' : f.status === 'Partial' ? 'amber' : 'red'}>
                            {f.status || 'Pending'}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ElevatedCard>

          <ElevatedCard title="Payment Receipts" subtitle="Official PDF fee receipts recorded for this student">
            {receipts.length === 0 ? (
              <div className="py-8 text-center space-y-1.5 text-slate-500">
                <Receipt className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-700">No fee receipts generated yet.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold bg-slate-50/50">
                      <th className="py-3 px-4">Receipt No</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Mode</th>
                      <th className="py-3 px-4 text-right">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {receipts.map((rec: any) => (
                      <tr key={rec._id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-bold text-slate-900">{rec.receiptNo || rec._id}</td>
                        <td className="py-3 px-4">{rec.paymentDate || new Date(rec.createdAt).toLocaleDateString()}</td>
                        <td className="py-3 px-4 font-bold text-emerald-700">₹{(rec.amountPaid || 0).toLocaleString()}</td>
                        <td className="py-3 px-4">{rec.paymentMode || 'Cash'}</td>
                        <td className="py-3 px-4 text-right">
                          <PillButton
                            variant="outline"
                            size="sm"
                            icon={<FileDown className="w-3.5 h-3.5" />}
                            onClick={() =>
                              downloadReceiptPdf({
                                receiptNumber: rec.receiptNo || rec._id,
                                studentName: studentDisplay.name,
                                studentRoll: studentDisplay.rollNo,
                                gradeClass: studentDisplay.grade,
                                paymentDate: rec.paymentDate || new Date().toLocaleDateString(),
                                amountPaid: rec.amountPaid || 0,
                                paymentMode: rec.paymentMode || 'Online',
                                category: rec.feeCategory || 'Fee Payment',
                              })
                            }
                          >
                            PDF
                          </PillButton>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ElevatedCard>
        </div>
      )}
    </div>
  );
};
