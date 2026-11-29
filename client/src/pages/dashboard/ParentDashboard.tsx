import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  Award,
  FileText,
  Clock,
  Sparkles,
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
  Phone
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';

export const ParentDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [studentData, setStudentData] = useState<any>(null);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [notices, setNotices] = useState<any[]>([]);
  const [teacherMessages, setTeacherMessages] = useState<any[]>([]);
  const [selectedTeacherEmail, setSelectedTeacherEmail] = useState('sunita.rao@apexacademy.edu');
  const [selectedTeacherName, setSelectedTeacherName] = useState('Dr. Sunita Rao');
  const [selectedSubject, setSelectedSubject] = useState('Mathematics');
  const [quickReply, setQuickReply] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<any | null>(null);

  const [submittedAssignments] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('eduos_student_submissions');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [loading, setLoading] = useState(true);

  const fetchChildPortalData = async () => {
    setLoading(true);
    try {
      // 1. Fetch authenticated child's profile via student endpoint
      const stuRes = await API.get('/students/me');
      const s = stuRes.data?.student;
      setStudentData(s);

      const type = s?.studentType || 'Day Scholar';
      localStorage.setItem('eduos_student_type', type);

      const studentClass = s?.gradeClass || 'Grade 10';
      const studentSection = s?.section || 'A';
      const studentEmail = s?.email || user?.studentEmail || user?.email;

      // 2. Fetch live child data: Assignments, Notices, Parent-Teacher Messages
      const [asgRes, notRes, msgRes] = await Promise.allSettled([
        API.get('/assignments'),
        API.get('/notices'),
        API.get('/communication/messages', { params: { studentEmail } }),
      ]);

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
    } catch (err) {
      console.error('Error fetching parent portal records:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchChildPortalData();

    // Instant real-time synchronization whenever student updates their profile or window gains focus
    const handleProfileUpdate = () => {
      fetchChildPortalData();
    };

    window.addEventListener('focus', handleProfileUpdate);
    window.addEventListener('eduos_student_profile_updated', handleProfileUpdate);
    window.addEventListener('eduos_student_type_changed', handleProfileUpdate);
    window.addEventListener('storage', handleProfileUpdate);

    // Refresh every 15 seconds to ensure any newly uploaded student data appears automatically
    const timer = setInterval(() => {
      fetchChildPortalData();
    }, 15000);

    return () => {
      window.removeEventListener('focus', handleProfileUpdate);
      window.removeEventListener('eduos_student_profile_updated', handleProfileUpdate);
      window.removeEventListener('eduos_student_type_changed', handleProfileUpdate);
      window.removeEventListener('storage', handleProfileUpdate);
      clearInterval(timer);
    };
  }, [user]);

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
      }
    } catch (err) {
      console.error('Error sending message to teacher:', err);
    } finally {
      setSendingReply(false);
    }
  };

  const childName = studentData?.name || 'Your Child';
  const childClass = studentData?.gradeClass || 'Grade 10';
  const childSection = studentData?.section || 'A';
  const gradeDisplay = `${childClass}${childSection ? `-${childSection}` : ''}`;
  const rollNo = studentData?.rollNo || '1041';
  const attendancePercent = studentData?.attendancePercent !== undefined ? studentData.attendancePercent : 100;



  return (
    <div className="space-y-8 pb-12">
      {/* Top Banner (No "Select Ward" button - securely bound to child's verified account) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Parent & Guardian Portal</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <Sparkles className="w-3 h-3 text-emerald-600" /> Child Verified
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
              <CheckCircle2 className="w-3 h-3 text-blue-600" /> Live Academic Sync
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Ward: <strong>{childName}</strong> • {gradeDisplay} • Roll No: {rollNo} • Student ID:{' '}
            {studentData?.studentId || 'STU-1001'}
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
              <span className="font-bold text-emerald-700 mt-0.5 block">{studentData?.studentId || 'STU-1001'}</span>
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
                {studentData?.email || user?.studentEmail || user?.email}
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
                {studentData?.address || 'Institutional Campus Hostels'}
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
                  {studentData?.hostelBlock ? `${studentData.hostelBlock} • ${studentData.hostelRoom || 'Room 204'}` : 'Tagore Hostel • Room 204'}
                </span>
              </div>
            ) : (
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 font-bold uppercase text-[10px] block">Allocated Bus Route</span>
                <span className="font-bold text-amber-700 mt-0.5 block truncate">
                  {studentData?.busRoute || 'Route 4 — City Center'}
                </span>
              </div>
            )}
          </div>
        )}
      </ElevatedCard>

      {/* Academic Stat Cards Grid from Live Database */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Child Attendance"
          value={`${attendancePercent}%`}
          icon={<CheckSquare className="w-6 h-6" />}
          badgeText={attendancePercent >= 75 ? 'Good Standing' : 'Needs Attention'}
          colorScheme="green"
        />
        <StatCard
          title="Enrolled Class & Section"
          value={gradeDisplay}
          icon={<GraduationCap className="w-6 h-6" />}
          badgeText={`Roll No: ${rollNo}`}
          colorScheme="blue"
        />
        <StatCard
          title="Coursework Assignments"
          value={`${assignments.length} Active`}
          icon={<FileText className="w-6 h-6" />}
          badgeText="Class Homework"
          colorScheme="amber"
        />
        <StatCard
          title="Faculty Notices & Circulars"
          value={`${notices.length} Circulars`}
          icon={<Bell className="w-6 h-6" />}
          badgeText="School Board"
          colorScheme="indigo"
        />
      </div>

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
                        ? 'bg-blue-50/50 border-blue-200/80'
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
                          <span className="text-[10px] font-bold text-blue-700 bg-blue-100 px-1.5 py-0.2 rounded-md">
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
                  const names: Record<string, { name: string; subject: string }> = {
                    'sunita.rao@apexacademy.edu': { name: 'Dr. Sunita Rao', subject: 'Mathematics' },
                    'vikram.sharma@apexacademy.edu': { name: 'Mr. Vikram Sharma', subject: 'Physics' },
                    'kavita.patel@apexacademy.edu': { name: 'Mrs. Kavita Patel', subject: 'Chemistry' },
                    'rajesh.anand@apexacademy.edu': { name: 'Mr. Rajesh Anand', subject: 'English' },
                    'amit.kumar@apexacademy.edu': { name: 'Dr. Amit Kumar', subject: 'Computer Science' },
                    'principal@apexacademy.edu': { name: 'Dr. Ramesh Admin', subject: 'Principal / Administration' },
                  };
                  if (names[email]) {
                    setSelectedTeacherName(names[email].name);
                    setSelectedSubject(names[email].subject);
                  }
                }}
                className="px-2 py-1 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:border-emerald-500"
              >
                <option value="sunita.rao@apexacademy.edu">Dr. Sunita Rao (Mathematics)</option>
                <option value="vikram.sharma@apexacademy.edu">Mr. Vikram Sharma (Physics)</option>
                <option value="kavita.patel@apexacademy.edu">Mrs. Kavita Patel (Chemistry)</option>
                <option value="rajesh.anand@apexacademy.edu">Mr. Rajesh Anand (English)</option>
                <option value="amit.kumar@apexacademy.edu">Dr. Amit Kumar (Computer Science)</option>
                <option value="principal@apexacademy.edu">Dr. Ramesh Admin (Principal)</option>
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
              <p className="text-sm font-black text-slate-900">{studentData?.hostelBlock || 'Tagore Boys Hostel (Block A)'}</p>
              <p className="text-xs font-bold text-purple-800">{studentData?.hostelRoom || 'Room 204'} • Bed 1</p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Chief Warden Contact</span>
              <p className="text-sm font-bold text-slate-900">Shri K. L. Sharma</p>
              <p className="text-xs font-semibold text-slate-600 flex items-center gap-1.5 mt-0.5">
                <Phone className="w-3 h-3 text-emerald-600" /> +91 98765 11111
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Curfew & Dining Timings</span>
              <p className="text-sm font-bold text-slate-900">Curfew: 09:30 PM</p>
              <p className="text-xs font-semibold text-slate-600">Dinner: 08:00 PM - 09:30 PM (Mess Hall)</p>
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
              <p className="text-sm font-black text-slate-900">{studentData?.busRoute || 'Route 4 — City Center to Main Campus'}</p>
              <p className="text-xs font-bold text-amber-800">Bus: {studentData?.busNumber || 'DL-01-AB-1042'}</p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Route Driver & Contact</span>
              <p className="text-sm font-bold text-slate-900">Ramesh Kumar</p>
              <p className="text-xs font-semibold text-slate-600 flex items-center gap-1.5 mt-0.5">
                <Phone className="w-3 h-3 text-emerald-600" /> +91 98765 00001
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Pickup & Drop Timings</span>
              <p className="text-sm font-bold text-slate-900">Morning Pickup: 07:25 AM</p>
              <p className="text-xs font-semibold text-slate-600">Evening Drop: 03:45 PM (Gate 1)</p>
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
