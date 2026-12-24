import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { jsPDF } from 'jspdf';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  GraduationCap,
  Search,
  Printer,
  Plus,
  X,
  Award,
  Loader2,
  Trash2,
  Share2,
  AlertCircle,
  CheckCircle2,
  Edit3,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { getActiveInstitutionBranding, tryAddLogoToPdf } from '../../utils/receiptPdf';
import { drawPdfTable, stampPdfFooters } from '../../utils/pdfTable';
import { getAllowedGradesForRange } from '../../utils/gradeConfig';
import { lookupStudentByRoll } from '../../utils/studentLookup';
import { ClassMarksheetGrid } from '../../components/exams/ClassMarksheetGrid';

const normalizeClassKey = (grade = '', section = '') => {
  const g = String(grade || '').trim();
  const s = String(section || '').trim();
  if (!g) return '';
  if (s && !g.toLowerCase().endsWith(`-${s.toLowerCase()}`)) {
    return `${g}-${s}`;
  }
  return g;
};

const matchesSelectedClassKey = (itemGrade = '', itemSection = '', targetKey = '') => {
  const t = targetKey.trim().toLowerCase();
  if (!t || t === 'all') return true;
  const combined = normalizeClassKey(itemGrade, itemSection).toLowerCase();
  const base = String(itemGrade || '').trim().toLowerCase();
  return combined === t || base === t || t.startsWith(`${base}-`);
};

export const ExamResultsPage: React.FC = () => {
  const { user, institution } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const prefilledClass = searchParams.get('class') || '';
  const canManage = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'EXAM_CONTROLLER', 'TEACHER'].includes(user?.role || '');
  const allowedGrades = getAllowedGradesForRange(institution?.gradeRange);
  const defaultGradeClass = `${allowedGrades[0] || 'Grade 1'}-A`;

  const [selectedExam, setSelectedExam] = useState('ALL');
  const [selectedClass, setSelectedClass] = useState(canManage ? prefilledClass : 'ALL');
  const [viewMode, setViewMode] = useState<'CLASSES' | 'ALL_ROSTER'>(canManage ? 'CLASSES' : 'ALL_ROSTER');
  const [sheetExamTerm, setSheetExamTerm] = useState('Mid-Term Examinations 2026');
  const [classSearch, setClassSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingResultId, setEditingResultId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [marksheetData, setMarksheetData] = useState<any[]>([]);
  const [allResultsData, setAllResultsData] = useState<any[]>([]);
  const [examTerms, setExamTerms] = useState<string[]>([]);
  const [classOptions, setClassOptions] = useState<string[]>([]);
  const [students, setStudents] = useState<any[]>([]);

  const [newResult, setNewResult] = useState({
    rollNo: '',
    studentName: '',
    examTerm: 'Mid-Term Examinations 2026',
    gradeClass: defaultGradeClass,
    math: 0,
    science: 0,
    english: 0,
    social: 0,
    cs: 0,
  });

  const flash = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  useEffect(() => {
    const calls: Promise<any>[] = [API.get('/exams'), API.get('/academics/classes')];
    if (canManage) calls.push(API.get('/students'));
    Promise.allSettled(calls).then(([exRes, clsRes, stuRes]) => {
      if (exRes.status === 'fulfilled') {
        const list = exRes.value.data?.exams || exRes.value.data?.data || [];
        const terms = Array.from(new Set(list.map((e: any) => e.term).filter(Boolean))) as string[];
        setExamTerms(terms);
        if (terms.length > 0) {
          setNewResult((p) => ({ ...p, examTerm: p.examTerm || terms[0] }));
          setSheetExamTerm((prev) => prev || terms[0]);
        }
      }
      if (clsRes?.status === 'fulfilled') {
        const list = clsRes.value.data?.classes || clsRes.value.data?.data || [];
        const cls = Array.from(
          new Set(
            list
              .filter((c: any) => !/\b11\b/.test(String(c.grade || c.name || '')))
              .map((c: any) => normalizeClassKey(c.grade || c.name, c.section || 'A'))
              .filter(Boolean)
          )
        ) as string[];
        setClassOptions(cls);
        if (cls.length > 0) {
          setNewResult((p) => ({ ...p, gradeClass: p.gradeClass || cls[0] }));
        }
      }
      if (stuRes?.status === 'fulfilled') {
        const list = stuRes.value.data?.students || stuRes.value.data?.data || [];
        setStudents(Array.isArray(list) ? list : []);
      }
    });
  }, [canManage]);

  const fetchResults = async () => {
    setLoading(true);
    try {
      const [scopedRes, fullRes] = await Promise.allSettled([
        API.get('/exams/results', {
          params: {
            examTerm: viewMode === 'CLASSES' && selectedClass ? 'ALL' : selectedExam,
            gradeClass: selectedClass || 'ALL',
          },
        }),
        canManage ? API.get('/exams/results') : Promise.resolve(null),
      ]);
      if (scopedRes.status === 'fulfilled' && scopedRes.value) {
        setMarksheetData(scopedRes.value.data?.data || scopedRes.value.data?.results || []);
      }
      if (fullRes.status === 'fulfilled' && fullRes.value) {
        setAllResultsData(fullRes.value.data?.data || fullRes.value.data?.results || []);
      }
    } catch (err) {
      console.error('Error fetching exam results:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
  }, [selectedExam, selectedClass, viewMode]);

  useRealtimeSync(['exam_updated', 'student_updated'], () => {
    void fetchResults();
  });

  useEffect(() => {
    const paramCls = searchParams.get('class') || '';
    if (canManage) {
      setSelectedClass(paramCls);
      if (paramCls) setViewMode('CLASSES');
    }
  }, [canManage, searchParams]);

  const handleChooseClass = (clsKey: string) => {
    setSelectedClass(clsKey);
    setViewMode('CLASSES');
    if (clsKey) {
      setSearchParams({ class: clsKey });
    } else {
      setSearchParams({});
    }
  };

  const enrolledClassCards = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const c of classOptions) {
      if (c && !/\b11\b/.test(c)) map.set(c.toLowerCase(), c);
    }
    for (const stu of students) {
      const g = String(stu.gradeClass || '').trim();
      if (!g || /\b11\b/.test(g)) continue;
      const key = normalizeClassKey(g, stu.section || 'A');
      if (key && !map.has(key.toLowerCase())) map.set(key.toLowerCase(), key);
    }
    for (const r of allResultsData) {
      const g = String(r.gradeClass || '').trim();
      if (!g || /\b11\b/.test(g)) continue;
      const key = normalizeClassKey(g, r.section || '');
      if (key && !map.has(key.toLowerCase())) map.set(key.toLowerCase(), key);
    }
    if (map.size === 0) {
      for (const g of allowedGrades) {
        const key = `${g}-A`;
        map.set(key.toLowerCase(), key);
      }
    }
    return Array.from(map.values())
      .map((key) => ({
        key,
        studentCount: students.filter((s) => matchesSelectedClassKey(s.gradeClass, s.section, key)).length,
        resultCount: allResultsData.filter((r) => matchesSelectedClassKey(r.gradeClass, r.section, key)).length,
      }))
      .sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
  }, [allResultsData, allowedGrades, classOptions, students]);

  const classFilteredStudents = React.useMemo(
    () =>
      selectedClass
        ? students.filter((s) => matchesSelectedClassKey(s.gradeClass, s.section, selectedClass))
        : [],
    [selectedClass, students]
  );

  const openCreateModal = () => {
    setEditingResultId(null);
    setSaveError(null);
    setNewResult({
      rollNo: '',
      studentName: '',
      examTerm: examTerms[0] || 'Mid-Term Examinations 2026',
      gradeClass: classOptions[0] || defaultGradeClass,
      math: 0,
      science: 0,
      english: 0,
      social: 0,
      cs: 0,
    });
    setShowAddModal(true);
  };

  const openEditModal = (row: any) => {
    setEditingResultId(row._id);
    setSaveError(null);
    setNewResult({
      rollNo: row.rollNo || '',
      studentName: row.studentName || '',
      examTerm: row.examTerm || examTerms[0] || 'Mid-Term Examinations 2026',
      gradeClass: row.section && row.gradeClass && !String(row.gradeClass).includes(row.section)
        ? `${row.gradeClass}-${row.section}`
        : (row.gradeClass || defaultGradeClass),
      math: Number(row.marks?.math ?? 0),
      science: Number(row.marks?.science ?? 0),
      english: Number(row.marks?.english ?? 0),
      social: Number(row.marks?.social ?? 0),
      cs: Number(row.marks?.cs ?? 0),
    });
    setShowAddModal(true);
  };

  const handleSelectStudentRecord = (stuId: string) => {
    const stu = students.find((s) => String(s._id) === stuId);
    if (!stu) return;
    const formattedClass = stu.section && stu.gradeClass && !String(stu.gradeClass).includes(stu.section)
      ? `${stu.gradeClass}-${stu.section}`
      : (stu.gradeClass || defaultGradeClass);
    setNewResult((p) => ({
      ...p,
      rollNo: stu.rollNo || stu.studentId || p.rollNo,
      studentName: stu.name || p.studentName,
      gradeClass: formattedClass,
    }));
  };

  const handleRollNoChange = async (val: string) => {
    setNewResult((p) => ({ ...p, rollNo: val }));
    const matched = await lookupStudentByRoll(val, students);
    if (matched) {
      const formattedClass = matched.section && matched.gradeClass && !String(matched.gradeClass).includes(matched.section)
        ? `${matched.gradeClass}-${matched.section}`
        : (matched.gradeClass || newResult.gradeClass);
      setNewResult((p) => ({
        ...p,
        rollNo: val,
        studentName: matched.name || p.studentName,
        gradeClass: formattedClass,
      }));
    }
  };

  const handleAddResult = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    if (!newResult.studentName.trim() || !newResult.rollNo.trim()) {
      setSaveError('Student name and roll number are required.');
      return;
    }
    if (!newResult.examTerm.trim()) {
      setSaveError('Examination term is required.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        examTerm: newResult.examTerm.trim(),
        rollNo: newResult.rollNo.trim(),
        studentName: newResult.studentName.trim(),
        gradeClass: newResult.gradeClass.trim(),
        marks: {
          math: Number(newResult.math),
          science: Number(newResult.science),
          english: Number(newResult.english),
          social: Number(newResult.social),
          cs: Number(newResult.cs),
        },
      };
      const res = editingResultId
        ? await API.put(`/exams/results/${editingResultId}`, payload)
        : await API.post('/exams/results', payload);
      setShowAddModal(false);
      setEditingResultId(null);
      flash(res.data?.message || 'Student marksheet saved to database!');
      setNewResult({
        rollNo: '',
        studentName: '',
        examTerm: examTerms[0] || 'Mid-Term Examinations 2026',
        gradeClass: classOptions[0] || defaultGradeClass,
        math: 0,
        science: 0,
        english: 0,
        social: 0,
        cs: 0,
      });
      await fetchResults();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to save marksheet.';
      setSaveError(msg);
      flash(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteResult = async (id: string) => {
    if (!window.confirm('Delete this student marksheet?')) return;
    try {
      await API.delete(`/exams/results/${id}`);
      fetchResults();
    } catch (err) {
      console.error('Failed to delete marksheet:', err);
    }
  };

  const buildReportCardPdf = (row: any) => {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const branding = getActiveInstitutionBranding();
    pdf.setFillColor(16, 185, 129);
    pdf.rect(0, 0, 210, 10, 'F');

    const hasLogo = tryAddLogoToPdf(pdf, branding.logo, 20, 14, 18, 18);
    const centerX = hasLogo ? 114 : 105;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(15);
    pdf.setTextColor(15, 23, 42);
    pdf.text(String(branding.name || 'Campus Institution').toUpperCase(), centerX, 20, {
      align: 'center',
      maxWidth: hasLogo ? 138 : 170,
    });

    pdf.setFontSize(11);
    pdf.text('OFFICIAL ACADEMIC REPORT CARD', centerX, 27, { align: 'center' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(100, 116, 139);
    pdf.text(
      [row.examTerm || 'Examination Assessment', branding.address, branding.phone].filter(Boolean).join(' - '),
      centerX,
      33,
      { align: 'center', maxWidth: hasLogo ? 142 : 170 }
    );

    pdf.setDrawColor(226, 232, 240);
    pdf.line(20, 38, 190, 38);

    // Structured Student Details Box
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(226, 232, 240);
    pdf.roundedRect(20, 42, 170, 18, 2, 2, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(15, 23, 42);
    pdf.text(`Student Name: ${row.studentName || '—'}`, 25, 49, { maxWidth: 96 });
    pdf.text(`Roll Number: ${row.rollNo || '—'}`, 25, 56, { maxWidth: 96 });
    pdf.text(
      `Class & Section: ${row.gradeClass || '—'}${row.section ? ` / ${row.section}` : ''}`,
      126,
      49,
      { maxWidth: 60 }
    );
    pdf.text(`Class Rank: #${row.rank ?? '—'}`, 126, 56, { maxWidth: 60 });

    const subjects = [
      ['Mathematics', row.marks?.math ?? 0, 100],
      ['Science', row.marks?.science ?? 0, 100],
      ['English', row.marks?.english ?? 0, 100],
      ['Social Studies', row.marks?.social ?? 0, 100],
      ['Computer Science', row.marks?.cs ?? 0, 100],
    ];

    const endY = drawPdfTable(pdf, {
      startY: 66,
      marginX: 20,
      tableWidth: 170,
      columns: [
        { header: 'Subject', width: 92, align: 'left', bold: true },
        { header: 'Marks Obtained', width: 42, align: 'right', bold: true },
        { header: 'Max Marks', width: 36, align: 'right' },
      ],
      rows: subjects,
      headerFillColor: [15, 23, 42],
      zebraFillColor: [248, 250, 252],
      fontSize: 9.5,
      headerFontSize: 9,
      cellPaddingX: 4,
      cellPaddingY: 3.4,
    });

    const boxY = endY + 8;
    pdf.setFillColor(236, 253, 245);
    pdf.setDrawColor(16, 185, 129);
    pdf.roundedRect(20, boxY, 170, 22, 3, 3, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11.5);
    pdf.setTextColor(6, 95, 70);
    pdf.text(`Aggregate Total: ${row.total} / ${row.max || 500} (${row.percentage}%)`, 26, boxY + 9);
    pdf.text(`Final Grade: ${row.grade} - ${row.status}`, 26, boxY + 17);

    stampPdfFooters(pdf, `${branding.name || 'Campus Institution'} - Official Report Card`, 20);
    return pdf;
  };

  const getReportFileName = (row: any) => `ReportCard_${String(row.rollNo || 'student')}_${String(row.studentName || 'Student').replace(/\s+/g, '_')}.pdf`;
  const handleDownloadReportCard = (row: any) => buildReportCardPdf(row).save(getReportFileName(row));
  const handleShareReportCard = async (row: any) => {
    const pdf = buildReportCardPdf(row);
    const fileName = getReportFileName(row);
    const file = new File([pdf.output('blob')], fileName, { type: 'application/pdf' });
    if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
      try { await navigator.share({ title: `Marksheet · ${row.studentName}`, text: `${row.examTerm} report card`, files: [file] }); }
      catch (error: any) { if (error?.name !== 'AbortError') pdf.save(fileName); }
    } else pdf.save(fileName);
  };

  const filtered = marksheetData.filter((s) =>
    (s.studentName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (s.rollNo || '').toLowerCase().includes(searchTerm.toLowerCase())
  );
  const institutionBranding = getActiveInstitutionBranding();

  // Real dynamic KPIs calculated from DB results
  const classAvg = marksheetData.length > 0
    ? (marksheetData.reduce((sum, r) => sum + (r.percentage || 0), 0) / marksheetData.length).toFixed(1)
    : '0';
  const passedCount = marksheetData.filter((r) => (r.percentage || 0) >= 40).length;
  const passRate = marksheetData.length > 0 ? Math.round((passedCount / marksheetData.length) * 100) : 0;
  const topScorer = marksheetData.length > 0
    ? [...marksheetData].sort((a, b) => (b.percentage || 0) - (a.percentage || 0))[0]
    : null;
  const distinctionCount = marksheetData.filter((r) => (r.percentage || 0) >= 75).length;

  const showClassPicker = canManage && viewMode === 'CLASSES' && !selectedClass;
  const showClassSheet = canManage && viewMode === 'CLASSES' && Boolean(selectedClass);

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Examinations Marksheets &amp; Gradebook</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            {showClassPicker
              ? 'Select a class first to open its 50-student roll lookup & result entry sheet'
              : showClassSheet
                ? `Class ${selectedClass} — 50-Student Exam Result Entry & Edit Table`
                : 'Tabulated student scorecards, subject breakdowns, and institutional grade ranks'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canManage && showClassSheet && (
            <PillButton
              variant="outline"
              size="sm"
              icon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => handleChooseClass('')}
            >
              Back to Classes
            </PillButton>
          )}
          {canManage && (
            <PillButton
              variant="outline"
              size="sm"
              onClick={() => {
                if (viewMode === 'ALL_ROSTER') {
                  setViewMode('CLASSES');
                  handleChooseClass('');
                } else {
                  setViewMode('ALL_ROSTER');
                  setSelectedClass('ALL');
                }
              }}
            >
              {viewMode === 'ALL_ROSTER' ? 'Select by Class (50-Row Sheet)' : 'View All Marksheets'}
            </PillButton>
          )}
          <PillButton variant="outline" size="sm" icon={<Printer className="w-4 h-4" />} disabled={filtered.length === 0} onClick={() => window.print()}>
            Print {filtered.length === 1 ? 'Marksheet' : 'Marksheets'}
          </PillButton>
          {canManage && (
            <PillButton
              variant="green"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={openCreateModal}
            >
              Enter Exam Marks
            </PillButton>
          )}
        </div>
      </div>

      {toast && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-bold border flex items-center gap-2 ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="marksheet-print-area" aria-hidden="true">
        {filtered.map((row) => (
          <section className="marksheet-print-page" key={`print-${row._id}`}>
            <header className="marksheet-print-header">
              {institutionBranding.logo && <img src={institutionBranding.logo} alt={`${institutionBranding.name} logo`} className="marksheet-print-logo" />}
              <p className="marksheet-print-kicker">{institutionBranding.name || 'Campus Institution'}</p>
              <h1>Student Marksheet</h1>
              <p>{[row.examTerm || 'Academic assessment', institutionBranding.address].filter(Boolean).join(' · ')}</p>
            </header>
            <div className="marksheet-print-student">
              <p><strong>Student:</strong> {row.studentName}</p>
              <p><strong>Student ID / Roll:</strong> {row.rollNo}</p>
              <p><strong>Class:</strong> {row.gradeClass}{row.section ? ` / ${row.section}` : ''}</p>
              <p><strong>Class rank:</strong> {row.rank || '—'}</p>
            </div>
            <table className="marksheet-print-table">
              <thead><tr><th>Subject</th><th>Marks obtained</th><th>Maximum marks</th></tr></thead>
              <tbody>
                {[
                  ['Mathematics', row.marks?.math],
                  ['Science', row.marks?.science],
                  ['English', row.marks?.english],
                  ['Social Studies', row.marks?.social],
                  ['Computer Science', row.marks?.cs],
                ].map(([subject, score]) => <tr key={String(subject)}><td>{subject}</td><td>{score ?? 0}</td><td>100</td></tr>)}
              </tbody>
            </table>
            <div className="marksheet-print-result">
              <span>Total: {row.total} / {row.max || 500}</span>
              <span>Percentage: {row.percentage}%</span>
              <span>Grade: {row.grade}</span>
              <span>Result: {row.status}</span>
            </div>
            <footer className="marksheet-print-footer">This marksheet is generated by {institutionBranding.name || 'Campus Institution'}.</footer>
          </section>
        ))}
      </div>

      {showClassPicker ? (
        <ElevatedCard
          title="Classes — Select a Class for Exam Results"
          subtitle="Click any class to open its 50-student result sheet with roll number lookup and per-row Edit"
          action={
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search class..."
                value={classSearch}
                onChange={(e) => setClassSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
          }
        >
          {loading ? (
            <div className="py-12 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> Loading classes...
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-2">
              {enrolledClassCards
                .filter((c) => !classSearch.trim() || c.key.toLowerCase().includes(classSearch.trim().toLowerCase()))
                .map((cls) => (
                  <button
                    key={cls.key}
                    type="button"
                    onClick={() => handleChooseClass(cls.key)}
                    className="text-left p-5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/60 hover:border-emerald-400 transition-all cursor-pointer group space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-black">
                          <GraduationCap className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-base font-black text-slate-900 group-hover:text-emerald-800">{cls.key}</h3>
                          <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                            <Users className="w-3 h-3" /> {cls.studentCount} Enrolled Students
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all" />
                    </div>
                    <div className="flex items-center justify-between text-[11px] pt-2 border-t border-slate-200/70">
                      <span className="font-bold text-slate-600">Recorded Results: {cls.resultCount}</span>
                      <span className="font-bold text-emerald-700">Open 50-Student Sheet →</span>
                    </div>
                  </button>
                ))}
            </div>
          )}
        </ElevatedCard>
      ) : showClassSheet ? (
        <div className="space-y-5">
          <ElevatedCard hoverable={false} className="p-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <Badge variant="green">{selectedClass}</Badge>
                <div className="flex items-center gap-2">
                  <label className="font-bold text-slate-700">Active Exam:</label>
                  <input
                    type="text"
                    list="exam-term-options"
                    value={sheetExamTerm}
                    onChange={(e) => setSheetExamTerm(e.target.value)}
                    placeholder="e.g. Mid-Term Examinations 2026"
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold w-64 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
              <div className="text-[11px] font-semibold text-slate-500">
                Enrolled in {selectedClass}: <strong>{classFilteredStudents.length}</strong> • Saved Marksheets: <strong>{marksheetData.length}</strong>
              </div>
            </div>
          </ElevatedCard>

          <ClassMarksheetGrid
            selectedClassKey={selectedClass}
            defaultExamTerm={sheetExamTerm}
            examTerms={Array.from(new Set([...examTerms, ...allResultsData.map((r) => r.examTerm).filter(Boolean), 'Mid-Term Examinations 2026', 'Half Yearly Examinations 2026', 'Annual Examinations 2026']))}
            classStudents={classFilteredStudents}
            allStudents={students}
            existingResults={marksheetData}
            onSaved={(msgText) => {
              flash(msgText);
              void fetchResults();
            }}
            onError={(errText) => flash(errText, 'error')}
            onDownloadPdf={(row) => handleDownloadReportCard(row)}
            onDeleteResult={(id) => void handleDeleteResult(id)}
          />
        </div>
      ) : (
      <>
      {/* Live KPI Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Class Average</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{classAvg}%</p>
          <span className="text-[11px] font-bold text-emerald-600 mt-0.5 block">Calculated across {marksheetData.length} students</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Pass Rate</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">{passRate}%</p>
          <span className="text-[11px] font-bold text-slate-400 mt-0.5 block">{passedCount} of {marksheetData.length} Passed</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Highest Score</span>
          <p className="text-2xl font-black text-[#078653] mt-1">
            {topScorer ? `${topScorer.percentage}% (${topScorer.total}/${topScorer.max || 500})` : 'N/A'}
          </p>
          <span className="text-[11px] font-bold text-slate-600 mt-0.5 block">
            {topScorer ? topScorer.studentName : 'No marks recorded'}
          </span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Distinction Count</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{distinctionCount} Students</p>
          <span className="text-[11px] font-bold text-emerald-600 mt-0.5 block">&gt;=75% Aggregate</span>
        </ElevatedCard>
      </div>

      {/* Filter and Search Bar */}
      <ElevatedCard hoverable={false} className="p-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <select
              value={selectedExam}
              onChange={(e) => setSelectedExam(e.target.value)}
              className="px-4 py-2 text-xs font-bold rounded-full border border-slate-200 bg-white text-slate-700"
            >
              <option value="ALL">All Examinations</option>
              {Array.from(new Set([...examTerms, ...marksheetData.map((r) => r.examTerm).filter(Boolean)])).map((term) => (
                <option key={term} value={term}>{term}</option>
              ))}
            </select>

            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="px-4 py-2 text-xs font-bold rounded-full border border-slate-200 bg-white text-slate-700"
            >
              <option value="ALL">All Classes</option>
              {Array.from(new Set([...classOptions, ...marksheetData.map((r) => r.gradeClass).filter(Boolean)])).map((cls) => (
                <option key={cls} value={cls}>{cls}</option>
              ))}
            </select>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search student by name or roll..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </ElevatedCard>

      {/* Marksheet Roster Table */}
      <ElevatedCard hoverable={false} className="overflow-hidden p-0">
        {loading ? (
          <div className="py-16 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> Loading exam gradebook...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center space-y-2 text-slate-500">
            <Award className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-semibold text-slate-700">No student marksheets tabulated yet.</p>
            <p className="text-[11px] text-slate-400">
              {canManage ? 'Click "Enter Exam Marks" to record student marks for this examination.' : 'Marksheets will appear here once evaluated by faculty.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-6 py-3.5">Rank</th>
                  <th className="px-6 py-3.5">Roll No</th>
                  <th className="px-6 py-3.5">Student Name</th>
                  <th className="px-6 py-3.5">Class / Section</th>
                  <th className="px-4 py-3.5 text-center">Math</th>
                  <th className="px-4 py-3.5 text-center">Science</th>
                  <th className="px-4 py-3.5 text-center">English</th>
                  <th className="px-4 py-3.5 text-center">Social</th>
                  <th className="px-4 py-3.5 text-center">CS</th>
                  <th className="px-6 py-3.5 text-center">Total (500)</th>
                  <th className="px-6 py-3.5 text-center">Percentage</th>
                  <th className="px-6 py-3.5 text-center">Grade</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((row) => (
                  <tr key={row._id} className="hover:bg-slate-50/80 transition-colors font-medium">
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full font-black text-xs ${
                        row.rank === 1 ? 'bg-amber-100 text-amber-800' :
                        row.rank === 2 ? 'bg-slate-200 text-slate-800' :
                        row.rank === 3 ? 'bg-amber-50 text-amber-700' : 'text-slate-500'
                      }`}>
                        {row.rank}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-700">{row.rollNo}</td>
                    <td className="px-6 py-4 font-bold text-slate-900">{row.studentName}</td>
                    <td className="px-6 py-4 font-semibold text-slate-700">{row.gradeClass}{row.section ? ` / ${row.section}` : ''}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-800">{row.marks?.math ?? 0}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-800">{row.marks?.science ?? 0}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-800">{row.marks?.english ?? 0}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-800">{row.marks?.social ?? 0}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-800">{row.marks?.cs ?? 0}</td>
                    <td className="px-6 py-4 text-center font-black text-slate-900">{row.total}</td>
                    <td className="px-6 py-4 text-center font-black text-emerald-600 text-sm">{row.percentage}%</td>
                    <td className="px-6 py-4 text-center">
                      <Badge variant={row.grade === 'A+' ? 'green' : row.grade === 'A' ? 'blue' : 'amber'}>
                        {row.grade}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <PillButton
                          variant="outline"
                          size="sm"
                          icon={<Download className="w-3.5 h-3.5" />}
                          onClick={() => handleDownloadReportCard(row)}
                        >
                          Report Card PDF
                        </PillButton>
                        <PillButton
                          variant="outline"
                          size="sm"
                          icon={<Share2 className="w-3.5 h-3.5" />}
                          onClick={() => handleShareReportCard(row)}
                        >Share PDF</PillButton>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(row)}
                              className="p-1.5 text-slate-400 hover:text-emerald-600 transition-colors cursor-pointer"
                              title="Edit Marks"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteResult(row._id)}
                              className="p-1.5 text-slate-300 hover:text-rose-600 transition-colors cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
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
      </>
      )}

      {/* Add Marks Modal */}
      {showAddModal && canManage && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    {editingResultId ? 'Edit Student Exam Marks' : 'Enter Student Exam Marks'}
                  </h3>
                  <p className="text-xs text-slate-500">Record scorecard directly into database</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  setEditingResultId(null);
                  setSaveError(null);
                }}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {saveError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{saveError}</span>
              </div>
            )}

            <form onSubmit={handleAddResult} className="space-y-3.5 text-xs">
              {!editingResultId && students.length > 0 && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Quick Select Enrolled Student (Auto-fills Details)</label>
                  <select
                    defaultValue=""
                    onChange={(e) => handleSelectStudentRecord(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold focus:outline-none focus:border-emerald-500"
                  >
                    <option value="">-- Pick student by Roll No / Name --</option>
                    {students.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.rollNo || s.studentId} — {s.name} ({s.gradeClass}{s.section ? `-${s.section}` : ''})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Roll Number *</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingResultId)}
                    placeholder="e.g. 1041"
                    value={newResult.rollNo}
                    onChange={(e) => handleRollNoChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Name *</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingResultId)}
                    placeholder="Enter student name"
                    value={newResult.studentName}
                    onChange={(e) => setNewResult({ ...newResult, studentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Exam Term *</label>
                  <input
                    type="text"
                    required
                    list="exam-term-options"
                    placeholder="e.g. Mid-Term Examinations 2026"
                    value={newResult.examTerm}
                    onChange={(e) => setNewResult({ ...newResult, examTerm: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                  <datalist id="exam-term-options">
                    {examTerms.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Class</label>
                  <input
                    type="text"
                    list="exam-class-options"
                    placeholder={defaultGradeClass}
                    value={newResult.gradeClass}
                    onChange={(e) => setNewResult({ ...newResult, gradeClass: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                  <datalist id="exam-class-options">
                    {classOptions.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Math</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={newResult.math}
                    onChange={(e) => setNewResult({ ...newResult, math: Number(e.target.value) })}
                    className="w-full px-2 py-2 rounded-xl border border-slate-200 text-center"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Science</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={newResult.science}
                    onChange={(e) => setNewResult({ ...newResult, science: Number(e.target.value) })}
                    className="w-full px-2 py-2 rounded-xl border border-slate-200 text-center"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">English</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={newResult.english}
                    onChange={(e) => setNewResult({ ...newResult, english: Number(e.target.value) })}
                    className="w-full px-2 py-2 rounded-xl border border-slate-200 text-center"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Social</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={newResult.social}
                    onChange={(e) => setNewResult({ ...newResult, social: Number(e.target.value) })}
                    className="w-full px-2 py-2 rounded-xl border border-slate-200 text-center"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">CS</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={newResult.cs}
                    onChange={(e) => setNewResult({ ...newResult, cs: Number(e.target.value) })}
                    className="w-full px-2 py-2 rounded-xl border border-slate-200 text-center"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowAddModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting} icon={<Plus className="w-4 h-4" />}>
                  {submitting ? 'Saving...' : 'Save Result'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
