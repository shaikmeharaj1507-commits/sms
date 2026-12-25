import React, { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';
import type { User } from '../../types';
import API from '../../services/api';

const DemoTrialBanner: React.FC<{ user: User | null }> = ({ user }) => {
  const [demo, setDemo] = useState<{ status: string; remainingMs: number } | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [plans, setPlans] = useState<Array<{ code: string; name: string; monthlyPrice: number; yearlyPrice: number; currencySymbol?: string }>>([]);
  const [selectedPlan, setSelectedPlan] = useState('');
  const [cycle, setCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [showPlans, setShowPlans] = useState(false);
  const [requestState, setRequestState] = useState('');
  useEffect(() => {
    if (!user || user.role === 'SUPER_ADMIN') return;
    let mounted = true;
    API.get('/institutions/my-entitlements').then((response) => {
      const trial = response.data?.demo;
      if (mounted && trial) { setDemo(trial); setRemaining(Number(trial.remainingMs) || 0); }
      if (mounted && response.data?.subscriptionRequest) setRequestState(`${response.data.subscriptionRequest.planCode} · ${response.data.subscriptionRequest.billingCycle} request sent`);
    }).catch(() => {});
    return () => { mounted = false; };
  }, [user?._id, user?.role]);
  useEffect(() => {
    if (!demo) return;
    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 60_000)), 60_000);
    return () => window.clearInterval(timer);
  }, [demo]);
  if (!demo) return null;
  const days = Math.ceil(remaining / 86_400_000);
  const requestPlan = async () => {
    try {
      const response = await API.post('/institutions/subscription-request', { planCode: selectedPlan, billingCycle: cycle });
      setRequestState(`${response.data.requested.planCode} · ${response.data.requested.billingCycle} request sent`);
      setShowPlans(false);
    } catch (error: any) { window.alert(error.response?.data?.message || 'Could not send the plan request.'); }
  };
  const loadPlans = async () => {
    try {
      const response = await API.get('/plans/public');
      const rows = response.data?.plans || [];
      setPlans(rows);
      if (rows.length) setSelectedPlan(rows[0].code);
      setShowPlans(true);
    } catch { window.alert('Subscription plans could not be loaded from the server.'); }
  };
  return <div className={`mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs font-bold ${demo.status === 'GRACE' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>
    <span>{demo.status === 'GRACE' ? `Demo grace period · ${days} day${days === 1 ? '' : 's'} remaining. Upgrade to keep access.` : `All-feature demo · ${days} day${days === 1 ? '' : 's'} remaining.`}</span>
    {user?.role === 'INSTITUTION_ADMIN' ? <button type="button" onClick={loadPlans} className="rounded-full bg-slate-900 px-3 py-2 text-[11px] font-black text-white">{requestState || 'Choose subscription plan'}</button> : <span className="text-[11px] font-semibold">Ask your Institution Administrator to choose a subscription plan.</span>}
    {showPlans && <div className="w-full rounded-xl border border-slate-200 bg-white p-3 text-slate-700">
      {plans.length === 0 ? <p>No active plans are available.</p> : <div className="flex flex-wrap items-center gap-2">
        <select value={selectedPlan} onChange={(event) => setSelectedPlan(event.target.value)} className="rounded-lg border border-slate-200 px-2 py-2">{plans.map((plan) => <option key={plan.code} value={plan.code}>{plan.name} · {plan.currencySymbol || '₹'}{cycle === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice}/{cycle.toLowerCase()}</option>)}</select>
        <select value={cycle} onChange={(event) => setCycle(event.target.value as 'MONTHLY' | 'YEARLY')} className="rounded-lg border border-slate-200 px-2 py-2"><option value="MONTHLY">Monthly</option><option value="YEARLY">Yearly</option></select>
        <button type="button" onClick={requestPlan} className="rounded-full bg-emerald-600 px-3 py-2 font-black text-white">Send request</button>
        <button type="button" onClick={() => setShowPlans(false)} className="px-2 py-2 font-bold">Cancel</button>
        <p className="basis-full text-[10px] font-medium text-slate-500">This sends a request to Super Admin. Access changes only after payment is verified; this app does not collect payment here.</p>
      </div>}
    </div>}
  </div>;
};

interface LayoutProps {
  children: React.ReactNode;
  user: User | null;
  onLogout: () => void;
}

export const Layout: React.FC<LayoutProps> = ({ children, user, onLogout }) => {
  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen bg-[#F8FAFC] text-[#292D32]">
        <Sidebar role={user?.role} />
        <div className="flex-1 flex flex-col min-w-0 relative isolate">
          {/* Subtle Floating Green Blurred Background Shapes Across All Role Websites */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 overflow-hidden z-0"
          >
            <div className="dashboard-orb-a absolute -top-24 right-[8%] w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-gradient-to-br from-[#078653]/14 via-[#10B981]/10 to-[#D1FAE5]/20 blur-3xl opacity-75" />
            <div className="dashboard-orb-b absolute bottom-[6%] left-[12%] w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-gradient-to-tr from-[#D1FAE5]/28 via-[#078653]/10 to-transparent blur-3xl opacity-70" />
          </div>

          <Navbar user={user} onLogout={onLogout} />
          <main className="relative z-10 flex-1 p-6 md:p-8 overflow-y-auto">
            <DemoTrialBanner user={user} />
            {children}
          </main>
        </div>
      </div>
    </MotionConfig>
  );
};
