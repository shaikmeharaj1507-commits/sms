import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Edit3,
  HeartPulse,
  Loader2,
  PhoneCall,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Stethoscope,
  Trash2,
  FileDown,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { findStudentInList } from '../../utils/studentLookup';
import { drawPdfTable, stampPdfFooters } from '../../utils/pdfTable';
import { getActiveInstitutionBranding, tryAddLogoToPdf } from '../../utils/receiptPdf';
import { exportInstitutionTablePdf } from '../../utils/exportUtils';

const LOCATIONS = ['Playground', 'Classroom', 'Lab', 'Cafeteria', 'School Bus', 'Washroom'] as const;
const INCIDENT_CATEGORIES = [
  'Physical Injury',
  'Sudden Illness',
  'Allergic Reaction / Pre-existing Condition',
] as const;
const SPECIFIC_CONDITIONS = [
  'Cut',
  'Bruise',
  'Sprain',
  'Fracture',
  'Head Bump',
  'Fever',
  'Stomach Ache',
  'Headache',
  'Dizziness',
  'Vomiting',
  'Asthma',
  'Nosebleed',
] as const;
const SEVERITY_LEVELS = ['Minor', 'Moderate', 'Severe / Emergency'] as const;
const FIRST_AID_OPTIONS = [
  'Wound Cleaned/Bandaged',
  'Ice Pack',
  'Rest in Sick Room',
  'Temperature Checked',
  'Oral Rehydration',
] as const;
const STATUS_OPTIONS = [
  'Returned to Class',
  'Resting in Infirmary',
  'Sent Home with Parents',
  'Hospitalized',
] as const;
const SPOKEN_TO_OPTIONS = ['Mother', 'Father', 'Guardian'] as const;

type NurseSection =
  | 'overview'
  | 'student-incident'
  | 'classification'
  | 'medical-action'
  | 'parent-comm'
  | 'clinic-log';

const NURSE_STEPS: Array<{ key: NurseSection; title: string; subtitle: string }> = [
  { key: 'student-incident', title: '1. Student & Incident Details', subtitle: 'Student, roll no, time & campus location' },
  { key: 'classification', title: '2. Issue Classification', subtitle: 'Category, condition, severity & notes' },
  { key: 'medical-action', title: '3. Medical Action & Status', subtitle: 'First aid, medication & current status' },
  { key: 'parent-comm', title: '4. Parent Communication', subtitle: 'Call time, spoken to & acknowledgment' },
  { key: 'clinic-log', title: '5. Live Clinic Incident Log', subtitle: 'Saved real-time records & status tracking' },
];

const toLocalDatetimeInput = (dateValue?: string | Date | null) => {
  const d = dateValue ? new Date(dateValue) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const getCurrentTimeHHMM = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};

export const NurseDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isNurseRole = user?.role === 'NURSE';
  const defaultReporter = `${user?.name || 'Campus Nurse'} (${user?.role || 'NURSE'})`;

  const rawSection = searchParams.get('section') as NurseSection | null;
  const activeSection: NurseSection =
    isNurseRole &&
    rawSection &&
    ['student-incident', 'classification', 'medical-action', 'parent-comm', 'clinic-log'].includes(rawSection)
      ? rawSection
      : isNurseRole
        ? 'overview'
        : 'overview';

  const [visits, setVisits] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [stats, setStats] = useState({
    restingCount: 0,
    pickupAlertsCount: 0,
    todayVisitsCount: 0,
    pendingAckCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [rollMatchStatus, setRollMatchStatus] = useState<string | null>(null);
  const [lookingUpRoll, setLookingUpRoll] = useState(false);
  const rollLookupSeqRef = useRef(0);
  const rollDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const buildInitialForm = useCallback(
    () => ({
      studentId: '',
      studentName: '',
      gradeClass: '',
      section: '',
      classSection: '',
      rollNumber: '',
      incidentDateTime: toLocalDatetimeInput(),
      locationOnCampus: '',
      reportedBy: defaultReporter,
      incidentCategory: '',
      specificCondition: '',
      severityLevel: '',
      incidentDescription: '',
      firstAidProvided: [] as string[],
      medicationGiven: '',
      currentStatus: '',
      parentContacted: '' as '' | 'Yes' | 'No',
      timeOfCall: '',
      spokenTo: '' as '' | 'Mother' | 'Father' | 'Guardian',
      parentAcknowledgment: '' as '' | 'Pending' | 'Verified',
    }),
    [defaultReporter]
  );

  const [form, setForm] = useState(buildInitialForm);

  const goToNurseSection = useCallback(
    (section: NurseSection) => {
      if (section === 'overview') {
        navigate('/dashboard/nurse');
      } else {
        navigate(`/dashboard/nurse?section=${section}`);
      }
    },
    [navigate]
  );

  const flash = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const fetchHealth = useCallback(async () => {
    try {
      const res = await API.get('/health/overview');
      if (res.data?.data) {
        setVisits(res.data.data.visits || []);
        setStudents(res.data.data.students || []);
        if (res.data.data.stats) {
          setStats({
            restingCount: res.data.data.stats.restingCount || 0,
            pickupAlertsCount: res.data.data.stats.pickupAlertsCount || 0,
            todayVisitsCount: res.data.data.stats.todayVisitsCount || 0,
            pendingAckCount: res.data.data.stats.pendingAckCount || 0,
          });
        }
      }
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to load Campus Nurse Clinic records.', 'error');
    } finally {
      setLoading(false);
    }
  }, [flash]);

  useEffect(() => {
    void fetchHealth();
  }, [fetchHealth]);

  useRealtimeSync(['health_updated', 'student_updated'], () => {
    void fetchHealth();
  });

  const exportNurseIncidentFormPdf = (rec: any, sourceLabel = 'Filled Form Details') => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const branding = getActiveInstitutionBranding();
    const schoolTitle = String(branding.name || 'CAMPUS INSTITUTION').toUpperCase();

    const drawBanner = () => {
      doc.setFillColor(6, 78, 59);
      doc.rect(0, 0, 210, 26, 'F');
      doc.setFillColor(7, 134, 83);
      doc.rect(0, 26, 210, 1.5, 'F');
      const hasLogo = tryAddLogoToPdf(doc, branding.logo, 14, 4, 18, 18);
      const centerX = hasLogo ? 114 : 105;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12.5);
      doc.setTextColor(255, 255, 255);
      doc.text(`${schoolTitle} - CAMPUS NURSE CLINIC FORM`, centerX, 11.5, {
        align: 'center',
        maxWidth: hasLogo ? 142 : 180,
      });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(`${sourceLabel} | Printed: ${new Date().toLocaleString('en-IN')}`, centerX, 19, {
        align: 'center',
        maxWidth: hasLogo ? 142 : 180,
      });
      return 34;
    };

    const drawSectionTable = (title: string, rows: Array<[string, string]>, startY: number) => {
      let y = startY;
      if (y > 240) {
        doc.addPage();
        y = drawBanner();
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(6, 78, 59);
      doc.text(title, 14, y);
      return (
        drawPdfTable(doc, {
          startY: y + 3,
          marginX: 14,
          tableWidth: 182,
          columns: [
            { header: 'Form Field', width: 64, align: 'left', bold: true },
            { header: 'Recorded Value', width: 118, align: 'left' },
          ],
          rows,
          headerFillColor: [15, 23, 42],
          zebraFillColor: [248, 250, 252],
          fontSize: 8.6,
          headerFontSize: 8,
          cellPaddingX: 3,
          cellPaddingY: 2.7,
          bottomMargin: 24,
          onNewPage: () => drawBanner(),
        }) + 8
      );
    };

    const incidentTimeRaw = rec.incidentDateTime || rec.checkInAt;
    const formattedDateTime = incidentTimeRaw
      ? new Date(incidentTimeRaw).toLocaleString('en-IN')
      : 'Not specified';
    const firstAidStr = Array.isArray(rec.firstAidProvided) && rec.firstAidProvided.length > 0
      ? rec.firstAidProvided.join(', ')
      : 'None selected';

    let y = drawBanner();

    y = drawSectionTable(
      '1. Student & Incident Details',
      [
        ['Student Name', rec.studentName || 'Not entered'],
        ['Class / Section', rec.classSection || [rec.gradeClass, rec.section].filter(Boolean).join(' - ') || 'Not entered'],
        ['Roll Number', rec.rollNumber || 'Not entered'],
        ['Date & Time of Incident', formattedDateTime],
        ['Location on Campus', rec.locationOnCampus || 'Not selected'],
        ['Reported By', rec.reportedBy || defaultReporter],
      ],
      y
    );

    y = drawSectionTable(
      '2. Issue Classification',
      [
        ['Incident Category', rec.incidentCategory || 'Not selected'],
        ['Specific Condition', rec.specificCondition || rec.symptoms || 'Not selected'],
        ['Severity Level', rec.severityLevel || 'Not selected'],
        ['Incident Description', rec.incidentDescription || 'No notes recorded'],
      ],
      y
    );

    y = drawSectionTable(
      '3. Medical Action & Status',
      [
        ['First Aid Provided', firstAidStr],
        ['Medication Given (Name & Dosage)', rec.medicationGiven || 'None recorded'],
        ['Current Status', rec.currentStatus || 'Not selected'],
      ],
      y
    );

    y = drawSectionTable(
      '4. Parent Communication',
      [
        ['Parent Contacted', rec.parentContacted || 'Not selected'],
        ['Time of Call', rec.timeOfCall || '—'],
        ['Spoken To', rec.spokenTo || '—'],
        ['Parent Acknowledgment', rec.parentAcknowledgment || 'Pending'],
      ],
      y
    );

    const sigY = Math.min(276, Math.max(y + 10, 256));
    if (sigY <= 276) {
      doc.setDrawColor(148, 163, 184);
      doc.line(14, sigY, 74, sigY);
      doc.line(136, sigY, 196, sigY);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(71, 85, 105);
      doc.text('Campus Nurse Signature', 14, sigY + 4.5);
      doc.text('Parent / Admin Verification', 196, sigY + 4.5, { align: 'right' });
    }

    stampPdfFooters(doc, `${branding.name || 'Edu Sync AI'} - Campus Nurse Clinic Medical Form`, 14);
    const safeName = String(rec.studentName || 'Student').replace(/\s+/g, '_');
    doc.save(`Nurse_Incident_Form_${safeName}_${new Date().toISOString().slice(0, 10)}.pdf`);
    flash(`Exported Nurse Incident Form PDF for ${rec.studentName || 'current entry'}!`);
  };

  const handleExportClinicLogPdf = () => {
    exportInstitutionTablePdf({
      filename: 'Campus_Nurse_Incident_Log',
      title: 'CAMPUS NURSE CLINIC INCIDENT LOG',
      subtitle: `Total Incidents: ${filteredVisits.length} | Resting: ${stats.restingCount} | Pending Parent Ack: ${stats.pendingAckCount}`,
      orientation: 'landscape',
      columns: [
        { header: 'Student', width: 42, align: 'left', bold: true },
        { header: 'Roll / Class', width: 34, align: 'left' },
        { header: 'Date & Location', width: 48, align: 'left' },
        { header: 'Condition & Severity', width: 48, align: 'left', bold: true },
        { header: 'First Aid & Medication', width: 52, align: 'left' },
        { header: 'Status / Parent Ack', width: 45, align: 'left' },
      ],
      rows: filteredVisits.map((v) => [
        v.studentName || '—',
        `${v.rollNumber || '—'} / ${v.classSection || '—'}`,
        `${new Date(v.incidentDateTime || v.checkInAt).toLocaleString('en-IN')} • ${v.locationOnCampus || '—'}`,
        `${v.specificCondition || v.symptoms || '—'} (${v.severityLevel || 'Minor'})`,
        `${(v.firstAidProvided || []).join(', ') || 'None'}${v.medicationGiven ? ` • Med: ${v.medicationGiven}` : ''}`,
        `${v.currentStatus || '—'} (${v.parentAcknowledgment || 'Pending'})`,
      ]),
      emptyMessage: 'No campus clinic incidents logged yet.',
    });
    flash('Clinic Incident Log PDF downloaded!');
  };

  const applyStudentRecord = (stu: any, rollOverride?: string) => {
    const gClass = String(stu.gradeClass || '').trim();
    const sec = String(stu.section || '').trim();
    const classLabel = [gClass, sec].filter(Boolean).join(' - ');
    setForm((p) => ({
      ...p,
      studentId: stu._id || '',
      studentName: stu.name || '',
      gradeClass: gClass,
      section: sec,
      classSection: classLabel,
      rollNumber: rollOverride !== undefined ? rollOverride : (stu.rollNo || stu.studentId || p.rollNumber),
    }));
    setRollMatchStatus(
      `Loaded from backend: ${stu.name}${gClass ? ` • Class: ${gClass}` : ''}${sec ? ` • Section: ${sec}` : ''}`
    );
  };

  const performBackendRollLookup = useCallback(
    async (rawRoll: string) => {
      const clean = rawRoll.trim();
      if (!clean) {
        setLookingUpRoll(false);
        setRollMatchStatus(null);
        return;
      }

      const seq = ++rollLookupSeqRef.current;
      const localMatch = findStudentInList(clean, students);
      if (localMatch) {
        applyStudentRecord(localMatch, rawRoll);
      } else {
        setLookingUpRoll(true);
      }

      try {
        const res = await API.get('/students/lookup', { params: { rollNo: clean } });
        if (seq !== rollLookupSeqRef.current) return;
        const remoteStu = res.data?.student;
        if (remoteStu) {
          applyStudentRecord(remoteStu, rawRoll);
        } else if (!localMatch) {
          setRollMatchStatus(`No student found for roll "${clean}".`);
        }
      } catch {
        if (seq !== rollLookupSeqRef.current) return;
        if (!localMatch) {
          setRollMatchStatus(`No student found for roll "${clean}".`);
        }
      } finally {
        if (seq === rollLookupSeqRef.current) {
          setLookingUpRoll(false);
        }
      }
    },
    [students]
  );

  const handleRollInputChange = (val: string, immediate = false) => {
    if (rollDebounceRef.current) {
      clearTimeout(rollDebounceRef.current);
      rollDebounceRef.current = null;
    }

    if (!val.trim()) {
      rollLookupSeqRef.current++;
      setLookingUpRoll(false);
      setRollMatchStatus(null);
      setForm((p) => ({
        ...p,
        rollNumber: val,
        studentId: '',
        studentName: '',
        gradeClass: '',
        section: '',
        classSection: '',
      }));
      return;
    }

    setForm((p) => ({
      ...p,
      rollNumber: val,
      ...(p.studentId ? { studentId: '', studentName: '', gradeClass: '', section: '', classSection: '' } : {}),
    }));
    setRollMatchStatus(null);

    if (immediate) {
      void performBackendRollLookup(val);
    } else {
      rollDebounceRef.current = setTimeout(() => {
        void performBackendRollLookup(val);
      }, 220);
    }
  };

  const toggleFirstAid = (option: string) => {
    setForm((p) => {
      const exists = p.firstAidProvided.includes(option);
      return {
        ...p,
        firstAidProvided: exists
          ? p.firstAidProvided.filter((item) => item !== option)
          : [...p.firstAidProvided, option],
      };
    });
  };

  const handleParentContactToggle = (value: 'Yes' | 'No') => {
    setForm((p) => ({
      ...p,
      parentContacted: value,
      timeOfCall: value === 'Yes' ? p.timeOfCall || getCurrentTimeHHMM() : '',
      spokenTo: value === 'Yes' ? p.spokenTo : '',
    }));
  };

  const handleReset = useCallback(() => {
    if (rollDebounceRef.current) {
      clearTimeout(rollDebounceRef.current);
      rollDebounceRef.current = null;
    }
    rollLookupSeqRef.current++;
    setEditingId(null);
    setFormError(null);
    setRollMatchStatus(null);
    setLookingUpRoll(false);
    setForm(buildInitialForm());
  }, [buildInitialForm]);

  const getMissingFieldsForStep = useCallback(
    (step: 'student-incident' | 'classification' | 'medical-action' | 'parent-comm'): string[] => {
      const missing: string[] = [];
      if (step === 'student-incident') {
        if (!form.rollNumber.trim()) missing.push('Roll Number');
        if (!form.studentName.trim()) missing.push('Student Name');
        if (!form.gradeClass.trim()) missing.push('Class');
        if (!form.section.trim() && !form.classSection.trim()) missing.push('Section');
        if (!form.incidentDateTime) missing.push('Date & Time of Incident');
        if (!form.locationOnCampus) missing.push('Location on Campus');
        if (!form.reportedBy.trim()) missing.push('Reported By');
      } else if (step === 'classification') {
        if (!form.incidentCategory) missing.push('Incident Category');
        if (!form.specificCondition) missing.push('Specific Condition');
        if (!form.severityLevel) missing.push('Severity Level');
        if (form.incidentDescription.trim().length < 3) missing.push('Incident Description');
      } else if (step === 'medical-action') {
        if (form.firstAidProvided.length === 0) missing.push('First Aid Provided');
        if (!form.medicationGiven.trim()) missing.push('Medication Given');
        if (!form.currentStatus) missing.push('Current Status');
      } else if (step === 'parent-comm') {
        if (!form.parentContacted) missing.push('Parent Contacted (Yes / No)');
        if (form.parentContacted === 'Yes') {
          if (!form.timeOfCall.trim()) missing.push('Time of Call');
          if (!form.spokenTo) missing.push('Spoken To');
        }
        if (!form.parentAcknowledgment) missing.push('Parent Acknowledgment');
      }
      return missing;
    },
    [form]
  );

  const submitClinicRecord = useCallback(async () => {
    setFormError(null);
    if (isNurseRole) {
      const orderedSteps: Array<{ key: 'student-incident' | 'classification' | 'medical-action' | 'parent-comm'; label: string }> = [
        { key: 'student-incident', label: '1. Student & Incident Details' },
        { key: 'classification', label: '2. Issue Classification' },
        { key: 'medical-action', label: '3. Medical Action & Status' },
        { key: 'parent-comm', label: '4. Parent Communication' },
      ];
      for (const s of orderedSteps) {
        const missing = getMissingFieldsForStep(s.key);
        if (missing.length > 0) {
          setFormError(`Please complete ${s.label}: missing ${missing.join(', ')}.`);
          if (activeSection !== s.key) {
            goToNurseSection(s.key);
          }
          return false;
        }
      }
    } else if (!form.studentName.trim()) {
      setFormError('Student Name is required before saving.');
      return false;
    }
    setSaving(true);
    try {
      const combinedClassSection =
        [form.gradeClass.trim(), form.section.trim()].filter(Boolean).join(' - ') ||
        form.classSection.trim();
      const payload = {
        ...form,
        studentName: form.studentName.trim(),
        gradeClass: form.gradeClass.trim(),
        section: form.section.trim(),
        classSection: combinedClassSection,
        rollNumber: form.rollNumber.trim(),
        locationOnCampus: form.locationOnCampus || 'Classroom',
        incidentCategory: form.incidentCategory || 'Sudden Illness',
        specificCondition: form.specificCondition || 'Fever',
        severityLevel: form.severityLevel || 'Minor',
        currentStatus: form.currentStatus || 'Resting in Infirmary',
        parentContacted: form.parentContacted || 'No',
        parentAcknowledgment: form.parentAcknowledgment || 'Pending',
        reportedBy: form.reportedBy.trim() || defaultReporter,
      };
      const res = editingId
        ? await API.patch(`/health/visits/${editingId}`, payload)
        : await API.post('/health/visits', payload);
      flash(res.data?.message || (editingId ? 'Clinic incident updated!' : 'Clinic incident saved!'));
      handleReset();
      await fetchHealth();
      if (isNurseRole) {
        goToNurseSection('clinic-log');
      }
      return true;
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Could not save clinic incident.';
      setFormError(msg);
      flash(msg, 'error');
      return false;
    } finally {
      setSaving(false);
    }
  }, [activeSection, defaultReporter, editingId, fetchHealth, flash, form, getMissingFieldsForStep, goToNurseSection, handleReset, isNurseRole]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isNurseRole && activeSection !== 'parent-comm') {
      return;
    }
    await submitClinicRecord();
  };

  const isStudentIncidentComplete = getMissingFieldsForStep('student-incident').length === 0;
  const isClassificationComplete = getMissingFieldsForStep('classification').length === 0;
  const isMedicalActionComplete = getMissingFieldsForStep('medical-action').length === 0;
  const isParentCommComplete = getMissingFieldsForStep('parent-comm').length === 0;

  const handleEditRecord = (v: any) => {
    setEditingId(v._id);
    setFormError(null);
    const fallbackParts = String(v.classSection || '').split(/\s*-\s*/);
    const parsedGrade = v.gradeClass || fallbackParts[0] || '';
    const parsedSection = v.section || fallbackParts[1] || '';
    setForm({
      studentId: v.studentId || '',
      studentName: v.studentName || '',
      gradeClass: parsedGrade,
      section: parsedSection,
      classSection: v.classSection || [parsedGrade, parsedSection].filter(Boolean).join(' - '),
      rollNumber: v.rollNumber || '',
      incidentDateTime: toLocalDatetimeInput(v.incidentDateTime || v.checkInAt),
      locationOnCampus: v.locationOnCampus || 'Classroom',
      reportedBy: v.reportedBy || defaultReporter,
      incidentCategory: v.incidentCategory || 'Sudden Illness',
      specificCondition: v.specificCondition || 'Fever',
      severityLevel: v.severityLevel || 'Minor',
      incidentDescription: v.incidentDescription || '',
      firstAidProvided: Array.isArray(v.firstAidProvided) ? v.firstAidProvided : [],
      medicationGiven: v.medicationGiven || '',
      currentStatus: v.currentStatus || 'Resting in Infirmary',
      parentContacted: v.parentContacted === 'Yes' ? 'Yes' : 'No',
      timeOfCall: v.timeOfCall || '',
      spokenTo: v.spokenTo || '',
      parentAcknowledgment: v.parentAcknowledgment === 'Verified' ? 'Verified' : 'Pending',
    });
    if (isNurseRole) {
      goToNurseSection('student-incident');
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleQuickStatusChange = async (visitId: string, nextStatus: string) => {
    setActionId(visitId);
    try {
      const res = await API.patch(`/health/visits/${visitId}`, { currentStatus: nextStatus });
      flash(res.data?.message || `Status updated to ${nextStatus}.`);
      await fetchHealth();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Status update failed.', 'error');
    } finally {
      setActionId(null);
    }
  };

  const handleToggleAcknowledgment = async (visit: any) => {
    setActionId(visit._id);
    const nextAck = visit.parentAcknowledgment === 'Verified' ? 'Pending' : 'Verified';
    try {
      const res = await API.patch(`/health/visits/${visit._id}`, { parentAcknowledgment: nextAck });
      flash(res.data?.message || `Parent Acknowledgment marked ${nextAck}.`);
      await fetchHealth();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to update acknowledgment.', 'error');
    } finally {
      setActionId(null);
    }
  };

  const handleDeleteRecord = async (visitId: string) => {
    if (!window.confirm('Delete this clinic incident record?')) return;
    setActionId(visitId);
    try {
      await API.delete(`/health/visits/${visitId}`);
      if (editingId === visitId) handleReset();
      flash('Clinic incident record removed.');
      await fetchHealth();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Could not remove record.', 'error');
    } finally {
      setActionId(null);
    }
  };

  const filteredVisits = visits.filter((v) => {
    const matchesStatus = statusFilter === 'ALL' || v.currentStatus === statusFilter;
    const q = searchTerm.trim().toLowerCase();
    const matchesQuery =
      !q ||
      String(v.studentName || '').toLowerCase().includes(q) ||
      String(v.rollNumber || '').toLowerCase().includes(q) ||
      String(v.classSection || '').toLowerCase().includes(q) ||
      String(v.specificCondition || '').toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const renderStudentIncidentCard = () => (
    <ElevatedCard
      title="Student & Incident Details"
      subtitle="Enter student roll number to load student name, class & section from backend, then click Next"
    >
      <div className="space-y-3 text-xs mt-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Roll Number *</label>
            <div className="relative">
              <input
                type="text"
                required
                placeholder="Enter roll number"
                value={form.rollNumber}
                onChange={(e) => handleRollInputChange(e.target.value)}
                onBlur={() => {
                  if (form.rollNumber.trim() && !form.studentId) {
                    handleRollInputChange(form.rollNumber, true);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleRollInputChange(form.rollNumber, true);
                  }
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono pr-7 focus:outline-none focus:border-emerald-500"
              />
              {lookingUpRoll && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 absolute right-2.5 top-1/2 -translate-y-1/2" />
              )}
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Student Name *</label>
            <input
              type="text"
              required
              placeholder="Auto-fills from roll no"
              value={form.studentName}
              onChange={(e) => setForm({ ...form, studentName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Class *</label>
            <input
              type="text"
              required
              placeholder="Auto-fills (e.g. Grade 8)"
              value={form.gradeClass}
              onChange={(e) =>
                setForm({
                  ...form,
                  gradeClass: e.target.value,
                  classSection: [e.target.value.trim(), form.section.trim()].filter(Boolean).join(' - '),
                })
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Section *</label>
            <input
              type="text"
              required
              placeholder="Auto-fills (e.g. A)"
              value={form.section}
              onChange={(e) =>
                setForm({
                  ...form,
                  section: e.target.value,
                  classSection: [form.gradeClass.trim(), e.target.value.trim()].filter(Boolean).join(' - '),
                })
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </div>

        {rollMatchStatus && (
          <p
            className={`text-[11px] font-bold px-3 py-1.5 rounded-xl border ${
              rollMatchStatus.startsWith('Loaded from backend')
                ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                : 'text-amber-700 bg-amber-50 border-amber-200'
            }`}
          >
            {rollMatchStatus.startsWith('Loaded from backend') ? '✓ ' : ''}
            {rollMatchStatus}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Date &amp; Time of Incident</label>
            <input
              type="datetime-local"
              required
              value={form.incidentDateTime}
              onChange={(e) => setForm({ ...form, incidentDateTime: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Location on Campus *</label>
            <select
              required
              value={form.locationOnCampus}
              onChange={(e) => setForm({ ...form, locationOnCampus: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
            >
              <option value="">-- Select Campus Location --</option>
              {LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">Reported By (Staff Name &amp; Role)</label>
          <input
            type="text"
            required
            placeholder="Staff Name & Role"
            value={form.reportedBy}
            onChange={(e) => setForm({ ...form, reportedBy: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
          />
        </div>

        {isNurseRole && (
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <PillButton type="button" variant="outline" size="sm" onClick={handleReset} icon={<RotateCcw className="w-3.5 h-3.5" />}>
              Reset
            </PillButton>
            <PillButton
              type="button"
              variant="green"
              size="md"
              onClick={() => {
                const missing = getMissingFieldsForStep('student-incident');
                if (missing.length > 0) {
                  setFormError(`Please complete all Student & Incident Details first: ${missing.join(', ')}.`);
                  return;
                }
                setFormError(null);
                goToNurseSection('classification');
              }}
              icon={<ArrowRight className="w-4 h-4" />}
            >
              Next: Issue Classification
            </PillButton>
          </div>
        )}
      </div>
    </ElevatedCard>
  );

  const renderClassificationCard = () => (
    <ElevatedCard
      title="Issue Classification"
      subtitle="Category, specific condition, severity level & description"
    >
      <div className="space-y-3 text-xs mt-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Incident Category *</label>
            <select
              required
              value={form.incidentCategory}
              onChange={(e) => setForm({ ...form, incidentCategory: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
            >
              <option value="">-- Select Incident Category --</option>
              {INCIDENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Specific Condition *</label>
            <select
              required
              value={form.specificCondition}
              onChange={(e) => setForm({ ...form, specificCondition: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
            >
              <option value="">-- Select Specific Condition --</option>
              {SPECIFIC_CONDITIONS.map((cond) => (
                <option key={cond} value={cond}>{cond}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1.5">Severity Level *</label>
          <div className="grid grid-cols-3 gap-2">
            {SEVERITY_LEVELS.map((lvl) => {
              const active = form.severityLevel === lvl;
              const colorClass =
                lvl === 'Severe / Emergency'
                  ? active
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                  : lvl === 'Moderate'
                    ? active
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                    : active
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100';
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setForm({ ...form, severityLevel: lvl })}
                  className={`px-3 py-2 rounded-xl border font-bold text-[11px] transition-colors cursor-pointer ${colorClass}`}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">Incident Description *</label>
          <textarea
            rows={3}
            placeholder="Describe what occurred, observed vitals, or immediate symptoms..."
            value={form.incidentDescription}
            onChange={(e) => setForm({ ...form, incidentDescription: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white resize-none"
          />
        </div>

        {isNurseRole && (
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <PillButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => goToNurseSection('student-incident')}
              icon={<ArrowLeft className="w-3.5 h-3.5" />}
            >
              Back: Student &amp; Incident
            </PillButton>
            <PillButton
              type="button"
              variant="green"
              size="md"
              onClick={() => {
                const missing = getMissingFieldsForStep('classification');
                if (missing.length > 0) {
                  setFormError(`Please complete all Issue Classification fields first: ${missing.join(', ')}.`);
                  return;
                }
                setFormError(null);
                goToNurseSection('medical-action');
              }}
              icon={<ArrowRight className="w-4 h-4" />}
            >
              Next: Medical Action &amp; Status
            </PillButton>
          </div>
        )}
      </div>
    </ElevatedCard>
  );

  const renderMedicalActionCard = () => (
    <ElevatedCard
      title="Medical Action & Status"
      subtitle="First aid administered, medication dosage & current status"
    >
      <div className="space-y-3 text-xs mt-2">
        <div>
          <label className="block font-bold text-slate-700 mb-1.5">First Aid Provided</label>
          <div className="flex flex-wrap gap-2">
            {FIRST_AID_OPTIONS.map((item) => {
              const checked = form.firstAidProvided.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleFirstAid(item)}
                  className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer ${
                    checked
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {checked ? '✓ ' : ''}
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Medication Given (Name &amp; Dosage) *</label>
            <input
              type="text"
              placeholder="e.g. Paracetamol 250mg (or None)"
              value={form.medicationGiven}
              onChange={(e) => setForm({ ...form, medicationGiven: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Current Status *</label>
            <select
              required
              value={form.currentStatus}
              onChange={(e) => setForm({ ...form, currentStatus: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
            >
              <option value="">-- Select Current Status --</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>
        </div>

        {isNurseRole && (
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <PillButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => goToNurseSection('classification')}
              icon={<ArrowLeft className="w-3.5 h-3.5" />}
            >
              Back: Classification
            </PillButton>
            <PillButton
              type="button"
              variant="green"
              size="md"
              onClick={() => {
                const missing = getMissingFieldsForStep('medical-action');
                if (missing.length > 0) {
                  setFormError(`Please complete all Medical Action & Status fields first: ${missing.join(', ')}.`);
                  return;
                }
                setFormError(null);
                goToNurseSection('parent-comm');
              }}
              icon={<ArrowRight className="w-4 h-4" />}
            >
              Next: Parent Communication
            </PillButton>
          </div>
        )}
      </div>
    </ElevatedCard>
  );

  const renderParentCommCard = () => (
    <ElevatedCard
      title="Parent Communication"
      subtitle="Call log & real-time Parent Acknowledgment tracking"
    >
      <div className="space-y-3 text-xs mt-2">
        <div>
          <label className="block font-bold text-slate-700 mb-1.5">Parent Contacted</label>
          <div className="grid grid-cols-2 gap-2">
            {(['Yes', 'No'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => handleParentContactToggle(opt)}
                className={`px-3 py-2 rounded-xl border font-bold text-xs transition-colors cursor-pointer ${
                  form.parentContacted === opt
                    ? opt === 'Yes'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-800 text-white border-slate-800'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Time of Call</label>
            <input
              type="time"
              disabled={form.parentContacted !== 'Yes'}
              value={form.timeOfCall}
              onChange={(e) => {
                setForm({ ...form, timeOfCall: e.target.value });
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white disabled:bg-slate-100 disabled:text-slate-400"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Spoken To</label>
            <select
              disabled={form.parentContacted !== 'Yes'}
              value={form.spokenTo}
              onChange={(e) => {
                setForm({ ...form, spokenTo: e.target.value as any });
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">-- Select Guardian --</option>
              {SPOKEN_TO_OPTIONS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1.5">Parent Acknowledgment *</label>
          <div className="grid grid-cols-2 gap-2">
            {(['Pending', 'Verified'] as const).map((ack) => (
              <button
                key={ack}
                type="button"
                onClick={() => {
                  setForm({ ...form, parentAcknowledgment: ack });
                }}
                className={`px-3 py-2 rounded-xl border font-bold text-xs transition-colors cursor-pointer ${
                  form.parentAcknowledgment === ack
                    ? ack === 'Verified'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-amber-500 text-white border-amber-500'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {ack}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
          {isNurseRole && (
            <PillButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => goToNurseSection('medical-action')}
              icon={<ArrowLeft className="w-3.5 h-3.5" />}
            >
              Back: Medical Action
            </PillButton>
          )}
          <PillButton
            type="submit"
            variant="green"
            size="md"
            className="flex-1"
            disabled={saving}
            icon={saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          >
            {saving ? 'Saving...' : editingId ? 'Update Clinic Record' : 'Save Clinic Incident & View Log'}
          </PillButton>
          <PillButton
            type="button"
            variant="outline"
            size="md"
            onClick={() => exportNurseIncidentFormPdf(form, 'Filled Incident Form Summary')}
            icon={<FileDown className="w-4 h-4" />}
          >
            Export Form PDF
          </PillButton>
          <PillButton
            type="button"
            variant="outline"
            size="md"
            onClick={handleReset}
            icon={<RotateCcw className="w-4 h-4" />}
          >
            {editingId ? 'Cancel Edit' : 'Reset'}
          </PillButton>
        </div>
      </div>
    </ElevatedCard>
  );

  const renderClinicLogCard = () => (
    <ElevatedCard
      title="Live Clinic Incident Log"
      subtitle="Real-time medical logs synchronized across Campus Nurse Clinic, Administration & Verified Parents"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <PillButton
            type="button"
            variant="outline"
            size="sm"
            icon={<FileDown className="w-3.5 h-3.5" />}
            onClick={handleExportClinicLogPdf}
          >
            Export Log PDF
          </PillButton>
          {isNurseRole && (
            <PillButton
              type="button"
              variant="green"
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                handleReset();
                goToNurseSection('student-incident');
              }}
            >
              Log New Incident
            </PillButton>
          )}
        </div>
      }
    >
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 my-3 text-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search student name, roll no, class or condition..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
        >
          <option value="ALL">All Statuses</option>
          {STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>{st}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> Loading clinic records...
        </div>
      ) : filteredVisits.length === 0 ? (
        <p className="text-xs text-slate-500 py-10 text-center">No clinic incidents recorded yet.</p>
      ) : (
        <div className="space-y-3 text-xs">
          {filteredVisits.map((v) => (
            <div
              key={v._id}
              className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-black text-sm text-slate-900">{v.studentName}</span>
                    {v.classSection && <Badge variant="blue">{v.classSection}</Badge>}
                    {v.rollNumber && (
                      <span className="px-2 py-0.5 rounded-lg bg-slate-200 text-slate-700 font-mono text-[11px] font-bold">
                        Roll: {v.rollNumber}
                      </span>
                    )}
                    <Badge
                      variant={
                        v.severityLevel === 'Severe / Emergency'
                          ? 'red'
                          : v.severityLevel === 'Moderate'
                            ? 'amber'
                            : 'green'
                      }
                    >
                      {v.severityLevel || 'Minor'}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    <strong>{v.incidentCategory || 'Sudden Illness'}</strong> • Condition:{' '}
                    <strong>{v.specificCondition || v.symptoms}</strong> • Location:{' '}
                    <strong>{v.locationOnCampus || 'Classroom'}</strong> •{' '}
                    {new Date(v.incidentDateTime || v.checkInAt).toLocaleString('en-IN')}
                  </p>
                  {v.reportedBy && (
                    <p className="text-[11px] text-slate-500">Reported By: {v.reportedBy}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    disabled={actionId === v._id}
                    value={v.currentStatus || 'Resting in Infirmary'}
                    onChange={(e) => void handleQuickStatusChange(v._id, e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-[11px]"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => exportNurseIncidentFormPdf(v, 'Recorded Incident Form')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] hover:bg-[#D1FAE5] text-[#078653] font-bold cursor-pointer"
                    title="Download Filled Incident Form as PDF"
                  >
                    <FileDown className="w-3 h-3" /> Form PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEditRecord(v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" /> Edit
                  </button>
                  <button
                    type="button"
                    disabled={actionId === v._id}
                    onClick={() => void handleDeleteRecord(v._id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3 h-3" /> Delete
                  </button>
                </div>
              </div>

              {v.incidentDescription && (
                <p className="text-[11px] text-slate-700 bg-white px-3 py-2 rounded-xl border border-slate-100">
                  {v.incidentDescription}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(v.firstAidProvided || []).map((fa: string) => (
                    <span
                      key={fa}
                      className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold"
                    >
                      {fa}
                    </span>
                  ))}
                  {v.medicationGiven && (
                    <span className="px-2 py-0.5 rounded-lg bg-[#ECFDF5] text-[#078653] border border-[#A7F3D0] font-semibold">
                      Medication: {v.medicationGiven}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-slate-600 font-semibold">
                    <PhoneCall className="w-3 h-3" />
                    Parent Contacted: <strong>{v.parentContacted || 'No'}</strong>
                    {v.parentContacted === 'Yes' && v.timeOfCall ? ` (${v.timeOfCall}` : ''}
                    {v.parentContacted === 'Yes' && v.spokenTo ? ` • ${v.spokenTo}` : ''}
                    {v.parentContacted === 'Yes' && v.timeOfCall ? ')' : ''}
                  </span>
                  <button
                    type="button"
                    disabled={actionId === v._id}
                    onClick={() => void handleToggleAcknowledgment(v)}
                    className={`px-2.5 py-1 rounded-xl font-bold border cursor-pointer disabled:opacity-50 ${
                      v.parentAcknowledgment === 'Verified'
                        ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                        : 'bg-amber-100 border-amber-300 text-amber-800 hover:bg-amber-200'
                    }`}
                  >
                    Parent Ack: {v.parentAcknowledgment || 'Pending'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </ElevatedCard>
  );

  const renderNurseOverview = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard title="Resting in Infirmary" value={loading ? '...' : String(stats.restingCount)} delayIndex={0} icon={<Stethoscope className="w-5 h-5" />} badgeText="Active" colorScheme="blue" />
        <StatCard title="Sent Home / Hospitalized" value={loading ? '...' : String(stats.pickupAlertsCount)} delayIndex={1} icon={<ShieldAlert className="w-5 h-5" />} badgeText="Attention" colorScheme="amber" />
        <StatCard title="Today Clinic Incidents" value={loading ? '...' : String(stats.todayVisitsCount)} delayIndex={2} icon={<HeartPulse className="w-5 h-5" />} badgeText="Today" colorScheme="green" />
        <StatCard title="Pending Parent Ack" value={loading ? '...' : String(stats.pendingAckCount)} delayIndex={3} icon={<ClipboardList className="w-5 h-5" />} badgeText="Live Queue" colorScheme="indigo" />
      </div>

      <ElevatedCard
        title="Clinic Incident Workflow (Step-by-Step)"
        subtitle="Select any page in the sidebar or start a guided incident entry below — complete all details on each page and click Next to proceed"
        action={
          <PillButton
            type="button"
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => {
              handleReset();
              goToNurseSection('student-incident');
            }}
          >
            Start New Incident
          </PillButton>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-2 text-xs">
          {NURSE_STEPS.map((step) => {
            const done =
              (step.key === 'student-incident' && isStudentIncidentComplete) ||
              (step.key === 'classification' && isClassificationComplete) ||
              (step.key === 'medical-action' && isMedicalActionComplete) ||
              (step.key === 'parent-comm' && isParentCommComplete);
            return (
              <button
                key={step.key}
                type="button"
                onClick={() => goToNurseSection(step.key)}
                className="text-left p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/60 hover:border-emerald-300 transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-slate-900">{step.title}</span>
                  {done && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                </div>
                <p className="text-[11px] text-slate-500">{step.subtitle}</p>
              </button>
            );
          })}
        </div>
      </ElevatedCard>
    </div>
  );

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">Campus Nurse Clinic</h1>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            Real-time student medical incident logging, clinical actions &amp; parent communication
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <PillButton
            type="button"
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4" />}
            onClick={() => exportNurseIncidentFormPdf(form, 'Filled Incident Form Summary')}
          >
            Export Form PDF
          </PillButton>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Real-Time Sync Active
          </span>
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

      {isNurseRole && activeSection !== 'overview' && (
        <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2.5 text-[11px]">
          {NURSE_STEPS.map((step, stepIdx) => {
            const isCurrent = activeSection === step.key;
            const currentIdx = NURSE_STEPS.findIndex((s) => s.key === activeSection);
            return (
              <button
                key={step.key}
                type="button"
                onClick={() => {
                  if (step.key !== 'clinic-log' && currentIdx >= 0 && stepIdx > currentIdx) {
                    const formStepKeys: Array<'student-incident' | 'classification' | 'medical-action' | 'parent-comm'> = [
                      'student-incident',
                      'classification',
                      'medical-action',
                      'parent-comm',
                    ];
                    for (let i = 0; i < stepIdx; i++) {
                      const prevKey = formStepKeys[i];
                      if (!prevKey) continue;
                      const missing = getMissingFieldsForStep(prevKey);
                      if (missing.length > 0) {
                        setFormError(`Please fill all fields in ${NURSE_STEPS[i].title} first: ${missing.join(', ')}.`);
                        if (activeSection !== prevKey) goToNurseSection(prevKey);
                        return;
                      }
                    }
                  }
                  setFormError(null);
                  goToNurseSection(step.key);
                }}
                className={`px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {step.title}
              </button>
            );
          })}
        </div>
      )}

      {isNurseRole ? (
        activeSection === 'overview' ? (
          renderNurseOverview()
        ) : activeSection === 'clinic-log' ? (
          renderClinicLogCard()
        ) : (
          <form
            onSubmit={handleSubmit}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.target as HTMLElement)?.tagName !== 'TEXTAREA') {
                e.preventDefault();
              }
            }}
            className="space-y-5"
          >
            {formError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            {activeSection === 'student-incident' && renderStudentIncidentCard()}
            {activeSection === 'classification' && renderClassificationCard()}
            {activeSection === 'medical-action' && renderMedicalActionCard()}
            {activeSection === 'parent-comm' && renderParentCommCard()}
          </form>
        )
      ) : (
        <>
          <form
            onSubmit={handleSubmit}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.target as HTMLElement)?.tagName !== 'TEXTAREA') {
                e.preventDefault();
              }
            }}
            className="space-y-5"
          >
            {formError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {renderStudentIncidentCard()}
              {renderClassificationCard()}
              {renderMedicalActionCard()}
              {renderParentCommCard()}
            </div>
          </form>
          {renderClinicLogCard()}
        </>
      )}
    </div>
  );
};
