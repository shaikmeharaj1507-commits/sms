import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowRight, ArrowLeft, KeyRound, CheckCircle2 } from 'lucide-react';
import { PillButton } from '../../components/ui/PillButton';
import API from '../../services/api';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [devToken, setDevToken] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await API.post('/auth/forgot-password', { email: email.trim() });
      setSubmitted(true);
      if (res.data.resetToken) {
        setDevToken(res.data.resetToken);
      }
    } catch (err: any) {
      const serverMsg = err.response?.data?.message;
      if (serverMsg) {
        setError(serverMsg);
      } else if (!err.response) {
        setError('Cannot connect to backend server. Please verify the server is running on port 5000.');
      } else {
        setError('Unable to request password reset. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8FAFC] via-[#FFFFFF] to-[#D1FAE5]/45 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-[#D1FAE5]/55 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-[#078653]/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <img
            src="/logo.png?v=2"
            alt="Edu Sync AI Logo"
            className="w-16 h-16 rounded-3xl object-contain bg-white p-1 shadow-xl shadow-emerald-600/20 mx-auto mb-4 border border-white"
          />
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Edu Sync AI</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">School &amp; College Management System</p>
        </div>

        <div className="card-3d p-8 bg-white/90 backdrop-blur-xl">
          <div className="flex items-center justify-between mb-6 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-800">Password Recovery</h2>
              <p className="text-xs text-slate-500">Reset your institutional account credentials</p>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
              <KeyRound className="w-3 h-3 text-emerald-600" /> Recovery
            </span>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              {error}
            </div>
          )}

          {submitted ? (
            <div className="space-y-4 text-center py-4">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Reset Link Dispatched</h3>
                <p className="text-xs text-slate-500 mt-1">
                  We have sent instructions to <strong className="text-slate-800">{email}</strong>. Please follow the instructions to set a new password.
                </p>
              </div>

              {devToken && (
                <div className="p-3 bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl text-left text-xs text-[#292D32] space-y-1">
                  <p className="font-bold">Development Fast-Track Link:</p>
                  <Link
                    to={`/reset-password?token=${devToken}`}
                    className="text-[#078653] font-extrabold underline break-all block"
                  >
                    Click here to open Reset Password page with active token
                  </Link>
                </div>
              )}

              <div className="pt-2">
                <Link to="/login">
                  <PillButton variant="outline" size="md" className="w-full" icon={<ArrowLeft className="w-4 h-4" />}>
                    Back to Sign In
                  </PillButton>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Registered Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="Enter registered email"
                    className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-3 focus:ring-emerald-100 bg-white"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5 ml-2">
                  Enter the email address registered with your school or college account.
                </p>
              </div>

              <PillButton
                type="submit"
                variant="green"
                size="lg"
                disabled={loading}
                className="w-full mt-2"
                icon={<ArrowRight className="w-4 h-4" />}
              >
                {loading ? 'Sending Instructions...' : 'Send Reset Instructions'}
              </PillButton>

              <div className="pt-3 text-center">
                <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors">
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
