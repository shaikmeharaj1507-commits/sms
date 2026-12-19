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
} from 'lucide-react';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { lookupStudentByRoll } from '../../utils/studentLookup';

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
  const [autoAdvanceEnabled, setAutoAdvanceEnabled] = useState(true);
  const [autoAdvancingNotice, setAutoAdvancingNotice] = useState<string | null>(null);
  const [isTextFieldFocused, setIsTextFieldFocused] = useState(false);
  const [rollMatchStatus, setRollMatchStatus] = useState<string | null>(null);

  const autoAdvancedStepsRef = useRef<Set<string>>(new Set());

  const buildInitialForm = useCallback(
    () => ({
      studentId: '',
      studentName: '',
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

  const applyStudentRecord = (stu: any, rollOverride?: string) => {
    const classLabel = [stu.gradeClass, stu.section].filter(Boolean).join(' - ');
    setForm((p) => ({
      ...p,
      studentId: stu._id,
      studentName: stu.name || p.studentName,
      classSection: classLabel || p.classSection,
      rollNumber: rollOverride !== undefined ? rollOverride : (stu.rollNo || stu.studentId || p.rollNumber),
    }));
    setRollMatchStatus(`Matched: ${stu.name}${classLabel ? ` (${classLabel})` : ''}`);
  };

  const handleSelectStudent = (studentId: string) => {
    if (!studentId) {
      setForm((p) => ({ ...p, studentId: '' }));
      setRollMatchStatus(null);
      return;
    }
    const found = students.find((s) => String(s._id) === studentId);
    if (found) applyStudentRecord(found);
  };

  const handleRollInputChange = async (val: string) => {
    setForm((p) => ({ ...p, rollNumber: val }));
    if (!val.trim()) {
      setRollMatchStatus(null);
      return;
    }
    const matched = await lookupStudentByRoll(val, students);
    if (matched) {
      applyStudentRecord(matched, val);
    } else {
      setRollMatchStatus(null);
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
    setEditingId(null);
    setFormError(null);
    setIsTextFieldFocused(false);
    setRollMatchStatus(null);
    setAutoAdvancingNotice(null);
    autoAdvancedStepsRef.current.clear();
    setForm(buildInitialForm());
  }, [buildInitialForm]);

  const getMissingFieldsForStep = useCallback(
    (step: 'student-incident' | 'classification' | 'medical-action' | 'parent-comm'): string[] => {
      const missing: string[] = [];
      if (step === 'student-incident') {
        if (!form.rollNumber.trim()) missing.push('Roll Number');
        if (!form.studentName.trim()) missing.push('Student Name');
        if (!form.classSection.trim()) missing.push('Class / Section');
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
      const payload = {
        ...form,
        studentName: form.studentName.trim(),
        classSection: form.classSection.trim(),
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
    await submitClinicRecord();
  };

  const isStudentIncidentComplete = getMissingFieldsForStep('student-incident').length === 0;
  const isClassificationComplete = getMissingFieldsForStep('classification').length === 0;
  const isMedicalActionComplete = getMissingFieldsForStep('medical-action').length === 0;
  const isParentCommComplete = getMissingFieldsForStep('parent-comm').length === 0;

  // Automatic step-by-step progression strictly for the NURSE role once ALL fields in the step are completed
  useEffect(() => {
    if (!isNurseRole || !autoAdvanceEnabled || saving || editingId) {
      setAutoAdvancingNotice(null);
      return;
    }

    let nextStep: NurseSection | null = null;
    let noticeText: string | null = null;

    if (
      activeSection === 'student-incident' &&
      isStudentIncidentComplete &&
      !autoAdvancedStepsRef.current.has('student-incident')
    ) {
      nextStep = 'classification';
      noticeText = 'All Student & Incident Details filled — moving to Issue Classification...';
    } else if (
      activeSection === 'classification' &&
      isClassificationComplete &&
      !autoAdvancedStepsRef.current.has('classification')
    ) {
      nextStep = 'medical-action';
      noticeText = 'All Issue Classification details filled — moving to Medical Action & Status...';
    } else if (
      activeSection === 'medical-action' &&
      isMedicalActionComplete &&
      !autoAdvancedStepsRef.current.has('medical-action')
    ) {
      nextStep = 'parent-comm';
      noticeText = 'All Medical Action & Status details filled — moving to Parent Communication...';
    } else if (
      activeSection === 'parent-comm' &&
      isParentCommComplete &&
      !autoAdvancedStepsRef.current.has('parent-comm')
    ) {
      nextStep = 'clinic-log';
      noticeText = 'All Parent Communication details filled — saving record & opening Live Clinic Incident Log...';
    }

    if (!nextStep) {
      setAutoAdvancingNotice(null);
      return;
    }

    // Do not rush/hijack cursor while user is still actively typing in a text field or textarea
    if (isTextFieldFocused) {
      setAutoAdvancingNotice(null);
    } else {
      setAutoAdvancingNotice(noticeText);
    }

    const delayMs = isTextFieldFocused ? 2500 : 850;
    const timer = setTimeout(() => {
      autoAdvancedStepsRef.current.add(activeSection);
      setIsTextFieldFocused(false);
      setAutoAdvancingNotice(null);
      if (activeSection === 'parent-comm' && nextStep === 'clinic-log') {
        void submitClinicRecord();
      } else {
        goToNurseSection(nextStep!);
      }
    }, delayMs);

    return () => clearTimeout(timer);
  }, [
    activeSection,
    autoAdvanceEnabled,
    editingId,
    form,
    goToNurseSection,
    isClassificationComplete,
    isMedicalActionComplete,
    isNurseRole,
    isParentCommComplete,
    isStudentIncidentComplete,
    isTextFieldFocused,
    saving,
    submitClinicRecord,
  ]);

  const handleEditRecord = (v: any) => {
    setEditingId(v._id);
    setFormError(null);
    setIsTextFieldFocused(false);
    autoAdvancedStepsRef.current.clear();
    setForm({
      studentId: v.studentId || '',
      studentName: v.studentName || '',
      classSection: v.classSection || [v.gradeClass, v.section].filter(Boolean).join(' - '),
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
      subtitle="Student identification, campus location & reporting staff"
    >
      <div className="space-y-3 text-xs mt-2">
        {students.length > 0 && (
          <div>
            <label className="block font-bold text-slate-700 mb-1">Select Enrolled Student (Auto-fills Details)</label>
            <select
              value={form.studentId}
              onChange={(e) => handleSelectStudent(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
            >
              <option value="">-- Choose Student or Type Roll Number Below --</option>
              {students.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} ({[s.gradeClass, s.section].filter(Boolean).join('-') || 'Student'}
                  {s.rollNo ? ` • Roll ${s.rollNo}` : ''})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Roll Number</label>
            <input
              type="text"
              placeholder="Enter roll no (auto-fills)"
              value={form.rollNumber}
              onFocus={() => setIsTextFieldFocused(true)}
              onBlur={() => setIsTextFieldFocused(false)}
              onChange={(e) => void handleRollInputChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Student Name *</label>
            <input
              type="text"
              required
              placeholder="Full Name"
              value={form.studentName}
              onFocus={() => setIsTextFieldFocused(true)}
              onBlur={() => setIsTextFieldFocused(false)}
              onChange={(e) => setForm({ ...form, studentName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Class / Section</label>
            <input
              type="text"
              placeholder="e.g. Grade 8 - A"
              value={form.classSection}
              onFocus={() => setIsTextFieldFocused(true)}
              onBlur={() => setIsTextFieldFocused(false)}
              onChange={(e) => setForm({ ...form, classSection: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </div>

        {rollMatchStatus && (
          <p className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
            ✓ {rollMatchStatus}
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
            onFocus={() => setIsTextFieldFocused(true)}
            onBlur={() => setIsTextFieldFocused(false)}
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
                autoAdvancedStepsRef.current.add('student-incident');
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
            onFocus={() => setIsTextFieldFocused(true)}
            onBlur={() => setIsTextFieldFocused(false)}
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
                autoAdvancedStepsRef.current.add('classification');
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
              onFocus={() => setIsTextFieldFocused(true)}
              onBlur={() => setIsTextFieldFocused(false)}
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
                autoAdvancedStepsRef.current.add('medical-action');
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
              onFocus={() => setIsTextFieldFocused(true)}
              onBlur={() => setIsTextFieldFocused(false)}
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
        isNurseRole ? (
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
        ) : undefined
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
                    <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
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
        <StatCard title="Resting in Infirmary" value={loading ? '...' : String(stats.restingCount)} icon={<Stethoscope className="w-5 h-5" />} badgeText="Active" colorScheme="blue" />
        <StatCard title="Sent Home / Hospitalized" value={loading ? '...' : String(stats.pickupAlertsCount)} icon={<ShieldAlert className="w-5 h-5" />} badgeText="Attention" colorScheme="amber" />
        <StatCard title="Today Clinic Incidents" value={loading ? '...' : String(stats.todayVisitsCount)} icon={<HeartPulse className="w-5 h-5" />} badgeText="Today" colorScheme="green" />
        <StatCard title="Pending Parent Ack" value={loading ? '...' : String(stats.pendingAckCount)} icon={<ClipboardList className="w-5 h-5" />} badgeText="Live Queue" colorScheme="indigo" />
      </div>

      <ElevatedCard
        title="Clinic Incident Workflow (Step-by-Step)"
        subtitle="Select any page in the sidebar or start a guided incident entry below — completing one page moves automatically to the next"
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
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Campus Nurse Clinic</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Real-time student medical incident logging, clinical actions &amp; parent communication
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          {isNurseRole && (
            <button
              type="button"
              onClick={() => setAutoAdvanceEnabled((prev) => !prev)}
              className={`px-3 py-1.5 rounded-full border text-[11px] font-bold cursor-pointer ${
                autoAdvanceEnabled
                  ? 'bg-blue-50 border-blue-200 text-blue-800'
                  : 'bg-slate-100 border-slate-200 text-slate-600'
              }`}
            >
              Auto-Next Step: {autoAdvanceEnabled ? 'ON' : 'OFF'}
            </button>
          )}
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

      {autoAdvancingNotice && (
        <div className="px-4 py-3 rounded-2xl text-xs font-bold border bg-blue-50 border-blue-200 text-blue-800 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            {autoAdvancingNotice}
          </span>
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
          <form onSubmit={handleSubmit} className="space-y-5">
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
          <form onSubmit={handleSubmit} className="space-y-5">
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
