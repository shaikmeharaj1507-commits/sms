import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { ArrowLeft, CheckCircle2, User, Mail, Phone, BookOpen, MapPin, Bus, Home, Save, AlertCircle, Lock, ShieldCheck } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getAllowedGradesForRange, getGradeRangeMeta } from '../../utils/gradeConfig';
import { fetchAvailableTransportOptions, type TransportOption } from '../../utils/transportOptions';

export const StudentRegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const lockedClass = searchParams.get('class') || '';
  const prefilledSection = searchParams.get('section') || '';
  const { institution } = useAuth();
  const gradeRangeMeta = getGradeRangeMeta(institution?.gradeRange);
  const allowedGrades = getAllowedGradesForRange(institution?.gradeRange);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [gradeClass, setGradeClass] = useState(lockedClass || allowedGrades[0] || 'Grade 1');
  const [section, setSection] = useState(prefilledSection || 'A');
  const [rollNo, setRollNo] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [parentPassword, setParentPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [studentType, setStudentType] = useState<'Day Scholar' | 'Hostel'>('Day Scholar');
  const [busRoute, setBusRoute] = useState('');
  const [busNumber, setBusNumber] = useState('');
  const [hostelBlock, setHostelBlock] = useState('');
  const [hostelRoom, setHostelRoom] = useState('');
  const [transportOptions, setTransportOptions] = useState<TransportOption[]>([]);
  const [transportBusCount, setTransportBusCount] = useState<number>(0);
  const [hostelBlocks, setHostelBlocks] = useState<string[]>([]);
  const [classGrades, setClassGrades] = useState<string[]>(allowedGrades);
  const [quotaReached, setQuotaReached] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setClassGrades(allowedGrades);
    if (lockedClass) {
      setGradeClass(lockedClass);
      return;
    }
    if (allowedGrades.length > 0 && (!gradeClass || !allowedGrades.includes(gradeClass))) {
      setGradeClass(allowedGrades[0]);
    }
  }, [institution?.gradeRange, lockedClass]);

  useEffect(() => {
    Promise.allSettled([
      fetchAvailableTransportOptions(),
      API.get('/hostel/rooms'),
      API.get('/academics/classes'),
      API.get('/students'),
    ]).then(([tRes, hRes, cRes, sRes]) => {
      if (tRes.status === 'fulfilled') {
        setTransportOptions(tRes.value.options);
        setTransportBusCount(tRes.value.busCount);
      }
      if (hRes.status === 'fulfilled') {
        const rooms = hRes.value.data?.rooms || [];
        setHostelBlocks(Array.from(new Set(rooms.map((rm: any) => rm.blockName).filter(Boolean))));
      }
      if (cRes.status === 'fulfilled') {
        const apiAllowed = cRes.value.data?.allowedGrades;
        if (Array.isArray(apiAllowed) && apiAllowed.length > 0) {
          setClassGrades(apiAllowed);
          if (!lockedClass) {
            setGradeClass((prev) => (prev && apiAllowed.includes(prev) ? prev : apiAllowed[0]));
          }
        }
      }
      if (sRes.status === 'fulfilled' && sRes.value.data?.quota) {
        const q = sRes.value.data.quota;
        if (q.currentStudents >= q.studentLimit) {
          setQuotaReached(true);
          setError(`Student plan limit reached (${q.currentStudents}/${q.studentLimit} under ${q.planName}). Request a seat extension from Super Admin.`);
        }
      }
    });
  }, []);

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    if (studentPassword && studentPassword.trim().length < 6) {
      setError('Student portal password must be at least 6 characters.');
      setSubmitting(false);
      return;
    }
    if (parentEmail.trim() && (!parentPassword || parentPassword.trim().length < 6)) {
      setError('Please enter a Parent portal password (minimum 6 characters) for the linked Parent account.');
      setSubmitting(false);
      return;
    }

    try {
      await API.post('/students', {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        studentPassword: studentPassword.trim(),
        gradeClass: (lockedClass || gradeClass).trim(),
        section: section.replace(/^Section\s+/i, '').trim() || 'A',
        rollNo: rollNo.trim(),
        parentName: parentName.trim(),
        parentEmail: parentEmail.trim().toLowerCase(),
        parentPassword: parentPassword.trim(),
        phone: phone.trim(),
        address: address.trim(),
        studentType,
        busRoute: studentType === 'Day Scholar' ? busRoute : '',
        busNumber: studentType === 'Day Scholar' ? busNumber : '',
        hostelBlock: studentType === 'Hostel' ? hostelBlock : '',
        hostelRoom: studentType === 'Hostel' ? hostelRoom.trim() : '',
      });
      setSuccess(true);
      setTimeout(() => {
        navigate(lockedClass ? `/students?class=${encodeURIComponent(lockedClass)}` : '/students');
      }, 1200);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to create student record.');
    } finally {
      setSubmitting(false);
    }
  };

  const returnPath = lockedClass ? `/students?class=${encodeURIComponent(lockedClass)}` : '/students';

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate(returnPath)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 mb-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> {lockedClass ? `Back to ${lockedClass} Roster` : 'Back to Student Directory'}
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Register New Student</h1>
            {lockedClass && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <Lock className="w-3 h-3" /> {lockedClass}
              </span>
            )}
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-0.5">
            {lockedClass
              ? `Enrolling student directly into ${lockedClass}`
              : 'Enter personal details, academic class cohort, residential category, and guardian contact'}
          </p>
        </div>
      </div>

      <ElevatedCard hoverable={false}>
        {success && (
          <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            Student successfully enrolled! Redirecting to directory...
          </div>
        )}

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleFinish} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Full Student Name</label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  required
                  placeholder="Enter student full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Student Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  required
                  placeholder="student@institution.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-bold text-slate-700">Class / Grade ({gradeRangeMeta.shortLabel})</label>
                {lockedClass && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                    <Lock className="w-3 h-3" /> Selected Class Only
                  </span>
                )}
              </div>
              <div className="relative">
                <BookOpen className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                {lockedClass ? (
                  <input
                    type="text"
                    readOnly
                    value={lockedClass}
                    className="w-full pl-10 pr-4 py-2.5 text-xs font-black rounded-xl border border-emerald-300 bg-emerald-50/60 text-emerald-900 cursor-not-allowed focus:outline-none"
                  />
                ) : (
                  <select
                    required
                    value={gradeClass}
                    onChange={(e) => setGradeClass(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 text-xs font-bold rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
                  >
                    {classGrades.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                )}
              </div>
              {quotaReached && (
                <button
                  type="button"
                  onClick={() => navigate('/communication/platform-notices')}
                  className="mt-1.5 text-[11px] font-bold text-rose-700 hover:underline cursor-pointer"
                >
                  Request Student Limit Extension from Super Admin →
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Section</label>
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
                >
                  <option value="A">Section A</option>
                  <option value="B">Section B</option>
                  <option value="C">Section C</option>
                  <option value="D">Section D</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Roll Number</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 1045"
                  value={rollNo}
                  onChange={(e) => setRollNo(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Parent / Guardian Name</label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  required
                  placeholder="Enter parent or guardian name"
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Emergency Phone Number</label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Residential Address</label>
              <div className="relative">
                <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Enter street address and locality"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
                />
              </div>
            </div>
          </div>

          <div className="p-4 bg-emerald-50/70 rounded-2xl border border-emerald-200/80 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <div>
                <p className="text-xs font-black text-emerald-950">Student & Parent Portal Login Credentials</p>
                <p className="text-[11px] text-emerald-800">
                  Only the specified student and parent email/password credentials will be authorized to access their respective portals.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Student Portal Password *</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    placeholder="Min 6 characters"
                    value={studentPassword}
                    onChange={(e) => setStudentPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Parent Login Email</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    placeholder="parent@email.com"
                    value={parentEmail}
                    onChange={(e) => setParentEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Parent Portal Password {parentEmail.trim() ? '*' : '(Optional)'}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    autoComplete="new-password"
                    required={Boolean(parentEmail.trim())}
                    minLength={6}
                    placeholder="Min 6 characters"
                    value={parentPassword}
                    onChange={(e) => setParentPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
            <label className="block text-xs font-bold text-slate-800">
              Residential Category (Day Scholar vs Hostel Resident)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setStudentType('Day Scholar')}
                className={`p-3 rounded-xl border text-left text-xs font-bold transition-all flex items-center gap-2.5 cursor-pointer ${
                  studentType === 'Day Scholar'
                    ? 'bg-amber-50 border-amber-300 text-amber-900 ring-2 ring-amber-400'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Bus className="w-4 h-4 text-amber-600 shrink-0" />
                <div>
                  <span className="block">Day Scholar</span>
                  <span className="text-[10px] font-medium text-slate-500">Enables Campus Transport module</span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setStudentType('Hostel')}
                className={`p-3 rounded-xl border text-left text-xs font-bold transition-all flex items-center gap-2.5 cursor-pointer ${
                  studentType === 'Hostel'
                    ? 'bg-purple-50 border-purple-300 text-purple-900 ring-2 ring-purple-400'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Home className="w-4 h-4 text-purple-600 shrink-0" />
                <div>
                  <span className="block">Hostel Resident</span>
                  <span className="text-[10px] font-medium text-slate-500">Enables Hostel Residency module</span>
                </div>
              </button>
            </div>

            {studentType === 'Day Scholar' ? (
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-[11px] font-bold text-slate-600">Allocated Bus Route</label>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {transportBusCount} {transportBusCount === 1 ? 'Bus' : 'Buses'} Added in Transport
                  </span>
                </div>
                <select
                  value={busRoute}
                  onChange={(e) => {
                    const selected = e.target.value;
                    const matched = transportOptions.find((opt) => opt.value === selected);
                    setBusRoute(selected);
                    setBusNumber(matched?.busNumber || '');
                  }}
                  className="w-full px-3.5 py-2.5 text-xs font-medium rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="">
                    {transportOptions.length > 0
                      ? `-- Select Bus (${transportBusCount} ${transportBusCount === 1 ? 'Bus' : 'Buses'} Available) --`
                      : '-- No Buses Added in Transportation Yet --'}
                  </option>
                  {transportOptions.map((opt) => (
                    <option key={opt.key} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {busNumber && (
                  <p className="text-[11px] font-semibold text-emerald-700 mt-1">
                    Assigned Vehicle: {busNumber}
                  </p>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Hostel Block</label>
                  <select
                    value={hostelBlock}
                    onChange={(e) => setHostelBlock(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs font-medium rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="">-- Select Hostel Block (Optional) --</option>
                    {hostelBlocks.map((blk) => (
                      <option key={blk} value={blk}>
                        {blk}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Room Number</label>
                  <input
                    type="text"
                    placeholder="e.g. Room 101"
                    value={hostelRoom}
                    onChange={(e) => setHostelRoom(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs font-medium rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <PillButton type="button" variant="outline" size="md" onClick={() => navigate('/students')}>
              Cancel
            </PillButton>
            <PillButton type="submit" variant="green" size="md" disabled={submitting} icon={<Save className="w-4 h-4" />}>
              {submitting ? 'Enrolling Student...' : 'Save & Register Student'}
            </PillButton>
          </div>
        </form>
      </ElevatedCard>
    </div>
  );
};
