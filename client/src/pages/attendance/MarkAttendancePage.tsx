import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { Upload, CheckCircle2, AlertCircle, Loader2, CalendarCheck, ShieldAlert, Info, Calendar, ChevronDown, ChevronUp } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';

export const MarkAttendancePage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [classOptions, setClassOptions] = useState<string[]>([]);
  const [sectionOptions, setSectionOptions] = useState<string[]>([]);
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);

  const [students, setStudents] = useState<any[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, string>>({});
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [dailySessions, setDailySessions] = useState<any[]>([]);
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [lastCompletedSummary, setLastCompletedSummary] = useState<{
    date: string;
    gradeClass: string;
    section: string;
    total: number;
    present: number;
    absent: number;
    late: number;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  // If student or parent attempts to access mark attendance, redirect to report
  useEffect(() => {
    if (user && (user.role === 'STUDENT' || user.role === 'PARENT')) {
      navigate('/attendance/report', { replace: true });
    }
  }, [user, navigate]);

  const fetchDailyHistory = async () => {
    try {
      const histParams: Record<string, string> = {};
      if (selectedClass) histParams.gradeClass = selectedClass;
      if (selectedSection) histParams.section = selectedSection;
      const res = await API.get('/attendance/dates', { params: histParams });
      setDailySessions(res.data?.sessions || []);
    } catch {
      // Keep UI responsive
    }
  };

  useEffect(() => {
    Promise.allSettled([API.get('/academics/classes'), API.get('/students')]).then(([clsRes, stuRes]) => {
      const clsNames =
        clsRes.status === 'fulfilled'
          ? (clsRes.value.data?.classes || clsRes.value.data?.data || [])
              .map((c: any) => String(c.name || c.gradeClass || '').trim())
              .filter(Boolean)
          : [];
      const stuList = stuRes.status === 'fulfilled' ? stuRes.value.data?.students || [] : [];
      const stuGrades = stuList.map((s: any) => String(s.gradeClass || '').trim()).filter(Boolean);
      const stuSections = stuList.map((s: any) => String(s.section || '').trim()).filter(Boolean);
      const mergedClasses = Array.from(new Set([...clsNames, ...stuGrades])) as string[];
      const mergedSections = Array.from(new Set(stuSections)) as string[];
      setClassOptions(mergedClasses);
      setSectionOptions(mergedSections);
      if (mergedClasses.length > 0) {
        setSelectedClass((prev) => prev || mergedClasses[0]);
      }
    });
  }, []);

  // Fetch students for selected class
  const loadClassData = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const stuParams: Record<string, string> = {};
      if (selectedClass) stuParams.grade = selectedClass;
      if (selectedSection) stuParams.section = selectedSection;
      const attParams: Record<string, string> = { date };
      if (selectedClass) attParams.gradeClass = selectedClass;
      if (selectedSection) attParams.section = selectedSection;
      const histParams: Record<string, string> = {};
      if (selectedClass) histParams.gradeClass = selectedClass;
      if (selectedSection) histParams.section = selectedSection;

      const [stuResult, attResult, histResult] = await Promise.allSettled([
        API.get('/students', { params: stuParams }),
        API.get('/attendance', { params: attParams }),
        API.get('/attendance/dates', { params: histParams }),
      ]);

      let studentList: any[] = [];
      if (stuResult.status === 'fulfilled') {
        studentList = stuResult.value.data.students || [];
      } else {
        console.error('Students fetch error:', stuResult.reason);
      }

      if (histResult.status === 'fulfilled') {
        setDailySessions(histResult.value.data?.sessions || []);
      }

      setStudents(studentList);

      // Map existing saved attendance for this date
      const savedMap: Record<string, string> = {};
      const savedRemarks: Record<string, string> = {};
      if (attResult.status === 'fulfilled') {
        (attResult.value.data.records || []).forEach((r: any) => {
          savedMap[r.studentEmail] = r.status;
          savedRemarks[r.studentEmail] = r.remarks || '';
        });
      }

      // Default to Present if not already marked
      const initialMap: Record<string, string> = {};
      studentList.forEach((s: any) => {
        initialMap[s.email] = savedMap[s.email] || 'Present';
      });

      setAttendanceMap(initialMap);
      setRemarksMap(savedRemarks);

      if (studentList.length === 0 && stuResult.status === 'fulfilled') {
        setFeedback({
          type: 'info',
          message: `No students enrolled in ${selectedClass} - Section ${selectedSection} yet.`,
        });
      }
    } catch (err: any) {
      console.error('Error loading attendance data:', err);
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to load class roster.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClassData();
  }, [selectedClass, selectedSection, date]);

  const handleStatusChange = (email: string, status: string) => {
    setAttendanceMap(prev => ({ ...prev, [email]: status }));
  };

  const handleRemarksChange = (email: string, text: string) => {
    setRemarksMap(prev => ({ ...prev, [email]: text }));
  };

  const handleSubmitAttendance = async () => {
    if (students.length === 0) return;

    setSubmitting(true);
    setFeedback(null);

    const records = students.map(s => ({
      studentId: s.studentId,
      studentName: s.name,
      studentEmail: s.email,
      rollNo: s.rollNo,
      gradeClass: s.gradeClass || selectedClass,
      section: s.section || selectedSection,
      status: attendanceMap[s.email] || 'Present',
      remarks: remarksMap[s.email] || '',
    }));

    try {
      const res = await API.post('/attendance', {
        date,
        gradeClass: selectedClass,
        section: selectedSection,
        records,
      });

      const present = records.filter((r) => r.status === 'Present').length;
      const absent = records.filter((r) => r.status === 'Absent').length;
      const late = records.filter((r) => r.status === 'Late').length;
      setLastCompletedSummary({
        date,
        gradeClass: selectedClass,
        section: selectedSection,
        total: records.length,
        present,
        absent,
        late,
      });

      localStorage.setItem('eduos_attendance_sync_ts', String(Date.now()));
      window.dispatchEvent(new Event('eduos_attendance_updated'));
      await fetchDailyHistory();

      setFeedback({
        type: 'success',
        message: res.data.message || `Attendance for ${date} successfully recorded!`,
      });
      setTimeout(() => setFeedback(null), 5000);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to upload attendance.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (user && user.role === 'STUDENT') {
    return (
      <div className="p-8 text-center bg-amber-50 rounded-2xl border border-amber-200">
        <ShieldAlert className="w-10 h-10 text-amber-600 mx-auto mb-2" />
        <h3 className="text-base font-bold text-amber-900">Faculty Restricted Area</h3>
        <p className="text-xs text-amber-700 mt-1">
          Attendance marking is reserved for teachers and administration. Please view your records on My Attendance.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Teacher Attendance Upload</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <CalendarCheck className="w-3 h-3 text-emerald-600" /> Live
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Logged in Faculty: {user?.name || 'Teacher'} • Record and upload live class attendance to student portals
          </p>
        </div>

        <PillButton
          variant="green"
          size="sm"
          icon={submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          disabled={submitting || students.length === 0}
          onClick={handleSubmitAttendance}
        >
          {submitting ? 'Uploading Attendance...' : 'Upload & Submit Attendance'}
        </PillButton>
      </div>

      {feedback && (
        <div className={`p-4 rounded-xl text-xs font-bold flex items-center gap-2.5 ${
          feedback.type === 'success' ? 'bg-emerald-50 border border-emerald-200 text-emerald-900' :
          feedback.type === 'info' ? 'bg-[#ECFDF5] border border-[#A7F3D0] text-[#292D32]' :
          'bg-rose-50 border border-rose-200 text-rose-800'
        }`}>
          {feedback.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" /> :
           feedback.type === 'info' ? <Info className="w-5 h-5 text-[#078653] shrink-0" /> :
           <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Filter and Date Selection Card */}
      <ElevatedCard hoverable={false} className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700">Class / Grade:</span>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold rounded-full border border-slate-200 bg-white"
              >
                <option value="">All Classes</option>
                {classOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700">Section:</span>
              <select
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold rounded-full border border-slate-200 bg-white"
              >
                <option value="">All Sections</option>
                {sectionOptions.map((sec) => (
                  <option key={sec} value={sec}>Section {sec}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700">Attendance Date:</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold rounded-full border border-slate-200 bg-white"
              />
            </div>
          </div>

          <div className="text-xs font-bold text-slate-500">
            Total Students in Roster: <span className="text-slate-900">{students.length}</span>
          </div>
        </div>
      </ElevatedCard>

      {/* Roster Attendance Table */}
      <ElevatedCard hoverable={false}>
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <span>Loading class records...</span>
          </div>
        ) : students.length === 0 ? (
          <div className="py-12 text-center text-xs font-bold text-slate-500">
            No students found registered in {selectedClass}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold py-3 bg-slate-50/50">
                  <th className="py-3 px-4">Student ID</th>
                  <th className="py-3 px-4">Roll No</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Remarks / Note</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {students.map((stu) => {
                  const currentStatus = attendanceMap[stu.email] || 'Present';
                  return (
                    <tr key={stu._id || stu.studentId} className="hover:bg-slate-50/80 transition-all">
                      <td className="py-3.5 px-4 font-bold text-slate-900">{stu.studentId}</td>
                      <td className="py-3.5 px-4 font-semibold text-slate-700">{stu.rollNo || 'N/A'}</td>
                      <td className="py-3.5 px-4 font-bold text-slate-800">{stu.name}</td>
                      <td className="py-3.5 px-4 text-slate-500">{stu.email}</td>
                      <td className="py-3.5 px-4">
                        <input
                          type="text"
                          placeholder="Optional remarks"
                          value={remarksMap[stu.email] || ''}
                          onChange={(e) => handleRemarksChange(stu.email, e.target.value)}
                          className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-white w-40"
                        />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-full border border-slate-200">
                          {(['Present', 'Absent', 'Late'] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => handleStatusChange(stu.email, st)}
                              className={`px-3 py-1 text-xs font-bold rounded-full transition-all cursor-pointer ${
                                currentStatus === st
                                  ? st === 'Present'
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : st === 'Absent'
                                    ? 'bg-rose-600 text-white shadow-xs'
                                    : 'bg-amber-500 text-white shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>

      {/* Immediate Summary After Completing Attendance */}
      {lastCompletedSummary && (
        <ElevatedCard hoverable={false} className="bg-emerald-50/70 border border-emerald-200 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black uppercase">
                  <CheckCircle2 className="w-3 h-3" /> Attendance Completed & Saved
                </span>
                <span className="text-xs font-mono font-bold text-emerald-900">
                  {lastCompletedSummary.date}
                </span>
              </div>
              <p className="text-sm font-black text-slate-900">
                {lastCompletedSummary.gradeClass} — Section {lastCompletedSummary.section} ({lastCompletedSummary.total} Students Recorded)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="green">{lastCompletedSummary.present} Present</Badge>
              <Badge variant="red">{lastCompletedSummary.absent} Absent</Badge>
              <Badge variant="amber">{lastCompletedSummary.late} Late</Badge>
            </div>
          </div>
        </ElevatedCard>
      )}

      {/* Daily Attendance Log for Every Completed Date */}
      <ElevatedCard
        hoverable={false}
        title="Daily Attendance Log (Every Completed Date)"
        subtitle={`All saved daily attendance sessions for ${selectedClass} - Section ${selectedSection}`}
      >
        {dailySessions.length === 0 ? (
          <div className="py-10 text-center space-y-2 text-slate-500">
            <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-semibold text-slate-600">No daily attendance recorded for this class yet.</p>
            <p className="text-[11px] text-slate-400">
              Select a date above and click &quot;Upload &amp; Submit Attendance&quot; to log that day&apos;s attendance.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {dailySessions.map((session) => {
              const isExpanded = expandedSessionId === session.id;
              return (
                <div key={session.id} className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                  <div className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors">
                    <button
                      type="button"
                      onClick={() => setExpandedSessionId(isExpanded ? null : session.id)}
                      className="flex items-center gap-3 text-left flex-1 min-w-[220px] cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                        <Calendar className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-black text-slate-900">
                          {session.date} • {session.gradeClass} (Section {session.section})
                        </p>
                        <p className="text-[11px] text-slate-500 font-medium">
                          Marked by {session.markedBy} • {session.totalStudents} Students
                        </p>
                      </div>
                    </button>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Badge variant="green">{session.presentCount} Present</Badge>
                      <Badge variant="red">{session.absentCount} Absent</Badge>
                      <Badge variant="amber">{session.lateCount} Late</Badge>
                      <span className="font-black text-slate-800 px-1">{session.attendanceRate}%</span>
                      <PillButton
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDate(session.date)}
                      >
                        Load Date
                      </PillButton>
                      <button
                        type="button"
                        onClick={() => setExpandedSessionId(isExpanded ? null : session.id)}
                        className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                        title={isExpanded ? 'Collapse' : 'View Daily Breakdown'}
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-slate-100 bg-slate-50/50 p-4 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-200">
                            <th className="py-2 px-3">Roll No</th>
                            <th className="py-2 px-3">Student Name</th>
                            <th className="py-2 px-3">Status</th>
                            <th className="py-2 px-3 text-right">Remarks</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {session.records.map((rec: any, idx: number) => (
                            <tr key={rec._id || idx}>
                              <td className="py-2 px-3 font-mono font-bold text-slate-700">{rec.rollNo || '-'}</td>
                              <td className="py-2 px-3 font-semibold text-slate-900">{rec.studentName}</td>
                              <td className="py-2 px-3">
                                <Badge variant={rec.status === 'Present' ? 'green' : rec.status === 'Absent' ? 'red' : 'amber'}>
                                  {rec.status}
                                </Badge>
                              </td>
                              <td className="py-2 px-3 text-right text-slate-500">{rec.remarks || '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </ElevatedCard>
    </div>
  );
};
