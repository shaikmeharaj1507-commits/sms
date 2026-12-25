import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { jsPDF } from 'jspdf';
import { drawPdfTable, sanitizePdfText, stampPdfFooters } from '../../utils/pdfTable';
import { getActiveInstitutionBranding, tryAddLogoToPdf } from '../../utils/receiptPdf';
import { exportInstitutionTablePdf } from '../../utils/exportUtils';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Edit3,
  FileDown,
  GraduationCap,
  Loader2,
  Plus,
  Search,
  Send,
  Users,
  X,
} from 'lucide-react';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { getAllowedGradesForRange, getGradeRangeMeta } from '../../utils/gradeConfig';

interface SubjectMarkItem {
  name: string;
  marks: number;
  maxMarks: number;
}

interface ReportCardRecord {
  _id?: string;
  studentId: string;
  studentName?: string;
  rollNo?: string;
  gradeClass?: string;
  section?: string;
  examTerm?: string;
  subjects: SubjectMarkItem[];
  totalMarks: number;
  maxTotalMarks: number;
  percentage: number;
  grade: string;
  adminReview: string;
  reviewedBy?: string;
  reviewedAt?: string;
  confirmed: boolean;
}

const computeGrade = (pct: number) => {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 40) return 'D';
  return 'F';
};

const extractGradeNumber = (val?: string) => {
  const m = String(val || '').match(/\b(\d{1,2})\b/);
  return m ? Number(m[1]) : null;
};

const matchesClassLabel = (studentGrade?: string, targetClass?: string) => {
  const a = String(studentGrade || '').trim().toLowerCase();
  const b = String(targetClass || '').trim().toLowerCase();
  if (!b || b === 'all') return true;
  if (a === b) return true;
  const na = extractGradeNumber(a);
  const nb = extractGradeNumber(b);
  return na !== null && nb !== null && na === nb;
};

export const AssessmentsPlusPage: React.FC = () => {
  const { user, institution } = useAuth();
  const role = user?.role || 'STUDENT';
  const isStaff = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'EXAM_CONTROLLER'].includes(role);
  const canConfirm = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'EXAM_CONTROLLER', 'TEACHER'].includes(role);
  const gradeRangeMeta = getGradeRangeMeta(institution?.gradeRange);
  const allowedGrades = getAllowedGradesForRange(institution?.gradeRange);

  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<any[]>([]);
  const [reportCardsMap, setReportCardsMap] = useState<Record<string, ReportCardRecord>>({});
  const [subjectColumns, setSubjectColumns] = useState<string[]>([]);
  const [awaitingApproval, setAwaitingApproval] = useState(false);

  // Step 1 -> Step 2 Class Selection
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [classSearch, setClassSearch] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Dynamic Subject column modal (Add / Rename)
  const [showAddSubjectModal, setShowAddSubjectModal] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [renamingSubject, setRenamingSubject] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  // Inline cell mark edit under Subject sub-columns
  const [editingCell, setEditingCell] = useState<{ studentId: string; subject: string } | null>(null);
  const [cellMarkDraft, setCellMarkDraft] = useState<string>('0');
  const [savingCell, setSavingCell] = useState(false);

  // Loaded Report Card modal (shows details, Download PDF, Review & Confirm)
  const [loadedReportCard, setLoadedReportCard] = useState<any>(null);
  const [loadingReportCardId, setLoadingReportCardId] = useState<string | null>(null);
  const [reviewDraft, setReviewDraft] = useState<string>('');
  const [termDraft, setTermDraft] = useState<string>('');
  const [savingConfirmation, setSavingConfirmation] = useState(false);

  // Student/Parent own report card view state
  const [studentOfficialView, setStudentOfficialView] = useState<any>(null);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const flash = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      if (!isStaff) {
        try {
          const cardRes = await API.get('/assessments/report-card');
          setAwaitingApproval(Boolean(cardRes.data?.awaitingApproval));
          setStudentOfficialView(cardRes.data?.reportCard || null);
        } catch (studentErr: any) {
          if (studentErr?.response?.status === 403) {
            setAwaitingApproval(true);
            setStudentOfficialView(null);
          } else {
            throw studentErr;
          }
        }
        return;
      }

      const res = await API.get('/assessments/report-cards');
      const d = res.data || {};
      const stuList: any[] = d.students || [];
      const cards: ReportCardRecord[] = d.reportCards || [];
      const cols: string[] = Array.isArray(d.subjectColumns) ? d.subjectColumns : [];

      const map: Record<string, ReportCardRecord> = {};
      cards.forEach((c) => {
        map[String(c.studentId)] = c;
      });
      setStudents(stuList);
      setReportCardsMap(map);
      setSubjectColumns((prev) => Array.from(new Set([...cols, ...prev])));
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to load Official Report Cards workspace.', 'error');
    } finally {
      setLoading(false);
    }
  }, [isStaff]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  useRealtimeSync(['report_card_updated', 'exam_updated', 'student_updated'], () => {
    void loadWorkspace();
  });

  const getStudentRowData = useCallback(
    (stu: any) => {
      const card = reportCardsMap[String(stu._id)];
      const existingMarks = new Map<string, SubjectMarkItem>();
      (card?.subjects || []).forEach((s) => existingMarks.set(s.name, s));

      const subjectEntries: SubjectMarkItem[] = subjectColumns.map((col) => {
        const found = existingMarks.get(col);
        return found || { name: col, marks: 0, maxMarks: 100 };
      });
      const total = subjectEntries.reduce((acc, s) => acc + Number(s.marks || 0), 0);
      const maxTotal = subjectEntries.reduce((acc, s) => acc + Number(s.maxMarks || 100), 0);
      const pct = maxTotal > 0 ? Number(((total / maxTotal) * 100).toFixed(1)) : 0;

      return {
        card,
        subjectEntries,
        total,
        maxTotal,
        percentage: pct,
        grade: maxTotal > 0 ? computeGrade(pct) : '-',
        confirmed: Boolean(card?.confirmed),
        adminReview: card?.adminReview || '',
      };
    },
    [reportCardsMap, subjectColumns]
  );

  // Class cards list ordered from allowedGrades + enrolled students
  const classSummaryCards = useMemo(() => {
    const classSet = new Map<string, { label: string; count: number; confirmed: number }>();
    allowedGrades.forEach((g) => {
      classSet.set(g.toLowerCase(), { label: g, count: 0, confirmed: 0 });
    });
    students.forEach((s) => {
      const raw = String(s.gradeClass || '').trim() || 'Unassigned';
      const existingEntry = Array.from(classSet.values()).find((c) => matchesClassLabel(raw, c.label));
      if (existingEntry) {
        existingEntry.count += 1;
        if (reportCardsMap[String(s._id)]?.confirmed) existingEntry.confirmed += 1;
      } else {
        const k = raw.toLowerCase();
        if (!classSet.has(k)) {
          classSet.set(k, { label: raw, count: 0, confirmed: 0 });
        }
        const entry = classSet.get(k)!;
        entry.count += 1;
        if (reportCardsMap[String(s._id)]?.confirmed) entry.confirmed += 1;
      }
    });
    return Array.from(classSet.values()).filter(
      (c) => !classSearch.trim() || c.label.toLowerCase().includes(classSearch.trim().toLowerCase())
    );
  }, [allowedGrades, students, reportCardsMap, classSearch]);

  const filteredStudents = useMemo(() => {
    if (!selectedClass) return [];
    const q = searchTerm.trim().toLowerCase();
    return students
      .filter((s) => matchesClassLabel(s.gradeClass, selectedClass))
      .filter((s) => {
        if (!q) return true;
        return (
          String(s.name || '').toLowerCase().includes(q) ||
          String(s.rollNo || '').toLowerCase().includes(q) ||
          String(s.studentId || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        String(a.rollNo || a.studentId || '').localeCompare(
          String(b.rollNo || b.studentId || ''),
          undefined,
          { numeric: true }
        )
      );
  }, [students, selectedClass, searchTerm]);

  const handleAddSubjectColumn = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSubjectName.trim();
    if (!clean) return;
    if (subjectColumns.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      flash(`Subject "${clean}" is already in the table.`, 'error');
      return;
    }
    setSubjectColumns((prev) => [...prev, clean]);
    setNewSubjectName('');
    setShowAddSubjectModal(false);
    flash(`Added subject column "${clean}". Click any cell edit icon to enter marks.`);
  };

  const handleRenameSubjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingSubject) return;
    const next = renameValue.trim();
    if (!next) return;
    if (next !== renamingSubject && subjectColumns.some((c) => c.toLowerCase() === next.toLowerCase())) {
      flash(`Subject "${next}" already exists.`, 'error');
      return;
    }
    try {
      await API.patch('/assessments/report-cards/subjects/rename', {
        oldName: renamingSubject,
        newName: next,
      });
      setSubjectColumns((prev) => prev.map((c) => (c === renamingSubject ? next : c)));
      setRenamingSubject(null);
      flash(`Renamed subject column to "${next}".`);
      await loadWorkspace();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Could not rename subject.', 'error');
    }
  };

  const persistStudentSubjects = async (
    stu: any,
    nextSubjects: SubjectMarkItem[],
    opts?: { adminReview?: string; examTerm?: string; confirm?: boolean }
  ) => {
    const res = await API.put(`/assessments/report-cards/${stu._id}`, {
      subjects: nextSubjects,
      adminReview: opts?.adminReview,
      examTerm: opts?.examTerm,
      confirm: opts?.confirm,
    });
    const saved: ReportCardRecord | undefined = res.data?.reportCard;
    if (saved) {
      setReportCardsMap((prev) => ({ ...prev, [String(stu._id)]: saved }));
    }
    return res.data;
  };

  const handleSaveInlineCell = async (stu: any, subjName: string) => {
    const num = Math.max(0, Math.min(100, Number(cellMarkDraft)));
    if (Number.isNaN(num)) {
      flash('Enter valid marks between 0 and 100.', 'error');
      return;
    }
    setSavingCell(true);
    try {
      const rowData = getStudentRowData(stu);
      const updatedSubjects = rowData.subjectEntries.map((item) =>
        item.name === subjName ? { ...item, marks: num } : item
      );
      await persistStudentSubjects(stu, updatedSubjects);
      setEditingCell(null);
      flash(`Saved ${subjName} marks (${num}/100) for ${stu.name}.`);
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to save marks.', 'error');
    } finally {
      setSavingCell(false);
    }
  };

  const downloadOfficialReportPdf = (cardPayload: any, reviewOverride?: string) => {
    if (!cardPayload) {
      flash('Load a student report card first to export its PDF.', 'error');
      return;
    }
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const branding = getActiveInstitutionBranding();
      const inst = cardPayload.institution || {};
      const student = cardPayload.student || {};
      const attendance = cardPayload.attendance || {};
      const official = cardPayload.officialReportCard || {};

      const subjectsList: SubjectMarkItem[] =
        (official.subjects && official.subjects.length > 0 ? official.subjects : cardPayload.liveSubjects) || [];
      const totalMarks = subjectsList.reduce((acc, s) => acc + Number(s.marks || 0), 0);
      const maxTotalMarks = subjectsList.reduce((acc, s) => acc + Number(s.maxMarks || 100), 0);
      const pct = maxTotalMarks > 0 ? Number(((totalMarks / maxTotalMarks) * 100).toFixed(1)) : 0;
      const grade = official.grade && official.grade !== '—' ? official.grade : maxTotalMarks > 0 ? computeGrade(pct) : '-';
      const reviewText = sanitizePdfText(reviewOverride ?? official.adminReview ?? reviewDraft ?? 'No administrative review remarks entered yet.');

      const instTitle = sanitizePdfText(inst.name || branding.name || institution?.name || 'Edu Sync Institution');
      const instAddress = sanitizePdfText(inst.address || branding.address || '');
      const academicYear = sanitizePdfText(inst.academicYear || '2026-2027');
      const instCode = sanitizePdfText(inst.code || branding.code || '-');

      doc.setFillColor(6, 78, 59);
      doc.rect(0, 0, 210, 32, 'F');
      doc.setFillColor(7, 134, 83);
      doc.rect(0, 32, 210, 1.5, 'F');
      const hasLogo = tryAddLogoToPdf(doc, inst.logoUrl || branding.logo || institution?.logo, 14, 5, 20, 20);
      const textX = hasLogo ? 38 : 14;

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.text(instTitle, textX, 14, { maxWidth: 158 });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(`${instAddress ? `${instAddress}  |  ` : ''}Academic Year: ${academicYear}`, textX, 21, { maxWidth: 158 });
      doc.text(`Official Report Card  |  Code: ${instCode}`, textX, 27);

      // Student Profile Card
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(14, 39, 182, 24, 2, 2, 'FD');
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text(
        `Student: ${sanitizePdfText(student.name)}   |   Roll Number: ${sanitizePdfText(student.rollNo || student.studentId)}`,
        18,
        46,
        { maxWidth: 174 }
      );
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      doc.text(
        `Class: ${sanitizePdfText(student.gradeClass)} ${student.section ? `Sec ${sanitizePdfText(student.section)}` : ''}   |   Parent: ${sanitizePdfText(student.parentName)}`,
        18,
        52.5,
        { maxWidth: 174 }
      );
      const attLabel =
        attendance.percentage !== null && attendance.percentage !== undefined
          ? `${attendance.percentage}%`
          : 'No logs yet';
      doc.text(
        `Attendance: ${attLabel}   |   Aggregate: ${totalMarks}/${maxTotalMarks} (${pct}% - Grade ${grade})`,
        18,
        58.5,
        { maxWidth: 174 }
      );

      let y = 71;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text('Subject-Wise Assessment Report', 14, y);

      y = drawPdfTable(doc, {
        startY: y + 3.5,
        marginX: 14,
        tableWidth: 182,
        columns: [
          { header: '#', width: 14, align: 'center' },
          { header: 'Subject', width: 76, align: 'left', bold: true },
          { header: 'Marks Obtained', width: 34, align: 'right', bold: true },
          { header: 'Max Marks', width: 30, align: 'right' },
          { header: 'Grade', width: 28, align: 'center', bold: true },
        ],
        rows: [
          ...subjectsList.map((s, idx) => {
            const sp = Number(s.maxMarks || 100) > 0 ? (Number(s.marks || 0) / Number(s.maxMarks || 100)) * 100 : 0;
            return [
              String(idx + 1),
              sanitizePdfText(s.name),
              String(s.marks ?? 0),
              String(s.maxMarks ?? 100),
              computeGrade(sp),
            ];
          }),
          ['', 'TOTAL AGGREGATE', String(totalMarks), String(maxTotalMarks), `${pct}% (${grade})`],
        ],
        headerFillColor: [6, 78, 59],
        emptyMessage: 'No subject marks recorded yet.',
        bottomMargin: 36,
      });

      y += 10;
      if (y > 230) {
        doc.addPage();
        y = 22;
      }

      // Review Box
      doc.setFillColor(236, 253, 245);
      doc.setDrawColor(167, 243, 208);
      const wrappedReview = doc.splitTextToSize(reviewText, 174) as string[];
      const boxH = Math.max(20, 12 + wrappedReview.length * 4.5);
      doc.roundedRect(14, y, 182, boxH, 2.5, 2.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(6, 78, 59);
      doc.text('ADMIN REVIEW', 18, y + 6.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(wrappedReview, 18, y + 12.5);

      const sigY = Math.min(272, Math.max(y + boxH + 18, 250));
      doc.setDrawColor(148, 163, 184);
      doc.line(14, sigY, 74, sigY);
      doc.line(136, sigY, 196, sigY);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`Principal: ${sanitizePdfText(inst.principalName || 'Principal')}`, 14, sigY + 5);
      doc.text(
        `${official.confirmed ? `Confirmed by ${sanitizePdfText(official.reviewedBy || 'Admin')}` : 'Draft Preview'} - ${new Date().toLocaleDateString('en-IN')}`,
        196,
        sigY + 5,
        { align: 'right' }
      );

      stampPdfFooters(doc, `${instTitle} - Official Report Card`, 14);
      const fileSlug = String(student.name || 'Student').replace(/[^a-zA-Z0-9]+/g, '_');
      doc.save(`Official_ReportCard_${fileSlug}.pdf`);
      flash(`Downloaded Official Report Card PDF for ${student.name || 'Student'}!`);
    } catch (err: any) {
      console.error('Report Card PDF generation error:', err);
      flash(err?.message || 'Failed to generate Report Card PDF.', 'error');
    }
  };

  const handleLoadReportCard = async (stu: any, downloadImmediately = false) => {
    setLoadingReportCardId(stu._id);
    const rowData = getStudentRowData(stu);
    const branding = getActiveInstitutionBranding();
    try {
      const res = await API.get(`/assessments/report-card/${stu._id}`);
      const cardData = res.data?.reportCard || {};
      const payload = {
        ...cardData,
        institution: cardData.institution || {
          name: branding.name || institution?.name || 'Edu Sync Institution',
          code: branding.code || institution?.code || '',
          logoUrl: branding.logo || institution?.logo || '',
          academicYear: '2026-2027',
        },
        student: cardData.student || stu,
        attendance: cardData.attendance || { percentage: stu.attendancePercent ?? null },
        liveSubjects:
          cardData?.officialReportCard?.subjects?.length
            ? cardData.officialReportCard.subjects
            : rowData.subjectEntries,
        rowSummary: rowData,
      };
      setLoadedReportCard(payload);
      setReviewDraft(cardData?.officialReportCard?.adminReview ?? rowData.adminReview ?? '');
      setTermDraft(cardData?.officialReportCard?.examTerm || '');
      if (downloadImmediately) {
        downloadOfficialReportPdf(payload, cardData?.officialReportCard?.adminReview ?? rowData.adminReview ?? '');
      }
    } catch {
      // Fallback safely from current local table state so PDF & Preview still work immediately
      const fallbackPayload = {
        institution: {
          name: branding.name || institution?.name || 'Edu Sync Institution',
          code: branding.code || institution?.code || '',
          logoUrl: branding.logo || institution?.logo || '',
          academicYear: '2026-2027',
        },
        student: stu,
        attendance: { percentage: stu.attendancePercent ?? null },
        liveSubjects: rowData.subjectEntries,
        officialReportCard: rowData.card || null,
        rowSummary: rowData,
      };
      setLoadedReportCard(fallbackPayload);
      setReviewDraft(rowData.adminReview || '');
      setTermDraft(rowData.card?.examTerm || '');
      if (downloadImmediately) {
        downloadOfficialReportPdf(fallbackPayload, rowData.adminReview || '');
      }
    } finally {
      setLoadingReportCardId(null);
    }
  };

  const handleExportClassSheetPdf = () => {
    if (!selectedClass) return;
    exportInstitutionTablePdf({
      filename: `ReportCards_${selectedClass.replace(/\s+/g, '_')}`,
      title: `CLASS REPORT CARD SHEET (${selectedClass.toUpperCase()})`,
      subtitle: `Students: ${filteredStudents.length} | Subjects: ${subjectColumns.join(', ')}`,
      orientation: subjectColumns.length > 3 ? 'landscape' : 'portrait',
      columns: [
        { header: 'Roll No', width: 24, align: 'left', bold: true },
        { header: 'Student Name', width: 42, align: 'left', bold: true },
        ...subjectColumns.map((subj) => ({
          header: subj,
          align: 'right' as const,
        })),
        { header: 'Total', width: 24, align: 'right', bold: true },
        { header: '% / Grade', width: 24, align: 'center', bold: true },
        { header: 'Status', width: 24, align: 'center' },
      ],
      rows: filteredStudents.map((stu) => {
        const row = getStudentRowData(stu);
        return [
          stu.rollNo || stu.studentId || '-',
          stu.name || '-',
          ...row.subjectEntries.map((s) => `${s.marks}/${s.maxMarks}`),
          `${row.total}/${row.maxTotal}`,
          `${row.percentage}% (${row.grade})`,
          row.confirmed ? 'Confirmed' : 'Pending',
        ];
      }),
      emptyMessage: `No students found in ${selectedClass}.`,
    });
    flash(`Exported ${selectedClass} Report Card Sheet PDF!`);
  };

  const handleConfirmAndPublish = async (confirmPublish: boolean) => {
    if (!loadedReportCard?.student?._id) return;
    if (confirmPublish && !reviewDraft.trim()) {
      flash('Please enter an Admin Review remark before confirming the report card.', 'error');
      return;
    }
    setSavingConfirmation(true);
    try {
      const stu =
        students.find((s) => String(s._id) === String(loadedReportCard.student._id)) ||
        loadedReportCard.student;
      const rowData = getStudentRowData(stu);
      const result = await persistStudentSubjects(stu, rowData.subjectEntries, {
        adminReview: reviewDraft.trim(),
        examTerm: termDraft.trim() || 'Official Report Card 2026',
        confirm: confirmPublish,
      });
      flash(
        result?.message ||
          (confirmPublish
            ? 'Report card confirmed & updated in Student Website!'
            : 'Review draft saved.')
      );
      setLoadedReportCard((prev: any) =>
        prev
          ? {
              ...prev,
              officialReportCard: result?.reportCard,
            }
          : prev
      );
      await loadWorkspace();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to save confirmation.', 'error');
    } finally {
      setSavingConfirmation(false);
    }
  };

  const confirmedCount = Object.values(reportCardsMap).filter((c) => c.confirmed).length;

  // Student / Parent View
  if (!isStaff) {
    const official = studentOfficialView?.officialReportCard;
    return (
      <div className="space-y-6 pb-8">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">Official Report Card</h1>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            Verified subject marks and Institution Admin review published directly to your student portal
          </p>
        </div>

        {toast && (
          <div className={`px-4 py-3 rounded-2xl text-xs font-bold border ${toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
            {toast.text}
          </div>
        )}

        {awaitingApproval ? (
          <ElevatedCard title="Parent Approval Required">
            <p className="text-xs font-semibold text-amber-700">
              Parent account approval is pending. Official Report Cards unlock upon approval.
            </p>
          </ElevatedCard>
        ) : loading ? (
          <ElevatedCard>
            <div className="py-12 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#078653]" /> Loading your official report card...
            </div>
          </ElevatedCard>
        ) : !official ? (
          <ElevatedCard title="Report Card Pending Confirmation">
            <div className="py-10 text-center space-y-2">
              <Award className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-black text-slate-800">No Confirmed Report Card Published Yet</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Once Institution Admin enters your marks, adds the official Review, and confirms publication, your Official Report Card will automatically appear here.
              </p>
            </div>
          </ElevatedCard>
        ) : (
          <ElevatedCard
            title={`${studentOfficialView.institution?.name || 'Institution'} — ${official.examTerm || 'Official Report Card'}`}
            subtitle={`${studentOfficialView.student?.name} • Roll No: ${studentOfficialView.student?.rollNo || studentOfficialView.student?.studentId || '—'} • ${studentOfficialView.student?.gradeClass} ${studentOfficialView.student?.section || ''}`}
            action={
              <PillButton
                size="sm"
                variant="green"
                icon={<FileDown className="w-4 h-4" />}
                onClick={() => downloadOfficialReportPdf(studentOfficialView)}
              >
                Download Report Card PDF
              </PillButton>
            }
          >
            <div className="space-y-5 mt-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-500">Total Marks</span>
                  <p className="text-xl font-black text-[#292D32] tabular-nums mt-1">
                    {official.totalMarks} / {official.maxTotalMarks}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0]">
                  <span className="text-[10px] font-bold uppercase text-[#078653]">Overall Percentage</span>
                  <p className="text-xl font-black text-[#078653] tabular-nums mt-1">
                    {official.percentage}%
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-white border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-500">Grade &amp; Attendance</span>
                  <p className="text-xl font-black text-[#292D32] mt-1">
                    Grade {official.grade}{' '}
                    <span className="text-xs font-semibold text-slate-500">
                      ({studentOfficialView.attendance?.percentage !== null && studentOfficialView.attendance?.percentage !== undefined ? `${studentOfficialView.attendance.percentage}% Att.` : 'Live'})
                    </span>
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                      <th className="py-3 px-4 rounded-l-xl">Subject</th>
                      <th className="py-3 px-4 text-right">Marks Obtained</th>
                      <th className="py-3 px-4 text-right">Max Marks</th>
                      <th className="py-3 px-4 rounded-r-xl text-center">Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {(official.subjects || []).map((s: SubjectMarkItem) => {
                      const pct = s.maxMarks > 0 ? (s.marks / s.maxMarks) * 100 : 0;
                      return (
                        <tr key={s.name}>
                          <td className="py-3 px-4 font-bold text-[#292D32]">{s.name}</td>
                          <td className="py-3 px-4 text-right font-black tabular-nums text-[#078653]">{s.marks}</td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-500">{s.maxMarks}</td>
                          <td className="py-3 px-4 text-center">
                            <Badge variant="green" size="sm">{computeGrade(pct)}</Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="p-4 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5]/60 space-y-1.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-[#078653]">Review</h3>
                <p className="text-sm font-semibold text-[#0F172A] leading-relaxed">
                  {official.adminReview || 'Performance verified by Institution Administration.'}
                </p>
                {official.reviewedBy && (
                  <p className="text-[11px] font-semibold text-slate-600 pt-1">
                    Confirmed by {official.reviewedBy}
                    {official.reviewedAt ? ` on ${new Date(official.reviewedAt).toLocaleDateString('en-IN')}` : ''}
                  </p>
                )}
              </div>
            </div>
          </ElevatedCard>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">
            {selectedClass ? `Official Report Cards — ${selectedClass}` : 'Official Report Cards'}
          </h1>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            {selectedClass
              ? 'Enter/edit subject marks per student, add Subject columns, load report cards, and confirm Admin Review to sync to Student Portals'
              : `Select a class (${gradeRangeMeta.shortLabel}) below to open its tabular student report card sheet`}
          </p>
        </div>

        {selectedClass && (
          <div className="flex flex-wrap items-center gap-2.5">
            <PillButton
              variant="outline"
              size="sm"
              icon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => {
                setSelectedClass('');
                setSearchTerm('');
                setEditingCell(null);
                setLoadedReportCard(null);
              }}
            >
              Back to Classes
            </PillButton>
            <PillButton
              variant="outline"
              size="sm"
              icon={<FileDown className="w-4 h-4" />}
              onClick={handleExportClassSheetPdf}
            >
              Export Class Sheet PDF
            </PillButton>
            <PillButton
              variant="green"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setShowAddSubjectModal(true)}
            >
              Add Subject Column
            </PillButton>
          </div>
        )}
      </div>

      {toast && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-bold border ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard title="Active Students" value={loading ? '...' : String(students.length)} delayIndex={0} icon={<Award className="w-5 h-5" />} colorScheme="blue" />
        <StatCard title="Subject Columns" value={loading ? '...' : String(subjectColumns.length)} delayIndex={1} icon={<Edit3 className="w-5 h-5" />} colorScheme="indigo" />
        <StatCard title="Confirmed Report Cards" value={loading ? '...' : String(confirmedCount)} delayIndex={2} icon={<CheckCircle2 className="w-5 h-5" />} badgeText="Synced to Students" colorScheme="green" />
      </div>

      {!selectedClass ? (
        <ElevatedCard
          title="Select Class — Open Report Card Marks Table"
          subtitle="Choose any class below to display its tabular student report card roster and add subject columns"
          action={
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search class..."
                value={classSearch}
                onChange={(e) => setClassSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-full border border-slate-200 focus:outline-none focus:border-[#078653]"
              />
            </div>
          }
        >
          {loading ? (
            <div className="py-12 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#078653]" /> Loading classes &amp; students...
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-2">
              {classSummaryCards.map((cls) => (
                <button
                  key={cls.label}
                  type="button"
                  onClick={() => {
                    setSelectedClass(cls.label);
                    setSearchTerm('');
                  }}
                  className="text-left p-5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-[#ECFDF5]/70 hover:border-[#078653]/50 transition-all cursor-pointer group space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#D1FAE5] text-[#078653] flex items-center justify-center">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-black text-[#292D32] group-hover:text-[#078653]">
                          {cls.label}
                        </h3>
                        <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                          <Users className="w-3 h-3" /> {cls.count}{' '}
                          {cls.count === 1 ? 'Student' : 'Students'}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#078653] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-2 border-t border-slate-200/70">
                    <span className="font-semibold text-slate-500">
                      Confirmed: <strong className="text-[#078653]">{cls.confirmed}</strong>
                    </span>
                    <span className="font-bold text-[#078653]">Open Table →</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </ElevatedCard>
      ) : (
        <>
          {/* Filters Bar inside selected Class */}
          <ElevatedCard hoverable={false} className="p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search student or roll number..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#078653]"
                />
              </div>

              <select
                value={selectedClass}
                onChange={(e) => {
                  setSelectedClass(e.target.value);
                  setEditingCell(null);
                  setLoadedReportCard(null);
                }}
                className="px-3.5 py-2 rounded-full border border-slate-200 text-xs font-bold text-slate-700 bg-white focus:outline-none focus:border-[#078653]"
              >
                {classSummaryCards.map((c) => (
                  <option key={c.label} value={c.label}>
                    {c.label} ({c.count} students)
                  </option>
                ))}
              </select>
            </div>
          </ElevatedCard>

          {/* Main Report Card Matrix Table with Grouped Subject Sub-Columns */}
          <ElevatedCard
            title={`${selectedClass} — Student Report Card Table`}
            subtitle="Name or add subjects under Subject, edit any mark via the cell edit icon, then click Load Report Card"
          >
            {filteredStudents.length === 0 ? (
              <p className="py-10 text-center text-xs font-semibold text-slate-500">
                No active students enrolled in {selectedClass}.
              </p>
            ) : (
              <div className="overflow-x-auto mt-2">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-black uppercase tracking-wider text-slate-700">
                      <th rowSpan={2} className="py-3.5 px-4 border-r border-slate-200 align-middle">
                        Student
                      </th>
                      <th rowSpan={2} className="py-3.5 px-4 border-r border-slate-200 align-middle">
                        Roll Number
                      </th>
                      <th
                        colSpan={Math.max(1, subjectColumns.length)}
                        className="py-2.5 px-4 border-r border-slate-200 text-center bg-[#ECFDF5] text-[#078653]"
                      >
                        <div className="inline-flex items-center justify-center gap-2">
                          <span>Subject</span>
                          <button
                            type="button"
                            onClick={() => setShowAddSubjectModal(true)}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-[#A7F3D0] text-[#078653] hover:bg-[#D1FAE5] text-[11px] font-extrabold cursor-pointer"
                            title="Add Subject Sub-Column"
                          >
                            <Plus className="w-3 h-3" /> Add Subject
                          </button>
                        </div>
                      </th>
                      <th rowSpan={2} className="py-3.5 px-4 border-r border-slate-200 align-middle text-right">
                        Total
                      </th>
                      <th rowSpan={2} className="py-3.5 px-4 border-r border-slate-200 align-middle text-center">
                        Status
                      </th>
                      <th rowSpan={2} className="py-3.5 px-4 align-middle text-right">
                        Load Report Card
                      </th>
                    </tr>
                    <tr className="border-b border-slate-200 bg-white text-xs font-bold text-[#292D32]">
                      {subjectColumns.length === 0 ? (
                        <th className="py-2.5 px-3 border-r border-slate-200 text-center text-slate-500 font-semibold whitespace-nowrap">
                          Click + Add Subject to create columns
                        </th>
                      ) : (
                        subjectColumns.map((subj) => (
                          <th key={subj} className="py-2.5 px-3 border-r border-slate-200 whitespace-nowrap">
                            <div className="flex items-center justify-between gap-1.5">
                              <span>{subj}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingSubject(subj);
                                  setRenameValue(subj);
                                }}
                                className="p-1 rounded-md text-slate-400 hover:text-[#078653] hover:bg-[#ECFDF5] cursor-pointer"
                                title={`Edit subject heading "${subj}"`}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </th>
                        ))
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {filteredStudents.map((stu) => {
                      const row = getStudentRowData(stu);
                      return (
                        <tr key={stu._id} className="hover:bg-[#F8FAFC] transition-colors">
                          <td className="py-3.5 px-4 border-r border-slate-100">
                            <p className="font-black text-[#292D32]">{stu.name}</p>
                            <p className="text-xs font-semibold text-slate-500">
                              {stu.gradeClass || '—'} {stu.section ? `• Sec ${stu.section}` : ''}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 border-r border-slate-100 font-mono font-bold text-slate-800 tabular-nums whitespace-nowrap">
                            {stu.rollNo || stu.studentId || '—'}
                          </td>
                          {subjectColumns.length === 0 ? (
                            <td className="py-3.5 px-4 border-r border-slate-100 text-center text-slate-400 font-semibold">
                              —
                            </td>
                          ) : (
                            row.subjectEntries.map((item) => {
                              const isEditingThis =
                                editingCell?.studentId === stu._id && editingCell?.subject === item.name;
                              return (
                                <td
                                  key={item.name}
                                  className="py-3 px-3 border-r border-slate-100 whitespace-nowrap"
                                >
                                  {isEditingThis ? (
                                    <div className="flex items-center gap-1">
                                      <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        autoFocus
                                        value={cellMarkDraft}
                                        onChange={(e) => setCellMarkDraft(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') void handleSaveInlineCell(stu, item.name);
                                          if (e.key === 'Escape') setEditingCell(null);
                                        }}
                                        className="w-16 px-2 py-1 rounded-lg border border-[#078653] text-sm font-bold tabular-nums focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        disabled={savingCell}
                                        onClick={() => void handleSaveInlineCell(stu, item.name)}
                                        className="p-1 rounded-md bg-[#078653] text-white hover:bg-[#064E3B] cursor-pointer"
                                        title="Save Marks"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingCell(null)}
                                        className="p-1 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
                                        title="Cancel"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-bold tabular-nums text-[#292D32]">
                                        {item.marks}
                                        <span className="text-xs font-normal text-slate-400">/{item.maxMarks}</span>
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingCell({ studentId: stu._id, subject: item.name });
                                          setCellMarkDraft(String(item.marks ?? 0));
                                        }}
                                        className="p-1 rounded-md text-slate-400 hover:text-[#078653] hover:bg-[#ECFDF5] transition-colors cursor-pointer"
                                        title={`Edit ${item.name} marks`}
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  )}
                                </td>
                              );
                            })
                          )}
                          <td className="py-3 px-4 border-r border-slate-100 text-right whitespace-nowrap tabular-nums">
                            <p className="font-black text-[#292D32]">
                              {row.total} / {row.maxTotal}
                            </p>
                            <p className="text-[10px] font-bold text-[#078653]">
                              {row.percentage}% ({row.grade})
                            </p>
                          </td>
                          <td className="py-3 px-4 border-r border-slate-100 text-center whitespace-nowrap">
                            <Badge variant={row.confirmed ? 'green' : 'amber'} size="sm">
                              {row.confirmed ? 'Confirmed' : 'Pending'}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <PillButton
                                size="sm"
                                variant="green"
                                disabled={loadingReportCardId === stu._id}
                                onClick={() => void handleLoadReportCard(stu, false)}
                              >
                                {loadingReportCardId === stu._id ? 'Loading...' : 'Load Report Card'}
                              </PillButton>
                              <button
                                type="button"
                                disabled={loadingReportCardId === stu._id}
                                onClick={() => void handleLoadReportCard(stu, true)}
                                className="p-1.5 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#078653] border border-[#A7F3D0] cursor-pointer"
                                title="Download Official Report Card PDF"
                              >
                                <FileDown className="w-3.5 h-3.5" />
                              </button>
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
        </>
      )}

      {/* Loaded Report Card Modal — opens right on screen with PDF + Review + Confirm */}
      {loadedReportCard && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 w-full max-w-4xl shadow-2xl border border-slate-200 my-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-black text-[#0F172A]">
                  {loadedReportCard.institution?.name || 'Institution'} — Official Report Card
                </h2>
                <p className="text-xs font-semibold text-slate-500 mt-0.5">
                  Student: <strong className="text-[#292D32]">{loadedReportCard.student?.name}</strong> • Roll No:{' '}
                  <strong className="font-mono">{loadedReportCard.student?.rollNo || loadedReportCard.student?.studentId || '—'}</strong> •{' '}
                  {loadedReportCard.student?.gradeClass || '—'} {loadedReportCard.student?.section || ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <PillButton
                  size="sm"
                  variant="green"
                  icon={<FileDown className="w-4 h-4" />}
                  onClick={() => downloadOfficialReportPdf(loadedReportCard, reviewDraft)}
                >
                  Download PDF
                </PillButton>
                <button
                  type="button"
                  onClick={() => setLoadedReportCard(null)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                  title="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-slate-200">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Student</span>
                <span className="font-black text-[#292D32] mt-0.5 block">{loadedReportCard.student?.name}</span>
              </div>
              <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-slate-200">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Roll Number</span>
                <span className="font-mono font-bold text-[#292D32] mt-0.5 block">
                  {loadedReportCard.student?.rollNo || loadedReportCard.student?.studentId || '—'}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-slate-200">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Attendance</span>
                <span className="font-black text-[#078653] mt-0.5 block">
                  {loadedReportCard.attendance?.percentage !== null && loadedReportCard.attendance?.percentage !== undefined
                    ? `${loadedReportCard.attendance.percentage}%`
                    : 'No logs yet'}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0]">
                <span className="text-[10px] font-bold uppercase text-[#078653] block">Total Aggregate</span>
                <span className="font-black text-[#078653] tabular-nums mt-0.5 block">
                  {loadedReportCard.rowSummary?.total ?? 0} / {loadedReportCard.rowSummary?.maxTotal ?? 0} ({loadedReportCard.rowSummary?.percentage ?? 0}%)
                </span>
              </div>
            </div>

            {/* Subject Marks Breakdown Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-2xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-2.5 px-4">Subject</th>
                    <th className="py-2.5 px-4 text-right">Marks</th>
                    <th className="py-2.5 px-4 text-right">Max</th>
                    <th className="py-2.5 px-4 text-center">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(loadedReportCard.liveSubjects || []).map((s: SubjectMarkItem) => {
                    const p = Number(s.maxMarks || 100) > 0 ? (Number(s.marks || 0) / Number(s.maxMarks || 100)) * 100 : 0;
                    return (
                      <tr key={s.name}>
                        <td className="py-2.5 px-4 font-bold text-[#292D32]">{s.name}</td>
                        <td className="py-2.5 px-4 text-right font-black tabular-nums text-[#078653]">{s.marks}</td>
                        <td className="py-2.5 px-4 text-right tabular-nums text-slate-500">{s.maxMarks}</td>
                        <td className="py-2.5 px-4 text-center">
                          <Badge variant="green" size="sm">{computeGrade(p)}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Review Heading & Admin Input */}
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-[#0F172A] uppercase tracking-wider">Review</h3>
                <Badge variant={loadedReportCard.officialReportCard?.confirmed ? 'green' : 'amber'}>
                  {loadedReportCard.officialReportCard?.confirmed
                    ? 'Confirmed & Synced to Student Portal'
                    : 'Awaiting Admin Confirmation'}
                </Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Report Card Term</label>
                  <input
                    type="text"
                    value={termDraft}
                    onChange={(e) => setTermDraft(e.target.value)}
                    disabled={!canConfirm}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold focus:outline-none focus:border-[#078653]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Admin Review Remarks *</label>
                  <textarea
                    rows={3}
                    value={reviewDraft}
                    onChange={(e) => setReviewDraft(e.target.value)}
                    disabled={!canConfirm}
                    placeholder="Enter overall academic review and recommendations for this student..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-medium text-[#0F172A] focus:outline-none focus:border-[#078653]"
                  />
                </div>
              </div>

              {canConfirm && (
                <div className="flex flex-wrap justify-end gap-2.5 pt-2 border-t border-slate-200">
                  <PillButton
                    size="sm"
                    variant="outline"
                    disabled={savingConfirmation}
                    onClick={() => void handleConfirmAndPublish(false)}
                  >
                    Save Draft
                  </PillButton>
                  <PillButton
                    size="sm"
                    variant="green"
                    disabled={savingConfirmation}
                    icon={<Send className="w-3.5 h-3.5" />}
                    onClick={() => void handleConfirmAndPublish(true)}
                  >
                    {savingConfirmation ? 'Confirming...' : 'Confirm & Update Student Report Card'}
                  </PillButton>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Subject Sub-Column Modal */}
      {showAddSubjectModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-[#292D32]">Name &amp; Add Subject Column</h3>
              <button type="button" onClick={() => setShowAddSubjectModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddSubjectColumn} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Subject Column Name *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  placeholder="e.g. Social Studies or Computer Science"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-semibold focus:outline-none focus:border-[#078653]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowAddSubjectModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm">
                  Add Subject Column
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename Subject Column Modal */}
      {renamingSubject && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-[#292D32]">Edit Subject Column</h3>
              <button type="button" onClick={() => setRenamingSubject(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRenameSubjectSubmit} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Subject Heading *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-semibold focus:outline-none focus:border-[#078653]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setRenamingSubject(null)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm">
                  Save Subject Name
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
