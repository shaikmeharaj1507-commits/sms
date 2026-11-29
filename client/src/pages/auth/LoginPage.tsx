import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Building2, Mail, Lock, ArrowRight, ShieldCheck, KeyRound } from 'lucide-react';
import { PillButton } from '../../components/ui/PillButton';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [portalMode, setPortalMode] = useState<'STANDARD' | 'PARENT'>('STANDARD');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await login(email.trim(), password, portalMode === 'PARENT' ? 'PARENT' : undefined);

      // Check current stored user role after login
      const storedUser = localStorage.getItem('user');
      const userObj = storedUser ? JSON.parse(storedUser) : null;
      const role = userObj?.role || (portalMode === 'PARENT' ? 'PARENT' : 'INSTITUTION_ADMIN');

      switch (role) {
        case 'SUPER_ADMIN': navigate('/dashboard/super-admin'); break;
        case 'INSTITUTION_ADMIN':
        case 'PRINCIPAL': navigate('/dashboard/admin'); break;
        case 'TEACHER': navigate('/dashboard/teacher'); break;
        case 'STUDENT': navigate('/dashboard/student'); break;
        case 'PARENT': navigate('/dashboard/parent'); break;
        case 'ACCOUNTANT': navigate('/dashboard/accountant'); break;
        case 'LIBRARIAN': navigate('/dashboard/librarian'); break;
        case 'TRANSPORT_MANAGER': navigate('/dashboard/transport'); break;
        case 'WARDEN': navigate('/dashboard/hostel'); break;
        default: navigate('/dashboard/admin'); break;
      }
    } catch (err: any) {
      const serverMsg = err.response?.data?.message;
      if (serverMsg) {
        setError(serverMsg);
      } else if (!err.response) {
        setError('Cannot connect to backend server. Please verify the server is running on port 5000.');
      } else {
        setError('Invalid credentials. Please verify your email and password.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F7FAF8] via-[#EFF6FF] to-[#DCFCE7] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-emerald-300/30 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-blue-300/30 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-3xl bg-gradient-to-tr from-emerald-600 to-blue-600 text-white shadow-xl shadow-emerald-600/20 mb-4">
            <Building2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">EduOS Platform</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">School & College Management System</p>
        </div>

        <div className="card-3d p-8 bg-white/90 backdrop-blur-xl">
          <div className="flex items-center justify-between mb-6 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-800">Sign In</h2>
              <p className="text-xs text-slate-500">Enter your credentials to access your portal</p>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
              <KeyRound className="w-3 h-3 text-emerald-600" /> Secure Auth
            </span>
          </div>

          <div className="flex p-1 mb-5 bg-slate-100/90 rounded-full border border-slate-200/80 text-xs font-bold">
            <button
              type="button"
              onClick={() => setPortalMode('STANDARD')}
              className={`flex-1 py-1.5 rounded-full transition-all text-center ${
                portalMode === 'STANDARD'
                  ? 'bg-white text-slate-800 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Student & Staff
            </button>
            <button
              type="button"
              onClick={() => setPortalMode('PARENT')}
              className={`flex-1 py-1.5 rounded-full transition-all text-center ${
                portalMode === 'PARENT'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Parent Portal
            </button>
          </div>

          {portalMode === 'PARENT' && (
            <div className="mb-4 px-3.5 py-2.5 rounded-2xl bg-emerald-50/90 border border-emerald-200/80 text-[11px] text-emerald-800 font-medium">
              Parents: Enter your child's student email & password to access their academic and attendance details.
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="admin@apexacademy.edu"
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-3 focus:ring-emerald-100 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-3 focus:ring-emerald-100 bg-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-slate-600">
                <input type="checkbox" defaultChecked className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500" />
                <span>Remember session</span>
              </label>
              <a href="/forgot-password" className="font-bold text-blue-600 hover:text-blue-700">Forgot Password?</a>
            </div>

            <PillButton
              type="submit"
              variant="green"
              size="lg"
              disabled={loading}
              className="w-full mt-2"
              icon={<ArrowRight className="w-4 h-4" />}
            >
              {loading ? 'Authenticating...' : 'Sign In to Portal'}
            </PillButton>
          </form>

          <div className="mt-6 text-center text-xs text-slate-600 border-t border-slate-100 pt-4">
            <span>Don't have an account? </span>
            <Link to="/register" className="font-bold text-emerald-600 hover:text-emerald-700">
              Create Account
            </Link>
          </div>
        </div>

        <div className="mt-6 text-center text-xs text-slate-500 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>256-bit Encrypted Session</span>
        </div>
      </div>
    </div>
  );
};
