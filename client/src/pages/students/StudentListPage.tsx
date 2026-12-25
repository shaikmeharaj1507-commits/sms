import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Search,
  Plus,
  Eye,
  Edit3,
  Trash2,
  RefreshCw,
  Lock,
  Send,
  X,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  GraduationCap,
  Users,
  Save,
  Loader2,
  FileDown,
  BookOpen,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { getAllowedGradesForRange, getGradeRangeMeta } from '../../utils/gradeConfig';
import { exportInstitutionTablePdf, exportInstitutionalCurriculumPdf } from '../../utils/exportUtils';

const isClass11 = (val: string) =>
  /^(grade|class)\s*-?\s*11\b|^11$/i.test(String(val || '').trim()) ||
  /grade\s*-?\s*11|class\s*-?\s*11/i.test(String(val || ''));

const normalizeGradeLabel = (val: string) => {
  const clean = String(val || '').trim();
  if (!clean) return '';
  return clean.replace(/\s*-\s*[A-Za-z0-9]+$/, '').trim() || clean;
};

export const StudentListPage: React.FC = () => {
  const { user, institution } = useAuth();
  const isAdmin =
    user?.role === 'SUPER_ADMIN' ||
    user?.role === 'INSTITUTION_ADMIN' ||
    user?.role === 'PRINCIPAL';
  const isTeacher = user?.role === 'TEACHER';
  const gradeRangeMeta = getGradeRangeMeta(institution?.gradeRange);
  const allowedGrades = getAllowedGradesForRange(institution?.gradeRange);

  const [searchParams, setSearchParams] = useSearchParams();
  const initialClassParam = searchParams.get('class') || '';

  const [students, setStudents] = useState<any[]>([]);
  const [configuredClasses, setConfiguredClasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [classSearch, setClassSearch] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>(initialClassParam);
  const [selectedSection, setSelectedSection] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'CLASSES' | 'ALL' | 'PENDING'>(() =>
    searchParams.get('filter') === 'pending' ? 'PENDING' : 'CLASSES'
  );

  const [assignedClassLabel, setAssignedClassLabel] = useState<string | null>(null);
  const [availableGrades, setAvailableGrades] = useState<string[]>(allowedGrades);
  const [quota, setQuota] = useState<{
    currentStudents: number;
    studentLimit: number;
    remainingStudents: number;
    planName?: string;
  } | null>(null);

  // Inline row edit state
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [rowEditForm, setRowEditForm] = useState({
    rollNo: '',
    name: '',
    section: '',
    status: 'Active',
  });
  const [savingRow, setSavingRow] = useState(false);

  const [showRequestModal, setShowRequestModal] = useState(false);
  const [requestedSeats, setRequestedSeats] = useState('100');
  const [requestNote, setRequestNote] = useState('');
  const [sendingRequest, setSendingRequest] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const navigate = useNavigate();

  const flash = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 4000);
  }, []);

  useEffect(() => {
    setAvailableGrades(allowedGrades);
  }, [institution?.gradeRange]);

  useEffect(() => {
    const paramClass = searchParams.get('class') || '';
    const paramFilter = searchParams.get('filter') || '';
    setSelectedClass(paramClass);
    if (paramFilter === 'pending') {
      setViewMode('PENDING');
    } else if (paramClass) {
      setViewMode('CLASSES');
    }
  }, [searchParams]);

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [stuRes, clsRes] = await Promise.allSettled([
        API.get('/students'),
        API.get('/academics/classes'),
      ]);
      if (stuRes.status === 'fulfilled') {
        setStudents(stuRes.value.data?.students || []);
        if (stuRes.value.data?.quota) {
          setQuota(stuRes.value.data.quota);
        }
      }
      if (clsRes.status === 'fulfilled') {
        const apiAllowed = clsRes.value.data?.allowedGrades;
        if (Array.isArray(apiAllowed) && apiAllowed.length > 0) {
          setAvailableGrades(apiAllowed);
        }
        setConfiguredClasses(clsRes.value.data?.classes || clsRes.value.data?.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch students from API:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAllData();

    if (isTeacher && user?.email) {
      API.get('/allocations', { params: { teacherEmail: user.email } })
        .then((res) => {
          const allocs = res.data?.allocations || [];
          if (allocs.length > 0 && allocs[0].className) {
            setAssignedClassLabel(`${allocs[0].className} - ${allocs[0].section || 'Section A'}`);
          }
        })
        .catch(() => {});
    }
  }, [fetchAllData, isTeacher, user?.email]);

  useRealtimeSync(['student_updated', 'academic_updated'], () => {
    void fetchAllData();
  });

  // Build ordered class list from institution grades, configured classes, and enrolled students
  const classCards = useMemo(() => {
    const classMap = new Map<
      string,
      { grade: string; sections: Set<string>; studentCount: number }
    >();

    const ensureGrade = (raw: string) => {
      const g = normalizeGradeLabel(raw);
      if (!g || isClass11(g)) return null;
      const key = g.toLowerCase();
      if (!classMap.has(key)) {
        classMap.set(key, { grade: g, sections: new Set<string>(), studentCount: 0 });
      }
      return classMap.get(key)!;
    };

    for (const g of availableGrades) {
      ensureGrade(g);
    }
    for (const c of configuredClasses) {
      const entry = ensureGrade(c.grade || c.name || '');
      if (entry && c.section) {
        entry.sections.add(String(c.section).trim().toUpperCase());
      }
    }
    for (const stu of students) {
      const entry = ensureGrade(stu.gradeClass || '');
      if (entry) {
        entry.studentCount += 1;
        if (stu.section) {
          entry.sections.add(String(stu.section).trim().toUpperCase());
        }
      }
    }

    return Array.from(classMap.values())
      .map((item) => ({
        grade: item.grade,
        sections: Array.from(item.sections).sort(),
        studentCount: item.studentCount,
      }))
      .sort((a, b) => a.grade.localeCompare(b.grade, undefined, { numeric: true }));
  }, [availableGrades, configuredClasses, students]);

  const classSections = useMemo(() => {
    if (!selectedClass) return [];
    const card = classCards.find((c) => c.grade.toLowerCase() === selectedClass.toLowerCase());
    const fromCard = card?.sections || [];
    const fromStudents = students
      .filter((s) => normalizeGradeLabel(s.gradeClass).toLowerCase() === selectedClass.toLowerCase())
      .map((s) => String(s.section || '').trim().toUpperCase())
      .filter(Boolean);
    return Array.from(new Set([...fromCard, ...fromStudents])).sort();
  }, [classCards, selectedClass, students]);

  const pendingEnrollmentStudents = useMemo(() => {
    return students.filter((stu) => {
      const missingClass = !String(stu.gradeClass || '').trim();
      const missingRoll = !String(stu.rollNo || '').trim();
      const missingType = !String(stu.studentType || '').trim();
      const missingGuardian = !String(stu.parentName || '').trim() || stu.parentName === 'Not specified';
      const missingAddress = !String(stu.address || '').trim();
      return missingClass || missingRoll || missingType || missingGuardian || missingAddress;
    });
  }, [students]);

  const displayedStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const baseList = viewMode === 'PENDING' ? pendingEnrollmentStudents : students;
    return baseList
      .filter((stu) => {
        if (viewMode === 'CLASSES' && selectedClass) {
          if (normalizeGradeLabel(stu.gradeClass).toLowerCase() !== selectedClass.toLowerCase()) {
            return false;
          }
          if (
            selectedSection !== 'ALL' &&
            String(stu.section || '').trim().toUpperCase() !== selectedSection.toUpperCase()
          ) {
            return false;
          }
        }
        if (!q) return true;
        return (
          String(stu.name || '').toLowerCase().includes(q) ||
          String(stu.rollNo || '').toLowerCase().includes(q) ||
          String(stu.studentId || '').toLowerCase().includes(q) ||
          String(stu.email || '').toLowerCase().includes(q) ||
          String(stu.section || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        String(a.rollNo || a.studentId || '').localeCompare(
          String(b.rollNo || b.studentId || ''),
          undefined,
          { numeric: true }
        )
      );
  }, [pendingEnrollmentStudents, searchTerm, selectedClass, selectedSection, students, viewMode]);

  const handleOpenClass = (grade: string) => {
    setEditingRowId(null);
    setSelectedSection('ALL');
    setSearchTerm('');
    setViewMode('CLASSES');
    if (grade) {
      setSelectedClass(grade);
      setSearchParams({ class: grade });
    } else {
      setSelectedClass('');
      setSearchParams({});
    }
  };

  const handleStartRowEdit = (stu: any) => {
    setEditingRowId(stu._id);
    setRowEditForm({
      rollNo: stu.rollNo || '',
      name: stu.name || '',
      section: stu.section || '',
      status: stu.status || 'Active',
    });
  };

  const handleSaveRowEdit = async (stu: any) => {
    if (!rowEditForm.name.trim()) {
      flash('Student name cannot be empty.', 'error');
      return;
    }
    setSavingRow(true);
    try {
      const res = await API.put(`/students/${stu._id}`, {
        rollNo: rowEditForm.rollNo.trim(),
        name: rowEditForm.name.trim(),
        section: rowEditForm.section.trim().toUpperCase(),
        status: rowEditForm.status,
      });
      const updated = res.data?.student;
      if (updated) {
        setStudents((prev) => prev.map((s) => (s._id === stu._id ? { ...s, ...updated } : s)));
      } else {
        await fetchAllData();
      }
      setEditingRowId(null);
      flash(`Updated ${rowEditForm.name.trim()} successfully!`);
    } catch (err: any) {
      flash(err.response?.data?.message || err.message || 'Failed to update student.', 'error');
    } finally {
      setSavingRow(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to remove this student record?')) {
      try {
        await API.delete(`/students/${id}`);
        flash('Student record deleted.');
        await fetchAllData();
      } catch (err: any) {
        flash(err.response?.data?.message || 'Failed to delete student.', 'error');
      }
    }
  };

  const effectiveLimit = quota?.studentLimit || institution?.entitlements?.studentLimit || 300;
  const currentTotal = quota?.currentStudents ?? students.length;
  const isLimitReached = currentTotal >= effectiveLimit;

  const handleRequestSeatExtension = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingRequest(true);
    try {
      await API.post('/platform-notices', {
        title: `Student Limit Extension Request (+${requestedSeats} Seats)`,
        message:
          requestNote.trim() ||
          `${institution?.name || 'Our institution'} (${institution?.code || ''}) has reached ${currentTotal}/${effectiveLimit} enrolled students and requests +${requestedSeats} additional student seats from Super Admin.`,
        category: 'SUBSCRIPTION',
        priority: 'Urgent',
      });
      setShowRequestModal(false);
      setRequestNote('');
      flash('Limit extension request sent to Super Admin!');
      window.dispatchEvent(new Event('eduos_platform_notices_updated'));
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to send request.', 'error');
    } finally {
      setSendingRequest(false);
    }
  };

  const showingClassPicker = viewMode === 'CLASSES' && !selectedClass;
  const registerRoute =
    viewMode === 'CLASSES' && selectedClass
      ? `/students/register?class=${encodeURIComponent(selectedClass)}${selectedSection !== 'ALL' ? `&section=${encodeURIComponent(selectedSection)}` : ''}`
      : '/students/register';

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl text-xs font-bold shadow-xl text-white ${
            toastMsg.type === 'success' ? 'bg-slate-900 border border-emerald-500/50' : 'bg-rose-700'
          }`}
        >
          {toastMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          ) : (
            <AlertCircle className="w-4 h-4" />
          )}
          <span>{toastMsg.text}</span>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">
              {showingClassPicker
                ? 'Student Management — Classes'
                : viewMode === 'PENDING'
                  ? 'Pending Student Enrollment Details'
                  : viewMode === 'ALL'
                    ? 'All Enrolled Students'
                    : `${selectedClass} — Student Roster`}
            </h1>
            <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              {gradeRangeMeta.shortLabel}
            </span>
            {assignedClassLabel && (
              <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-[#D1FAE5] text-[#292D32] border border-[#A7F3D0]">
                Assigned: {assignedClassLabel}
              </span>
            )}
          </div>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            {showingClassPicker
              ? 'Select any class below to open its student table, or complete enrollment details for approved self-registered students'
              : viewMode === 'PENDING'
                ? 'Approved self-registered students missing Class, Roll Number, Guardian, Address, or Enrollment Type — click Complete Details to fill and save'
                : isTeacher
                  ? 'Enrolled student roster for your allocated teaching classes'
                  : `Active student enrollment: ${currentTotal} / ${effectiveLimit} seats (${quota?.planName || institution?.entitlements?.planName || 'Active Plan'})`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!showingClassPicker && (
            <PillButton
              variant="outline"
              size="sm"
              icon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => handleOpenClass('')}
            >
              Back to Classes
            </PillButton>
          )}
          {isAdmin && (
            <PillButton
              variant={viewMode === 'PENDING' ? 'green' : 'outline'}
              size="sm"
              onClick={() => {
                setEditingRowId(null);
                if (viewMode === 'PENDING') {
                  handleOpenClass('');
                } else {
                  setSelectedClass('');
                  setViewMode('PENDING');
                  setSearchParams({ filter: 'pending' });
                }
              }}
            >
              Pending Details ({pendingEnrollmentStudents.length})
            </PillButton>
          )}
          <PillButton
            variant="outline"
            size="sm"
            onClick={() => {
              if (viewMode === 'ALL') {
                handleOpenClass('');
              } else {
                setEditingRowId(null);
                setSelectedClass('');
                setViewMode('ALL');
                setSearchParams({});
              }
            }}
          >
            {viewMode === 'ALL' ? 'View by Class' : 'View All Students'}
          </PillButton>
          <PillButton variant="outline" size="sm" icon={<RefreshCw className="w-4 h-4" />} onClick={() => void fetchAllData()}>
            Refresh
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4" />}
            onClick={() => {
              const targetRows = showingClassPicker ? students : displayedStudents;
              const scope =
                showingClassPicker || viewMode === 'ALL'
                  ? `All Enrolled Students (${gradeRangeMeta.shortLabel})`
                  : `${selectedClass}${selectedSection !== 'ALL' ? ` - Sec ${selectedSection}` : ''}`;
              exportInstitutionTablePdf({
                filename: showingClassPicker ? 'Students_Roster' : `Students_${selectedClass || 'All'}`,
                title: 'STUDENT ENROLLMENT ROSTER',
                subtitle: `Scope: ${scope} | Total Students: ${targetRows.length}`,
                orientation: 'landscape',
                columns: [
                  { header: 'Roll No', width: 28, align: 'left', bold: true },
                  { header: 'Student Name', width: 52, align: 'left', bold: true },
                  { header: 'Class', width: 28, align: 'left' },
                  { header: 'Section', width: 22, align: 'center' },
                  { header: 'Guardian', width: 46, align: 'left' },
                  { header: 'Type', width: 32, align: 'left' },
                  { header: 'Contact / Email', width: 41, align: 'left' },
                  { header: 'Status', width: 20, align: 'center' },
                ],
                rows: targetRows.map((stu: any) => [
                  stu.rollNo || stu.studentId || '—',
                  stu.name || '—',
                  stu.gradeClass || '—',
                  stu.section || '—',
                  stu.parentName || '—',
                  stu.studentType || 'Day Scholar',
                  stu.phone || stu.email || '—',
                  stu.status || 'Active',
                ]),
                emptyMessage: 'No student records found for the selected filter.',
              });
              flash('Student roster PDF downloaded!');
            }}
          >
            Export PDF
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<BookOpen className="w-4 h-4" />}
            onClick={() => {
              void exportInstitutionalCurriculumPdf({
                gradeFilter: selectedClass || undefined,
                classesData: configuredClasses,
              });
              flash('Institutional curriculum PDF downloaded!');
            }}
          >
            Export Curriculum
          </PillButton>
          {isAdmin && isLimitReached ? (
            <PillButton variant="outline" size="sm" icon={<Lock className="w-4 h-4 text-amber-600" />} onClick={() => setShowRequestModal(true)}>
              Limit Reached ({currentTotal}/{effectiveLimit}) • Request Extension
            </PillButton>
          ) : isAdmin ? (
            <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => navigate(registerRoute)}>
              {viewMode === 'CLASSES' && selectedClass ? `Register Student (${selectedClass})` : 'Register New Student'}
            </PillButton>
          ) : null}
        </div>
      </div>

      {isAdmin && isLimitReached && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <Lock className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <p className="font-black text-amber-900">
                Student Plan Limit Reached ({currentTotal} / {effectiveLimit} Students)
              </p>
              <p className="text-amber-700 font-medium">
                No new students can be enrolled until Super Admin extends your student quota.
              </p>
            </div>
          </div>
          <PillButton variant="green" size="sm" icon={<Send className="w-3.5 h-3.5" />} onClick={() => setShowRequestModal(true)}>
            Request Seat Extension
          </PillButton>
        </div>
      )}

      {/* View 1: Class Grid First */}
      {showingClassPicker ? (
        <div className="space-y-6">
          {isAdmin && pendingEnrollmentStudents.length > 0 && (
            <ElevatedCard
              title={`Pending Student Enrollment Details (${pendingEnrollmentStudents.length})`}
              subtitle="Approved self-registered students awaiting Class, Section, Roll Number, Guardian, Address & Hostel/Transport setup"
              action={
                <PillButton
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedClass('');
                    setViewMode('PENDING');
                    setSearchParams({ filter: 'pending' });
                  }}
                >
                  View Full List
                </PillButton>
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-2">
                {pendingEnrollmentStudents.map((stu) => {
                  const missingFields = [
                    !stu.gradeClass && 'Class',
                    !stu.rollNo && 'Roll No',
                    (!stu.parentName || stu.parentName === 'Not specified') && 'Guardian',
                    !stu.address && 'Address',
                    !stu.studentType && 'Day Scholar / Hostel',
                  ].filter(Boolean) as string[];
                  return (
                    <div
                      key={stu._id || stu.studentId}
                      className="p-4 rounded-2xl border border-amber-200 bg-amber-50/50 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-black text-slate-900">{stu.name}</h3>
                            <p className="text-xs font-mono font-bold text-emerald-700">{stu.studentId}</p>
                          </div>
                          <Badge variant="amber" size="sm">Needs Setup</Badge>
                        </div>
                        <p className="text-xs text-slate-600 truncate">{stu.email} {stu.phone ? `• ${stu.phone}` : ''}</p>
                        <p className="text-[11px] font-semibold text-amber-800">
                          Missing: {missingFields.join(', ')}
                        </p>
                      </div>
                      <PillButton
                        variant="green"
                        size="sm"
                        icon={<Edit3 className="w-3.5 h-3.5" />}
                        onClick={() => navigate(`/students/${stu.studentId}?edit=true`)}
                      >
                        Complete Details
                      </PillButton>
                    </div>
                  );
                })}
              </div>
            </ElevatedCard>
          )}

          <ElevatedCard
            title="Classes — Select a Class to Manage Students"
          subtitle="Click a class card to view its tabular list with Roll Number, Name, Section & row Edit"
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
            <div className="py-12 text-center text-xs font-bold text-slate-500 space-y-2">
              <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
              <p>Loading classes &amp; students...</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-2">
              {classCards
                .filter(
                  (c) =>
                    !classSearch.trim() ||
                    c.grade.toLowerCase().includes(classSearch.trim().toLowerCase())
                )
                .map((cls) => (
                  <button
                    key={cls.grade}
                    type="button"
                    onClick={() => handleOpenClass(cls.grade)}
                    className="text-left p-5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/70 hover:border-emerald-400 transition-all cursor-pointer group space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-black">
                          <GraduationCap className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-base font-black text-slate-900 group-hover:text-emerald-800">
                            {cls.grade}
                          </h3>
                          <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                            <Users className="w-3 h-3" /> {cls.studentCount}{' '}
                            {cls.studentCount === 1 ? 'Student' : 'Students'}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all" />
                    </div>

                    <div className="flex items-center justify-between text-[11px] pt-2 border-t border-slate-200/70">
                      <span className="font-semibold text-slate-500">
                        {cls.sections.length > 0
                          ? `Sections: ${cls.sections.join(', ')}`
                          : 'No sections assigned yet'}
                      </span>
                      <span className="font-bold text-emerald-700">Open Table →</span>
                    </div>
                  </button>
                ))}
            </div>
          )}
        </ElevatedCard>
        </div>
      ) : (
        <>
          {/* Filter and Search Bar */}
          <ElevatedCard hoverable={false} className="p-4">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="relative w-full md:w-80">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by Roll No, Name, or Section..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-slate-50"
                />
              </div>

              {viewMode === 'CLASSES' && classSections.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-bold text-slate-500 mr-1">Section:</span>
                  <button
                    type="button"
                    onClick={() => setSelectedSection('ALL')}
                    className={`px-3 py-1 rounded-full font-bold cursor-pointer transition-colors ${
                      selectedSection === 'ALL'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    All
                  </button>
                  {classSections.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSelectedSection(sec)}
                      className={`px-3 py-1 rounded-full font-bold cursor-pointer transition-colors ${
                        selectedSection === sec
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      Sec {sec}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </ElevatedCard>

          {/* Student Roster Tabular Form */}
          <ElevatedCard hoverable={false}>
            {loading ? (
              <div className="py-12 text-center text-xs font-bold text-slate-500 space-y-2">
                <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
                <p>Loading student records...</p>
              </div>
            ) : displayedStudents.length === 0 ? (
              <div className="py-12 text-center text-xs font-bold text-slate-500 space-y-3">
                <p>
                  {selectedClass
                    ? `No students enrolled in ${selectedClass}${selectedSection !== 'ALL' ? ` (Section ${selectedSection})` : ''} yet.`
                    : 'No student records found matching filter.'}
                </p>
                {isAdmin && (
                  <PillButton
                    variant="green"
                    size="sm"
                    icon={<Plus className="w-4 h-4" />}
                    onClick={() => navigate(registerRoute)}
                  >
                    {selectedClass ? `Register Student in ${selectedClass}` : 'Register Student'}
                  </PillButton>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase font-bold bg-slate-50/70 text-xs">
                      <th className="py-3.5 px-4 w-12 text-center">#</th>
                      <th className="py-3.5 px-4">Roll Number</th>
                      <th className="py-3.5 px-4">Name</th>
                      <th className="py-3.5 px-4">Section</th>
                      {(viewMode === 'ALL' || viewMode === 'PENDING') && <th className="py-3.5 px-4">Class</th>}
                      <th className="py-3.5 px-4">Guardian</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {displayedStudents.map((stu, idx) => {
                      const isRowEditing = editingRowId === stu._id;
                      return (
                        <tr
                          key={stu._id || stu.studentId}
                          className={isRowEditing ? 'bg-emerald-50/40' : 'hover:bg-slate-50/80 transition-all'}
                        >
                          <td className="py-3 px-4 text-center font-mono text-slate-400 font-bold">
                            {idx + 1}
                          </td>

                          {/* Roll Number */}
                          <td className="py-3 px-4">
                            {isRowEditing ? (
                              <input
                                type="text"
                                value={rowEditForm.rollNo}
                                onChange={(e) => setRowEditForm({ ...rowEditForm, rollNo: e.target.value })}
                                className="w-28 px-2.5 py-1.5 rounded-lg border border-emerald-400 bg-white font-mono font-bold text-slate-900 focus:outline-none"
                              />
                            ) : (
                              <span className="font-mono font-black text-slate-900">
                                {stu.rollNo || stu.studentId}
                              </span>
                            )}
                          </td>

                          {/* Name */}
                          <td className="py-3 px-4">
                            {isRowEditing ? (
                              <input
                                type="text"
                                value={rowEditForm.name}
                                onChange={(e) => setRowEditForm({ ...rowEditForm, name: e.target.value })}
                                className="w-full min-w-[160px] px-2.5 py-1.5 rounded-lg border border-emerald-400 bg-white font-bold text-slate-900 focus:outline-none"
                              />
                            ) : (
                              <div>
                                <p className="font-bold text-slate-900">{stu.name}</p>
                                <p className="text-[10px] font-semibold text-slate-400">{stu.studentId}</p>
                              </div>
                            )}
                          </td>

                          {/* Section */}
                          <td className="py-3 px-4">
                            {isRowEditing ? (
                              <input
                                type="text"
                                value={rowEditForm.section}
                                placeholder="e.g. A"
                                onChange={(e) => setRowEditForm({ ...rowEditForm, section: e.target.value })}
                                className="w-20 px-2.5 py-1.5 rounded-lg border border-emerald-400 bg-white font-bold text-center uppercase text-slate-900 focus:outline-none"
                              />
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-800 font-bold">
                                {stu.section ? `Section ${stu.section}` : '—'}
                              </span>
                            )}
                          </td>

                          {(viewMode === 'ALL' || viewMode === 'PENDING') && (
                            <td className="py-3.5 px-4 font-semibold text-slate-700">
                              {stu.gradeClass || <span className="text-amber-600 font-bold">Not assigned</span>}
                            </td>
                          )}

                          <td className="py-3 px-4 text-slate-600">{stu.parentName || '—'}</td>

                          {/* Status */}
                          <td className="py-3 px-4">
                            {isRowEditing ? (
                              <select
                                value={rowEditForm.status}
                                onChange={(e) => setRowEditForm({ ...rowEditForm, status: e.target.value })}
                                className="px-2 py-1.5 rounded-lg border border-emerald-400 bg-white font-bold text-slate-800"
                              >
                                <option value="Active">Active</option>
                                <option value="Inactive">Inactive</option>
                              </select>
                            ) : (
                              <Badge variant={stu.status === 'Active' ? 'green' : 'amber'}>
                                {stu.status}
                              </Badge>
                            )}
                          </td>

                          {/* Actions with Edit Icon in Every Row */}
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {isRowEditing ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={savingRow}
                                    onClick={() => void handleSaveRowEdit(stu)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                                    title="Save changes"
                                  >
                                    {savingRow ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingRowId(null)}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 font-bold cursor-pointer"
                                    title="Cancel edit"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => navigate(`/students/${stu.studentId}`)}
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-[#078653] hover:bg-[#ECFDF5] transition-all cursor-pointer"
                                    title="View Full Profile"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  {isAdmin && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => navigate(`/students/${stu.studentId}?edit=true`)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#078653] hover:bg-[#D1FAE5] font-bold text-xs transition-all cursor-pointer"
                                        title="Complete / Edit Full Enrollment Details (Class, Guardian, Address, Transport/Hostel)"
                                      >
                                        Complete Details
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleStartRowEdit(stu)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 text-slate-700 hover:text-emerald-700 font-bold text-xs transition-all cursor-pointer"
                                        title="Quick Edit Roll No, Name & Section"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" /> Edit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDelete(stu._id)}
                                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                                        title="Delete Record"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </>
                                  )}
                                </>
                              )}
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

      {/* Request Seat Extension Modal */}
      {showRequestModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h2 className="text-base font-black text-slate-900">Request Student Seat Extension</h2>
                <p className="text-[11px] text-slate-500">
                  Sends an official request directly to Platform Super Admin
                </p>
              </div>
              <button type="button" onClick={() => setShowRequestModal(false)} className="p-1.5 rounded-full hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRequestSeatExtension} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Additional Student Seats Needed</label>
                <input
                  type="number"
                  min={10}
                  max={5000}
                  required
                  value={requestedSeats}
                  onChange={(e) => setRequestedSeats(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Message / Reason for Super Admin</label>
                <textarea
                  rows={3}
                  value={requestNote}
                  onChange={(e) => setRequestNote(e.target.value)}
                  placeholder="Optional details about upcoming admissions..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowRequestModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={sendingRequest}>
                  {sendingRequest ? 'Sending...' : 'Send Extension Request'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
