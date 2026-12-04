import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../types';
import { Mail, Lock, User, Phone, ShieldCheck, UserPlus, ArrowRight, Building2, CheckCircle2 } from 'lucide-react';
import { PillButton } from '../../components/ui/PillButton';
import API from '../../services/api';

interface PublicSchoolOption {
  _id: string;
  name: string;
  code: string;
  type?: string;
  logo?: string;
}

export const RegisterPage: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>('STUDENT');
  const [institutionCode, setInstitutionCode] = useState('');
  const [verifiedSchool, setVerifiedSchool] = useState<PublicSchoolOption | null>(null);
  const [publicSchools, setPublicSchools] = useState<PublicSchoolOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { registerUser } = useAuth();
  const navigate = useNavigate();

  const roleOptions: { role: UserRole; label: string }[] = [
    { role: 'STUDENT', label: 'Student' },
    { role: 'PARENT', label: 'Parent / Guardian' },
    { role: 'TEACHER', label: 'Teacher / Faculty' },
    { role: 'PRINCIPAL', label: 'Principal' },
    { role: 'ACCOUNTANT', label: 'Accountant' },
    { role: 'LIBRARIAN', label: 'Librarian' },
    { role: 'WARDEN', label: 'Hostel Warden' },
  ];

  useEffect(() => {
    API.get('/institutions/public')
      .then((res) => {
        const list: PublicSchoolOption[] = res.data?.institutions || [];
        setPublicSchools(list);
        if (list.length === 1) {
          setInstitutionCode(list[0].code);
          setVerifiedSchool(list[0]);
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

    if (!institutionCode.trim()) {
      setError('Please select or enter your School / Institution Code.');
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
      await registerUser({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        phone: phone.trim(),
        institutionCode: institutionCode.trim().toUpperCase(),
      });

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

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F7FAF8] via-[#EFF6FF] to-[#DCFCE7] flex items-center justify-center p-4 relative overflow-hidden py-12">
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-emerald-300/30 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-blue-300/30 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-lg relative z-10">
        <div className="text-center mb-6">
          <img
            src={verifiedSchool?.logo || '/logo.png'}
            alt={verifiedSchool?.name || 'Edu Sync AI Logo'}
            className="w-16 h-16 rounded-3xl object-contain bg-white shadow-xl shadow-emerald-600/20 mx-auto mb-3 border border-white p-1"
          />
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            {verifiedSchool ? `Join ${verifiedSchool.name}` : 'Create Edu Sync AI Account'}
          </h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Multi-Institution Student & Faculty Registration
          </p>
        </div>

        <div className="card-3d p-8 bg-white/90 backdrop-blur-xl">
          <div className="flex items-center justify-between mb-6 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-800">Account Registration</h2>
              <p className="text-xs text-slate-500">Enter your School Code and personal details</p>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-blue-100 text-blue-800">
              <UserPlus className="w-3 h-3 text-blue-600" /> New Account
            </span>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Account Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full px-4 py-2.5 text-xs font-semibold rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white cursor-pointer"
                >
                  {roleOptions.map((opt) => (
                    <option key={opt.role} value={opt.role}>{opt.label}</option>
                  ))}
                </select>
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

          <div className="mt-6 text-center text-xs text-slate-600 border-t border-slate-100 pt-4">
            <span>Already have an account? </span>
            <Link to="/login" className="font-bold text-blue-600 hover:text-blue-700">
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
