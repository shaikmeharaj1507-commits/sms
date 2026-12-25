import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  BookOpen,
  UserCheck,
  Loader2,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  X,
  Building2,
  FileDown,
  LayoutGrid,
  Table2,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';
import { getAllowedGradesForRange, getGradeRangeMeta } from '../../utils/gradeConfig';
import { drawPdfTable, stampPdfFooters } from '../../utils/pdfTable';
import { getActiveInstitutionBranding, tryAddLogoToPdf } from '../../utils/receiptPdf';

const MAX_SECTION_CAPACITY = 50;

const indexToAlphabet = (index: number): string => {
  let n = index;
  let code = '';
  do {
    code = String.fromCharCode(65 + (n % 26)) + code;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return code;
};

const extractGradeNumber = (grade: string): number | null => {
  const m = String(grade || '').match(/\b(\d{1,2})\b/);
  return m ? Number(m[1]) : null;
};

interface SectionDraftRow {
  section: string;
  room: string;
  classTeacher: string;
}

export const ClassListPage: React.FC = () => {
  const { user, institution } = useAuth();
  const canManageSections = ['TEACHER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SUPER_ADMIN'].includes(
    user?.role || ''
  );
  const gradeRangeMeta = getGradeRangeMeta(institution?.gradeRange);
  const allowedGrades = getAllowedGradesForRange(institution?.gradeRange);

  const [classes, setClasses] = useState<any[]>([]);
  const [allocations, setAllocations] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [gradeFilter, setGradeFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'CARDS' | 'TABLE'>('CARDS');

  // Strength-based Section Builder state (locked to institution grade range, max 50 seats/section)
  const [showBuilder, setShowBuilder] = useState(false);
  const [selectedGrade, setSelectedGrade] = useState<string>(() => allowedGrades[0] || 'Grade 1');
  const [strength, setStrength] = useState<string>('120');
  const [sectionDrafts, setSectionDrafts] = useState<SectionDraftRow[]>([]);
  const [savingSections, setSavingSections] = useState(false);

  // Edit single section modal
  const [editingClass, setEditingClass] = useState<any | null>(null);
  const [editFocusField, setEditFocusField] = useState<'section' | 'room' | 'classTeacher'>('section');
  const [editForm, setEditForm] = useState({ section: '', room: '', classTeacher: '' });
  const [savingEdit, setSavingEdit] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const notify = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const broadcastSync = () => {
    localStorage.setItem('eduos_academics_sync_ts', String(Date.now()));
    window.dispatchEvent(new Event('eduos_academics_updated'));
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [clsRes, allocRes, tchRes, subRes] = await Promise.allSettled([
        API.get('/academics/classes'),
        API.get('/allocations'),
        API.get('/teachers'),
        API.get('/academics/subjects'),
      ]);
      if (clsRes.status === 'fulfilled') {
        const clsList = clsRes.value.data?.data || clsRes.value.data?.classes || [];
        setClasses(clsList);
      }
      if (allocRes.status === 'fulfilled') {
        setAllocations(allocRes.value.data?.data || []);
      }
      if (tchRes.status === 'fulfilled') {
        setTeachers(tchRes.value.data?.data || tchRes.value.data?.teachers || []);
      }
      if (subRes.status === 'fulfilled') {
        setSubjects(subRes.value.data?.data || subRes.value.data?.subjects || []);
      }
    } catch (err) {
      console.error('Failed to load classes and allocations:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const onUpdated = () => fetchData();
    window.addEventListener('eduos_academics_updated', onUpdated);
    window.addEventListener('eduos_realtime_sync', onUpdated);
    return () => {
      window.removeEventListener('eduos_academics_updated', onUpdated);
      window.removeEventListener('eduos_realtime_sync', onUpdated);
    };
  }, [fetchData]);

  // Existing sections for selected grade so builder avoids naming collisions
  const existingForSelectedGrade = classes.filter(
    (c) => extractGradeNumber(c.grade) === extractGradeNumber(selectedGrade)
  );
  const existingAlphaSet = new Set(
    existingForSelectedGrade.map((c) => String(c.section || '').trim().toUpperCase())
  );

  const numericStrength = Math.max(0, Number(strength) || 0);
  const requiredSectionsCount = Math.max(1, Math.ceil(numericStrength / MAX_SECTION_CAPACITY));

  const generateDraftRows = useCallback(
    (gradeLabel: string, count: number) => {
      const gradeNum = extractGradeNumber(gradeLabel) || gradeRangeMeta.min;
      const used = new Set(
        classes
          .filter((c) => extractGradeNumber(c.grade) === gradeNum)
          .map((c) => String(c.section || '').trim().toUpperCase())
      );
      const drafts: SectionDraftRow[] = [];
      let alphaCursor = 0;
      for (let i = 0; i < count; i++) {
        let code = indexToAlphabet(alphaCursor);
        while (used.has(code)) {
          alphaCursor += 1;
          code = indexToAlphabet(alphaCursor);
        }
        used.add(code);
        alphaCursor += 1;
        drafts.push({
          section: code,
          room: `Room ${gradeNum}${code}`,
          classTeacher: 'Unassigned',
        });
      }
      setSectionDrafts(drafts);
    },
    [classes]
  );

  useEffect(() => {
    if (showBuilder) {
      generateDraftRows(selectedGrade, requiredSectionsCount);
    }
  }, [showBuilder, selectedGrade, requiredSectionsCount, generateDraftRows]);

  const handleAddExtraDraftSection = () => {
    const gradeNum = extractGradeNumber(selectedGrade) || gradeRangeMeta.min;
    const used = new Set([
      ...existingAlphaSet,
      ...sectionDrafts.map((d) => String(d.section || '').trim().toUpperCase()),
    ]);
    let idx = 0;
    let nextAlpha = indexToAlphabet(idx);
    while (used.has(nextAlpha)) {
      idx += 1;
      nextAlpha = indexToAlphabet(idx);
    }
    setSectionDrafts((prev) => [
      ...prev,
      { section: nextAlpha, room: `Room ${gradeNum}${nextAlpha}`, classTeacher: 'Unassigned' },
    ]);
  };

  const handleRemoveDraftSection = (idx: number) => {
    if (sectionDrafts.length <= requiredSectionsCount) {
      notify(
        'error',
        `At 50 capacity per section, ${numericStrength} students require at least ${requiredSectionsCount} section(s).`
      );
      return;
    }
    setSectionDrafts((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleDraftFieldChange = (idx: number, field: keyof SectionDraftRow, value: string) => {
    setSectionDrafts((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        if (field === 'section') {
          const lettersOnly = value.replace(/[^A-Za-z]/g, '').toUpperCase();
          return { ...row, section: lettersOnly };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const handleCreateSectionsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowedGrades.includes(selectedGrade)) {
      notify('error', `Sections can only be generated for ${gradeRangeMeta.label} in this institution.`);
      return;
    }
    if (numericStrength < 1) {
      notify('error', 'Please enter student strength greater than 0.');
      return;
    }
    for (const row of sectionDrafts) {
      if (!row.section || !/^[A-Za-z]+$/.test(row.section)) {
        notify('error', 'Every section must have an alphabet name (e.g. A, B, C).');
        return;
      }
    }

    setSavingSections(true);
    try {
      const res = await API.post('/academics/sections/bulk', {
        grade: selectedGrade,
        strength: numericStrength,
        sections: sectionDrafts,
      });
      notify('success', res.data?.message || `Created sections for ${selectedGrade}!`);
      setShowBuilder(false);
      broadcastSync();
      await fetchData();
    } catch (err: any) {
      notify('error', err.response?.data?.message || 'Failed to create sections.');
    } finally {
      setSavingSections(false);
    }
  };

  const handleOpenEdit = (
    cls: any,
    focusField: 'section' | 'room' | 'classTeacher' = 'section'
  ) => {
    setEditingClass(cls);
    setEditFocusField(focusField);
    setEditForm({
      section: cls.section || '',
      room: cls.room || '',
      classTeacher: cls.classTeacher || 'Unassigned',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClass) return;
    const cleanAlpha = editForm.section.replace(/[^A-Za-z]/g, '').toUpperCase();
    if (!cleanAlpha) {
      notify('error', 'Section name must contain alphabets only (e.g. A, B, C).');
      return;
    }
    setSavingEdit(true);
    try {
      const res = await API.put(`/academics/classes/${editingClass._id || editingClass.id}`, {
        section: cleanAlpha,
        room: editForm.room,
        classTeacher: editForm.classTeacher,
      });
      notify('success', res.data?.message || 'Section updated successfully.');
      setEditingClass(null);
      broadcastSync();
      await fetchData();
    } catch (err: any) {
      notify('error', err.response?.data?.message || 'Failed to update section.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteSection = async (cls: any) => {
    if (!window.confirm(`Delete ${cls.grade} — Section ${cls.section}?`)) return;
    try {
      await API.delete(`/academics/classes/${cls._id || cls.id}`);
      notify('success', `Removed ${cls.grade} — Section ${cls.section}.`);
      broadcastSync();
      await fetchData();
    } catch (err: any) {
      notify('error', err.response?.data?.message || 'Failed to delete section.');
    }
  };

  const filteredClasses =
    gradeFilter === 'ALL'
      ? classes
      : classes.filter((c) => extractGradeNumber(c.grade) === extractGradeNumber(gradeFilter));

  const createBrandedAcademicPdf = (title: string, subtitle: string) => {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const branding = getActiveInstitutionBranding();
    const schoolTitle = String(branding.name || institution?.name || 'CAMPUS INSTITUTION').toUpperCase();

    const drawBanner = () => {
      pdf.setFillColor(6, 78, 59);
      pdf.rect(0, 0, 210, 25, 'F');
      pdf.setFillColor(7, 134, 83);
      pdf.rect(0, 25, 210, 1.5, 'F');

      const hasLogo = tryAddLogoToPdf(pdf, branding.logo || institution?.logo, 14, 3.5, 18, 18);
      const centerX = hasLogo ? 114 : 105;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(12.5);
      pdf.setTextColor(255, 255, 255);
      pdf.text(`${schoolTitle} - ${title}`, centerX, 11, {
        align: 'center',
        maxWidth: hasLogo ? 142 : 180,
      });
      pdf.setFontSize(8.5);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`${subtitle} | Generated: ${new Date().toLocaleDateString('en-IN')}`, centerX, 18.5, {
        align: 'center',
        maxWidth: hasLogo ? 142 : 180,
      });
      return 33;
    };

    const startY = drawBanner();
    return { pdf, drawBanner, startY, schoolTitle };
  };

  const handleExportSectionsPdf = () => {
    const scopeLabel = gradeFilter === 'ALL' ? `All Classes (${gradeRangeMeta.shortLabel})` : gradeFilter;
    const { pdf, drawBanner, startY } = createBrandedAcademicPdf(
      'CLASS SECTIONS & TEACHERS ROSTER',
      `Scope: ${scopeLabel} - Total Sections: ${filteredClasses.length}`
    );

    const rows = filteredClasses.map((cls) => {
      const cap = Number(cls.capacity) || 50;
      const enr = Number(cls.enrolled) || 0;
      return [
        cls.grade || '-',
        `Section ${cls.section || '-'}`,
        cls.room ? `Room ${String(cls.room).replace(/^Room\s+/i, '')}` : 'General',
        cls.classTeacher || 'Unassigned',
        String(enr),
        String(cap),
        enr >= cap ? 'Full' : 'Available',
      ];
    });

    drawPdfTable(pdf, {
      startY,
      marginX: 14,
      tableWidth: 182,
      columns: [
        { header: 'Class', width: 26, align: 'left', bold: true },
        { header: 'Section', width: 24, align: 'center', bold: true },
        { header: 'Classroom', width: 28, align: 'left' },
        { header: 'Class Teacher', width: 46, align: 'left', bold: true },
        { header: 'Enrolled', width: 19, align: 'right' },
        { header: 'Capacity', width: 19, align: 'right' },
        { header: 'Status', width: 20, align: 'center' },
      ],
      rows,
      headerFillColor: [15, 23, 42],
      zebraFillColor: [248, 250, 252],
      fontSize: 8.5,
      headerFontSize: 8,
      cellPaddingX: 2.5,
      cellPaddingY: 2.8,
      emptyMessage: 'No class sections found for the selected filter.',
      onNewPage: () => drawBanner(),
    });

    stampPdfFooters(pdf, `Edu Sync AI - Class Sections Roster (${scopeLabel})`, 14);
    pdf.save(`Class_Sections_Roster_${new Date().toISOString().slice(0, 10)}.pdf`);
    notify('success', 'Class sections PDF downloaded cleanly!');
  };

  const handleExportCurriculumPdf = () => {
    const scopeLabel = gradeFilter === 'ALL' ? `Complete School (${gradeRangeMeta.shortLabel})` : gradeFilter;
    const { pdf, drawBanner, startY } = createBrandedAcademicPdf(
      'ACADEMIC CURRICULUM & ALLOCATIONS',
      `Scope: ${scopeLabel} - Subjects & Class Cohorts`
    );

    const filteredSubjects =
      gradeFilter === 'ALL'
        ? subjects
        : subjects.filter(
            (s) => !s.grade || extractGradeNumber(s.grade) === extractGradeNumber(gradeFilter)
          );

    const drawSectionLabel = (label: string, yPos: number) => {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(6, 78, 59);
      pdf.text(label, 14, yPos);
      return yPos + 3.5;
    };

    let cursorY = drawSectionLabel(`1. Curriculum Subjects (${filteredSubjects.length})`, startY);

    cursorY = drawPdfTable(pdf, {
      startY: cursorY,
      marginX: 14,
      tableWidth: 182,
      columns: [
        { header: 'Code', width: 26, align: 'left', bold: true },
        { header: 'Subject Name', width: 62, align: 'left', bold: true },
        { header: 'Target Grade', width: 34, align: 'left' },
        { header: 'Periods / Wk', width: 28, align: 'right' },
        { header: 'Category', width: 32, align: 'center' },
      ],
      rows: filteredSubjects.map((sub) => [
        sub.code || '-',
        sub.name || '-',
        sub.grade || gradeRangeMeta.shortLabel,
        String(sub.hoursPerWeek || 5),
        sub.type || 'Core',
      ]),
      headerFillColor: [15, 23, 42],
      zebraFillColor: [248, 250, 252],
      fontSize: 8.5,
      headerFontSize: 8,
      cellPaddingX: 2.5,
      cellPaddingY: 2.6,
      emptyMessage: 'No subjects configured in Academic Management yet.',
      onNewPage: () => drawBanner(),
    });

    cursorY += 9;
    if (cursorY > 235) {
      pdf.addPage();
      cursorY = drawBanner();
    }

    cursorY = drawSectionLabel(`2. Class Sections & Assigned Teachers (${filteredClasses.length})`, cursorY);

    cursorY = drawPdfTable(pdf, {
      startY: cursorY,
      marginX: 14,
      tableWidth: 182,
      columns: [
        { header: 'Class', width: 30, align: 'left', bold: true },
        { header: 'Section', width: 24, align: 'center', bold: true },
        { header: 'Classroom', width: 32, align: 'left' },
        { header: 'Class Teacher', width: 58, align: 'left', bold: true },
        { header: 'Strength / Cap', width: 38, align: 'right' },
      ],
      rows: filteredClasses.map((cls) => [
        cls.grade || '-',
        `Section ${cls.section || '-'}`,
        cls.room ? `Room ${String(cls.room).replace(/^Room\s+/i, '')}` : 'General',
        cls.classTeacher || 'Unassigned',
        `${Number(cls.enrolled) || 0} / ${Number(cls.capacity) || 50}`,
      ]),
      headerFillColor: [6, 78, 59],
      zebraFillColor: [248, 250, 252],
      fontSize: 8.5,
      headerFontSize: 8,
      cellPaddingX: 2.5,
      cellPaddingY: 2.6,
      emptyMessage: 'No class sections configured for this filter.',
      onNewPage: () => drawBanner(),
    });

    if (allocations.length > 0) {
      cursorY += 9;
      if (cursorY > 235) {
        pdf.addPage();
        cursorY = drawBanner();
      }
      const filteredAllocations =
        gradeFilter === 'ALL'
          ? allocations
          : allocations.filter((a) => extractGradeNumber(a.className) === extractGradeNumber(gradeFilter));

      cursorY = drawSectionLabel(`3. Faculty Subject Allocations (${filteredAllocations.length})`, cursorY);

      drawPdfTable(pdf, {
        startY: cursorY,
        marginX: 14,
        tableWidth: 182,
        columns: [
          { header: 'Faculty Member', width: 58, align: 'left', bold: true },
          { header: 'Class & Section', width: 46, align: 'left' },
          { header: 'Subject', width: 52, align: 'left', bold: true },
          { header: 'Status', width: 26, align: 'center' },
        ],
        rows: filteredAllocations.map((a) => [
          a.facultyName || a.teacherName || '-',
          `${a.className || '-'}${a.section ? ` - ${a.section}` : ''}`,
          a.subject || '-',
          a.status || 'Active',
        ]),
        headerFillColor: [15, 23, 42],
        zebraFillColor: [248, 250, 252],
        fontSize: 8.5,
        headerFontSize: 8,
        cellPaddingX: 2.5,
        cellPaddingY: 2.6,
        emptyMessage: 'No faculty allocations recorded.',
        onNewPage: () => drawBanner(),
      });
    }

    stampPdfFooters(pdf, `Edu Sync AI - Institutional Curriculum (${scopeLabel})`, 14);
    pdf.save(`Institutional_Curriculum_${new Date().toISOString().slice(0, 10)}.pdf`);
    notify('success', 'Institutional curriculum PDF exported!');
  };

  const formatRoomLabel = (room?: string) => {
    const cleaned = String(room || '').trim().replace(/^room\s+/i, '');
    return cleaned ? `Room ${cleaned}` : 'Room General';
  };

  const renderSectionsTable = () => (
    <div className="overflow-x-auto mt-2">
      <table className="w-full text-left border-collapse text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500 bg-slate-50/80">
            <th className="py-3.5 px-4 rounded-l-xl">Class</th>
            <th className="py-3.5 px-4">Section</th>
            <th className="py-3.5 px-4">Classroom</th>
            <th className="py-3.5 px-4">Class Teacher</th>
            <th className="py-3.5 px-4">Enrolled / Cap</th>
            <th className="py-3.5 px-4 rounded-r-xl text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
          {filteredClasses.map((cls) => {
            const capacity = Number(cls.capacity) || 50;
            const enrolled = Number(cls.enrolled) || 0;
            const fillPct = Math.min(100, Math.round((enrolled / capacity) * 100));

            return (
              <tr key={cls._id || cls.id} className="group hover:bg-[#F8FAFC] transition-colors">
                <td className="py-3.5 px-4 font-black text-[#292D32] whitespace-nowrap">
                  {cls.grade}
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#078653] font-extrabold text-[11px]">
                      Section {cls.section}
                    </span>
                    {canManageSections && (
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(cls, 'section')}
                        className="p-1 rounded-md text-slate-400 hover:text-[#078653] hover:bg-[#ECFDF5] transition-colors cursor-pointer"
                        title="Edit Section"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5 text-slate-600">
                    <span>{formatRoomLabel(cls.room)}</span>
                    {canManageSections && (
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(cls, 'room')}
                        className="p-1 rounded-md text-slate-400 hover:text-[#078653] hover:bg-[#ECFDF5] transition-colors cursor-pointer"
                        title="Edit Classroom"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
                <td className="py-3.5 px-4">
                  <div className="inline-flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-[#078653] shrink-0" />
                    <span className="font-bold text-[#292D32]">{cls.classTeacher || 'Unassigned'}</span>
                    {canManageSections && (
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(cls, 'classTeacher')}
                        className="p-1 rounded-md text-slate-400 hover:text-[#078653] hover:bg-[#ECFDF5] transition-colors cursor-pointer"
                        title="Edit Class Teacher"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <div className="flex items-center gap-2.5">
                    <span className="font-bold text-[#292D32] tabular-nums">
                      {enrolled} / {capacity}
                    </span>
                    <div className="w-16 h-1.5 rounded-full bg-slate-100 overflow-hidden hidden sm:block">
                      <div
                        className={`h-full rounded-full ${
                          enrolled >= capacity ? 'bg-amber-500' : 'bg-[#078653]'
                        }`}
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                    <Badge variant={enrolled >= capacity ? 'amber' : 'green'} size="sm">
                      {enrolled >= capacity ? 'Full' : 'Open'}
                    </Badge>
                  </div>
                </td>
                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                  {canManageSections ? (
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(cls, 'section')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#078653] font-bold text-[11px] transition-colors cursor-pointer"
                        title="Edit Class Section Details"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSection(cls)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete Section"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-400">View Only</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">
            Class Sections &amp; Academic Allocations
          </h1>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            Create alphabet-named sections by student strength (50 seats max per section for {gradeRangeMeta.shortLabel})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4" />}
            onClick={handleExportSectionsPdf}
          >
            Export PDF
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<BookOpen className="w-4 h-4" />}
            onClick={handleExportCurriculumPdf}
          >
            Export Curriculum PDF
          </PillButton>
          {canManageSections && (
            <PillButton
              variant="green"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setShowBuilder((v) => !v)}
            >
              {showBuilder ? 'Close Section Builder' : 'Create Sections by Strength'}
            </PillButton>
          )}
        </div>
      </div>

      {/* Strength-Based Alphabet Section Builder */}
      {canManageSections && showBuilder && (
        <ElevatedCard
          hoverable={false}
          className="border-emerald-200 bg-gradient-to-br from-emerald-50/50 via-white to-[#D1FAE5]/40"
        >
          <form onSubmit={handleCreateSectionsSubmit} className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-900">
                    Strength-Based Class Section Creator ({gradeRangeMeta.shortLabel})
                  </h2>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Strict cap: 50 students per section • Custom Alphabet naming (A, B, C…)
                  </p>
                </div>
              </div>
              <Badge variant="green">50 Seats / Section</Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Target Class ({gradeRangeMeta.shortLabel})
                </label>
                <select
                  value={selectedGrade}
                  onChange={(e) => setSelectedGrade(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-bold text-slate-800 focus:outline-none focus:border-emerald-500"
                >
                  {allowedGrades.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 mt-1">
                  Existing in {selectedGrade}:{' '}
                  {existingForSelectedGrade.length > 0
                    ? existingForSelectedGrade.map((c) => c.section).join(', ')
                    : 'None yet'}
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Total Student Strength
                </label>
                <input
                  type="number"
                  min={1}
                  max={1300}
                  required
                  value={strength}
                  onChange={(e) => setStrength(e.target.value)}
                  placeholder="e.g. 135"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-bold text-slate-800 focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[10px] text-emerald-700 font-bold mt-1">
                  Auto-calculated minimum: {requiredSectionsCount} section(s) (50 students/section)
                </p>
              </div>

              <div className="flex flex-col justify-between p-3 rounded-2xl bg-slate-900 text-white">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Allocation Formula
                </span>
                <p className="text-sm font-black mt-0.5">
                  {numericStrength} Students → {sectionDrafts.length} Section(s) × 50
                </p>
                <span className="text-[10px] text-emerald-300 font-semibold">
                  Total Planned Capacity: {sectionDrafts.length * MAX_SECTION_CAPACITY} seats
                </span>
              </div>
            </div>

            {/* Editable Alphabet Section Rows */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">
                  Customize Section Alphabets & Rooms
                </h3>
                <PillButton
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={handleAddExtraDraftSection}
                >
                  Add Extra Section
                </PillButton>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {sectionDrafts.map((row, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-emerald-700 uppercase">
                        Section #{idx + 1} · 50 Capacity
                      </span>
                      {sectionDrafts.length > requiredSectionsCount && (
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftSection(idx)}
                          className="text-slate-400 hover:text-rose-600"
                          title="Remove extra section"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                          Section Alphabet *
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={6}
                          value={row.section}
                          onChange={(e) => handleDraftFieldChange(idx, 'section', e.target.value)}
                          placeholder="A"
                          className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 font-black uppercase text-center text-slate-900 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                          Classroom
                        </label>
                        <input
                          type="text"
                          value={row.room}
                          onChange={(e) => handleDraftFieldChange(idx, 'room', e.target.value)}
                          placeholder="Room 5A"
                          className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 font-medium text-slate-700 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Class Teacher (Optional)
                      </label>
                      <select
                        value={row.classTeacher}
                        onChange={(e) => handleDraftFieldChange(idx, 'classTeacher', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 font-medium text-slate-700 bg-white focus:outline-none focus:border-emerald-500"
                      >
                        <option value="Unassigned">Unassigned</option>
                        {teachers.map((t) => (
                          <option key={t._id || t.email} value={t.name}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/80">
              <PillButton type="button" variant="outline" size="sm" onClick={() => setShowBuilder(false)}>
                Cancel
              </PillButton>
              <PillButton type="submit" variant="green" size="sm" disabled={savingSections}>
                {savingSections
                  ? 'Creating Sections...'
                  : `Create ${sectionDrafts.length} Section(s) for ${selectedGrade}`}
              </PillButton>
            </div>
          </form>
        </ElevatedCard>
      )}

      {/* Institutional Classes & Sections Grid / Table */}
      <ElevatedCard
        title="Active Class Sections"
        subtitle={`Real-time seat utilization (maximum 50 students per section for ${gradeRangeMeta.shortLabel})`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setViewMode('CARDS')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                  viewMode === 'CARDS'
                    ? 'bg-white text-[#078653] shadow-2xs'
                    : 'text-slate-500 hover:text-[#292D32]'
                }`}
              >
                <LayoutGrid className="w-3 h-3" /> Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('TABLE')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                  viewMode === 'TABLE'
                    ? 'bg-white text-[#078653] shadow-2xs'
                    : 'text-slate-500 hover:text-[#292D32]'
                }`}
              >
                <Table2 className="w-3 h-3" /> Table
              </button>
            </div>
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-full border border-slate-200 text-xs font-bold text-slate-700 bg-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Classes ({classes.length})</option>
              {allowedGrades.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        }
      >
        {loading ? (
          <div className="py-12 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> Loading class cohorts...
          </div>
        ) : filteredClasses.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-500">
              No class sections found. Click &quot;Create Sections by Strength&quot; to set up sections for {gradeRangeMeta.shortLabel}.
            </p>
          </div>
        ) : viewMode === 'TABLE' ? (
          renderSectionsTable()
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-2">
            {filteredClasses.map((cls) => {
              const capacity = Number(cls.capacity) || 50;
              const enrolled = Number(cls.enrolled) || 0;
              const fillPct = Math.min(100, Math.round((enrolled / capacity) * 100));

              return (
                <div
                  key={cls._id || cls.id}
                  className="p-5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-300 transition-all space-y-4 shadow-xs"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[11px] font-bold text-emerald-600 uppercase">
                        {formatRoomLabel(cls.room)}
                      </span>
                      <h3 className="text-lg font-black text-slate-900 mt-0.5">
                        {cls.grade} — Section {cls.section}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={enrolled >= capacity ? 'amber' : 'blue'} size="sm">
                        {capacity} Max
                      </Badge>
                      {canManageSections && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(cls, 'section')}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#078653] hover:bg-[#ECFDF5] transition-colors"
                            title="Edit Section Alphabet / Room"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSection(cls)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Delete Section"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Strength progress bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                      <span>Enrolled Strength</span>
                      <span>
                        {enrolled} / {capacity} seats
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          enrolled >= capacity ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                    <p className="flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="font-bold text-slate-800">{cls.classTeacher || 'Unassigned'}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-[#078653] shrink-0" />
                      <span>{enrolled} Enrolled Students (Cap: {capacity})</span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ElevatedCard>

      {/* Faculty Class & Subject Allocations */}
      <ElevatedCard
        title="Faculty Class & Subject Allocations"
        subtitle="Approved teaching loads across active sections"
      >
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading faculty allocations...
          </div>
        ) : allocations.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No class allocations recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400 bg-slate-50/50">
                  <th className="py-3 px-4 rounded-l-xl">Faculty</th>
                  <th className="py-3 px-4">Class & Section</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4 rounded-r-xl text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {allocations.map((a) => (
                  <tr key={a._id || a.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-bold text-slate-900">{a.facultyName || a.teacherName}</td>
                    <td className="py-3 px-4 font-semibold">
                      {a.className} {a.section ? `— ${a.section}` : ''}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                        <BookOpen className="w-3.5 h-3.5" /> {a.subject}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Badge variant="green" size="sm">{a.status || 'Active'}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>

      {/* Edit Section Modal */}
      {editingClass && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">
                Edit {editingClass.grade} Section
              </h3>
              <button
                type="button"
                onClick={() => setEditingClass(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Section Alphabet *</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  autoFocus={editFocusField === 'section'}
                  value={editForm.section}
                  onChange={(e) =>
                    setEditForm({ ...editForm, section: e.target.value.replace(/[^A-Za-z]/g, '').toUpperCase() })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-black uppercase focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Classroom / Room</label>
                <input
                  type="text"
                  autoFocus={editFocusField === 'room'}
                  value={editForm.room}
                  onChange={(e) => setEditForm({ ...editForm, room: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Class Teacher</label>
                <select
                  autoFocus={editFocusField === 'classTeacher'}
                  value={editForm.classTeacher}
                  onChange={(e) => setEditForm({ ...editForm, classTeacher: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="Unassigned">Unassigned</option>
                  {teachers.map((t) => (
                    <option key={t._id || t.email} value={t.name}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
                Section Capacity: 50 Students Max
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setEditingClass(null)}>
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
