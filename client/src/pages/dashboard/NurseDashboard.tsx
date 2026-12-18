import React, { useState, useEffect, useCallback } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  Loader2,
  PhoneCall,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';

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

interface MedicalDocPayload {
  fileName: string;
  mimeType: string;
  fileSize: number;
  dataUrl: string;
}

export const NurseDashboard: React.FC = () => {
  const { user } = useAuth();
  const defaultReporter = `${user?.name || 'Campus Nurse'} (${user?.role || 'NURSE'})`;

  const [visits, setVisits] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const buildInitialForm = useCallback(
    () => ({
      studentId: '',
      studentName: '',
      classSection: '',
      rollNumber: '',
      incidentDateTime: toLocalDatetimeInput(),
      locationOnCampus: 'Classroom' as string,
      reportedBy: defaultReporter,
      incidentCategory: 'Sudden Illness' as string,
      specificCondition: 'Fever' as string,
      severityLevel: 'Minor' as string,
      incidentDescription: '',
      firstAidProvided: [] as string[],
      medicationGiven: '',
      currentStatus: 'Resting in Infirmary' as string,
      medicalDocument: null as MedicalDocPayload | null,
      removeDocument: false,
      parentContacted: 'No' as 'Yes' | 'No',
      timeOfCall: '',
      spokenTo: '' as '' | 'Mother' | 'Father' | 'Guardian',
      parentAcknowledgment: 'Pending' as 'Pending' | 'Verified',
    }),
    [defaultReporter]
  );

  const [form, setForm] = useState(buildInitialForm);

  const flash = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const fetchHealth = useCallback(async () => {
    try {
      const res = await API.get('/health/overview');
      if (res.data?.data) {
        setVisits(res.data.data.visits || []);
        setStudents(res.data.data.students || []);
      }
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to load Campus Nurse Clinic records.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchHealth();
  }, [fetchHealth]);

  useRealtimeSync(['health_updated', 'student_updated'], () => {
    void fetchHealth();
  });

  const applyStudentRecord = (stu: any) => {
    const classLabel = [stu.gradeClass, stu.section].filter(Boolean).join(' - ');
    setForm((p) => ({
      ...p,
      studentId: stu._id,
      studentName: stu.name || p.studentName,
      classSection: classLabel || p.classSection,
      rollNumber: stu.rollNo || stu.studentId || p.rollNumber,
    }));
  };

  const handleSelectStudent = (studentId: string) => {
    if (!studentId) {
      setForm((p) => ({ ...p, studentId: '' }));
      return;
    }
    const found = students.find((s) => String(s._id) === studentId);
    if (found) applyStudentRecord(found);
  };

  const handleRollInputChange = (val: string) => {
    const normalized = val.trim().toLowerCase();
    const matched = normalized
      ? students.find(
          (s) =>
            String(s.rollNo || '').trim().toLowerCase() === normalized ||
            String(s.studentId || '').trim().toLowerCase() === normalized
        )
      : null;
    if (matched) {
      const classLabel = [matched.gradeClass, matched.section].filter(Boolean).join(' - ');
      setForm((p) => ({
        ...p,
        studentId: matched._id,
        rollNumber: val,
        studentName: matched.name || p.studentName,
        classSection: classLabel || p.classSection,
      }));
    } else {
      setForm((p) => ({ ...p, rollNumber: val }));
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

  const handleDocumentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFormError('Medical document must be 5 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFormError(null);
      setForm((p) => ({
        ...p,
        removeDocument: false,
        medicalDocument: {
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          fileSize: file.size,
          dataUrl: String(reader.result || ''),
        },
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleParentContactToggle = (value: 'Yes' | 'No') => {
    setForm((p) => ({
      ...p,
      parentContacted: value,
      timeOfCall: value === 'Yes' ? p.timeOfCall || getCurrentTimeHHMM() : '',
      spokenTo: value === 'Yes' ? p.spokenTo || 'Mother' : '',
    }));
  };

  const handleReset = () => {
    setEditingId(null);
    setFormError(null);
    setForm(buildInitialForm());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!form.studentName.trim()) {
      setFormError('Student Name is required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        studentName: form.studentName.trim(),
        classSection: form.classSection.trim(),
        rollNumber: form.rollNumber.trim(),
        reportedBy: form.reportedBy.trim() || defaultReporter,
      };
      const res = editingId
        ? await API.patch(`/health/visits/${editingId}`, payload)
        : await API.post('/health/visits', payload);
      flash(res.data?.message || (editingId ? 'Clinic incident updated.' : 'Clinic incident saved!'));
      handleReset();
      await fetchHealth();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Could not save clinic incident.';
      setFormError(msg);
      flash(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEditRecord = (v: any) => {
    setEditingId(v._id);
    setFormError(null);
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
      medicalDocument: v.medicalDocument?.fileName ? v.medicalDocument : null,
      removeDocument: false,
      parentContacted: v.parentContacted === 'Yes' ? 'Yes' : 'No',
      timeOfCall: v.timeOfCall || '',
      spokenTo: v.spokenTo || '',
      parentAcknowledgment: v.parentAcknowledgment === 'Verified' ? 'Verified' : 'Pending',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Campus Nurse Clinic</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Real-time student medical incident logging, clinical actions, document records &amp; parent communication
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold self-start">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          Real-Time Sync Active
        </span>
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

      <form onSubmit={handleSubmit} className="space-y-5">
        {formError && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* 1. Student & Incident Details */}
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
                  <label className="block font-bold text-slate-700 mb-1">Student Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={form.studentName}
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
                    onChange={(e) => setForm({ ...form, classSection: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Roll Number</label>
                  <input
                    type="text"
                    placeholder="e.g. 101"
                    value={form.rollNumber}
                    onChange={(e) => handleRollInputChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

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
                  <label className="block font-bold text-slate-700 mb-1">Location on Campus</label>
                  <select
                    value={form.locationOnCampus}
                    onChange={(e) => setForm({ ...form, locationOnCampus: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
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
            </div>
          </ElevatedCard>

          {/* 2. Issue Classification */}
          <ElevatedCard
            title="Issue Classification"
            subtitle="Category, specific condition, severity level & description"
          >
            <div className="space-y-3 text-xs mt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Incident Category</label>
                  <select
                    value={form.incidentCategory}
                    onChange={(e) => setForm({ ...form, incidentCategory: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    {INCIDENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Specific Condition</label>
                  <select
                    value={form.specificCondition}
                    onChange={(e) => setForm({ ...form, specificCondition: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    {SPECIFIC_CONDITIONS.map((cond) => (
                      <option key={cond} value={cond}>{cond}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Severity Level</label>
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
                <label className="block font-bold text-slate-700 mb-1">Incident Description</label>
                <textarea
                  rows={3}
                  placeholder="Describe what occurred, observed vitals, or immediate symptoms..."
                  value={form.incidentDescription}
                  onChange={(e) => setForm({ ...form, incidentDescription: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white resize-none"
                />
              </div>
            </div>
          </ElevatedCard>

          {/* 3. Medical Action & Status */}
          <ElevatedCard
            title="Medical Action & Status"
            subtitle="First aid administered, medication dosage, status & medical documents"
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
                  <label className="block font-bold text-slate-700 mb-1">Medication Given (Name &amp; Dosage)</label>
                  <input
                    type="text"
                    placeholder="e.g. Paracetamol 250mg"
                    value={form.medicationGiven}
                    onChange={(e) => setForm({ ...form, medicationGiven: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Current Status</label>
                  <select
                    value={form.currentStatus}
                    onChange={(e) => setForm({ ...form, currentStatus: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Document Upload (Doctor&apos;s Note / Prescription / Medical Clearance)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{form.medicalDocument ? 'Replace Document' : 'Upload Document'}</span>
                    <input
                      type="file"
                      accept=".pdf,image/*,.doc,.docx"
                      onChange={handleDocumentChange}
                      className="hidden"
                    />
                  </label>
                  {form.medicalDocument && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 font-semibold text-[11px]">
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      <span className="max-w-[180px] truncate">{form.medicalDocument.fileName}</span>
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, medicalDocument: null, removeDocument: true })}
                        className="text-blue-600 hover:text-rose-600 cursor-pointer"
                        title="Remove document"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </ElevatedCard>

          {/* 4. Parent Communication */}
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
                    disabled={form.parentContacted === 'No'}
                    value={form.timeOfCall}
                    onChange={(e) => setForm({ ...form, timeOfCall: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Spoken To</label>
                  <select
                    disabled={form.parentContacted === 'No'}
                    value={form.spokenTo}
                    onChange={(e) => setForm({ ...form, spokenTo: e.target.value as any })}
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
                <label className="block font-bold text-slate-700 mb-1.5">Parent Acknowledgment</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Pending', 'Verified'] as const).map((ack) => (
                    <button
                      key={ack}
                      type="button"
                      onClick={() => setForm({ ...form, parentAcknowledgment: ack })}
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

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <PillButton
                  type="submit"
                  variant="green"
                  size="md"
                  className="flex-1"
                  disabled={saving}
                  icon={saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                >
                  {saving ? 'Saving...' : editingId ? 'Update Clinic Record' : 'Save Clinic Incident'}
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
        </div>
      </form>

      {/* Live Saved Clinic Incident Records */}
      <ElevatedCard
        title="Live Clinic Incident Log"
        subtitle="Real-time medical logs synchronized across Campus Nurse Clinic, Administration & Verified Parents"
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
                    {v.medicalDocument?.dataUrl && (
                      <a
                        href={v.medicalDocument.dataUrl}
                        download={v.medicalDocument.fileName || 'medical-document'}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold hover:bg-indigo-100"
                      >
                        <Download className="w-3 h-3" /> {v.medicalDocument.fileName}
                      </a>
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
    </div>
  );
};
