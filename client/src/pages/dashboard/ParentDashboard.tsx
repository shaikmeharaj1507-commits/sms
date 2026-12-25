import React, { useState, useEffect, useRef } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  Award,
  FileText,
  Clock,
  ShieldCheck,
  Bell,
  Eye,
  GraduationCap,
  CheckCircle2,
  CheckSquare,
  MessageSquare,
  Send,
  Loader2,
  X,
  Bus,
  Home,
  Phone,
  IndianRupee
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

export const ParentDashboard: React.FC = () => {
  const { user, refreshInstitutionProfile } = useAuth();
  const navigate = useNavigate();

  const [studentData, setStudentData] = useState<any>(null);
  const [awaitingApproval, setAwaitingApproval] = useState(false);
  const [approvalStatus, setApprovalStatus] = useState<'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [approvalRemark, setApprovalRemark] = useState('');
  const [checkingApproval, setCheckingApproval] = useState(false);
  const [approvalCheckFeedback, setApprovalCheckFeedback] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [notices, setNotices] = useState<any[]>([]);
  const [teacherMessages, setTeacherMessages] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [hostelRooms, setHostelRooms] = useState<any[]>([]);
  const [transportRoutes, setTransportRoutes] = useState<any[]>([]);
  const [feeSummary, setFeeSummary] = useState<{ totalAssessed: number; totalPaid: number; totalPending: number; status: string }>({
    totalAssessed: 0,
    totalPaid: 0,
    totalPending: 0,
    status: 'NO_FEE_PLAN',
  });
  const [liveTrips, setLiveTrips] = useState<any[]>([]);
  const [clinicVisits, setClinicVisits] = useState<any[]>([]);
  const [acknowledgingVisitId, setAcknowledgingVisitId] = useState<string | null>(null);
  const [selectedTeacherEmail, setSelectedTeacherEmail] = useState('');
  const [selectedTeacherName, setSelectedTeacherName] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('General Academics');
  const [quickReply, setQuickReply] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<any | null>(null);

  const [submittedAssignments, setSubmittedAssignments] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const initialLoadedRef = useRef(false);
  const isFetchingRef = useRef(false);

  const fetchChildPortalData = async (silent = false, forceCheck = false) => {
    if (isFetchingRef.current && !forceCheck) return;
    isFetchingRef.current = true;
    if (forceCheck) {
      setCheckingApproval(true);
    } else if (!silent && !initialLoadedRef.current) {
      setLoading(true);
    }

    try {
      // 1. Fetch authenticated parent's linked student profile via strict backend resolver
      const stuRes = await API.get('/students/me');
      const s = stuRes.data?.student || null;
      const nextStatus: 'PENDING' | 'APPROVED' | 'REJECTED' =
        stuRes.data?.parentApprovalStatus || (Boolean(stuRes.data?.awaitingApproval) || !s ? 'PENDING' : 'APPROVED');
      const nextRemark = stuRes.data?.parentApprovalRemark || '';
      const isPendingApproval = Boolean(stuRes.data?.awaitingApproval) || !s;

      setAwaitingApproval(isPendingApproval);
      setApprovalStatus(nextStatus);
      setApprovalRemark(nextRemark);
      setStudentData(s);

      if (forceCheck) {
        const checkedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        if (!isPendingApproval && s) {
          setApprovalCheckFeedback({
            type: 'success',
            text: `Approved & linked to ${s.name}! Unlocking your child's portal...`,
          });
          void refreshInstitutionProfile();
        } else if (nextStatus === 'REJECTED') {
          setApprovalCheckFeedback({
            type: 'error',
            text: `Checked at ${checkedAt}: Your parent portal request was declined.${nextRemark ? ` Reason: ${nextRemark}` : ''}`,
          });
        } else {
          setApprovalCheckFeedback({
            type: 'info',
            text: `Checked at ${checkedAt}: Still awaiting Principal & Institution Administrator approval.`,
          });
        }
      }

      if (isPendingApproval || !s) {
        localStorage.removeItem('eduos_student_type');
        setAssignments([]);
        setTeacherMessages([]);
        return;
      }

      void refreshInstitutionProfile();

      const type = s.studentType || 'Day Scholar';
      if (localStorage.getItem('eduos_student_type') !== type) {
        localStorage.setItem('eduos_student_type', type);
        window.dispatchEvent(new CustomEvent('eduos_student_type_changed', { detail: { studentType: type } }));
      }

      const studentClass = s.gradeClass || '';
      const studentSection = s.section || '';
      const studentEmail = s.email || '';

      // 2. Fetch live child data in parallel
      const [asgRes, subRes, notRes, msgRes, tchRes, roomRes, routeRes, feeRes, tripRes, healthRes] = await Promise.allSettled([
        API.get('/assignments'),
        API.get('/assignments/my-submissions'),
        API.get('/notices'),
        API.get('/communication/messages', { params: { studentEmail } }),
        API.get('/teachers'),
        API.get('/hostel/rooms'),
        API.get('/transport/routes'),
        API.get('/finance/my-invoices'),
        API.get('/transport/my-trip'),
        API.get('/health/my-child'),
      ]);

      if (asgRes.status === 'fulfilled') {
        const all = asgRes.value.data.assignments || [];
        const matching = all.filter((a: any) => {
          const matchClass =
            !a.gradeClass ||
            String(a.gradeClass).toUpperCase() === 'ALL' ||
            (studentClass && String(a.gradeClass).toLowerCase().trim() === String(studentClass).toLowerCase().trim());
          const matchSection =
            !a.section ||
            String(a.section).toUpperCase() === 'ALL' ||
            (studentSection && String(a.section).toLowerCase().trim() === String(studentSection).toLowerCase().trim());
          return matchClass && matchSection;
        });
        setAssignments(matching);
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

      if (notRes.status === 'fulfilled') {
        const allNotices = notRes.value.data.notices || [];
        const filteredNotices = allNotices.filter((n: any) => {
          const aud = (n.audience || '').toLowerCase();
          const isStaffOnly =
            aud.includes('teacher only') ||
            aud.includes('faculty only') ||
            aud.includes('admin only') ||
            aud.includes('staff only');
          return !isStaffOnly;
        });
        setNotices(filteredNotices);
      }

      if (msgRes.status === 'fulfilled') {
        setTeacherMessages(msgRes.value.data?.messages || []);
      }

      if (tchRes.status === 'fulfilled') {
        const list = tchRes.value.data?.teachers || [];
        setTeachers(list);
        if (list.length > 0 && !selectedTeacherEmail) {
          setSelectedTeacherEmail(list[0].email);
          setSelectedTeacherName(list[0].name);
          setSelectedSubject(list[0].subject || list[0].department || 'General Academics');
        }
      }

      if (roomRes.status === 'fulfilled') {
        setHostelRooms(roomRes.value.data?.rooms || []);
      }

      if (routeRes.status === 'fulfilled') {
        setTransportRoutes(routeRes.value.data?.routes || []);
      }

      if (feeRes.status === 'fulfilled' && feeRes.value.data?.feeSummary) {
        setFeeSummary(feeRes.value.data.feeSummary);
      }
      if (tripRes.status === 'fulfilled') {
        setLiveTrips(tripRes.value.data?.trips || []);
      }
      if (healthRes.status === 'fulfilled') {
        setClinicVisits(healthRes.value.data?.visits || []);
      }
    } catch (err) {
      console.error('Error fetching parent portal records:', err);
      setStudentData(null);
      setAwaitingApproval(true);
      if (forceCheck) {
        setApprovalCheckFeedback({
          type: 'error',
          text: 'Could not reach the server to verify approval status. Please try again.',
        });
      }
    } finally {
      initialLoadedRef.current = true;
      isFetchingRef.current = false;
      setCheckingApproval(false);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user?._id) return;
    fetchChildPortalData(false);

    const handleSilentRefresh = () => fetchChildPortalData(true);
    const handleStorage = (e: StorageEvent) => {
      if (
        e.key === 'eduos_student_profile_sync_ts' ||
        e.key === 'eduos_notices_sync_ts' ||
        e.key === 'eduos_messages_sync_ts' ||
        e.key === 'eduos_fee_sync_ts'
      ) {
        fetchChildPortalData(true);
      }
    };

    window.addEventListener('focus', handleSilentRefresh);
    window.addEventListener('eduos_student_profile_updated', handleSilentRefresh);
    window.addEventListener('eduos_student_type_changed', handleSilentRefresh);
    window.addEventListener('eduos_notices_updated', handleSilentRefresh);
    window.addEventListener('eduos_events_updated', handleSilentRefresh);
    window.addEventListener('eduos_messages_updated', handleSilentRefresh);
    window.addEventListener('storage', handleStorage);

    // Silent background sync every 15s (never toggles loading spinner, zero blinking)
    const timer = setInterval(() => {
      fetchChildPortalData(true);
    }, 15000);

    return () => {
      window.removeEventListener('focus', handleSilentRefresh);
      window.removeEventListener('eduos_student_profile_updated', handleSilentRefresh);
      window.removeEventListener('eduos_student_type_changed', handleSilentRefresh);
      window.removeEventListener('eduos_notices_updated', handleSilentRefresh);
      window.removeEventListener('eduos_events_updated', handleSilentRefresh);
      window.removeEventListener('eduos_messages_updated', handleSilentRefresh);
      window.removeEventListener('storage', handleStorage);
      clearInterval(timer);
    };
  }, [user?._id]);

  useRealtimeSync(
    ['student_updated', 'notice_updated', 'event_updated', 'finance_updated', 'hostel_updated', 'leave_updated', 'allocation_updated', 'parent_approval_updated', 'transport_updated', 'health_updated', 'exam_updated', 'gate_updated'],
    () => {
      fetchChildPortalData(true);
    }
  );

  const handleSendQuickReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickReply.trim() || sendingReply) return;

    setSendingReply(true);
    try {
      const studentEmail = studentData?.email || user?.studentEmail || user?.email;
      const res = await API.post('/communication/messages', {
        studentEmail,
        teacherEmail: selectedTeacherEmail,
        teacherName: selectedTeacherName,
        subject: selectedSubject,
        message: quickReply.trim(),
        category: 'Parent Query',
      });
      if (res.data?.data) {
        setTeacherMessages((prev) => [...prev, res.data.data]);
        setQuickReply('');
        localStorage.setItem('eduos_messages_sync_ts', String(Date.now()));
        window.dispatchEvent(new Event('eduos_messages_updated'));
      }
    } catch (err) {
      console.error('Error sending message to teacher:', err);
    } finally {
      setSendingReply(false);
    }
  };

  const childName = studentData?.name || 'Your Child';
  const childClass = studentData?.gradeClass || '-';
  const childSection = studentData?.section || '';
  const gradeDisplay = `${childClass}${childSection ? `-${childSection}` : ''}`;
  const rollNo = studentData?.rollNo || '-';
  const attendancePercent =
    studentData?.attendancePercent !== undefined && studentData?.attendancePercent !== null
      ? studentData.attendancePercent
      : null;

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



  if (!loading && (awaitingApproval || !studentData)) {
    const isRejected = approvalStatus === 'REJECTED';
    return (
      <div className="max-w-2xl mx-auto py-12 space-y-6">
        <ElevatedCard
          hoverable={false}
          className={`p-8 text-center space-y-4 border ${
            isRejected ? 'border-rose-200 bg-rose-50/40' : 'border-amber-200 bg-amber-50/40'
          }`}
        >
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto ${
              isRejected ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
            }`}
          >
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-black text-slate-900">
              {isRejected
                ? 'Parent Portal Access Declined'
                : 'No Linked Student Record Found'}
            </h2>
            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              {isRejected ? (
                <>
                  Your portal request for <strong>{user?.name}</strong> ({user?.email}) was declined by Administration.
                  {approvalRemark ? ` Reason: "${approvalRemark}".` : ''} Please contact the school office for assistance.
                </>
              ) : (
                <>
                  Your email (<strong>{user?.email}</strong>) is not linked to any enrolled student&apos;s{' '}
                  <strong>Parent Login Email</strong> yet. Ask your school&apos;s <strong>Institution Administrator</strong> to add this exact Parent Email and Password in your child&apos;s <strong>Student Details</strong>.
                </>
              )}
            </p>
          </div>
          {approvalCheckFeedback && (
            <div
              className={`max-w-md mx-auto px-4 py-2.5 rounded-xl text-xs font-bold border ${
                approvalCheckFeedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : approvalCheckFeedback.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#292D32]'
              }`}
            >
              {approvalCheckFeedback.text}
            </div>
          )}
          <div className="pt-2 flex justify-center gap-3">
            <PillButton
              variant="outline"
              size="sm"
              disabled={checkingApproval}
              onClick={() => void fetchChildPortalData(false, true)}
              icon={checkingApproval ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : undefined}
            >
              {checkingApproval ? 'Checking Status...' : 'Check Approval Status'}
            </PillButton>
            <PillButton variant="green" size="sm" onClick={() => navigate('/communication/notices')}>
              View Public Notice Board
            </PillButton>
          </div>
        </ElevatedCard>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Top Banner (No "Select Ward" button - securely bound to child's verified account) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">Parent &amp; Guardian Portal</h1>
            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Child Verified
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#D1FAE5] text-[#292D32] border border-[#A7F3D0]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#078653]" /> Live Academic Sync
            </span>
          </div>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            Ward: <strong>{childName}</strong> • {gradeDisplay} • Roll No: {rollNo} • Student ID:{' '}
            {studentData?.studentId || '-'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <Award className="w-4 h-4 text-emerald-600" /> Status: {studentData?.status || 'Active'}
          </span>
          <PillButton
            variant="outline"
            size="sm"
            icon={<MessageSquare className="w-4 h-4 text-emerald-600" />}
            onClick={() => navigate('/communication/messages')}
          >
            Open Teacher Chat
          </PillButton>
        </div>
      </div>

      {/* Child Profile & Institutional Enrollment Details */}
      <ElevatedCard
        title="Child Profile & Institutional Enrollment"
        subtitle="Verified enrollment, faculty advisor, and guardian records for your child"
      >
        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Loading child enrollment data...</span>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 pt-2 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Student Name</span>
              <span className="font-bold text-slate-900 mt-0.5 block">{childName}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Student ID</span>
              <span className="font-bold text-emerald-700 mt-0.5 block">{studentData?.studentId || '-'}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Class & Section</span>
              <span className="font-bold text-slate-900 mt-0.5 block">{gradeDisplay}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Roll Number</span>
              <span className="font-bold text-slate-900 mt-0.5 block">{rollNo}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Student Email</span>
              <span className="font-semibold text-slate-800 mt-0.5 block truncate">
                {studentData?.email || '-'}
              </span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Contact Phone</span>
              <span className="font-semibold text-slate-800 mt-0.5 block">{studentData?.phone || 'Not added'}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Registered Guardian</span>
              <span className="font-semibold text-slate-800 mt-0.5 block">
                {studentData?.parentName && studentData.parentName !== 'Not specified'
                  ? studentData.parentName
                  : user?.name || 'Parent / Guardian'}
              </span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Residential Address</span>
              <span className="font-semibold text-slate-800 mt-0.5 block truncate">
                {studentData?.address || 'Not provided'}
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
                ) : (
                  <>
                    <Bus className="w-3.5 h-3.5 text-amber-600" />
                    <span className="text-amber-800 font-black">Day Scholar</span>
                  </>
                )}
              </span>
            </div>
            {studentData?.studentType === 'Hostel' ? (
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 font-bold uppercase text-[10px] block">Campus Hostel</span>
                <span className="font-bold text-purple-700 mt-0.5 block truncate">
                  {studentData?.hostelBlock ? `${studentData.hostelBlock}${studentData.hostelRoom ? ` • ${studentData.hostelRoom}` : ''}` : 'Not assigned'}
                </span>
              </div>
            ) : (
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 font-bold uppercase text-[10px] block">Allocated Bus Route</span>
                <span className="font-bold text-amber-700 mt-0.5 block truncate">
                  {studentData?.busRoute || 'Not assigned'}
                </span>
              </div>
            )}
          </div>
        )}
      </ElevatedCard>

      {/* Live Bus Trip & Campus Clinic Sync (when active) */}
      {(liveTrips.length > 0 || clinicVisits.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {liveTrips.length > 0 && (
            <ElevatedCard title="Live School Bus Trip" subtitle="Updated in real time by Transport Manager">
              <div className="space-y-2 text-xs mt-1">
                {liveTrips.slice(0, 2).map((t: any) => (
                  <div key={t._id} className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{t.routeName} • {t.vehicleNo}</p>
                      <p className="text-[11px] text-slate-600">Current Stop: {t.currentStop}</p>
                    </div>
                    <Badge variant={t.status === 'COMPLETED' ? 'green' : 'amber'}>{t.status}</Badge>
                  </div>
                ))}
              </div>
            </ElevatedCard>
          )}
          {clinicVisits.length > 0 && (
            <ElevatedCard title="Campus Infirmary Alerts" subtitle="Privacy-scoped clinic logs for your child">
              <div className="space-y-2.5 text-xs mt-1">
                {clinicVisits.slice(0, 3).map((v: any) => (
                  <div key={v._id} className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900">
                          {v.specificCondition || v.symptoms}
                          {v.incidentCategory ? ` • ${v.incidentCategory}` : ''}
                        </p>
                        <p className="text-[11px] text-slate-600">
                          {v.locationOnCampus ? `${v.locationOnCampus} • ` : ''}
                          {v.severityLevel ? `${v.severityLevel} • ` : ''}
                          {new Date(v.incidentDateTime || v.checkInAt).toLocaleString('en-IN')}
                        </p>
                      </div>
                      <Badge variant={(v.currentStatus === 'Returned to Class' || v.disposition === 'RETURNED_TO_CLASS') ? 'green' : 'amber'}>
                        {v.currentStatus || String(v.disposition || '').replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    {(v.firstAidProvided?.length > 0 || v.medicationGiven) && (
                      <p className="text-[11px] text-slate-700">
                        {v.firstAidProvided?.length > 0 ? `First Aid: ${v.firstAidProvided.join(', ')}` : ''}
                        {v.firstAidProvided?.length > 0 && v.medicationGiven ? ' • ' : ''}
                        {v.medicationGiven ? `Medication: ${v.medicationGiven}` : ''}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <Badge variant={v.parentAcknowledgment === 'Verified' ? 'green' : 'amber'}>
                        Parent Ack: {v.parentAcknowledgment || 'Pending'}
                      </Badge>
                      {v.parentAcknowledgment !== 'Verified' && (
                        <button
                          type="button"
                          disabled={acknowledgingVisitId === v._id}
                          onClick={async () => {
                            setAcknowledgingVisitId(v._id);
                            try {
                              await API.patch(`/health/visits/${v._id}/acknowledge`);
                              await fetchChildPortalData(true);
                            } finally {
                              setAcknowledgingVisitId(null);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer disabled:opacity-50"
                        >
                          {acknowledgingVisitId === v._id ? 'Verifying...' : 'Verify Acknowledgment'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ElevatedCard>
          )}
        </div>
      )}

      {/* Academic Stat Cards Grid from Live Database */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Child Attendance"
          value={attendancePercent !== null ? `${attendancePercent}%` : 'Not Marked'}
          delayIndex={0}
          icon={<CheckSquare className="w-6 h-6" />}
          badgeText={attendancePercent === null ? 'Awaiting Faculty' : attendancePercent >= 75 ? 'Good Standing' : 'Needs Attention'}
          colorScheme="green"
        />
        <StatCard
          title="Enrolled Class & Section"
          value={gradeDisplay}
          delayIndex={1}
          icon={<GraduationCap className="w-6 h-6" />}
          badgeText={`Roll No: ${rollNo}`}
          colorScheme="blue"
        />
        <StatCard
          title="Coursework Assignments"
          value={`${assignments.length} Active`}
          delayIndex={2}
          icon={<FileText className="w-6 h-6" />}
          badgeText="Class Homework"
          colorScheme="amber"
        />
        <StatCard
          title="Faculty Notices & Circulars"
          value={`${notices.length} Circulars`}
          delayIndex={3}
          icon={<Bell className="w-6 h-6" />}
          badgeText="School Board"
          colorScheme="indigo"
        />
      </div>

      {/* Live Fees & Payment Status Card (INR) */}
      <ElevatedCard hoverable={false} className="p-5 dashboard-fade-up">
        <div className="space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#D1FAE5]/75 text-[#078653] border border-[#078653]/15 flex items-center justify-center shrink-0">
                <IndianRupee className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#292D32]">Fees &amp; Payment Standing</h3>
                <p className="text-xs text-[#64748B] tabular-nums">
                  Total Assessed: <strong>₹{feeSummary.totalAssessed.toLocaleString('en-IN')}</strong> • Paid:{' '}
                  <strong className="text-[#078653]">₹{feeSummary.totalPaid.toLocaleString('en-IN')}</strong> • Pending Due:{' '}
                  <strong className={feeSummary.totalPending > 0 ? 'text-amber-700' : 'text-[#078653]'}>
                    ₹{feeSummary.totalPending.toLocaleString('en-IN')}
                  </strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Badge variant={feeSummary.totalPending === 0 && feeSummary.totalAssessed > 0 ? 'green' : feeSummary.totalPending > 0 ? 'amber' : 'neutral'}>
                {feeSummary.status === 'PAID'
                  ? 'Fees Paid'
                  : feeSummary.status === 'PARTIALLY_PAID'
                  ? 'Partially Paid'
                  : feeSummary.status === 'UNPAID'
                  ? 'Payment Pending'
                  : 'No Invoice'}
              </Badge>
              <PillButton variant="outline" size="sm" onClick={() => navigate('/finance/invoices')}>
                View Fee Ledger &amp; Receipts →
              </PillButton>
            </div>
          </div>

          {feeSummary.totalAssessed > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#078653] to-emerald-500 transition-all duration-1000 ease-out"
                  style={{
                    width: `${Math.min(100, Math.round((feeSummary.totalPaid / Math.max(1, feeSummary.totalAssessed)) * 100))}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#64748B] tabular-nums">
                <span>Fee Settlement Progress</span>
                <span className="text-[#078653] font-bold">
                  {Math.min(100, Math.round((feeSummary.totalPaid / Math.max(1, feeSummary.totalAssessed)) * 100))}% Paid
                </span>
              </div>
            </div>
          )}
        </div>
      </ElevatedCard>

      {/* Parent-Teacher Direct Communication & Faculty Messages */}
      <ElevatedCard
        title="Teacher Communications & Child Reporting"
        subtitle="Direct progress remarks, attendance alerts, and academic updates sent by your child’s teachers"
        action={
          <PillButton
            variant="ghost"
            size="sm"
            onClick={() => navigate('/communication/messages')}
          >
            Full Chat History →
          </PillButton>
        }
      >
        <div className="space-y-4">
          {teacherMessages.length === 0 ? (
            <div className="py-8 text-center space-y-2 text-slate-500">
              <MessageSquare className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-semibold text-slate-700">No direct remarks received from teachers yet.</p>
              <p className="text-[11px] text-slate-400">
                When faculty publish academic progress remarks or attendance notes, they will appear here in real-time.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {teacherMessages.slice(-5).map((msg) => {
                const isFromTeacher = msg.senderRole === 'TEACHER' || msg.senderRole === 'PRINCIPAL';
                const timeStr = new Date(msg.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const dateStr = new Date(msg.createdAt).toLocaleDateString([], {
                  month: 'short',
                  day: 'numeric',
                });

                return (
                  <div
                    key={msg._id}
                    className={`p-3.5 rounded-2xl border text-xs ${
                      isFromTeacher
                        ? 'bg-[#ECFDF5]/80 border-[#A7F3D0]'
                        : 'bg-emerald-50/50 border-emerald-200/80'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-slate-900">{msg.senderName}</span>
                        <Badge variant={isFromTeacher ? 'blue' : 'green'}>
                          {isFromTeacher ? 'Class Teacher' : 'Parent'}
                        </Badge>
                        {msg.subject && (
                          <span className="text-[10px] font-bold text-[#078653] bg-[#D1FAE5] px-1.5 py-0.2 rounded-md">
                            {msg.subject}
                          </span>
                        )}
                        {msg.category && (
                          <span className="text-[10px] text-slate-500 font-medium">
                            • {msg.category}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-semibold text-slate-400">
                        {dateStr} at {timeStr}
                      </span>
                    </div>
                    <p className="text-slate-800 font-medium whitespace-pre-wrap">{msg.message}</p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Quick Select Teacher and Subject */}
          <div className="pt-2 flex flex-wrap items-center gap-2 text-xs border-t border-slate-100">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-500 uppercase">Select Teacher:</span>
              <select
                value={selectedTeacherEmail}
                onChange={(e) => {
                  const email = e.target.value;
                  setSelectedTeacherEmail(email);
                  const found = teachers.find((t: any) => t.email === email);
                  if (found) {
                    setSelectedTeacherName(found.name);
                    setSelectedSubject(found.subject || 'General Academics');
                  }
                }}
                className="px-2 py-1 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:border-emerald-500"
              >
                {teachers.length === 0 ? (
                  <option value="">No faculty available</option>
                ) : (
                  teachers.map((t: any) => (
                    <option key={t._id || t.email} value={t.email}>
                      {t.name} ({t.subject || 'Faculty'})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-500 uppercase">Subject:</span>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="px-2 py-1 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:border-emerald-500"
              >
                <option value="Mathematics">Mathematics</option>
                <option value="Physics">Physics</option>
                <option value="Chemistry">Chemistry</option>
                <option value="English">English</option>
                <option value="Computer Science">Computer Science</option>
                <option value="Biology">Biology</option>
                <option value="General Academics">General Academics</option>
              </select>
            </div>
          </div>

          {/* Quick Reply Form to Teacher */}
          <form onSubmit={handleSendQuickReply} className="flex items-center gap-2">
            <input
              type="text"
              value={quickReply}
              onChange={(e) => setQuickReply(e.target.value)}
              placeholder={`Send a message to ${selectedTeacherName} regarding ${selectedSubject}...`}
              className="flex-1 px-4 py-2 text-xs font-medium rounded-full border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            />
            <PillButton
              type="submit"
              variant="green"
              size="sm"
              disabled={sendingReply || !quickReply.trim()}
              icon={<Send className="w-3.5 h-3.5" />}
            >
              {sendingReply ? 'Sending...' : 'Send Message'}
            </PillButton>
          </form>
        </div>
      </ElevatedCard>

      {/* Section 1: Coursework & Assignments Posted by Teachers */}
      <ElevatedCard
        title="Active Assignments & Coursework"
        subtitle={`Coursework, projects, and homework posted by faculty members for ${childName}’s class`}
      >
        {assignments.length === 0 ? (
          <div className="py-10 text-center space-y-2 text-slate-500">
            <FileText className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-semibold text-slate-700">No active assignments posted.</p>
            <p className="text-[11px] text-slate-400">
              Assignments published by teachers for {gradeDisplay} will automatically sync here.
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

                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                          isSubmitted ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {isSubmitted ? 'Marked Done' : 'Pending'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ElevatedCard>

      {/* Section 2: Exclusive Enrollment Service (Hostel vs Transport for Child) */}
      {studentData?.studentType === 'Hostel' ? (
        <ElevatedCard
          title="Campus Hostel Residency & Facilities"
          subtitle="Your child's allocated residential quarters, room amenities, and hostel warden contact"
          action={
            <PillButton
              variant="outline"
              size="sm"
              icon={<Home className="w-3.5 h-3.5 text-purple-600" />}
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
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Room Capacity & Type</span>
              <p className="text-sm font-bold text-slate-900">{matchedRoom ? `${matchedRoom.type || 'Standard'} (${matchedRoom.capacity} beds)` : 'Standard Hostel Room'}</p>
              <p className="text-xs font-semibold text-slate-600">Status: {matchedRoom?.status || (studentData?.hostelRoom ? 'Allocated' : 'Pending')}</p>
            </div>
          </div>
        </ElevatedCard>
      ) : (
        <ElevatedCard
          title="Institutional Bus Transport & Commute Schedule"
          subtitle="Your child's allocated bus route, vehicle particulars, driver contact, and neighborhood stops"
          action={
            <PillButton
              variant="outline"
              size="sm"
              icon={<Bus className="w-3.5 h-3.5 text-amber-600" />}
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
      )}

      {/* Section 3: Faculty Announcements & School Circulars */}
      <ElevatedCard
        title="Faculty Announcements & School Circulars"
        subtitle="Circulars, advisories, and notices published by school administration and teachers for parents"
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
                    Audience: {notice.audience || 'Students & Parents'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </ElevatedCard>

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
                <span className="font-bold text-slate-900 mt-0.5 block">{selectedAssignment.teacherName || 'Faculty'}</span>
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

            <div className="flex items-center justify-end pt-2 border-t border-slate-100">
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
