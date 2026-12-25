import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import {
  Plus,
  Loader2,
  Trash2,
  Edit3,
  X,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  BookOpen,
  Clock,
  GraduationCap,
  Table2,
  LayoutGrid,
  CalendarDays,
  MapPin,
  RefreshCw,
  FileDown,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';
import { jsPDF } from 'jspdf';
import { getActiveInstitutionBranding, tryAddLogoToPdf } from '../../utils/receiptPdf';
import { drawPdfTable, stampPdfFooters } from '../../utils/pdfTable';
import { exportInstitutionalCurriculumPdf } from '../../utils/exportUtils';

const normalizeSectionCode = (val: string) => {
  const raw = String(val || '').trim();
  if (!raw) return '';
  const cleaned = raw.replace(/^section\s*[-:]?\s*/i, '').trim();
  if (!cleaned) return '';
  return cleaned.length <= 2 ? cleaned.toUpperCase() : cleaned;
};

const isClass11 = (val: string) =>
  /^(grade|class)\s*-?\s*11\b|^11$/i.test(String(val || '').trim()) ||
  /grade\s*-?\s*11|class\s*-?\s*11/i.test(String(val || ''));

const STANDARD_TIME_SLOTS = [
  '09:00 - 09:45 AM',
  '09:45 - 10:30 AM',
  '10:45 - 11:30 AM',
  '11:30 - 12:15 PM',
  '01:00 - 01:45 PM',
  '01:45 - 02:30 PM',
];

const parseTimeStartMinutes = (slotStr: string): number => {
  const match = String(slotStr || '').match(/(\d{1,2})[:.](\d{2})\s*(AM|PM)?/i);
  if (!match) return 9999;
  let hours = Number(match[1]);
  const mins = Number(match[2]);
  const meridiem = (match[3] || '').toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  // Assume 01:xx..05:xx without explicit AM/PM in school hours is afternoon (PM)
  if (!meridiem && hours >= 1 && hours <= 6) hours += 12;
  return hours * 60 + mins;
};

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const TimetablePage: React.FC = () => {
  const { user } = useAuth();
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [classOptions, setClassOptions] = useState<string[]>([]);
  const [sectionOptions, setSectionOptions] = useState<string[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [timetable, setTimetable] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'TABLE' | 'CARDS'>('TABLE');
  const [studentDay, setStudentDay] = useState(() => {
    const day = DAYS[new Date().getDay() - 1];
    return day || 'Monday';
  });

  const [showSlotModal, setShowSlotModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const isStudent = user?.role === 'STUDENT' || user?.role === 'PARENT';
  const isAdmin =
    user?.role === 'INSTITUTION_ADMIN' || user?.role === 'PRINCIPAL' || user?.role === 'SUPER_ADMIN';
  const isTeacher = user?.role === 'TEACHER';

  const [slotForm, setSlotForm] = useState({
    day: 'Monday',
    timeSlot: STANDARD_TIME_SLOTS[0],
    periodNumber: 1,
    subject: '',
    gradeClass: '',
    section: 'A',
    room: '',
    teacherName: user?.name || '',
    teacherEmail: '',
  });

  useEffect(() => {
    if (isStudent) {
      API.get('/students/me')
        .then((res) => {
          const s = res.data?.student;
          if (s) {
            if (s.gradeClass) {
              setSelectedClass(s.gradeClass);
              setSlotForm((f) => ({ ...f, gradeClass: s.gradeClass }));
            }
            if (s.section) {
              setSelectedSection(s.section);
              setSlotForm((f) => ({ ...f, section: s.section }));
            }
          }
        })
        .catch(() => {});
    } else if (isTeacher && user?.email) {
      API.get('/allocations', { params: { teacherEmail: user.email } })
        .then((res) => {
          const allocs = res.data?.allocations || [];
          if (allocs.length > 0 && allocs[0].className) {
            setSelectedClass(allocs[0].className);
            if (allocs[0].section) setSelectedSection(allocs[0].section);
          }
        })
        .catch(() => {});
    }

    if (!isStudent) {
      Promise.allSettled([
        API.get('/academics/classes'),
        API.get('/students'),
        API.get('/teachers'),
        API.get('/academics/subjects'),
      ]).then(([clsRes, stuRes, tchRes, subRes]) => {
        const clsList =
          clsRes.status === 'fulfilled'
            ? clsRes.value.data?.classes || clsRes.value.data?.data || []
            : [];
        const clsNames = clsList
          .map((c: any) => String(c.grade || c.name || c.gradeClass || '').trim())
          .filter((name: string) => Boolean(name) && !isClass11(name));
        const clsSections = clsList
          .map((c: any) => normalizeSectionCode(c.section || ''))
          .filter(Boolean);
        const stuList = stuRes.status === 'fulfilled' ? stuRes.value.data?.students || [] : [];
        const stuGrades = stuList
          .map((s: any) => String(s.gradeClass || '').trim())
          .filter((g: string) => Boolean(g) && !isClass11(g));
        const stuSections = stuList
          .map((s: any) => normalizeSectionCode(s.section || ''))
          .filter(Boolean);

        const defaultGrades = ['Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10'];
        const mergedClasses = Array.from(
          new Set([...clsNames, ...stuGrades, ...defaultGrades])
        ).filter((g) => !isClass11(g)) as string[];
        const mergedSections = Array.from(
          new Set(['A', 'B', 'C', ...clsSections, ...stuSections])
        ).sort() as string[];

        setClassOptions(mergedClasses);
        setSectionOptions(mergedSections);
        if (mergedClasses.length > 0) {
          setSelectedClass((prev) => prev || mergedClasses[0]);
          setSlotForm((f) => ({
            ...f,
            gradeClass: f.gradeClass || mergedClasses[0],
            section: f.section || 'A',
          }));
        }

        if (tchRes.status === 'fulfilled') {
          const tList = tchRes.value.data?.data || tchRes.value.data?.teachers || [];
          setTeachers(tList);
          if (tList.length > 0) {
            setSlotForm((f) => ({
              ...f,
              teacherName: f.teacherName || tList[0].name,
              teacherEmail: f.teacherEmail || tList[0].email || '',
            }));
          }
        }
        if (subRes.status === 'fulfilled') {
          setSubjects(subRes.value.data?.data || subRes.value.data?.subjects || []);
        }
      });
    }
  }, [isStudent, isTeacher, user?.email]);

  const fetchTimetable = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (selectedClass) params.gradeClass = selectedClass;
      if (selectedSection) params.section = selectedSection;
      const res = await API.get('/timetable', { params });
      const raw = res.data?.timetable || [];
      setTimetable(raw.filter((item: any) => !isClass11(item.gradeClass || '')));
    } catch (err) {
      console.error('Error fetching timetable:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedClass, selectedSection]);

  useEffect(() => {
    fetchTimetable();
    const onSync = () => fetchTimetable();
    window.addEventListener('eduos_realtime_sync', onSync);
    return () => window.removeEventListener('eduos_realtime_sync', onSync);
  }, [fetchTimetable]);

  const openCreateModal = (presetDay = 'Monday', presetTimeSlot = STANDARD_TIME_SLOTS[0], presetPeriod = 1) => {
    setEditingId(null);
    const defaultTeacher = teachers[0];
    setSlotForm({
      day: presetDay,
      timeSlot: presetTimeSlot,
      periodNumber: presetPeriod,
      subject: subjects[0]?.name || '',
      gradeClass: selectedClass || classOptions[0] || 'Grade 5',
      section: normalizeSectionCode(selectedSection) || sectionOptions[0] || 'A',
      room: '',
      teacherName: defaultTeacher?.name || user?.name || '',
      teacherEmail: defaultTeacher?.email || '',
    });
    setShowSlotModal(true);
  };

  const openEditModal = (slot: any) => {
    setEditingId(slot._id);
    setSlotForm({
      day: slot.day || 'Monday',
      timeSlot: slot.timeSlot || STANDARD_TIME_SLOTS[0],
      periodNumber: Number(slot.periodNumber) || 1,
      subject: slot.subject || '',
      gradeClass: slot.gradeClass || selectedClass || 'Grade 5',
      section: normalizeSectionCode(slot.section || selectedSection) || 'A',
      room: slot.room || '',
      teacherName: slot.teacherName || '',
      teacherEmail: slot.teacherEmail || '',
    });
    setShowSlotModal(true);
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const payload = {
        ...slotForm,
        gradeClass: slotForm.gradeClass || selectedClass || 'Grade 5',
        section: normalizeSectionCode(slotForm.section || selectedSection) || 'A',
      };

      const res = editingId
        ? await API.put(`/timetable/${editingId}`, payload)
        : await API.post('/timetable', payload);

      setFeedback({
        type: 'success',
        message:
          res.data?.message ||
          (editingId ? 'Timetable entry updated successfully!' : 'Timetable period created & synced!'),
      });
      setShowSlotModal(false);
      setEditingId(null);
      await fetchTimetable();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to save timetable slot.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSlot = async (id: string) => {
    if (!window.confirm('Delete this lecture period from the timetable?')) return;
    try {
      await API.delete(`/timetable/${id}`);
      setFeedback({ type: 'success', message: 'Timetable period deleted.' });
      await fetchTimetable();
      setTimeout(() => setFeedback(null), 3000);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to delete period.',
      });
    }
  };

  // Build ordered unique time-slot rows for the Day × Time Matrix Table
  const matrixTimeRows = useMemo(() => {
    const existingSlots = Array.from(
      new Set(timetable.map((t) => String(t.timeSlot || '').trim()).filter(Boolean))
    );
    const merged = isAdmin
      ? Array.from(new Set([...STANDARD_TIME_SLOTS, ...existingSlots]))
      : existingSlots;
    return merged.sort((a, b) => parseTimeStartMinutes(a) - parseTimeStartMinutes(b));
  }, [timetable, isAdmin]);

  const downloadTimetablePdf = () => {
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const brand = getActiveInstitutionBranding();

    const drawBanner = () => {
      tryAddLogoToPdf(pdf, brand.logo, 14, 9, 18, 18);
      const left = brand.logo ? 36 : 16;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(15);
      pdf.setTextColor(6, 78, 59);
      pdf.text(String(brand.name || 'Institution'), left, 16);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(71, 85, 105);
      const address = [brand.address, brand.phone, brand.email].filter(Boolean).join(' - ');
      if (address) pdf.text(address, left, 22, { maxWidth: 230 });
      pdf.setDrawColor(226, 232, 240);
      pdf.line(16, 29, 281, 29);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(12);
      pdf.setTextColor(15, 23, 42);
      pdf.text(isStudent ? `${studentDay} Class Timetable` : 'Class Timetable', 16, 37);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(71, 85, 105);
      pdf.text(
        `Class: ${selectedClass || 'All Classes'}${selectedSection ? `  |  Section: ${selectedSection}` : ''}  |  Generated: ${new Date().toLocaleDateString('en-IN')}`,
        16,
        43
      );
      return 48;
    };

    const startY = drawBanner();
    const rows = (isStudent
      ? timetable.filter((slot) => String(slot.day || '').toLowerCase() === studentDay.toLowerCase())
      : timetable
    )
      .slice()
      .sort(
        (a, b) =>
          DAYS.indexOf(a.day) - DAYS.indexOf(b.day) ||
          parseTimeStartMinutes(a.timeSlot) - parseTimeStartMinutes(b.timeSlot)
      )
      .map((slot) => [
        slot.day || '—',
        slot.periodNumber || slot.period || '—',
        slot.timeSlot || '—',
        slot.subject || '—',
        slot.teacherName || slot.teacher?.name || slot.teacherEmail || 'Unassigned',
        slot.roomNo || slot.room || '—',
      ]);

    drawPdfTable(pdf, {
      startY,
      marginX: 16,
      tableWidth: 265,
      columns: [
        { header: 'Day', width: 34, align: 'left', bold: true },
        { header: 'Period', width: 20, align: 'center', bold: true },
        { header: 'Time Slot', width: 44, align: 'left' },
        { header: 'Subject', width: 67, align: 'left', bold: true },
        { header: 'Teacher', width: 62, align: 'left' },
        { header: 'Room', width: 38, align: 'left' },
      ],
      rows,
      headerFillColor: [6, 78, 59],
      zebraFillColor: [248, 250, 252],
      fontSize: 8.5,
      headerFontSize: 8.5,
      cellPaddingX: 3,
      cellPaddingY: 3,
      bottomMargin: 18,
      emptyMessage: 'No timetable periods scheduled for this class/section yet.',
      onNewPage: () => drawBanner(),
    });

    stampPdfFooters(pdf, `${brand.name || 'Institution'} - Official Class Timetable`, 16);
    pdf.save(
      `Timetable_${(selectedClass || 'All_Classes').replace(/\s+/g, '_')}_${isStudent ? studentDay : 'Weekly'}.pdf`
    );
  };

  if (isStudent) {
    const daySlots = timetable
      .filter((slot) => String(slot.day || '').toLowerCase() === studentDay.toLowerCase())
      .sort((a, b) => parseTimeStartMinutes(a.timeSlot) - parseTimeStartMinutes(b.timeSlot));
    const scheduledDays = new Set(timetable.map((slot) => slot.day));

    return (
      <div className="space-y-6 pb-8">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-900 p-6 text-white shadow-xl sm:p-8">
          <div className="pointer-events-none absolute -right-14 -top-20 h-64 w-64 rounded-full bg-emerald-400/10 blur-3xl" />
          <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-emerald-100 backdrop-blur">
                <CalendarDays className="h-3.5 w-3.5" /> Your weekly schedule
              </div>
              <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Class timetable</h1>
              <p className="mt-2 text-sm text-emerald-100/80">
                {selectedClass ? `${selectedClass}${selectedSection ? ` · Section ${selectedSection}` : ''}` : 'Your class details are not assigned yet'}
              </p>
            </div>
            <div className="flex gap-2"><button type="button" onClick={downloadTimetablePdf} className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20 active:scale-[0.98]"><FileDown className="h-4 w-4" /> Download PDF</button><button type="button" onClick={fetchTimetable} className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20 active:scale-[0.98]">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh schedule
            </button>
            </div>
          </div>
        </section>

        <nav aria-label="Choose a weekday" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {DAYS.map((day) => (
            <button key={day} type="button" onClick={() => setStudentDay(day)} className={`rounded-2xl border px-3 py-3 text-left transition-all duration-200 active:scale-[0.97] ${studentDay === day ? 'border-emerald-700 bg-emerald-800 text-white shadow-lg shadow-emerald-900/15' : 'border-slate-200 bg-white text-slate-600 hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50/60'}`}>
              <span className="block text-[10px] font-bold uppercase tracking-wider opacity-70">{day.slice(0, 3)}</span>
              <span className="mt-1 block text-sm font-black">{day}</span>
              {scheduledDays.has(day) && <span className={`mt-2 block h-1 w-7 rounded-full ${studentDay === day ? 'bg-emerald-300' : 'bg-emerald-500'}`} />}
            </button>
          ))}
        </nav>

        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((item) => <div key={item} className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
          </div>
        ) : !selectedClass ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
            Your class and section are not on your student record yet. Contact your institution to have them assigned before viewing a timetable.
          </div>
        ) : daySlots.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-xs">
            <CalendarDays className="mx-auto h-9 w-9 text-slate-300" />
            <h2 className="mt-3 text-base font-black text-slate-800">No classes scheduled for {studentDay}</h2>
            <p className="mt-1 text-sm text-slate-500">Choose another day to view your classes.</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {daySlots.map((slot, index) => (
              <article key={slot._id || `${slot.day}-${slot.timeSlot}-${slot.subject}`} style={{ animationDelay: `${index * 55}ms` }} className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-lg animate-in fade-in slide-in-from-bottom-2">
                <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-emerald-400 to-teal-700 transition-all group-hover:w-1.5" />
                <div className="flex items-start justify-between gap-3 pl-2">
                  <div>
                    <span className="inline-flex rounded-lg bg-emerald-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-800">Period {slot.periodNumber || index + 1}</span>
                    <h2 className="mt-3 text-lg font-black text-slate-900">{slot.subject}</h2>
                  </div>
                  <Clock className="mt-1 h-5 w-5 text-emerald-700 transition-transform duration-200 group-hover:rotate-12" />
                </div>
                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 pl-2 text-xs">
                  <p className="font-bold text-slate-700">{slot.timeSlot}</p>
                  {slot.teacherName && <p className="text-slate-500">Teacher <span className="font-semibold text-slate-700">{slot.teacherName}</span></p>}
                  {slot.room && <p className="flex items-center gap-1.5 text-slate-500"><MapPin className="h-3.5 w-3.5 text-emerald-700" /> Room {slot.room}</p>}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Class Timetable Matrix</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <ShieldCheck className="w-3 h-3 text-emerald-600" /> Live Schedule
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Day × Time table displaying Subject & Assigned Faculty for each allotted class period
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isStudent ? (
            <span className="px-3.5 py-1.5 text-xs font-black rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1.5 shadow-xs">
              <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
              Class: {selectedClass} - Section {selectedSection}
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-600">Class:</span>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold rounded-full border border-slate-200 bg-white"
              >
                <option value="">All Classes</option>
                {classOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold rounded-full border border-slate-200 bg-white"
              >
                <option value="">All Sections</option>
                {sectionOptions.map((sec) => (
                  <option key={sec} value={sec}>
                    Section {sec}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* View Mode Switcher */}
          <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('TABLE')}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
                viewMode === 'TABLE' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" /> Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('CARDS')}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
                viewMode === 'CARDS' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Cards
            </button>
          </div>

          {isTeacher && (
            <span className="px-3 py-1.5 text-[11px] font-bold rounded-full bg-[#ECFDF5] text-[#078653] border border-[#A7F3D0]">
              Assigned Faculty View
            </span>
          )}

          {!isStudent && (
            <>
              <PillButton variant="outline" size="sm" icon={<FileDown className="w-4 h-4" />} onClick={downloadTimetablePdf}>
                Download PDF
              </PillButton>
              <PillButton
                variant="outline"
                size="sm"
                icon={<BookOpen className="w-4 h-4" />}
                onClick={() => void exportInstitutionalCurriculumPdf({ gradeFilter: selectedClass || undefined, subjectsData: subjects })}
              >
                Export Curriculum
              </PillButton>
            </>
          )}

          {isAdmin && (
            <>
            <PillButton
              variant="green"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => openCreateModal()}
            >
              Allot Class & Faculty
            </PillButton>
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl text-xs font-bold flex items-center gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Modal for Admin/Principal to Allot or Edit Slot */}
      {showSlotModal && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingId ? 'Edit Timetable Slot' : 'Allot Class, Subject & Faculty'}
                </h3>
                <p className="text-xs text-slate-500">
                  {slotForm.day} · {slotForm.timeSlot} ({slotForm.gradeClass} - Section {slotForm.section})
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowSlotModal(false);
                  setEditingId(null);
                }}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSlot} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Class</label>
                  <select
                    value={slotForm.gradeClass}
                    onChange={(e) => setSlotForm({ ...slotForm, gradeClass: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  >
                    {classOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Section</label>
                  <select
                    value={normalizeSectionCode(slotForm.section) || 'A'}
                    onChange={(e) => setSlotForm({ ...slotForm, section: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  >
                    {sectionOptions.map((sec) => (
                      <option key={sec} value={sec}>
                        Section {sec}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Day of Week</label>
                  <select
                    value={slotForm.day}
                    onChange={(e) => setSlotForm({ ...slotForm, day: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Time Slot *</label>
                  <input
                    type="text"
                    required
                    list="timetable-standard-slots"
                    placeholder="e.g. 09:00 - 09:45 AM"
                    value={slotForm.timeSlot}
                    onChange={(e) => setSlotForm({ ...slotForm, timeSlot: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                  <datalist id="timetable-standard-slots">
                    {STANDARD_TIME_SLOTS.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subject Name *</label>
                  <input
                    type="text"
                    required
                    list="timetable-subjects-list"
                    placeholder="e.g. Mathematics"
                    value={slotForm.subject}
                    onChange={(e) => setSlotForm({ ...slotForm, subject: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                  <datalist id="timetable-subjects-list">
                    {subjects.map((sub) => (
                      <option key={sub._id || sub.code} value={sub.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Assigned Faculty *</label>
                  {teachers.length > 0 ? (
                    <select
                      required
                      value={slotForm.teacherName}
                      onChange={(e) => {
                        const chosen = teachers.find((t) => t.name === e.target.value);
                        setSlotForm({
                          ...slotForm,
                          teacherName: e.target.value,
                          teacherEmail: chosen?.email || '',
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                    >
                      <option value="">Select Faculty Member...</option>
                      {teachers.map((t) => (
                        <option key={t._id || t.email} value={t.name}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      required
                      placeholder="e.g. Prof. S. Rao"
                      value={slotForm.teacherName}
                      onChange={(e) => setSlotForm({ ...slotForm, teacherName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Classroom / Lab</label>
                  <input
                    type="text"
                    placeholder="e.g. Room 302"
                    value={slotForm.room}
                    onChange={(e) => setSlotForm({ ...slotForm, room: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Period Number</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={slotForm.periodNumber}
                    onChange={(e) =>
                      setSlotForm({ ...slotForm, periodNumber: Number(e.target.value) || 1 })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <PillButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setShowSlotModal(false);
                    setEditingId(null);
                  }}
                >
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting}>
                  {submitting
                    ? 'Saving...'
                    : editingId
                    ? 'Update Timetable Slot'
                    : 'Save & Sync Period'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Weekly Timetable Display: Structured Table Matrix (Default) or Day Cards */}
      <ElevatedCard hoverable={false} className="overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-slate-400 space-y-2">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
            <p className="text-xs font-bold">Loading timetable matrix...</p>
          </div>
        ) : viewMode === 'TABLE' ? (
          matrixTimeRows.length === 0 ? (
            <div className="py-16 text-center space-y-2 text-slate-500">
              <p className="text-sm font-bold text-slate-800">
                No timetable periods scheduled for {selectedClass || 'All Classes'}
                {selectedSection ? ` - Section ${selectedSection}` : ''} yet.
              </p>
              <p className="text-xs text-slate-400">
                {isAdmin
                  ? "Click 'Allot Class & Faculty' to schedule periods in the matrix table."
                  : 'Your class timetable will appear here once configured by administration.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[920px]">
                <thead>
                  <tr className="bg-slate-900 text-white text-[11px] font-black uppercase tracking-wider">
                    <th className="py-3.5 px-4 border-r border-slate-700 w-40">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-emerald-400" /> Time Slot
                      </span>
                    </th>
                    {DAYS.map((day) => (
                      <th key={day} className="py-3.5 px-3 border-r border-slate-700 last:border-r-0 text-center">
                        {day}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {matrixTimeRows.map((timeRow, rowIdx) => (
                    <tr key={timeRow} className="hover:bg-slate-50/40 align-top">
                      <td className="py-3.5 px-3.5 bg-slate-50 border-r border-slate-200 font-bold text-slate-800 whitespace-nowrap">
                        <span className="block text-[10px] uppercase tracking-wider text-emerald-700 font-black">
                          Period {rowIdx + 1}
                        </span>
                        <span className="text-xs font-extrabold text-slate-900">{timeRow}</span>
                      </td>

                      {DAYS.map((day) => {
                        const cellEntries = timetable.filter(
                          (t) =>
                            t.day === day &&
                            String(t.timeSlot || '').trim().toLowerCase() === timeRow.toLowerCase()
                        );

                        return (
                          <td
                            key={`${timeRow}-${day}`}
                            className="p-2 border-r border-slate-200 last:border-r-0 min-w-[140px]"
                          >
                            {cellEntries.length === 0 ? (
                              isAdmin ? (
                                <button
                                  type="button"
                                  onClick={() => openCreateModal(day, timeRow, rowIdx + 1)}
                                  className="w-full h-full min-h-[66px] rounded-xl border border-dashed border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/50 text-[11px] font-bold text-slate-400 hover:text-emerald-700 flex items-center justify-center gap-1 transition-all cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" /> Assign
                                </button>
                              ) : (
                                <div className="min-h-[66px] flex items-center justify-center text-[11px] text-slate-300 font-semibold">
                                  —
                                </div>
                              )
                            ) : (
                              <div className="space-y-2">
                                {cellEntries.map((slot) => (
                                  <div
                                    key={slot._id}
                                    className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80 shadow-2xs space-y-1 relative group"
                                  >
                                    <div className="flex items-start justify-between gap-1">
                                      <p className="font-black text-slate-900 leading-tight text-xs">
                                        {slot.subject}
                                      </p>
                                      {isAdmin && (
                                        <div className="flex items-center gap-0.5 shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => openEditModal(slot)}
                                            className="p-1 rounded-lg bg-white text-[#078653] hover:bg-[#078653] hover:text-white border border-[#D1FAE5] transition-colors"
                                            title="Edit Subject / Faculty / Time"
                                          >
                                            <Edit3 className="w-3 h-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteSlot(slot._id)}
                                            className="p-1 rounded-lg bg-white text-rose-500 hover:bg-rose-600 hover:text-white border border-rose-200 transition-colors"
                                            title="Delete period"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </button>
                                        </div>
                                      )}
                                    </div>

                                    <p className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
                                      <GraduationCap className="w-3 h-3 shrink-0 text-emerald-600" />
                                      <span className="truncate">{slot.teacherName || 'Faculty'}</span>
                                    </p>

                                    <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 pt-0.5 border-t border-emerald-200/50">
                                      <span>
                                        {slot.gradeClass}
                                        {slot.section ? `-${slot.section}` : ''}
                                      </span>
                                      {slot.room && <span>{slot.room}</span>}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : timetable.length === 0 ? (
          <div className="py-16 text-center space-y-2 text-slate-500">
            <p className="text-sm font-bold text-slate-800">
              No periods scheduled for {selectedClass}-{selectedSection} yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-2">
            {DAYS.map((d) => {
              const daySlots = timetable.filter((t) => t.day === d);
              if (daySlots.length === 0) return null;
              return (
                <div key={d} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <h3 className="text-sm font-black text-slate-900">{d}</h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      {daySlots.length} Periods
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {daySlots.map((slot) => (
                      <div key={slot._id} className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-xs relative group">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">{slot.subject}</span>
                          <span className="text-[10px] font-bold text-slate-500">{slot.timeSlot}</span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-600">
                          <span>{slot.room || `${slot.gradeClass}-${slot.section}`}</span>
                          <span className="font-semibold text-emerald-700">{slot.teacherName}</span>
                        </div>
                        {isAdmin && (
                          <div className="mt-2 pt-2 border-t border-slate-100 flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(slot)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#ECFDF5] text-[#078653] hover:bg-[#D1FAE5] text-[10px] font-bold"
                            >
                              <Edit3 className="w-3 h-3" /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSlot(slot._id)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 text-[10px] font-bold"
                            >
                              <Trash2 className="w-3 h-3" /> Delete
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ElevatedCard>
    </div>
  );
};
