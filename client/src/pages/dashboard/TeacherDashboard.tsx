import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  BookOpen,
  CheckSquare,
  Clock,
  FileText,
  Sparkles,
  Plus,
  Calendar,
  GraduationCap,
  CalendarCheck,
  UserCheck,
  MessageSquare
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

export const TeacherDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [studentCount, setStudentCount] = useState<number>(0);
  const [timetableSlots, setTimetableSlots] = useState<any[]>([]);
  const [assignmentsCount, setAssignmentsCount] = useState<number>(0);
  const [allocationsCount, setAllocationsCount] = useState<number>(0);
  const [approvedLeaves, setApprovedLeaves] = useState<any[]>([]);
  const [pendingLeavesCount, setPendingLeavesCount] = useState<number>(0);
  const [assignedStudentLeavesCount, setAssignedStudentLeavesCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const fetchTeacherPortalData = React.useCallback(async () => {
    setLoading(true);
    try {
      const [stuRes, timeRes, asgRes, allocRes, leaveRes] = await Promise.allSettled([
        API.get('/students'),
        API.get('/timetable'),
        API.get('/assignments'),
        API.get('/allocations'),
        API.get('/leaves'),
      ]);

      if (stuRes.status === 'fulfilled') {
        setStudentCount(stuRes.value.data.count || stuRes.value.data.students?.length || 0);
      }
      if (timeRes.status === 'fulfilled') {
        setTimetableSlots(timeRes.value.data.timetable || []);
      }
      if (asgRes.status === 'fulfilled') {
        setAssignmentsCount(asgRes.value.data.count || asgRes.value.data.assignments?.length || 0);
      }
      if (allocRes.status === 'fulfilled') {
        const list = allocRes.value.data.allocations || [];
        const my = user?.email ? list.filter((a: any) => a.teacherEmail?.toLowerCase() === user.email.toLowerCase()) : list;
        setAllocationsCount(my.length);
      }
      if (leaveRes.status === 'fulfilled') {
        const allLeaves = leaveRes.value.data.leaves || [];
        const myEmail = (user?.email || '').toLowerCase().trim();
        const ownLeaves = allLeaves.filter((l: any) => String(l.applicantEmail || '').toLowerCase().trim() === myEmail);
        const studentPending = allLeaves.filter((l: any) => l.role === 'STUDENT' && l.status === 'PENDING_APPROVAL');
        const approved = ownLeaves.filter((l: any) => l.status === 'APPROVED');
        const pending = ownLeaves.filter((l: any) => l.status === 'PENDING_APPROVAL');
        setApprovedLeaves(approved);
        setPendingLeavesCount(pending.length);
        setAssignedStudentLeavesCount(studentPending.length);
      }
    } catch (err) {
      console.error('Error fetching teacher stats:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.email]);

  useEffect(() => {
    fetchTeacherPortalData();
    const handleSync = () => fetchTeacherPortalData();
    window.addEventListener('eduos_notices_updated', handleSync);
    window.addEventListener('eduos_events_updated', handleSync);
    window.addEventListener('eduos_academics_updated', handleSync);
    window.addEventListener('focus', handleSync);
    return () => {
      window.removeEventListener('eduos_notices_updated', handleSync);
      window.removeEventListener('eduos_events_updated', handleSync);
      window.removeEventListener('eduos_academics_updated', handleSync);
      window.removeEventListener('focus', handleSync);
    };
  }, [fetchTeacherPortalData]);

  useRealtimeSync(['leave_updated', 'student_updated', 'notice_updated', 'event_updated', 'allocation_updated'], () => {
    fetchTeacherPortalData();
  });

  const teacherName = user?.name || 'Faculty Member';

  // Get current day name
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const currentDay = dayNames[new Date().getDay()];
  const todaysSlots = timetableSlots.filter(t => t.day === currentDay);
  const displaySlots = todaysSlots.length > 0 ? todaysSlots : timetableSlots.slice(0, 4);

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">Faculty Management Desk</h1>
            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" /> Active
            </span>
          </div>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            Instructor: {teacherName} ({user?.email}) • Live control panel for attendance, timetable, and coursework
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <PillButton variant="outline" size="sm" icon={<GraduationCap className="w-4 h-4 text-emerald-600" />} onClick={() => navigate('/teacher/allocation')}>
            Class & Subject Allocation
          </PillButton>
          <PillButton variant="outline" size="sm" icon={<Calendar className="w-4 h-4" />} onClick={() => navigate('/timetable/class')}>
            View Timetable Schedule
          </PillButton>
          <PillButton variant="outline" size="sm" icon={<MessageSquare className="w-4 h-4 text-emerald-600" />} onClick={() => navigate('/communication/messages')}>
            Parent Communication
          </PillButton>
          <PillButton variant="blue" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => navigate('/assignments')}>
            Post Assignment
          </PillButton>
          <PillButton variant="green" size="sm" icon={<CheckSquare className="w-4 h-4" />} onClick={() => navigate('/attendance/mark')}>
            Upload Class Attendance
          </PillButton>
        </div>
      </div>

      {/* Live Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Scheduled Lecture Slots"
          value={loading ? '...' : `${timetableSlots.length} Slots`}
          delayIndex={0}
          icon={<BookOpen className="w-6 h-6" />}
          badgeText="Active"
          colorScheme="blue"
        />
        <StatCard
          title="Enrolled Students"
          value={loading ? '...' : String(studentCount)}
          delayIndex={1}
          icon={<FileText className="w-6 h-6" />}
          badgeText="Enrolled"
          colorScheme="amber"
        />
        <StatCard
          title="Active Coursework"
          value={loading ? '...' : `${assignmentsCount} Active`}
          delayIndex={2}
          icon={<Clock className="w-6 h-6" />}
          badgeText="Assigned"
          colorScheme="indigo"
        />
        <StatCard
          title="Allocated Classes"
          value={loading ? '...' : `${allocationsCount} Classes`}
          delayIndex={3}
          icon={<GraduationCap className="w-6 h-6" />}
          badgeText="Faculty"
          colorScheme="green"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Lecture Schedule */}
        <ElevatedCard
          title={`Lecture Schedule (${currentDay})`}
          subtitle="Real-time teaching periods allocated in database"
          className="lg:col-span-2"
          action={
            <PillButton variant="ghost" size="sm" onClick={() => navigate('/timetable/class')}>
              View Matrix
            </PillButton>
          }
        >
          {displaySlots.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-slate-500">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-semibold text-slate-600">No lecture periods scheduled for today.</p>
              <p className="text-[11px] text-slate-400">Lecture periods assigned to your classes by administration will automatically appear here.</p>
            </div>
          ) : (
            <div className="space-y-3 mt-2">
              {displaySlots.map((slot, idx) => (
                <div key={slot._id || idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#D1FAE5] text-[#078653] font-bold flex items-center justify-center text-xs">
                      P{slot.periodNumber || idx + 1}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">{slot.subject} — {slot.gradeClass} {slot.section ? `- ${slot.section}` : ''}</h4>
                      <p className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{slot.timeSlot}</span>
                        <span>•</span>
                        <span>{slot.room}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge variant="blue">{slot.day}</Badge>
                    <PillButton variant="outline" size="sm" onClick={() => navigate('/attendance/mark')}>
                      Mark
                    </PillButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ElevatedCard>

        {/* Quick Operations Guide */}
        <ElevatedCard title="Faculty Actions & Sync" subtitle="Connected Academic Records">
          <div className="space-y-3.5 text-xs">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <h4 className="font-bold text-emerald-900 flex items-center gap-1.5">
                <CheckSquare className="w-4 h-4 text-emerald-600" /> Daily Attendance Upload
              </h4>
              <p className="text-[11px] text-emerald-700 mt-1">
                Mark present, absent, or late records. Saves and immediately updates student dashboard percentages.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]">
              <h4 className="font-bold text-[#292D32] flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#078653]" /> Class Timetable Editor
              </h4>
              <p className="text-[11px] text-[#078653] mt-1">
                Add, modify, or remove periods. Synchronized directly with enrolled students' daily schedule view.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
              <h4 className="font-bold text-amber-900 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-amber-600" /> Publish Coursework
              </h4>
              <p className="text-[11px] text-amber-700 mt-1">
                Publish homework and project deadlines. Students view tasks and submit work directly on their portal.
              </p>
            </div>
          </div>
        </ElevatedCard>
      </div>

      {/* Leave Status Section for Teachers */}
      <div className="pt-2">
        <ElevatedCard
          title="My Leave & Absence Status"
          subtitle="Real-time approval updates directly from Principal / Administration"
          action={
            <PillButton variant="outline" size="sm" icon={<CalendarCheck className="w-4 h-4 text-emerald-600" />} onClick={() => navigate('/leave/requests')}>
              Apply / View Leaves
            </PillButton>
          }
        >
          {approvedLeaves.length === 0 && pendingLeavesCount === 0 && assignedStudentLeavesCount === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 space-y-1">
              <CalendarCheck className="w-8 h-8 text-slate-300 mx-auto mb-1" />
              <p className="font-semibold text-slate-700">No active leave requests.</p>
              <p className="text-[11px] text-slate-400">Need time off? Click 'Apply / View Leaves' to submit a request for Principal review.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {assignedStudentLeavesCount > 0 && (
                <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-[#078653] shrink-0" />
                    <span className="font-bold text-[#292D32]">
                      {assignedStudentLeavesCount} Day Scholar Student Leave(s) Assigned to You
                    </span>
                  </div>
                  <PillButton variant="outline" size="sm" onClick={() => navigate('/leave/requests')}>
                    Review Requests
                  </PillButton>
                </div>
              )}

              {pendingLeavesCount > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="font-bold text-amber-900">
                      {pendingLeavesCount} Leave Application(s) Awaiting Principal Approval
                    </span>
                  </div>
                  <Badge variant="amber">Pending Review</Badge>
                </div>
              )}

              {approvedLeaves.map((l) => (
                <div key={l._id || l.leaveId} className="p-4 rounded-xl bg-emerald-50/80 border border-emerald-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-emerald-950 text-sm">{l.leaveType}</span>
                      <Badge variant="green">Approved by {l.reviewedBy || 'Principal'}</Badge>
                    </div>
                    <p className="text-slate-600 flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{l.fromDate} to {l.toDate} ({l.days} Days)</span>
                      {l.substitute && l.substitute !== 'N/A' && (
                        <span>• Substitute: <strong>{l.substitute}</strong></span>
                      )}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full border border-emerald-300">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-600" /> Official Sign-Off Active
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ElevatedCard>
      </div>
    </div>
  );
};
