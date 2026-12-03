import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Upload, CheckCircle2, AlertCircle, Loader2, Sparkles, ShieldAlert, Info } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';

export const MarkAttendancePage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [selectedClass, setSelectedClass] = useState('Grade 10');
  const [selectedSection, setSelectedSection] = useState('A');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);

  const [students, setStudents] = useState<any[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, string>>({});
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  // If student or parent attempts to access mark attendance, redirect to report
  useEffect(() => {
    if (user && (user.role === 'STUDENT' || user.role === 'PARENT')) {
      navigate('/attendance/report', { replace: true });
    }
  }, [user, navigate]);

  // Fetch students for selected class
  const loadClassData = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const [stuResult, attResult] = await Promise.allSettled([
        API.get('/students', { params: { grade: selectedClass, section: selectedSection } }),
        API.get('/attendance', { params: { date, gradeClass: selectedClass, section: selectedSection } }),
      ]);

      let studentList: any[] = [];
      if (stuResult.status === 'fulfilled') {
        studentList = stuResult.value.data.students || [];
      } else {
        console.error('Students fetch error:', stuResult.reason);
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
              <Sparkles className="w-3 h-3 text-emerald-600" /> Live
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
          feedback.type === 'info' ? 'bg-blue-50 border border-blue-200 text-blue-900' :
          'bg-rose-50 border border-rose-200 text-rose-800'
        }`}>
          {feedback.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" /> :
           feedback.type === 'info' ? <Info className="w-5 h-5 text-blue-600 shrink-0" /> :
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
                <option value="Grade 10">Grade 10</option>
                <option value="Grade 12">Grade 12</option>
                <option value="Grade 9">Grade 9</option>
                <option value="Grade 8">Grade 8</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700">Section:</span>
              <select
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold rounded-full border border-slate-200 bg-white"
              >
                <option value="A">Section A</option>
                <option value="B">Section B</option>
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
    </div>
  );
};
