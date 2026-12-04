import React, { useState } from 'react';
import { Lock, Send, CheckCircle2, AlertCircle, Sparkles, ArrowLeft } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ElevatedCard } from './ElevatedCard';
import { PillButton } from './PillButton';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';
import {
  FEATURE_CATALOG,
  getFeatureForPath,
  isFeatureEnabledForInstitution,
} from '../../utils/planEntitlements';

export const FeatureGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, institution } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [requestNote, setRequestNote] = useState('');
  const [sending, setSending] = useState(false);
  const [sentMsg, setSentMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!user || user.role === 'SUPER_ADMIN') {
    return <>{children}</>;
  }

  const requiredFeature = getFeatureForPath(location.pathname);
  const enabledFeatures = institution?.entitlements?.enabledFeatures;
  const isUnlocked = isFeatureEnabledForInstitution(enabledFeatures, requiredFeature);

  if (isUnlocked || !requiredFeature) {
    return <>{children}</>;
  }

  const meta = FEATURE_CATALOG.find((f) => f.key === requiredFeature);
  const planName = institution?.entitlements?.planName || 'Starter School';
  const canRequestUpgrade = ['INSTITUTION_ADMIN', 'PRINCIPAL'].includes(user.role);

  const handleRequestAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setErrorMsg(null);
    try {
      await API.post('/platform-notices', {
        title: `Feature Unlock Request: ${meta?.label || requiredFeature}`,
        message:
          requestNote.trim() ||
          `${institution?.name || 'Our institution'} (${institution?.code || ''}) on the ${planName} package requests Super Admin approval to unlock the "${meta?.label || requiredFeature}" module.`,
        category: 'SUBSCRIPTION',
        priority: 'Important',
      });
      setSentMsg('Feature access request sent to Platform Super Admin!');
      setRequestNote('');
      window.dispatchEvent(new Event('eduos_platform_notices_updated'));
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Unable to submit request.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-8 space-y-6">
      <ElevatedCard hoverable={false} className="p-6 sm:p-8 border-amber-200/80 bg-gradient-to-br from-white via-amber-50/35 to-slate-50">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold">
              <Sparkles className="w-3 h-3 text-emerald-400" /> {planName} Package Limit
            </span>
            <h1 className="text-xl font-black text-slate-900">
              {meta?.label || requiredFeature} is Not Included in Your Active Plan
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              {meta?.description || 'This premium module is restricted according to your institution package.'} Your institution can only access features covered by its active package or explicitly extended by Platform Super Admin.
            </p>
          </div>
        </div>

        {sentMsg && (
          <div className="mt-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{sentMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="mt-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {canRequestUpgrade ? (
          <form onSubmit={handleRequestAccess} className="mt-6 space-y-3 pt-5 border-t border-slate-200/80 text-xs">
            <label className="block font-bold text-slate-800">
              Request Feature Unlock from Platform Super Admin
            </label>
            <textarea
              rows={3}
              value={requestNote}
              onChange={(e) => setRequestNote(e.target.value)}
              placeholder={`Optional message (e.g. Please enable ${meta?.label || requiredFeature} for ${institution?.name || 'our campus'}...)`}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-white cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Go Back
              </button>
              <PillButton type="submit" variant="green" size="sm" icon={<Send className="w-3.5 h-3.5" />} disabled={sending}>
                {sending ? 'Sending Request...' : 'Send Request to Super Admin'}
              </PillButton>
            </div>
          </form>
        ) : (
          <div className="mt-6 pt-4 border-t border-slate-200/80 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-semibold">
              Ask your Institution Administrator to request access to this module from Super Admin.
            </span>
            <PillButton variant="outline" size="sm" onClick={() => navigate(-1)}>
              Go Back
            </PillButton>
          </div>
        )}
      </ElevatedCard>
    </div>
  );
};
