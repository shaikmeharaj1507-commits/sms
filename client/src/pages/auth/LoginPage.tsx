import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Mail, Lock, ArrowRight, ArrowLeft, ShieldCheck, KeyRound } from 'lucide-react';
import { PillButton } from '../../components/ui/PillButton';
import { isRememberSessionEnabled, readSessionJson, warmUpBackend } from '../../services/api';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberSession, setRememberSession] = useState<boolean>(() => isRememberSessionEnabled());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    void warmUpBackend();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await login(email.trim(), password, undefined, rememberSession);

      // Check current stored user role after login
      const userObj = readSessionJson<{ role?: string }>('user');
      const role = userObj?.role || 'INSTITUTION_ADMIN';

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
        setError('Unable to reach the authentication server. Please check your connection and try again.');
      } else {
        setError('Invalid credentials. Please verify your email and password.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8FAFC] via-white to-[#D1FAE5]/55 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-[#D1FAE5]/70 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-[#D1FAE5]/50 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-md relative z-10">
        <div className="mb-3">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#64748B] hover:text-[#078653]">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Platform Showcase &amp; Pricing
          </Link>
        </div>
        <div className="text-center mb-8">
          <img
            src="/logo.png?v=2"
            alt="Edu Sync AI Logo"
            className="w-16 h-16 rounded-3xl object-contain bg-white p-1 shadow-xl shadow-[#078653]/15 mx-auto mb-4 border border-white"
          />
          <h1 className="text-2xl font-black text-[#292D32] tracking-tight">Edu Sync AI</h1>
          <p className="text-xs font-semibold text-[#64748B] mt-1">School &amp; College Management System</p>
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
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="Enter your email"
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
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-3 focus:ring-emerald-100 bg-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-slate-600 select-none">
                <input
                  type="checkbox"
                  checked={rememberSession}
                  onChange={(e) => setRememberSession(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
                <span>Remember session</span>
              </label>
              <a href="/forgot-password" className="font-bold text-[#078653] hover:text-[#066d43]">Forgot Password?</a>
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
