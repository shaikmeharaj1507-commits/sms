import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  Calendar,
  Award,
  FileText,
  Clock,
  Sparkles,
  User,
  Phone,
  MapPin,
  Save,
  CheckCircle2,
  Edit3,
  Loader2,
  BookOpen,
  Bell,
  Check,
  X,
  Eye,
  GraduationCap,
  Bus,
  Home,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

export const StudentDashboard: React.FC = () => {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const [studentData, setStudentData] = useState<any>(null);
  const [timetablePeriods, setTimetablePeriods] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [notices, setNotices] = useState<any[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>(() => {
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const current = dayNames[new Date().getDay()];
    return current === 'Sunday' ? 'Monday' : current;
  });
  const [selectedAssignment, setSelectedAssignment] = useState<any | null>(null);
  const [submittedAssignments, setSubmittedAssignments] = useState<Record<string, boolean>>({});
  const [hostelRooms, setHostelRooms] = useState<any[]>([]);
  const [transportRoutes, setTransportRoutes] = useState<any[]>([]);
  const [officialReportCard, setOfficialReportCard] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saveError, setSaveError] = useState('');

  // Form fields for personal details
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    studentType: '',
    parentName: '',
    address: '',
    busRoute: '',
    busNumber: '',
    busStop: '',
    hostelBlock: '',
    hostelRoom: '',
  });

  const fetchStudentData = async () => {
    setLoading(true);
    try {
      const stuRes = await API.get('/students/me');
      const s = stuRes.data?.student;
      setStudentData(s);
      if (s) {
        const type = s.studentType || '';
        setFormData({
          name: s.name || user?.name || '',
          phone: s.phone || user?.phone || '',
          studentType: type,
          parentName: s.parentName === 'Not specified' ? '' : s.parentName || '',
          address: s.address || '',
          busRoute: s.busRoute || '',
          busNumber: s.busNumber || '',
          busStop: s.busStop || s.address || '',
          hostelBlock: s.hostelBlock || '',
          hostelRoom: s.hostelRoom || '',
        });
        if (type) localStorage.setItem('eduos_student_type', type);
        else localStorage.removeItem('eduos_student_type');
      }

      const studentClass = s?.gradeClass || '';
      const studentSection = s?.section || '';

      // Fetch live database collections in parallel
      const [timeRes, asgRes, subRes, notRes, roomRes, routeRes, rcRes] = await Promise.allSettled([
        API.get('/timetable', { params: { gradeClass: studentClass, section: studentSection } }),
        API.get('/assignments'),
        API.get('/assignments/my-submissions'),
        API.get('/notices'),
        API.get('/hostel/rooms'),
        API.get('/transport/routes'),
        API.get('/assessments/report-card'),
      ]);

      if (rcRes.status === 'fulfilled') {
        setOfficialReportCard(rcRes.value.data?.reportCard?.officialReportCard || null);
      } else {
        setOfficialReportCard(null);
      }

      if (subRes.status === 'fulfilled') {
        const subs = subRes.value.data.submissions || [];
        const map: Record<string, boolean> = {};
        subs.forEach((sub: any) => {
          const id = sub.assignmentId?._id || sub.assignmentId;
          if (id) map[String(id)] = true;
        });
        setSubmittedAssignments(map);
      }

      if (roomRes.status === 'fulfilled') {
        setHostelRooms(roomRes.value.data?.rooms || []);
      }

      if (routeRes.status === 'fulfilled') {
        setTransportRoutes(routeRes.value.data?.routes || []);
      }

      if (timeRes.status === 'fulfilled') {
        const allTimetable = timeRes.value.data.timetable || [];
        const matchingTimetable = allTimetable.filter((t: any) => {
          const matchClass =
            !t.gradeClass ||
            String(t.gradeClass).toUpperCase() === 'ALL' ||
            String(t.gradeClass).toLowerCase().trim() === String(studentClass).toLowerCase().trim();
          const matchSection =
            !t.section ||
            String(t.section).toUpperCase() === 'ALL' ||
            String(t.section).toLowerCase().trim() === String(studentSection).toLowerCase().trim();
          return matchClass && matchSection;
        });
        setTimetablePeriods(matchingTimetable);
      }

      if (asgRes.status === 'fulfilled') {
        const all = asgRes.value.data.assignments || [];
        const matching = all.filter((a: any) => {
          const matchClass =
            !a.gradeClass ||
            String(a.gradeClass).toUpperCase() === 'ALL' ||
            String(a.gradeClass).toLowerCase().trim() === String(studentClass).toLowerCase().trim();
          const matchSection =
            !a.section ||
            String(a.section).toUpperCase() === 'ALL' ||
            String(a.section).toLowerCase().trim() === String(studentSection).toLowerCase().trim();
          return matchClass && matchSection;
        });
        setAssignments(matching);
      }

      if (notRes.status === 'fulfilled') {
        const allNotices = notRes.value.data.notices || [];
        const studentNotices = allNotices.filter((n: any) => {
          const aud = (n.audience || '').toLowerCase();
          const isStaffOnly =
            aud.includes('teacher only') ||
            aud.includes('faculty only') ||
            aud.includes('admin only') ||
            aud.includes('staff only');
          return !isStaffOnly;
        });
        setNotices(studentNotices);
      }
    } catch (err) {
      console.error('Error fetching student dashboard records:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchStudentData();
    }

    const handleProfileUpdate = () => {
      fetchStudentData();
    };

    window.addEventListener('eduos_student_profile_updated', handleProfileUpdate);
    window.addEventListener('eduos_student_type_changed', handleProfileUpdate);
    window.addEventListener('eduos_notices_updated', handleProfileUpdate);
    window.addEventListener('eduos_events_updated', handleProfileUpdate);
    window.addEventListener('eduos_academics_updated', handleProfileUpdate);
    window.addEventListener('storage', handleProfileUpdate);

    return () => {
      window.removeEventListener('eduos_student_profile_updated', handleProfileUpdate);
      window.removeEventListener('eduos_student_type_changed', handleProfileUpdate);
      window.removeEventListener('eduos_notices_updated', handleProfileUpdate);
      window.removeEventListener('eduos_events_updated', handleProfileUpdate);
      window.removeEventListener('eduos_academics_updated', handleProfileUpdate);
      window.removeEventListener('storage', handleProfileUpdate);
    };
  }, [user]);

  useRealtimeSync(
    ['student_updated', 'notice_updated', 'event_updated', 'finance_updated', 'hostel_updated', 'allocation_updated', 'leave_updated', 'report_card_updated'],
    () => {
      fetchStudentData();
    }
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess('');
    setSaveError('');

    try {
      const res = await API.put('/students/me', {
        name: formData.name,
        phone: formData.phone,
        parentName: formData.parentName,
        address: formData.address,
      });
      const updatedStudent = res.data.student;
      if (updatedStudent) {
        setStudentData(updatedStudent);
        updateUser({ name: updatedStudent.name, phone: updatedStudent.phone });
        setFormData((prev) => ({
          ...prev,
          name: updatedStudent.name,
          phone: updatedStudent.phone || '',
          studentType: updatedStudent.studentType || '',
          parentName: updatedStudent.parentName === 'Not specified' ? '' : updatedStudent.parentName || '',
          address: updatedStudent.address || '',
          busRoute: updatedStudent.busRoute || '',
          busNumber: updatedStudent.busNumber || '',
          busStop: updatedStudent.busStop || '',
          hostelBlock: updatedStudent.hostelBlock || '',
          hostelRoom: updatedStudent.hostelRoom || '',
        }));
        localStorage.setItem('eduos_student_profile', JSON.stringify(updatedStudent));
        window.dispatchEvent(
          new CustomEvent('eduos_student_type_changed', { detail: { studentType: updatedStudent.studentType } })
        );
        window.dispatchEvent(
          new CustomEvent('eduos_student_profile_updated', { detail: { student: updatedStudent } })
        );
      }

      setSaveSuccess('Student profile saved successfully!');
      setIsEditing(false);
      setTimeout(() => setSaveSuccess(''), 4000);
    } catch (err: any) {
      setSaveError(err.response?.data?.message || 'Failed to save student profile.');
    } finally {
      setSaving(false);
    }
  };

  const toggleAssignmentSubmission = async (id: string) => {
    try {
      await API.post(`/assignments/${id}/submit`, {
        remarks: 'Submitted via Student Portal',
      });
      setSubmittedAssignments((prev) => ({
        ...prev,
        [id]: true,
      }));
    } catch (err) {
      console.error('Failed to submit assignment:', err);
    }
  };

  const studentName = studentData?.name || user?.name || 'Student';
  const studentClass = studentData?.gradeClass || 'Not assigned';
  const studentSection = studentData?.section || '';
  const gradeDisplay = `${studentClass}${studentSection ? `-${studentSection}` : ''}`;
  const rollNo = studentData?.rollNo || '-';

  const matchedRoom = hostelRooms.find(
    (r: any) =>
      (studentData?.hostelBlock && r.blockName === studentData.hostelBlock) ||
      (studentData?.hostelRoom && r.roomNo === studentData.hostelRoom)
  );
  const matchedRoute = transportRoutes.find(
    (r: any) =>
      (studentData?.busRoute && r.routeName === studentData.busRoute) ||
      (studentData?.busNumber && r.busNumber === studentData.busNumber)
  );
  const uniqueHostelBlocks = Array.from(new Set(hostelRooms.map((r: any) => r.blockName).filter(Boolean)));

  // Filter timetable strictly to student's class and section
  const studentTimetable = timetablePeriods.filter(
    (t) =>
      (!t.gradeClass || String(t.gradeClass).toLowerCase().trim() === String(studentClass).toLowerCase().trim()) &&
      (!t.section || !studentSection || String(t.section).toLowerCase().trim() === String(studentSection).toLowerCase().trim())
  );
  const dayClasses = studentTimetable.filter((t) => t.day === selectedDay);
  const displayClasses =
    dayClasses.length > 0 ? dayClasses : studentTimetable.filter((t) => t.day === 'Monday');

  const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  return (
    <div className="space-y-8 pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">Student Portal</h1>
            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" /> Active Student
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#D1FAE5] text-[#292D32] border border-[#A7F3D0]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#078653]" /> Live Teacher Uploads
            </span>
          </div>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            {studentName} • {gradeDisplay} • Roll No: {rollNo} • Student ID:{' '}
            {studentData?.studentId || '-'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <Award className="w-4 h-4 text-emerald-600" /> Status: {studentData?.status || 'Active'}
          </span>
          <PillButton
            variant={isEditing ? 'outline' : 'green'}
            size="sm"
            icon={isEditing ? undefined : <Edit3 className="w-3.5 h-3.5" />}
            onClick={() => setIsEditing(!isEditing)}
          >
            {isEditing ? 'Cancel Editing' : 'Edit Profile'}
          </PillButton>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {saveError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
          {saveError}
        </div>
      )}

      {/* Editable or Display Profile Card */}
      <ElevatedCard
        title="Student Profile & Enrollment Record"
        subtitle="Your verified institutional enrollment and guardian details"
        action={
          !isEditing && (
            <PillButton
              variant="ghost"
              size="sm"
              icon={<Edit3 className="w-3.5 h-3.5" />}
              onClick={() => setIsEditing(true)}
            >
              Update Information
            </PillButton>
          )
        }
      >
        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Loading profile...</span>
          </div>
        ) : isEditing ? (
          <form onSubmit={handleSaveProfile} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Student Name</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full pl-9 pr-3 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div className="md:col-span-2 lg:col-span-3 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div>
                    <p className="text-xs font-black text-slate-900">Enrollment details are managed by your institution</p>
                    <p className="mt-1 text-[11px] text-slate-600">
                      Student ID, roll number, class, section, and residential type stay tied to your official record. Contact the school office to correct them.
                    </p>
                    <p className="mt-2 text-[11px] font-bold text-emerald-900">
                      ID: {studentData?.studentId || 'Pending'} · Roll: {studentData?.rollNo || 'Pending'} · Class: {studentData?.gradeClass || 'Not assigned'}{studentData?.section ? ` / ${studentData.section}` : ''} · {studentData?.studentType || 'Residential type not recorded'}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Parent / Guardian Name</label>
                <input
                  type="text"
                  placeholder="Guardian's full name"
                  value={formData.parentName}
                  onChange={(e) => setFormData({ ...formData, parentName: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="tel"
                    placeholder="+91 ..."
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full pl-9 pr-3 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div className="md:col-span-2 lg:col-span-3">
                <label className="block text-xs font-bold text-slate-700 mb-1">Residential Address</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="City, State, Country"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full pl-9 pr-3 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              {/* Residential category is managed from the official enrollment record. */}
              <div className="md:col-span-2 lg:col-span-3 p-4 bg-slate-50/90 rounded-2xl border border-slate-200 space-y-3">
                <div>
                  <label className="block text-xs font-black text-slate-900">
                    Residential type
                  </label>
                  <p className="text-[11px] text-slate-500">
                    This is read from your official enrollment. If it is missing or incorrect, contact your institution so your transport or hostel access is set up correctly.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled
                    className={`p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 cursor-pointer ${
                      formData.studentType === 'Day Scholar'
                        ? 'bg-amber-50/90 border-amber-300 ring-2 ring-amber-400 shadow-xs'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                        formData.studentType === 'Day Scholar'
                          ? 'bg-amber-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Bus className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-black text-slate-900">Day Scholar</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Commuting from home via Institutional Transport. Enables the Bus Transport module.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled
                    className={`p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 cursor-pointer ${
                      formData.studentType === 'Hostel'
                        ? 'bg-purple-50/90 border-purple-300 ring-2 ring-purple-400 shadow-xs'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                        formData.studentType === 'Hostel'
                          ? 'bg-purple-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Home className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-black text-slate-900">Hostel Resident</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Living on campus in student residency hostels. Enables the Hostel Residency module.
                      </p>
                    </div>
                  </button>
                </div>

                {formData.studentType === 'Day Scholar' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200/60">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Allocated Bus Route
                      </label>
                      <select
                        disabled
                        value={formData.busRoute}
                        onChange={(e) => {
                          const routeName = e.target.value;
                          const matched = transportRoutes.find((r: any) => r.routeName === routeName);
                          setFormData({
                            ...formData,
                            busRoute: routeName,
                            busNumber: matched?.busNumber || formData.busNumber,
                          });
                        }}
                        className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                      >
                        <option value="">-- Select Transport Route --</option>
                        {transportRoutes.map((r: any) => (
                          <option key={r._id} value={r.routeName}>
                            {r.routeName} {r.busNumber ? `(${r.busNumber})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Pickup Point / Landmark Near Address
                      </label>
                      <input
                        disabled
                        type="text"
                        placeholder="e.g. Near Metro Station / Main Market"
                        value={formData.busStop}
                        onChange={(e) => setFormData({ ...formData, busStop: e.target.value })}
                        className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                      />
                    </div>
                  </div>
                ) : formData.studentType === 'Hostel' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200/60">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Hostel Residency Block
                      </label>
                      <select
                        disabled
                        value={formData.hostelBlock}
                        onChange={(e) => setFormData({ ...formData, hostelBlock: e.target.value })}
                        className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                      >
                        <option value="">-- Select Hostel Block --</option>
                        {uniqueHostelBlocks.map((block: string) => (
                          <option key={block} value={block}>
                            {block}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Allocated Room Number
                      </label>
                      <input
                        disabled
                        type="text"
                        placeholder="e.g. Room 204"
                        value={formData.hostelRoom}
                        onChange={(e) => setFormData({ ...formData, hostelRoom: e.target.value })}
                        className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                      />
                    </div>
                  </div>
                ) : (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
                    Residential type is not recorded yet. Transport and hostel information will appear after your institution updates your enrollment.
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <PillButton type="button" variant="outline" size="sm" onClick={() => setIsEditing(false)}>
                Cancel
              </PillButton>
              <PillButton
                type="submit"
                variant="green"
                size="sm"
                disabled={saving}
                icon={<Save className="w-4 h-4" />}
              >
                {saving ? 'Saving...' : 'Save Profile'}
              </PillButton>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 pt-2 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Full Name</span>
              <span className="font-bold text-slate-900 mt-0.5 block">
                {studentData?.name || user?.name || 'N/A'}
              </span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Student ID</span>
              <span className="font-bold text-emerald-700 mt-0.5 block">{studentData?.studentId || 'N/A'}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Class & Section</span>
              <span className="font-bold text-slate-900 mt-0.5 block">
                {studentData?.gradeClass || 'Not assigned'}{' '}
                {studentData?.section ? `- ${studentData.section}` : ''}
              </span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Roll Number</span>
              <span className="font-bold text-slate-900 mt-0.5 block">{studentData?.rollNo || 'N/A'}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Email</span>
              <span className="font-semibold text-slate-800 mt-0.5 block truncate">
                {studentData?.email || user?.email}
              </span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Phone</span>
              <span className="font-semibold text-slate-800 mt-0.5 block">{studentData?.phone || 'Not added'}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Guardian</span>
              <span className="font-semibold text-slate-800 mt-0.5 block">
                {studentData?.parentName || 'Not added'}
              </span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Address</span>
              <span className="font-semibold text-slate-800 mt-0.5 block truncate">
                {studentData?.address || 'Not added'}
              </span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Enrollment Type</span>
              <span className="font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
                {studentData?.studentType === 'Hostel' ? (
                  <>
                    <Home className="w-3.5 h-3.5 text-purple-600" />
                    <span className="text-purple-800 font-black">Hostel Resident</span>
                  </>
                ) : studentData?.studentType === 'Day Scholar' ? (
                  <>
                    <Bus className="w-3.5 h-3.5 text-amber-600" />
                    <span className="text-amber-800 font-black">Day Scholar</span>
                  </>
                ) : (
                  <span className="font-semibold text-slate-500">Not recorded</span>
                )}
              </span>
            </div>
            {studentData?.studentType === 'Hostel' ? (
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 font-bold uppercase text-[10px] block">Hostel Residency</span>
                <span className="font-bold text-purple-700 mt-0.5 block truncate">
                  {studentData?.hostelBlock ? `${studentData.hostelBlock}${studentData.hostelRoom ? ` • ${studentData.hostelRoom}` : ''}` : 'Not assigned'}
                </span>
              </div>
            ) : studentData?.studentType === 'Day Scholar' ? (
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 font-bold uppercase text-[10px] block">Allocated Bus Route</span>
                <span className="font-bold text-amber-700 mt-0.5 block truncate">
                  {studentData?.busRoute || 'Not assigned'}
                </span>
              </div>
            ) : (
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 font-bold uppercase text-[10px] block">Campus Services</span>
                <span className="font-semibold text-slate-500 mt-0.5 block">Enrollment details pending</span>
              </div>
            )}
          </div>
        )}
      </ElevatedCard>

      {/* Academic Stat Cards Grid from Live Database */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Enrolled Class & Section"
          value={`${studentClass}${studentSection ? ` - ${studentSection}` : ''}`}
          delayIndex={0}
          icon={<GraduationCap className="w-6 h-6" />}
          badgeText={`Roll No: ${rollNo}`}
          colorScheme="green"
        />
        <StatCard
          title="Coursework Assignments"
          value={`${assignments.length} Active`}
          delayIndex={1}
          icon={<FileText className="w-6 h-6" />}
          badgeText="Class Coursework"
          colorScheme="amber"
        />
        <StatCard
          title="Weekly Lecture Slots"
          value={`${studentTimetable.length} Periods`}
          delayIndex={2}
          icon={<Calendar className="w-6 h-6" />}
          badgeText="Class Schedule"
          colorScheme="blue"
        />
        <StatCard
          title="Faculty Notices"
          value={`${notices.length} Circulars`}
          delayIndex={3}
          icon={<Bell className="w-6 h-6" />}
          badgeText="School Board"
          colorScheme="indigo"
        />
      </div>

      {/* Live Information Sections (Report Card, Coursework, Timetable, Notices) */}
      <div className="space-y-6">
        {/* Section 0: Allocated Official Report Card & Admin Review */}
        <ElevatedCard
          title="Official Report Card & Admin Review"
          subtitle="Verified subject marks and administrative review confirmed by your Institution Admin"
          action={
            <PillButton
              variant="outline"
              size="sm"
              onClick={() => navigate('/assessments')}
            >
              Open Full Report Card →
            </PillButton>
          }
        >
          {officialReportCard ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Term</span>
                  <span className="font-black text-[#292D32] mt-0.5 block">{officialReportCard.examTerm || 'Official Report Card'}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Total Score</span>
                  <span className="font-black text-[#292D32] tabular-nums mt-0.5 block">
                    {officialReportCard.totalMarks} / {officialReportCard.maxTotalMarks}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]">
                  <span className="text-[10px] font-bold uppercase text-[#078653] block">Percentage</span>
                  <span className="font-black text-[#078653] tabular-nums mt-0.5 block">{officialReportCard.percentage}%</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Overall Grade</span>
                  <span className="font-black text-[#078653] mt-0.5 block">Grade {officialReportCard.grade}</span>
                </div>
              </div>

              {Array.isArray(officialReportCard.subjects) && officialReportCard.subjects.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 text-xs">
                  {officialReportCard.subjects.map((sub: any) => (
                    <div key={sub.name} className="p-2.5 rounded-xl bg-white border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-500 block truncate">{sub.name}</span>
                      <span className="text-sm font-black text-[#292D32] tabular-nums">
                        {sub.marks} <span className="text-[10px] font-normal text-slate-400">/ {sub.maxMarks}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="p-3.5 rounded-2xl bg-[#ECFDF5]/60 border border-[#A7F3D0] space-y-1">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-[#078653]">Review</h4>
                <p className="text-xs font-semibold text-[#0F172A] leading-relaxed">
                  {officialReportCard.adminReview || 'Confirmed by Institution Admin.'}
                </p>
                {officialReportCard.reviewedBy && (
                  <p className="text-[10px] font-semibold text-slate-500">
                    Confirmed by {officialReportCard.reviewedBy}
                    {officialReportCard.reviewedAt ? ` • ${new Date(officialReportCard.reviewedAt).toLocaleDateString('en-IN')}` : ''}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="py-6 text-center space-y-1.5 text-slate-500">
              <Award className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-semibold text-slate-700">Your Official Report Card is awaiting admin confirmation.</p>
              <p className="text-[11px] text-slate-400">
                Once Institution Admin confirms your marks and adds their review, it will update here in real time.
              </p>
            </div>
          )}
        </ElevatedCard>

        {/* Section 1: Coursework & Assignments Posted by Teachers */}
        <ElevatedCard
          title="Active Assignments & Coursework"
          subtitle="Coursework, projects, and homework posted by faculty members for your class"
        >
          {assignments.length === 0 ? (
            <div className="py-10 text-center space-y-2 text-slate-500">
              <FileText className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-semibold text-slate-700">No active assignments posted.</p>
              <p className="text-[11px] text-slate-400">
                Assignments published by teachers in the Coursework module will automatically sync to your portal.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {assignments.map((asg) => {
                const isSubmitted = submittedAssignments[asg._id];
                return (
                  <div
                    key={asg._id}
                    className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80 flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-200/60 px-2.5 py-0.5 rounded-full">
                          {asg.subject}
                        </span>
                        <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-amber-600" /> Due: {asg.deadline}
                        </span>
                      </div>
                      <h4 className="text-sm font-black text-slate-900 mt-2">{asg.title}</h4>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                        {asg.description || 'No detailed instructions attached.'}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-amber-200/70 space-y-2 text-xs">
                      <div className="flex items-center justify-between text-slate-600">
                        <span>
                          Points: <strong className="text-slate-900">{asg.totalPoints || 100}</strong>
                        </span>
                        <span className="font-semibold text-slate-700">
                          Teacher: <strong>{asg.teacherName || 'Faculty'}</strong>
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <PillButton
                          variant="ghost"
                          size="sm"
                          icon={<Eye className="w-3.5 h-3.5" />}
                          onClick={() => setSelectedAssignment(asg)}
                        >
                          View Details
                        </PillButton>

                        <PillButton
                          variant={isSubmitted ? 'green' : 'outline'}
                          size="sm"
                          icon={isSubmitted ? <Check className="w-3.5 h-3.5" /> : undefined}
                          onClick={() => toggleAssignmentSubmission(asg._id)}
                        >
                          {isSubmitted ? 'Submitted' : 'Mark as Done'}
                        </PillButton>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ElevatedCard>

        {/* Section 2: Class Timetable & Schedule (Allocated strictly for student's class) */}
        <ElevatedCard
          title={`Class Timetable (${studentClass} - Section ${studentSection})`}
          subtitle={`Real-time lecture slots and classroom venues scheduled strictly for ${studentClass} - Section ${studentSection}`}
          action={
            <PillButton
              variant="ghost"
              size="sm"
              onClick={() => navigate('/timetable/class')}
            >
              Full Timetable View →
            </PillButton>
          }
        >
          {/* Day selection tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-3 mb-2">
            {daysOfWeek.map((day) => {
              const count = studentTimetable.filter((t) => t.day === day).length;
              return (
                <button
                  key={day}
                  onClick={() => setSelectedDay(day)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 ${
                    selectedDay === day
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {day} {count > 0 && `(${count})`}
                </button>
              );
            })}
          </div>

          {displayClasses.length === 0 ? (
            <div className="py-10 text-center space-y-2 text-slate-500">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-semibold text-slate-700">
                No lecture periods scheduled for {selectedDay}.
              </p>
              <p className="text-[11px] text-slate-400">
                Periods scheduled by teachers in the Faculty Timetable Master will automatically show here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {displayClasses.map((period, idx) => (
                <div
                  key={period._id || idx}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#D1FAE5] text-[#078653] font-black flex items-center justify-center text-xs shrink-0">
                      P{period.periodNumber || idx + 1}
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-slate-900">
                        {period.subject} — {period.gradeClass}
                        {period.section ? `-${period.section}` : ''}
                      </h4>
                      <p className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>{period.timeSlot}</span>
                        <span>•</span>
                        <span>{period.room}</span>
                      </p>
                      <p className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                        Teacher: {period.teacherName}
                      </p>
                    </div>
                  </div>
                  <Badge variant="blue">{period.day}</Badge>
                </div>
              ))}
            </div>
          )}
        </ElevatedCard>

        {/* Section 4: Faculty Announcements & School Circulars */}
        <ElevatedCard
          title="Faculty Announcements & School Circulars"
          subtitle="Circulars, advisories, and notices uploaded by teachers and administration for students"
        >
          {notices.length === 0 ? (
            <div className="py-8 text-center space-y-2 text-slate-500">
              <Bell className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-semibold text-slate-700">No active circulars on the board.</p>
              <p className="text-[11px] text-slate-400">
                Announcements published by teachers and school staff will appear here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {notices.map((notice) => (
                <div
                  key={notice._id}
                  className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <Badge
                      variant={
                        notice.priority === 'High' || notice.priority === 'Urgent' ? 'red' : 'green'
                      }
                    >
                      {notice.priority || 'General'}
                    </Badge>
                    <span className="text-[11px] font-semibold text-slate-400">{notice.date}</span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">{notice.title}</h4>
                  <p className="text-xs text-slate-600 whitespace-pre-wrap">{notice.content}</p>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      Posted by: <strong className="text-slate-800">{notice.author}</strong>
                    </span>
                    <span className="font-semibold text-emerald-700">
                      Audience: {notice.audience || 'Students'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ElevatedCard>

        {/* Section 5: Exclusive Enrollment Service (Hostel vs Transport) */}
        {studentData?.studentType === 'Hostel' ? (
          <ElevatedCard
            title="Campus Hostel Residency & Facilities"
            subtitle="Your allocated residential quarters, room amenities, and hostel warden contact"
            action={
              <PillButton
                variant="outline"
                size="sm"
                icon={<Home className="w-3.5 h-3.5" />}
                onClick={() => navigate('/hostel/buildings')}
              >
                View Hostel Details
              </PillButton>
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              <div className="p-4 rounded-2xl bg-purple-50/80 border border-purple-200/60 space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-purple-700">Residential Quarters</span>
                <p className="text-sm font-black text-slate-900">{studentData?.hostelBlock || 'Not assigned'}</p>
                <p className="text-xs font-bold text-purple-800">{studentData?.hostelRoom || 'Room pending allocation'}</p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Chief Warden Contact</span>
                <p className="text-sm font-bold text-slate-900">{matchedRoom?.wardenName || 'Hostel Administration'}</p>
                <p className="text-xs font-semibold text-slate-600 flex items-center gap-1.5 mt-0.5">
                  <Phone className="w-3 h-3 text-emerald-600" /> {matchedRoom?.wardenPhone || 'Contact via portal notices'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Room Capacity & Status</span>
                <p className="text-sm font-bold text-slate-900">{matchedRoom ? `${matchedRoom.type || 'Standard'} (${matchedRoom.capacity} beds)` : 'Standard Hostel Room'}</p>
                <p className="text-xs font-semibold text-slate-600">Status: {matchedRoom?.status || (studentData?.hostelRoom ? 'Allocated' : 'Pending')}</p>
              </div>
            </div>
          </ElevatedCard>
        ) : studentData?.studentType === 'Day Scholar' ? (
          <ElevatedCard
            title="Institutional Bus Transport & Commute Schedule"
            subtitle="Your allocated bus route, vehicle particulars, driver contact, and neighborhood stops"
            action={
              <PillButton
                variant="outline"
                size="sm"
                icon={<Bus className="w-3.5 h-3.5" />}
                onClick={() => navigate('/transport/routes')}
              >
                View Transport Routes
              </PillButton>
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200/60 space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-700">Allocated Fleet Route</span>
                <p className="text-sm font-black text-slate-900">{studentData?.busRoute || 'Not assigned'}</p>
                <p className="text-xs font-bold text-amber-800">Bus: {studentData?.busNumber || matchedRoute?.busNumber || 'Not assigned'}</p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Route Driver & Contact</span>
                <p className="text-sm font-bold text-slate-900">{matchedRoute?.driverName || 'Transport Desk'}</p>
                <p className="text-xs font-semibold text-slate-600 flex items-center gap-1.5 mt-0.5">
                  <Phone className="w-3 h-3 text-emerald-600" /> {matchedRoute?.driverPhone || 'Contact via transport desk'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Pickup & Drop Timings</span>
                <p className="text-sm font-bold text-slate-900">Morning Pickup: {matchedRoute?.morningPickup || 'Per route schedule'}</p>
                <p className="text-xs font-semibold text-slate-600">Evening Drop: {matchedRoute?.eveningDrop || 'Campus gate'}</p>
              </div>
            </div>
          </ElevatedCard>
        ) : (
          <ElevatedCard title="Campus services" subtitle="Services are shown after your institution completes your enrollment details">
            <p className="text-sm text-slate-600">Your residential type has not been recorded. Ask your institution to update your student record to enable the right transport or hostel tools.</p>
          </ElevatedCard>
        )}
      </div>

      {/* Assignment Details Modal */}
      {selectedAssignment && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">{selectedAssignment.title}</h3>
                  <span className="text-xs font-bold text-amber-700">{selectedAssignment.subject}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAssignment(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Due Date</span>
                <span className="font-bold text-slate-900 mt-0.5 block">{selectedAssignment.deadline}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Total Marks</span>
                <span className="font-bold text-emerald-700 mt-0.5 block">{selectedAssignment.totalPoints || 100}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Assigned Faculty</span>
                <span className="font-bold text-slate-900 mt-0.5 block">{selectedAssignment.teacherName || 'Teacher'}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Submission Status</span>
                <span className={`font-bold mt-0.5 block ${submittedAssignments[selectedAssignment._id] ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {submittedAssignments[selectedAssignment._id] ? 'Submitted' : 'Pending Submission'}
                </span>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl text-xs space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                Teacher Instructions & Coursework Details
              </span>
              <p className="text-slate-800 font-medium whitespace-pre-wrap leading-relaxed">
                {selectedAssignment.description || 'No additional instructions provided by teacher.'}
              </p>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <PillButton
                variant={submittedAssignments[selectedAssignment._id] ? 'outline' : 'green'}
                size="sm"
                icon={submittedAssignments[selectedAssignment._id] ? <Check className="w-4 h-4" /> : undefined}
                onClick={() => toggleAssignmentSubmission(selectedAssignment._id)}
              >
                {submittedAssignments[selectedAssignment._id] ? 'Mark as Not Done' : 'Mark as Completed'}
              </PillButton>

              <PillButton variant="outline" size="sm" onClick={() => setSelectedAssignment(null)}>
                Close
              </PillButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
