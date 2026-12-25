import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  BookOpen,
  Calendar,
  ClipboardCheck,
  Edit3,
  FileDown,
  FileSearch,
  LayoutGrid,
  Plus,
  Table2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { getAllowedGradesForRange, getGradeRangeMeta } from '../../utils/gradeConfig';
import { exportInstitutionTablePdf, exportInstitutionalCurriculumPdf } from '../../utils/exportUtils';

interface ControllerRosterRow {
  _id: string;
  sourceType: 'SLOT' | 'EXAM';
  gradeClass: string;
  subject: string;
  term: string;
  teacher: string;
  examDate: string;
  startTime: string;
  endTime: string;
  room: string;
  status: string;
}

export const ExamControllerDashboard: React.FC = () => {
  const { institution } = useAuth();
  const gradeMeta = getGradeRangeMeta(institution?.gradeRange);
  const allowedGrades = getAllowedGradesForRange(institution?.gradeRange);

  const [data, setData] = useState<any>({
    stats: {
      scheduledExams: 0,
      publishedSlots: 0,
      totalSlots: 0,
      resultsRecorded: 0,
      publishedBatches: 0,
      totalStudents: 0,
      avgPercentage: 0,
      passRate: 0,
    },
    exams: [],
    slots: [],
    batches: [],
  });
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [rosterView, setRosterView] = useState<'TABLE' | 'CARDS'>('TABLE');
  const [editingRow, setEditingRow] = useState<ControllerRosterRow | null>(null);
  const [editForm, setEditForm] = useState({
    gradeClass: '',
    subject: '',
    term: '',
    teacher: '',
    examDate: '',
    room: '',
    status: 'PUBLISHED',
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [slotForm, setSlotForm] = useState({
    term: 'Mid-Term 2026',
    subject: '',
    gradeClass: allowedGrades[0] || 'Grade 1',
    section: 'All',
    examDate: new Date().toISOString().split('T')[0],
    startTime: '09:30 AM',
    endTime: '12:30 PM',
    room: 'Exam Hall A',
    seatRange: 'Roll 1 - 40',
    invigilatorName: '',
    status: 'PUBLISHED',
  });

  const flash = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchDashboard = useCallback(async () => {
    try {
      const [dashRes, tchRes] = await Promise.allSettled([
        API.get('/exams/controller/dashboard'),
        API.get('/teachers'),
      ]);
      if (dashRes.status === 'fulfilled' && dashRes.value.data?.data) {
        setData(dashRes.value.data.data);
      } else if (dashRes.status === 'rejected') {
        flash(dashRes.reason?.response?.data?.message || 'Failed to load examination controller metrics.', 'error');
      }
      if (tchRes.status === 'fulfilled') {
        setTeachers(tchRes.value.data?.teachers || tchRes.value.data?.data || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  useRealtimeSync(['exam_updated', 'student_updated'], () => {
    void fetchDashboard();
  });

  const handleCreateSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/exams/slots', slotForm);
      flash(res.data?.message || 'Exam hall slot published.');
      setSlotForm((p) => ({ ...p, subject: '' }));
      await fetchDashboard();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Could not create exam slot.', 'error');
    }
  };

  const handleMarkSlotCompleted = async (id: string) => {
    try {
      const res = await API.patch(`/exams/slots/${id}`, { status: 'COMPLETED' });
      flash(res.data?.message || 'Scheduled exam marked as Completed.');
      await fetchDashboard();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to update exam status.', 'error');
    }
  };

  const handleDeleteSlot = async (id: string) => {
    try {
      await API.delete(`/exams/slots/${id}`);
      flash('Exam slot removed.');
      await fetchDashboard();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to remove slot.', 'error');
    }
  };

  const combinedRows = useMemo<ControllerRosterRow[]>(() => {
    const slotRows: ControllerRosterRow[] = (data.slots || []).map((s: any) => ({
      _id: s._id,
      sourceType: 'SLOT',
      gradeClass: s.gradeClass || '—',
      subject: s.subject || '—',
      term: s.term || 'Exam',
      teacher: s.invigilatorName || 'Unassigned',
      examDate: s.examDate || '—',
      startTime: s.startTime || '',
      endTime: s.endTime || '',
      room: s.room || 'Exam Hall',
      status: s.status || 'PUBLISHED',
    }));
    const slotSig = new Set(
      slotRows.map((r) => `${r.gradeClass.toLowerCase()}::${r.subject.toLowerCase()}::${r.term.toLowerCase()}`)
    );
    const extraExamRows: ControllerRosterRow[] = (data.exams || [])
      .filter(
        (ex: any) =>
          !slotSig.has(
            `${String(ex.gradeClass || '').toLowerCase()}::${String(ex.subject || '').toLowerCase()}::${String(ex.term || '').toLowerCase()}`
          )
      )
      .map((ex: any) => ({
        _id: ex._id,
        sourceType: 'EXAM',
        gradeClass: ex.gradeClass || '—',
        subject: ex.subject || '—',
        term: ex.term || 'Exam',
        teacher: ex.teacherName || 'Unassigned',
        examDate: ex.date || '—',
        startTime: '',
        endTime: '',
        room: ex.room || 'Hall',
        status: ex.status || 'Scheduled',
      }));
    return [...slotRows, ...extraExamRows];
  }, [data.exams, data.slots]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>(allowedGrades);
    combinedRows.forEach((r) => {
      if (r.gradeClass && r.gradeClass !== '—') set.add(r.gradeClass);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [allowedGrades, combinedRows]);

  const filteredRoster = useMemo(
    () =>
      classFilter === 'ALL'
        ? combinedRows
        : combinedRows.filter((r) => r.gradeClass.toLowerCase() === classFilter.toLowerCase()),
    [classFilter, combinedRows]
  );

  const groupedByClass = useMemo(() => {
    const map = new Map<string, ControllerRosterRow[]>();
    filteredRoster.forEach((row) => {
      const key = row.gradeClass || 'General';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(row);
    });
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
  }, [filteredRoster]);

  const openEditModal = (row: ControllerRosterRow) => {
    setEditingRow(row);
    setEditForm({
      gradeClass: row.gradeClass,
      subject: row.subject,
      term: row.term,
      teacher: row.teacher === 'Unassigned' ? '' : row.teacher,
      examDate: row.examDate === '—' ? new Date().toISOString().split('T')[0] : row.examDate,
      room: row.room,
      status: row.status,
    });
  };

  const handleSaveRowEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    setSavingEdit(true);
    try {
      if (editingRow.sourceType === 'SLOT') {
        await API.patch(`/exams/slots/${editingRow._id}`, {
          gradeClass: editForm.gradeClass,
          subject: editForm.subject,
          term: editForm.term,
          invigilatorName: editForm.teacher,
          examDate: editForm.examDate,
          room: editForm.room,
          status: ['DRAFT', 'PUBLISHED', 'COMPLETED'].includes(editForm.status) ? editForm.status : 'PUBLISHED',
        });
      } else {
        await API.put(`/exams/${editingRow._id}`, {
          gradeClass: editForm.gradeClass,
          subject: editForm.subject,
          term: editForm.term,
          date: editForm.examDate,
          room: editForm.room,
          status: ['Scheduled', 'Completed', 'In-Progress'].includes(editForm.status) ? editForm.status : 'Scheduled',
        });
      }
      flash(`Updated ${editForm.gradeClass} — ${editForm.subject} cleanly!`);
      setEditingRow(null);
      await fetchDashboard();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to update exam entry.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleExportExamPdf = () => {
    exportInstitutionTablePdf({
      filename: 'Exam_Controller_Schedule',
      title: 'EXAM CONTROLLER CLASS, SUBJECT & TEACHER SCHEDULE',
      subtitle: `Scope: ${classFilter === 'ALL' ? 'All Classes' : classFilter} | Total Scheduled Entries: ${filteredRoster.length}`,
      orientation: 'landscape',
      columns: [
        { header: 'Class', width: 28, align: 'left', bold: true },
        { header: 'Subject', width: 48, align: 'left', bold: true },
        { header: 'Exam', width: 48, align: 'left' },
        { header: 'Teacher / Invigilator', width: 46, align: 'left', bold: true },
        { header: 'Date & Window', width: 44, align: 'left' },
        { header: 'Hall / Room', width: 30, align: 'left' },
        { header: 'Status', width: 25, align: 'center' },
      ],
      rows: filteredRoster.map((r) => [
        r.gradeClass,
        r.subject,
        r.term,
        r.teacher,
        r.startTime ? `${r.examDate} (${r.startTime})` : r.examDate,
        r.room,
        r.status,
      ]),
      emptyMessage: 'No examination entries scheduled yet.',
    });
    flash('Exam Controller PDF downloaded!');
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">Examination Controller Desk</h1>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            Live exam hall scheduling, Class/Subject/Teacher assignments &amp; invigilator rosters for {gradeMeta.shortLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton variant="outline" size="sm" icon={<FileDown className="w-4 h-4" />} onClick={handleExportExamPdf}>
            Export PDF
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<BookOpen className="w-4 h-4" />}
            onClick={() => {
              void exportInstitutionalCurriculumPdf({
                gradeFilter: classFilter !== 'ALL' ? classFilter : undefined,
              });
              flash('Institutional Curriculum PDF downloaded!');
            }}
          >
            Export Curriculum
          </PillButton>
        </div>
      </div>

      {toast && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-bold border ${
            toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard title="Exam Slots" value={loading ? '...' : String(data.stats.totalSlots)} delayIndex={0} icon={<Calendar className="w-5 h-5" />} badgeText={`${data.stats.publishedSlots} Live`} colorScheme="green" />
        <StatCard title="Marksheets Recorded" value={loading ? '...' : String(data.stats.resultsRecorded)} delayIndex={1} icon={<FileSearch className="w-5 h-5" />} badgeText={`Avg ${data.stats.avgPercentage}%`} colorScheme="blue" />
        <StatCard title="Overall Pass Rate" value={loading ? '...' : `${data.stats.passRate || 0}%`} delayIndex={2} icon={<ClipboardCheck className="w-5 h-5" />} badgeText="Exam Results" colorScheme="indigo" />
        <StatCard title="Enrolled Examinees" value={loading ? '...' : String(data.stats.totalStudents)} delayIndex={3} icon={<Users className="w-5 h-5" />} badgeText="Active" colorScheme="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-6">
          <ElevatedCard title="Schedule Exam Hall & Invigilator" subtitle="Publishes hall timetable in real time to Students & Parents">
            <form onSubmit={handleCreateSlot} className="space-y-3 text-xs mt-2">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Exam Term"
                  value={slotForm.term}
                  onChange={(e) => setSlotForm({ ...slotForm, term: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <select
                  value={slotForm.gradeClass}
                  onChange={(e) => setSlotForm({ ...slotForm, gradeClass: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  {allowedGrades.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Subject (e.g. Mathematics)"
                  value={slotForm.subject}
                  onChange={(e) => setSlotForm({ ...slotForm, subject: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <input
                  type="date"
                  required
                  value={slotForm.examDate}
                  onChange={(e) => setSlotForm({ ...slotForm, examDate: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Start (09:30 AM)"
                  value={slotForm.startTime}
                  onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <input
                  type="text"
                  required
                  placeholder="End (12:30 PM)"
                  value={slotForm.endTime}
                  onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <input
                  type="text"
                  required
                  placeholder="Room/Hall"
                  value={slotForm.room}
                  onChange={(e) => setSlotForm({ ...slotForm, room: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Seat Range (Roll 1 - 40)"
                  value={slotForm.seatRange}
                  onChange={(e) => setSlotForm({ ...slotForm, seatRange: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <input
                  type="text"
                  placeholder="Invigilator Name"
                  value={slotForm.invigilatorName}
                  onChange={(e) => setSlotForm({ ...slotForm, invigilatorName: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <PillButton type="submit" variant="green" size="md" className="w-full" icon={<Plus className="w-4 h-4" />}>
                Publish Exam Hall Slot
              </PillButton>
            </form>
          </ElevatedCard>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <ElevatedCard title="Scheduled Examination Halls" subtitle="Live hall tickets & seating plans stored in MongoDB">
            {data.slots.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No exam hall slots created yet.</p>
            ) : (
              <div className="space-y-2.5 text-xs mt-2">
                {data.slots.map((slot: any) => (
                  <div key={slot._id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-black text-slate-900">
                        {slot.subject} ({slot.gradeClass}) • {slot.term}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        {slot.examDate} • {slot.startTime}–{slot.endTime} • <strong>{slot.room}</strong>
                        {slot.seatRange ? ` (${slot.seatRange})` : ''} {slot.invigilatorName ? `• Invigilator: ${slot.invigilatorName}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={slot.status === 'COMPLETED' ? 'blue' : slot.status === 'PUBLISHED' ? 'green' : 'amber'}>
                        {slot.status}
                      </Badge>
                      {slot.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          onClick={() => void handleMarkSlotCompleted(slot._id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer transition-colors"
                          title="Mark scheduled exam as completed"
                        >
                          Completed
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeleteSlot(slot._id)}
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                        title="Remove slot"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ElevatedCard>
        </div>
      </div>

      {/* Class, Subject, Exam & Teacher Assignment Matrix (Table + Individual Class Card View) */}
      <ElevatedCard
        title="Exam Class, Subject & Teacher Assignments"
        subtitle="Tabular schedule & per-class card breakdown with inline row Edit controls"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setRosterView('TABLE')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full cursor-pointer ${
                  rosterView === 'TABLE' ? 'bg-white text-[#078653] shadow-2xs' : 'text-slate-500'
                }`}
              >
                <Table2 className="w-3 h-3" /> Table
              </button>
              <button
                type="button"
                onClick={() => setRosterView('CARDS')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full cursor-pointer ${
                  rosterView === 'CARDS' ? 'bg-white text-[#078653] shadow-2xs' : 'text-slate-500'
                }`}
              >
                <LayoutGrid className="w-3 h-3" /> Class Cards
              </button>
            </div>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-1.5 rounded-full border border-slate-200 text-xs font-bold text-slate-700 bg-white focus:outline-none focus:border-[#078653]"
            >
              <option value="ALL">All Classes ({combinedRows.length})</option>
              {availableClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
        }
      >
        {filteredRoster.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            No exam entries found for {classFilter === 'ALL' ? 'your institution' : classFilter}. Publish an exam slot above to populate this table and class cards.
          </p>
        ) : (
          <div className="space-y-6 mt-2">
            {rosterView === 'TABLE' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500 bg-slate-50/80">
                      <th className="py-3.5 px-4 rounded-l-xl">Class</th>
                      <th className="py-3.5 px-4">Subject</th>
                      <th className="py-3.5 px-4">Exam</th>
                      <th className="py-3.5 px-4">Teacher</th>
                      <th className="py-3.5 px-4">Schedule / Hall</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 rounded-r-xl text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {filteredRoster.map((row) => (
                      <tr key={`${row.sourceType}-${row._id}`} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3.5 px-4 font-black text-[#292D32] whitespace-nowrap">{row.gradeClass}</td>
                        <td className="py-3.5 px-4 font-bold text-[#078653]">{row.subject}</td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800">{row.term}</td>
                        <td className="py-3.5 px-4 font-bold text-slate-800">{row.teacher}</td>
                        <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                          {row.examDate} • {row.room}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <Badge
                            variant={
                              row.status === 'COMPLETED' || row.status === 'Completed'
                                ? 'blue'
                                : row.status === 'PUBLISHED' || row.status === 'Scheduled'
                                  ? 'green'
                                  : 'amber'
                            }
                            size="sm"
                          >
                            {row.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#078653] font-bold text-[11px] transition-colors cursor-pointer"
                            title="Edit Exam Class, Subject, Exam & Teacher"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {rosterView === 'CARDS' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                {groupedByClass.map(([clsName, rows]) => (
                  <div
                    key={clsName}
                    className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-[#A7F3D0] transition-colors shadow-xs flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#078653]">
                          Individual Class Overview
                        </span>
                        <h3 className="text-base font-black text-[#292D32]">{clsName}</h3>
                      </div>
                      <Badge variant="green" size="sm">
                        {rows.length} {rows.length === 1 ? 'Exam' : 'Exams'}
                      </Badge>
                    </div>
                    <div className="space-y-2 text-xs">
                      {rows.map((r) => (
                        <div
                          key={`${r.sourceType}-card-${r._id}`}
                          className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-black text-[#292D32] truncate">{r.subject}</p>
                            <p className="text-[11px] font-semibold text-[#078653] truncate">{r.term}</p>
                            <p className="text-[11px] text-slate-600 truncate">
                              Teacher: <strong className="text-slate-800">{r.teacher}</strong>
                            </p>
                            <p className="text-[10px] text-slate-500">
                              {r.examDate} • {r.room}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openEditModal(r)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#078653] hover:bg-[#ECFDF5] shrink-0 cursor-pointer"
                            title="Edit Exam Entry"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </ElevatedCard>

      {/* Edit Exam Assignment Modal */}
      {editingRow && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-[#292D32]">
                Edit Exam Entry ({editingRow.gradeClass})
              </h3>
              <button type="button" onClick={() => setEditingRow(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveRowEdit} className="space-y-3.5 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Class *</label>
                  <select
                    value={editForm.gradeClass}
                    onChange={(e) => setEditForm({ ...editForm, gradeClass: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                  >
                    {availableClasses.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subject *</label>
                  <input
                    type="text"
                    required
                    value={editForm.subject}
                    onChange={(e) => setEditForm({ ...editForm, subject: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Exam Term *</label>
                <input
                  type="text"
                  required
                  value={editForm.term}
                  onChange={(e) => setEditForm({ ...editForm, term: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Teacher / Invigilator</label>
                <input
                  type="text"
                  list="exam-controller-teacher-list"
                  value={editForm.teacher}
                  onChange={(e) => setEditForm({ ...editForm, teacher: e.target.value })}
                  placeholder="Select or enter teacher name"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold"
                />
                <datalist id="exam-controller-teacher-list">
                  {teachers.map((t) => (
                    <option key={t._id || t.email} value={t.name} />
                  ))}
                </datalist>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Exam Date</label>
                  <input
                    type="date"
                    value={editForm.examDate}
                    onChange={(e) => setEditForm({ ...editForm, examDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Hall / Room</label>
                  <input
                    type="text"
                    value={editForm.room}
                    onChange={(e) => setEditForm({ ...editForm, room: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setEditingRow(null)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={savingEdit}>
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
