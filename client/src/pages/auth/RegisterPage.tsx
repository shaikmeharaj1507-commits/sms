import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../types';
import {
  Mail,
  Lock,
  User,
  Phone,
  ShieldCheck,
  UserPlus,
  ArrowRight,
  Building2,
  CheckCircle2,
  KeyRound,
  Package,
  ArrowLeft,
} from 'lucide-react';
import { PillButton } from '../../components/ui/PillButton';
import API from '../../services/api';

interface PublicSchoolOption {
  _id: string;
  name: string;
  code: string;
  type?: string;
  logo?: string;
}

interface PublicPlanOption {
  _id: string;
  name: string;
  code: string;
  monthlyPrice: number;
  yearlyPrice: number;
  currencySymbol: string;
}

export const RegisterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialRoleParam = (searchParams.get('role') || 'STUDENT').toUpperCase() as UserRole;
  const initialPlanParam = (searchParams.get('plan') || '').toUpperCase();
  const initialCycleParam = searchParams.get('cycle')?.toUpperCase() === 'YEARLY' ? 'YEARLY' : 'MONTHLY';

  const validRoleList: UserRole[] = [
    'STUDENT',
    'TEACHER',
    'PRINCIPAL',
    'ACCOUNTANT',
    'LIBRARIAN',
    'WARDEN',
    'TRANSPORT_MANAGER',
    'EXAM_CONTROLLER',
    'RECEPTIONIST',
    'NURSE',
    'SECURITY',
    'INSTITUTION_ADMIN',
    'SUPER_ADMIN',
  ];

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>(
    validRoleList.includes(initialRoleParam) ? initialRoleParam : 'STUDENT'
  );
  const parentBlockedNotice = initialRoleParam === 'PARENT';
  const [institutionCode, setInstitutionCode] = useState('');
  const [newSchoolName, setNewSchoolName] = useState('');
  const [gradeRange, setGradeRange] = useState<'1-10' | '1-5' | '5-10'>('1-10');
  const [planCode, setPlanCode] = useState(initialPlanParam || 'GROWTH');
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'YEARLY'>(initialCycleParam);
  const [setupKey, setSetupKey] = useState('');

  const [verifiedSchool, setVerifiedSchool] = useState<PublicSchoolOption | null>(null);
  const [publicSchools, setPublicSchools] = useState<PublicSchoolOption[]>([]);
  const [publicPlans, setPublicPlans] = useState<PublicPlanOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);

  const { registerUser } = useAuth();
  const navigate = useNavigate();

  const roleOptions: { role: UserRole; label: string }[] = [
    { role: 'STUDENT', label: 'Student' },
    { role: 'TEACHER', label: 'Teacher / Faculty' },
    { role: 'PRINCIPAL', label: 'Principal' },
    { role: 'ACCOUNTANT', label: 'Accountant' },
    { role: 'LIBRARIAN', label: 'Librarian' },
    { role: 'WARDEN', label: 'Hostel Warden' },
    { role: 'TRANSPORT_MANAGER', label: 'Transport & Fleet Manager' },
    { role: 'EXAM_CONTROLLER', label: 'Examination Controller' },
    { role: 'RECEPTIONIST', label: 'Front Desk & Receptionist' },
    { role: 'NURSE', label: 'Campus Nurse / Infirmary' },
    { role: 'SECURITY', label: 'Campus Gate Security' },
    { role: 'INSTITUTION_ADMIN', label: 'Admin (Institution Admin)' },
    { role: 'SUPER_ADMIN', label: 'Super Admin (Platform Owner)' },
  ];

  useEffect(() => {
    API.get('/institutions/public')
      .then((res) => {
        const list: PublicSchoolOption[] = res.data?.institutions || [];
        setPublicSchools(list);
        if (list.length === 1 && role !== 'INSTITUTION_ADMIN' && role !== 'SUPER_ADMIN') {
          setInstitutionCode(list[0].code);
          setVerifiedSchool(list[0]);
        }
      })
      .catch(() => {});

    API.get('/plans/public')
      .then((res) => {
        const list: PublicPlanOption[] = res.data?.plans || [];
        setPublicPlans(list);
        if (list.length > 0 && !initialPlanParam) {
          setPlanCode(list[0].code);
        }
      })
      .catch(() => {});
  }, []);

  const handleCodeChange = async (rawCode: string) => {
    const clean = rawCode.toUpperCase();
    setInstitutionCode(clean);

    const matchedLocal = publicSchools.find((s) => s.code.toUpperCase() === clean.trim());
    if (matchedLocal) {
      setVerifiedSchool(matchedLocal);
      return;
    }

    setVerifiedSchool(null);
    if (clean.trim().length >= 3) {
      try {
        const res = await API.get(`/institutions/verify-code/${encodeURIComponent(clean.trim())}`);
        if (res.data?.institution) {
          setVerifiedSchool(res.data.institution);
        }
      } catch {
        setVerifiedSchool(null);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setPendingNotice(null);

    if (role !== 'SUPER_ADMIN' && !institutionCode.trim()) {
      setError('Please provide your School / Institution Code.');
      setLoading(false);
      return;
    }

    if (role === 'INSTITUTION_ADMIN' && !verifiedSchool && !newSchoolName.trim()) {
      setError('Please enter your new School / Institution Name.');
      setLoading(false);
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      setLoading(false);
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      setLoading(false);
      return;
    }

    try {
      const result = await registerUser({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        phone: phone.trim(),
        institutionCode: role === 'SUPER_ADMIN' ? undefined : institutionCode.trim().toUpperCase(),
        institutionName: role === 'INSTITUTION_ADMIN' ? newSchoolName.trim() : undefined,
        gradeRange: role === 'INSTITUTION_ADMIN' ? gradeRange : undefined,
        planCode: role === 'INSTITUTION_ADMIN' ? planCode : undefined,
        billingCycle: role === 'INSTITUTION_ADMIN' ? billingCycle : undefined,
        setupKey: setupKey.trim() || undefined,
      });

      if (result?.pendingActivation || result?.pendingApproval) {
        setPendingNotice(
          result.message ||
            'Your account request was submitted. You can sign in after your Institution Administrator approves it.'
        );
        return;
      }

      switch (role) {
        case 'SUPER_ADMIN': navigate('/dashboard/super-admin'); break;
        case 'INSTITUTION_ADMIN': navigate('/dashboard/admin'); break;
        case 'PRINCIPAL': navigate('/dashboard/principal'); break;
        case 'TEACHER': navigate('/dashboard/teacher'); break;
        case 'STUDENT': navigate('/dashboard/student'); break;
        case 'PARENT': navigate('/dashboard/parent'); break;
        case 'ACCOUNTANT': navigate('/dashboard/accountant'); break;
        case 'LIBRARIAN': navigate('/dashboard/librarian'); break;
        case 'WARDEN': navigate('/dashboard/hostel'); break;
        case 'TRANSPORT_MANAGER': navigate('/dashboard/transport'); break;
        case 'EXAM_CONTROLLER': navigate('/dashboard/exam-controller'); break;
        case 'RECEPTIONIST': navigate('/dashboard/reception'); break;
        case 'NURSE': navigate('/dashboard/nurse'); break;
        case 'SECURITY': navigate('/dashboard/security'); break;
        default: navigate('/dashboard/admin'); break;
      }
    } catch (err: any) {
      const serverMsg = err.response?.data?.message;
      if (serverMsg) {
        setError(serverMsg);
      } else if (!err.response) {
        setError('Cannot connect to backend server. Please verify the server is running.');
      } else {
        setError('Registration failed. Please check your details and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const isCampusRole = role !== 'SUPER_ADMIN' && role !== 'INSTITUTION_ADMIN';

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8FAFC] via-[#FFFFFF] to-[#D1FAE5]/45 flex items-center justify-center p-4 relative overflow-hidden py-10">
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-[#D1FAE5]/55 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-[#078653]/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-lg relative z-10">
        <div className="mb-3">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-emerald-700">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Showcase &amp; Pricing
          </Link>
          <Link to="/demo-request" className="ml-4 inline-flex items-center gap-1.5 text-xs font-black text-emerald-700 hover:text-emerald-900">
            Request a 30-day institution demo
          </Link>
        </div>

        <div className="text-center mb-5">
          <img
            src={verifiedSchool?.logo || '/logo.png'}
            alt={verifiedSchool?.name || 'Edu Sync AI Logo'}
            className="w-16 h-16 rounded-3xl object-contain bg-white shadow-xl shadow-emerald-600/20 mx-auto mb-3 border border-white p-1"
          />
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            {role === 'SUPER_ADMIN'
              ? 'Platform Super Admin Setup'
              : role === 'INSTITUTION_ADMIN'
              ? 'Onboard Your School & Admin'
              : verifiedSchool
              ? `Join ${verifiedSchool.name}`
              : 'Create Edu Sync AI Account'}
          </h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Multi-Tenant Role Registration • Web &amp; Mobile Unified
          </p>
        </div>

        <div className="card-3d p-8 bg-white/90 backdrop-blur-xl">
          <div className="flex items-center justify-between mb-6 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-800">Account Registration</h2>
              <p className="text-xs text-slate-500">Choose a role and select the institution you are joining</p>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-[#D1FAE5] text-[#078653]">
              <UserPlus className="w-3 h-3 text-[#078653]" /> 9 Roles
            </span>
          </div>

          {isCampusRole && (
            <div className="mb-5 p-3 rounded-xl bg-[#ECFDF5] border border-[#D1FAE5] text-[11px] leading-relaxed text-[#292D32]">
              Request an account here for review by your selected institution, or ask your Institution Administrator to create it directly.
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              {error}
            </div>
          )}

          {pendingNotice ? (
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <h3 className="text-sm font-black text-emerald-900">
                {role === 'INSTITUTION_ADMIN' ? 'School Registration Submitted' : 'Account Request Submitted'}
              </h3>
              <p className="text-xs text-emerald-800 leading-relaxed font-medium">{pendingNotice}</p>
              <div className="pt-2 flex justify-center gap-2">
                <Link
                  to="/login"
                  className="px-5 py-2.5 rounded-full bg-emerald-600 text-white text-xs font-bold shadow-sm"
                >
                  Go to Sign In
                </Link>
                <Link
                  to="/"
                  className="px-5 py-2.5 rounded-full border border-emerald-300 bg-white text-emerald-800 text-xs font-bold"
                >
                  Back to Home
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {parentBlockedNotice && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">
                  Parent Portal accounts cannot self-register. Sign in on the{' '}
                  <Link to="/login" className="font-black underline text-[#078653]">
                    Login Page
                  </Link>{' '}
                  using the exact <strong>Parent Email &amp; Password</strong> added in your child&apos;s Student Details by your Institution Administrator.
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Account Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full px-4 py-2.5 text-xs font-bold rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white cursor-pointer"
                >
                  {roleOptions.map((opt) => (
                    <option key={opt.role} value={opt.role}>{opt.label}</option>
                  ))}
                </select>
              </div>

              {isCampusRole && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-slate-700">School / Institution Code *</label>
                    {verifiedSchool && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" /> {verifiedSchool.name}
                      </span>
                    )}
                  </div>

                  {publicSchools.length > 0 && (
                    <select
                      value={verifiedSchool?.code || ''}
                      onChange={(e) => handleCodeChange(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs font-semibold rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                    >
                      <option value="">Select active institution or enter code below...</option>
                      {publicSchools.map((s) => (
                        <option key={s._id} value={s.code}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="relative">
                    <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      placeholder="Enter School Code (e.g. SCH-A)"
                      value={institutionCode}
                      onChange={(e) => handleCodeChange(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 text-xs font-bold font-mono uppercase rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                    />
                  </div>
                </div>
              )}

              {role === 'INSTITUTION_ADMIN' && (
                <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-black text-emerald-900">
                    <Package className="w-4 h-4 text-emerald-600" />
                    <span>New Institution Onboarding &amp; Package</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required={!verifiedSchool}
                      placeholder="New School Name (e.g. Horizon Public School)"
                      value={newSchoolName}
                      onChange={(e) => setNewSchoolName(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs font-medium rounded-full border border-emerald-200 bg-white focus:outline-none focus:border-emerald-500"
                    />
                    <input
                      type="text"
                      required
                      placeholder="New School Code (e.g. HORIZON-01)"
                      value={institutionCode}
                      onChange={(e) => handleCodeChange(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs font-bold font-mono uppercase rounded-full border border-emerald-200 bg-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-emerald-900">
                      School Class / Grade Scope (Constant Across All Roles)
                    </label>
                    <select
                      value={gradeRange}
                      onChange={(e) => setGradeRange(e.target.value as '1-10' | '1-5' | '5-10')}
                      className="w-full px-3.5 py-2 text-xs font-bold rounded-full border border-emerald-200 bg-white focus:outline-none focus:border-emerald-500"
                    >
                      <option value="1-10">Grades 1st to 10th (Complete School)</option>
                      <option value="1-5">Grades 1st to 5th (Primary School)</option>
                      <option value="5-10">Grades 5th to 10th (Secondary School)</option>
                    </select>
                  </div>

                  {publicPlans.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={planCode}
                        onChange={(e) => setPlanCode(e.target.value)}
                        className="w-full px-3.5 py-2 text-xs font-bold rounded-full border border-emerald-200 bg-white"
                      >
                        {publicPlans.map((p) => (
                          <option key={p._id} value={p.code}>
                            {p.name} ({p.currencySymbol}
                            {billingCycle === 'YEARLY' ? `${p.yearlyPrice}/yr` : `${p.monthlyPrice}/mo`})
                          </option>
                        ))}
                      </select>
                      <select
                        value={billingCycle}
                        onChange={(e) => setBillingCycle(e.target.value as 'MONTHLY' | 'YEARLY')}
                        className="w-full px-3.5 py-2 text-xs font-bold rounded-full border border-emerald-200 bg-white"
                      >
                        <option value="MONTHLY">Monthly Subscription</option>
                        <option value="YEARLY">Yearly Subscription (Discounted)</option>
                      </select>
                    </div>
                  )}

                  <input
                    type="text"
                    placeholder="Admin Setup Key (only needed if joining an existing school)"
                    value={setupKey}
                    onChange={(e) => setSetupKey(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-full border border-emerald-200 bg-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              )}

              {role === 'SUPER_ADMIN' && (
                <div className="p-3.5 rounded-2xl bg-slate-900 text-white space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                    <KeyRound className="w-4 h-4" /> Platform Controller Registration
                  </div>
                  <p className="text-[11px] text-slate-300">
                    First-time setup requires no key. If a Super Admin already exists, enter your Platform Setup Key.
                  </p>
                  <input
                    type="password"
                    placeholder="Platform Setup Key (optional for first Super Admin)"
                    value={setupKey}
                    onChange={(e) => setSetupKey(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-full bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    autoComplete="name"
                    required
                    placeholder="Enter full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="Enter email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="password"
                      autoComplete="new-password"
                      required
                      placeholder="Min 6 chars"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Confirm Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="password"
                      autoComplete="new-password"
                      required
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="tel"
                    autoComplete="tel"
                    placeholder="Enter phone number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <PillButton
                type="submit"
                variant="green"
                size="lg"
                disabled={loading}
                className="w-full mt-4"
                icon={<ArrowRight className="w-4 h-4" />}
              >
                {loading ? 'Creating Account...' : 'Register Account'}
              </PillButton>
            </form>
          )}

          <div className="mt-6 text-center text-xs text-slate-600 border-t border-slate-100 pt-4">
            <span>Already have an account? </span>
            <Link to="/login" className="font-bold text-[#078653] hover:text-[#066d43]">
              Sign In Here
            </Link>
          </div>
        </div>

        <div className="mt-6 text-center text-xs text-slate-500 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Tenant-Isolated Cloud Account Storage</span>
        </div>
      </div>
    </div>
  );
};
