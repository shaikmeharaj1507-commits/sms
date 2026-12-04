import React, { useState, useEffect, useCallback } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  GraduationCap,
  BookOpen,
  Layers,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Building2,
  Clock,
  ArrowRight,
  Database,
  Trash2,
  UserCheck,
  PlusCircle,
  ShieldCheck,
  Info,
  Users
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

interface AllocatedFaculty {
  id?: string;
  name: string;
  email: string;
  teacherId: string;
  department: string;
  className: string;
  section: string;
  subject: string;
  academicYear?: string;
  roomNumber?: string;
  allocatedAt?: string;
}

interface AllocationRecord {
  _id: string;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  department: string;
  className: string;
  section: string;
  subject: string;
  academicYear: string;
  roomNumber: string;
  semester: string;
  periodsPerWeek: number;
  notes?: string;
  allocatedAt: string;
}

export const TeacherAllocationPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isPrincipalOrAdmin = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(user?.role || '');

  const [classStructure, setClassStructure] = useState<{ [key: string]: string[] }>({});
  const [subjectOptions, setSubjectOptions] = useState<string[]>([]);
  const [teachersList, setTeachersList] = useState<any[]>([]);
  const [selectedTeacherEmail, setSelectedTeacherEmail] = useState<string>('');
  const [academicYearOptions, setAcademicYearOptions] = useState<string[]>(() => {
    const y = new Date().getFullYear();
    return [`${y}-${y + 1}`, `${y + 1}-${y + 2}`];
  });
  const [examTermOptions] = useState<string[]>(['Term 1 Exams', 'Half Yearly Exams', 'Term 2 Exams', 'Annual Exams']);

  // Form states
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [customClass, setCustomClass] = useState<string>('');
  const [isCustomClass, setIsCustomClass] = useState<boolean>(false);

  const [selectedSection, setSelectedSection] = useState<string>('');
  const [customSection, setCustomSection] = useState<string>('');
  const [isCustomSection, setIsCustomSection] = useState<boolean>(false);

  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [customSubject, setCustomSubject] = useState<string>('');
  const [isCustomSubject, setIsCustomSubject] = useState<boolean>(false);

  const [academicYear, setAcademicYear] = useState<string>(() => {
    const y = new Date().getFullYear();
    return `${y}-${y + 1}`;
  });
  const [semester, setSemester] = useState<string>('Term 1 Exams');
  const [roomNumber, setRoomNumber] = useState<string>('');
  const [periodsPerWeek, setPeriodsPerWeek] = useState<number>(5);
  const [notes, setNotes] = useState<string>('');

  // Allocation & Conflict states
  const [checkingConflict, setCheckingConflict] = useState<boolean>(false);
  const [conflictFaculty, setConflictFaculty] = useState<AllocatedFaculty | null>(null);
  const [isAllocatedToMe, setIsAllocatedToMe] = useState<boolean>(false);

  // Allocations list
  const [myAllocations, setMyAllocations] = useState<AllocationRecord[]>([]);
  const [allAllocations, setAllAllocations] = useState<AllocationRecord[]>([]);
  const [loadingAllocations, setLoadingAllocations] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const currentClassVal = isCustomClass ? customClass.trim() : selectedClass;
  const currentSectionVal = isCustomSection ? customSection.trim() : selectedSection;
  const currentSubjectVal = isCustomSubject ? customSubject.trim() : selectedSubject;

  const targetFacultyObj = isPrincipalOrAdmin
    ? teachersList.find((t) => String(t.email || '').toLowerCase() === selectedTeacherEmail.toLowerCase())
    : null;
  const targetTeacherEmail = isPrincipalOrAdmin
    ? (targetFacultyObj?.email || selectedTeacherEmail || '')
    : (user?.email || '');
  const targetTeacherName = isPrincipalOrAdmin
    ? (targetFacultyObj?.name || '')
    : (user?.name || '');

  // Available sections for chosen class
  const availableSections = classStructure[selectedClass] || ['Section A', 'Section B', 'Section C'];

  useEffect(() => {
    Promise.allSettled([
      API.get('/allocations/meta'),
      API.get('/teachers'),
    ]).then(([metaRes, tchRes]) => {
      if (metaRes.status === 'fulfilled') {
        const meta = metaRes.value.data?.metadata;
        if (meta) {
          const map: { [key: string]: string[] } = {};
          (meta.classes || []).forEach((c: any) => {
            if (c.className && !/grade\s*-?\s*11|class\s*-?\s*11|^11$/i.test(c.className)) {
              map[c.className] = c.sections || ['Section A', 'Section B', 'Section C'];
            }
          });
          setClassStructure(map);
          const classNames = Object.keys(map);
          if (classNames.length > 0) {
            setSelectedClass(classNames[0]);
            setSelectedSection(map[classNames[0]][0] || 'Section A');
          } else {
            setIsCustomClass(true);
            setIsCustomSection(true);
          }
          const subs = meta.standardSubjects || [];
          setSubjectOptions(subs);
          if (subs.length > 0) {
            setSelectedSubject(subs[0]);
          } else {
            setIsCustomSubject(true);
          }
          if (Array.isArray(meta.academicYears) && meta.academicYears.length > 0) {
            setAcademicYearOptions(meta.academicYears);
            setAcademicYear(meta.academicYears[0]);
          }
        }
      }
      if (tchRes.status === 'fulfilled') {
        const list = tchRes.value.data?.teachers || [];
        setTeachersList(list);
        if (list.length > 0) {
          setSelectedTeacherEmail((prev) => prev || list[0].email || '');
        }
      }
    });
  }, []);

  // Check conflict whenever class, section, or subject changes
  const checkConflict = useCallback(async (cls: string, sec: string, subj: string, yr: string) => {
    if (!cls || !sec || !subj) {
      setConflictFaculty(null);
      setIsAllocatedToMe(false);
      return;
    }

    setCheckingConflict(true);
    try {
      const res = await API.get('/allocations/check', {
        params: {
          className: cls,
          section: sec,
          subject: subj,
          academicYear: yr,
        },
      });

      if (res.data.isAllocated && res.data.allocatedFaculty) {
        const allocated = res.data.allocatedFaculty;
        setConflictFaculty(allocated);

        // Check if allocated to the target teacher
        const isMe = targetTeacherEmail && allocated.email?.toLowerCase() === targetTeacherEmail.toLowerCase();
        setIsAllocatedToMe(Boolean(isMe));
      } else {
        setConflictFaculty(null);
        setIsAllocatedToMe(false);
      }
    } catch (err) {
      console.error('Error checking allocation conflict:', err);
    } finally {
      setCheckingConflict(false);
    }
  }, [targetTeacherEmail]);

  // Trigger conflict check when selections change
  useEffect(() => {
    const timer = setTimeout(() => {
      if (currentClassVal && currentSectionVal && currentSubjectVal) {
        checkConflict(currentClassVal, currentSectionVal, currentSubjectVal, academicYear);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [currentClassVal, currentSectionVal, currentSubjectVal, academicYear, checkConflict]);

  // Load existing allocations
  const fetchAllocations = useCallback(async () => {
    setLoadingAllocations(true);
    try {
      const res = await API.get('/allocations');
      const all: AllocationRecord[] = res.data.allocations || [];
      setAllAllocations(all);

      if (user?.email) {
        const mine = all.filter(a => a.teacherEmail.toLowerCase() === user.email.toLowerCase());
        setMyAllocations(mine);
      } else {
        setMyAllocations(all);
      }
    } catch (err) {
      console.error('Error fetching allocations:', err);
    } finally {
      setLoadingAllocations(false);
    }
  }, [user?.email]);

  useEffect(() => {
    fetchAllocations();
  }, [fetchAllocations]);

  useRealtimeSync(['allocation_updated', 'academics_updated'], () => {
    fetchAllocations();
  });

  // When class changes, reset section to first valid section if not custom
  const handleClassChange = (newClass: string) => {
    setSelectedClass(newClass);
    if (!isCustomSection) {
      const sections = classStructure[newClass] || ['Section A'];
      setSelectedSection(sections[0]);
    }
  };

  // Submit allocation
  const handleAllocate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentClassVal || !currentSectionVal || !currentSubjectVal) {
      setStatusMessage({ type: 'error', text: 'Please fill in Class, Section, and Subject before allocating.' });
      return;
    }

    if (conflictFaculty && !isAllocatedToMe) {
      setStatusMessage({
        type: 'error',
        text: `Conflict: ${currentClassVal} (${currentSectionVal}) for ${currentSubjectVal} is already allocated to Faculty: ${conflictFaculty.name} (${conflictFaculty.email}). Please choose another section or subject.`,
      });
      return;
    }

    if (isPrincipalOrAdmin && !targetTeacherEmail) {
      setStatusMessage({ type: 'error', text: 'Please select a faculty member to allocate.' });
      return;
    }

    if (isAllocatedToMe) {
      setStatusMessage({
        type: 'error',
        text: `${targetTeacherName || 'This faculty member'} is already allocated to ${currentClassVal} (${currentSectionVal}) for ${currentSubjectVal}.`,
      });
      return;
    }

    setSubmitting(true);
    setStatusMessage(null);

    try {
      const res = await API.post('/allocations', {
        className: currentClassVal,
        section: currentSectionVal,
        subject: currentSubjectVal,
        academicYear,
        roomNumber,
        semester,
        periodsPerWeek,
        notes,
        teacherEmail: targetTeacherEmail,
        teacherName: targetTeacherName,
        teacherId: targetFacultyObj?.teacherId || user?._id,
        department: targetFacultyObj?.department,
      });

      setStatusMessage({
        type: 'success',
        text: res.data.message || `Successfully allocated ${currentClassVal} (${currentSectionVal}) - ${currentSubjectVal}!`,
      });

      // Refresh list & re-check
      await fetchAllocations();
      await checkConflict(currentClassVal, currentSectionVal, currentSubjectVal, academicYear);
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to allocate. Please try again.';
      setStatusMessage({ type: 'error', text: msg });
      if (err.response?.data?.allocatedFaculty) {
        setConflictFaculty(err.response.data.allocatedFaculty);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Release/Delete an allocation
  const handleDeleteAllocation = async (id: string, label: string) => {
    if (!window.confirm(`Are you sure you want to release the allocation for ${label}?`)) return;

    try {
      await API.delete(`/allocations/${id}`);
      setStatusMessage({ type: 'success', text: `Allocation for ${label} released successfully.` });
      await fetchAllocations();
      if (currentClassVal && currentSectionVal && currentSubjectVal) {
        await checkConflict(currentClassVal, currentSectionVal, currentSubjectVal, academicYear);
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to release allocation.',
      });
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Clean Edu Sync AI Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Class & Subject Allocation</h1>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>{isPrincipalOrAdmin ? 'Executive Faculty Assignment' : 'Faculty Setup Desk'}</span>
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            {isPrincipalOrAdmin
              ? 'Assign faculty members to classes, sections, subjects, and exam cycles with live conflict detection.'
              : `Logged in as ${user?.name || 'Faculty Member'} (${user?.email}) — manage your class & subject allocations.`}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {isPrincipalOrAdmin && (
            <PillButton
              variant="outline"
              size="sm"
              icon={<Users className="w-4 h-4" />}
              onClick={() => navigate('/faculty')}
            >
              Faculty Directory
            </PillButton>
          )}
          <PillButton
            variant="green"
            size="sm"
            icon={<ArrowRight className="w-4 h-4" />}
            onClick={() => navigate(user?.role === 'PRINCIPAL' ? '/dashboard/principal' : isPrincipalOrAdmin ? '/dashboard/admin' : '/dashboard/teacher')}
          >
            Back to Dashboard
          </PillButton>
        </div>
      </div>

      {/* Status Notification */}
      {statusMessage && (
        <div
          className={`p-4 rounded-2xl border text-xs font-bold flex items-start gap-3 shadow-xs animate-in fade-in duration-200 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          )}
          <div className="flex-1">
            <p className="font-extrabold">{statusMessage.type === 'success' ? 'Success' : 'Attention Required'}</p>
            <p className="mt-0.5 text-slate-700 font-medium">{statusMessage.text}</p>
          </div>
          <button
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-slate-700 text-sm font-black ml-2"
          >
            ×
          </button>
        </div>
      )}

      {/* Main Grid: Allocation Form (Left) & Real-Time Conflict / Faculty Card (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Form: Allocation Steps */}
        <div className="lg:col-span-7 space-y-6">
          <ElevatedCard hoverable={false} className="p-6 md:p-8 space-y-6">
            <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-emerald-600" />
                  Fill Teaching Allocation Details
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Choose Class, Section, and Subject to link them to your faculty profile
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                <Database className="w-3 h-3 text-emerald-600" /> Active
              </span>
            </div>

            <form onSubmit={handleAllocate} className="space-y-6">
              {isPrincipalOrAdmin && (
                <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 space-y-2">
                  <label className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-emerald-600" /> Select Faculty / Teacher to Allocate *
                  </label>
                  {teachersList.length === 0 ? (
                    <p className="text-xs text-amber-700 font-semibold">
                      No faculty records found yet. Register teachers in Faculty Directory first.
                    </p>
                  ) : (
                    <select
                      value={selectedTeacherEmail}
                      onChange={(e) => setSelectedTeacherEmail(e.target.value)}
                      required
                      className="w-full px-4 py-2.5 text-xs font-bold rounded-2xl border border-slate-300 focus:outline-none focus:border-emerald-500 bg-white"
                    >
                      {teachersList.map((t) => (
                        <option key={t._id || t.email} value={t.email}>
                          {t.name} ({t.email}) {t.department ? `— ${t.department}` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {/* Step 1: Class Selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-emerald-600" /> Step 1: Choose Class
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomClass(!isCustomClass);
                      setCustomClass('');
                    }}
                    className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700"
                  >
                    {isCustomClass ? '← Choose standard grade' : '+ Enter custom class'}
                  </button>
                </div>

                {!isCustomClass && Object.keys(classStructure).length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {Object.keys(classStructure).map((cls) => {
                      const isSelected = selectedClass === cls;
                      return (
                        <button
                          key={cls}
                          type="button"
                          onClick={() => handleClassChange(cls)}
                          className={`py-2.5 px-3 rounded-2xl text-xs font-bold border transition-all text-center flex flex-col items-center justify-center gap-1 ${
                            isSelected
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-600/20 scale-[1.02]'
                              : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          <span>{cls}</span>
                          <span className={`text-[10px] font-medium ${isSelected ? 'text-emerald-100' : 'text-slate-400'}`}>
                            {classStructure[cls].length} Sections
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <input
                    type="text"
                    value={customClass}
                    onChange={(e) => setCustomClass(e.target.value)}
                    placeholder="e.g. Grade 10 or BCA Year 1"
                    required
                    className="w-full px-4 py-2.5 text-xs font-semibold rounded-2xl border border-slate-300 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                  />
                )}
              </div>

              {/* Step 2: Section Information & Selection */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-emerald-600" /> Step 2: Choose Section
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomSection(!isCustomSection);
                      setCustomSection('');
                    }}
                    className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700"
                  >
                    {isCustomSection ? '← Choose standard section' : '+ Enter custom section'}
                  </button>
                </div>

                {/* Section count banner */}
                {!isCustomClass && (
                  <div className="p-3 rounded-2xl bg-blue-50/80 border border-blue-200/80 flex items-center justify-between text-xs">
                    <span className="font-bold text-blue-900 flex items-center gap-2">
                      <Info className="w-4 h-4 text-blue-600" />
                      Class <span className="underline">{selectedClass}</span> has{' '}
                      <span className="font-extrabold text-blue-700">{availableSections.length} sections</span>:
                    </span>
                    <span className="font-bold text-blue-700 text-[11px]">
                      {availableSections.join(', ')}
                    </span>
                  </div>
                )}

                {!isCustomSection ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {availableSections.map((sec) => {
                      const isSelected = selectedSection === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setSelectedSection(sec)}
                          className={`py-2 px-3 rounded-2xl text-xs font-bold border transition-all text-center ${
                            isSelected
                              ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-600/20 scale-[1.02]'
                              : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {sec}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <input
                    type="text"
                    value={customSection}
                    onChange={(e) => setCustomSection(e.target.value)}
                    placeholder="e.g. Section A or Batch 1"
                    required
                    className="w-full px-4 py-2.5 text-xs font-semibold rounded-2xl border border-slate-300 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                  />
                )}
              </div>

              {/* Step 3: Subject Selection / Create Subject */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-emerald-600" /> Step 3: Select or Create Subject
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomSubject(!isCustomSubject);
                      setCustomSubject('');
                    }}
                    className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    {isCustomSubject ? 'Choose standard subject' : 'Create Custom Subject'}
                  </button>
                </div>

                {!isCustomSubject && subjectOptions.length > 0 ? (
                  <div>
                    <select
                      value={selectedSubject}
                      onChange={(e) => setSelectedSubject(e.target.value)}
                      className="w-full px-4 py-2.5 text-xs font-bold rounded-2xl border border-slate-300 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
                    >
                      {subjectOptions.map((subj) => (
                        <option key={subj} value={subj}>
                          {subj}
                        </option>
                      ))}
                    </select>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {subjectOptions.slice(0, 5).map((subj) => (
                        <button
                          key={subj}
                          type="button"
                          onClick={() => setSelectedSubject(subj)}
                          className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-all ${
                            selectedSubject === subj
                              ? 'bg-emerald-100 text-emerald-900 border-emerald-400 font-bold'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {subj}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <input
                      type="text"
                      value={customSubject}
                      onChange={(e) => setCustomSubject(e.target.value)}
                      placeholder="Enter subject name (e.g. Advanced Robotics, Artificial Intelligence)"
                      required
                      className="w-full px-4 py-2.5 text-xs font-semibold rounded-2xl border border-slate-300 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                    />
                    <p className="text-[10px] text-slate-500">Subject will be created and linked to this allocation.</p>
                  </div>
                )}
              </div>

              {/* Step 4: Additional Options */}
              <div className="space-y-4 pt-2 border-t border-slate-100">
                <label className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-emerald-600" /> Step 4: Academic Year & Schedule Details
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Academic Year</label>
                    <select
                      value={academicYear}
                      onChange={(e) => setAcademicYear(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                    >
                      {academicYearOptions.map((yr) => (
                        <option key={yr} value={yr}>{yr}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Exam Term / Cycle</label>
                    <select
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                    >
                      {examTermOptions.map((term) => (
                        <option key={term} value={term}>{term}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Room / Hall</label>
                    <input
                      type="text"
                      value={roomNumber}
                      onChange={(e) => setRoomNumber(e.target.value)}
                      placeholder="e.g. Room 201"
                      className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Weekly Periods / Hours</label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={periodsPerWeek}
                      onChange={(e) => setPeriodsPerWeek(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Special Notes (Optional)</label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. Board Exam Section"
                      className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Allocation Action Button */}
              <div className="pt-4 border-t border-slate-100">
                <PillButton
                  type="submit"
                  variant={conflictFaculty && !isAllocatedToMe ? 'outline' : 'green'}
                  size="lg"
                  disabled={submitting || (Boolean(conflictFaculty) && !isAllocatedToMe) || checkingConflict}
                  className="w-full shadow-lg shadow-emerald-600/20 text-sm font-black"
                  icon={
                    conflictFaculty && !isAllocatedToMe ? (
                      <AlertTriangle className="w-4 h-4 text-rose-500" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )
                  }
                >
                  {submitting
                    ? 'Saving Allocation...'
                    : conflictFaculty && !isAllocatedToMe
                    ? `Cannot Allocate (Assigned to ${conflictFaculty.name})`
                    : isAllocatedToMe
                    ? `Already Allocated to ${targetTeacherName || 'Selected Faculty'}`
                    : `Confirm Allocation for ${targetTeacherName || user?.name || 'Faculty'}`}
                </PillButton>
              </div>
            </form>
          </ElevatedCard>
        </div>

        {/* Right Column: Real-Time Conflict Detector & Allocated Faculty Card */}
        <div className="lg:col-span-5 space-y-6">
          {/* Conflict Detector Live Card */}
          <ElevatedCard hoverable={false} className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-600" /> Real-Time Allocation Status
              </h3>
              {checkingConflict && (
                <span className="text-[11px] font-bold text-emerald-600 animate-pulse flex items-center gap-1">
                  Checking Status...
                </span>
              )}
            </div>

            {/* Current Target Selection Box */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Checking Target Combination</div>
              <div className="flex items-center justify-between font-black text-slate-900 text-sm">
                <span>{currentClassVal || 'Class'} • {currentSectionVal || 'Section'}</span>
                <Badge variant="blue">{currentSubjectVal || 'Subject'}</Badge>
              </div>
              <div className="text-[11px] text-slate-500 flex items-center gap-2 pt-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" /> Year: {academicYear} • {semester}
              </div>
            </div>

            {/* IF CONFLICT: SHOW THE ALLOCATED FACULTY DETAILS! */}
            {conflictFaculty ? (
              <div
                className={`p-5 rounded-2xl border space-y-4 ${
                  isAllocatedToMe
                    ? 'bg-blue-50/80 border-blue-300'
                    : 'bg-rose-50/90 border-rose-300 shadow-md shadow-rose-900/5'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                      isAllocatedToMe
                        ? 'bg-blue-600 text-white'
                        : 'bg-rose-600 text-white'
                    }`}
                  >
                    {isAllocatedToMe ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : (
                      <AlertTriangle className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <h4
                      className={`text-sm font-black ${
                        isAllocatedToMe ? 'text-blue-950' : 'text-rose-950'
                      }`}
                    >
                      {isAllocatedToMe
                        ? 'You are Allocated to this Subject'
                        : 'Already Allocated to Another Faculty!'}
                    </h4>
                    <p
                      className={`text-xs mt-0.5 font-medium ${
                        isAllocatedToMe ? 'text-blue-700' : 'text-rose-700'
                      }`}
                    >
                      {isAllocatedToMe
                        ? `This section and subject are currently assigned to your profile.`
                        : `This class and section already has a designated faculty member teaching this subject.`}
                    </p>
                  </div>
                </div>

                {/* Display Allocated Faculty Information */}
                <div className="bg-white/90 backdrop-blur-sm p-4 rounded-xl border border-slate-200/80 space-y-2 text-xs">
                  <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    Allocated Faculty Details
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-slate-700">
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold">Faculty Name</span>
                      <span className="font-extrabold text-slate-900 text-xs">{conflictFaculty.name}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold">Email Address</span>
                      <span className="font-bold text-slate-800 text-[11px] truncate block">{conflictFaculty.email}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold">Faculty ID</span>
                      <span className="font-bold text-slate-800">{conflictFaculty.teacherId || 'TCH-201'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold">Academic Stream</span>
                      <span className="font-bold text-slate-800">{conflictFaculty.department || 'Academics'}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Allocated Class & Section:</span>
                    <span className="font-bold text-slate-900">{conflictFaculty.className} — {conflictFaculty.section}</span>
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Assigned Subject:</span>
                    <span className="font-extrabold text-emerald-700">{conflictFaculty.subject}</span>
                  </div>
                </div>

                {!isAllocatedToMe && (
                  <div className="text-[11px] text-rose-800 font-semibold bg-rose-100/70 p-2.5 rounded-xl border border-rose-200">
                    ⚠️ To prevent duplicate faculty assignments, please choose a different section or subject.
                  </div>
                )}
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-emerald-50/80 border border-emerald-300 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-emerald-950">Available for Allocation</h4>
                    <p className="text-xs text-emerald-700 mt-0.5">
                      No faculty is currently allocated for <span className="font-bold">{currentClassVal} ({currentSectionVal})</span> in <span className="font-bold">{currentSubjectVal}</span>.
                    </p>
                  </div>
                </div>
                <div className="text-[11px] text-emerald-800 font-medium">
                  Click the <strong>Confirm Allocation</strong> button to claim this class and subject.
                </div>
              </div>
            )}
          </ElevatedCard>

          {/* Quick Stats / Info Card */}
          <ElevatedCard hoverable={false} className="p-5 space-y-3 text-xs bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-2 text-emerald-700 font-bold">
              <Database className="w-4 h-4" /> Live Allocation Sync
            </div>
            <p className="text-slate-600 text-[11px]">
              Confirming an allocation tags the selected faculty member with that class and section in MongoDB, enabling attendance marking, coursework posting, and student leave routing.
            </p>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] font-semibold text-slate-500">
              <span>{isPrincipalOrAdmin ? 'Total Institution Allocations:' : 'My Active Allocations:'}</span>
              <span className="font-black text-emerald-700 text-sm">{isPrincipalOrAdmin ? allAllocations.length : myAllocations.length}</span>
            </div>
          </ElevatedCard>
        </div>
      </div>

      {/* Bottom Section: My Current Active Allocations */}
      <div className="space-y-4 pt-4 border-t border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-emerald-600" />
              Active Allocations for {user?.name || 'Faculty Member'}
            </h2>
            <p className="text-xs text-slate-500">
              Classes and subjects assigned to your profile ({user?.email})
            </p>
          </div>
          <Badge variant="green" size="md">
            {myAllocations.length} Active Classes
          </Badge>
        </div>

        {loadingAllocations ? (
          <div className="p-8 text-center text-xs font-bold text-slate-500">
            Fetching allocations...
          </div>
        ) : myAllocations.length === 0 ? (
          <ElevatedCard hoverable={false} className="py-12 text-center space-y-2">
            <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
            <h4 className="text-sm font-bold text-slate-800">No Classes Allocated Yet</h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Use the form above to allocate your first class, section, and subject.
            </p>
          </ElevatedCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {myAllocations.map((alloc) => (
              <ElevatedCard key={alloc._id} hoverable className="p-5 space-y-3 relative">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      {alloc.academicYear} • {alloc.semester}
                    </span>
                    <h3 className="text-base font-black text-slate-900">
                      {alloc.className} — {alloc.section}
                    </h3>
                  </div>
                  <Badge variant="blue">{alloc.subject}</Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-slate-400" />
                    <span>{alloc.roomNumber}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{alloc.periodsPerWeek} Periods/Wk</span>
                  </div>
                </div>

                {alloc.notes && (
                  <p className="text-[11px] text-slate-500 italic bg-slate-50 p-2 rounded-lg border border-slate-100">
                    "{alloc.notes}"
                  </p>
                )}

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-[10px] font-semibold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Active Allocation
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleDeleteAllocation(alloc._id, `${alloc.className} ${alloc.section} (${alloc.subject})`)
                    }
                    className="text-[11px] font-bold text-rose-600 hover:text-rose-800 flex items-center gap-1 px-2 py-1 rounded-md hover:bg-rose-50 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Release Slot
                  </button>
                </div>
              </ElevatedCard>
            ))}
          </div>
        )}

        {/* Global Overview: All Allocations across the institution */}
        {allAllocations.length > myAllocations.length && (
          <div className="mt-8 pt-6 border-t border-slate-200 space-y-3">
            <h3 className="text-sm font-black text-slate-800 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-slate-500" />
              All Faculty Allocations in Institution ({allAllocations.length} Total)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left text-slate-700 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
                <thead className="text-[10px] uppercase font-black bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Class & Section</th>
                    <th className="py-2.5 px-4">Subject</th>
                    <th className="py-2.5 px-4">Assigned Faculty</th>
                    <th className="py-2.5 px-4">Email</th>
                    <th className="py-2.5 px-4">Room</th>
                    <th className="py-2.5 px-4">Term</th>
                    <th className="py-2.5 px-4">Status</th>
                    {isPrincipalOrAdmin && <th className="py-2.5 px-4 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allAllocations.map((a) => (
                    <tr key={a._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4 font-bold text-slate-900">{a.className} — {a.section}</td>
                      <td className="py-2.5 px-4"><Badge variant="blue" size="sm">{a.subject}</Badge></td>
                      <td className="py-2.5 px-4 font-semibold text-slate-800">{a.teacherName}</td>
                      <td className="py-2.5 px-4 text-slate-500 font-mono text-[11px]">{a.teacherEmail}</td>
                      <td className="py-2.5 px-4 text-slate-600">{a.roomNumber || '-'}</td>
                      <td className="py-2.5 px-4 text-slate-600">{a.semester || 'Term 1 Exams'}</td>
                      <td className="py-2.5 px-4">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Allocated
                        </span>
                      </td>
                      {isPrincipalOrAdmin && (
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteAllocation(a._id, `${a.className} ${a.section} (${a.subject})`)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-rose-800 px-2 py-1 rounded-md hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Release
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
