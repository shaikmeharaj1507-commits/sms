import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calculator,
  Check,
  CheckCircle2,
  CreditCard,
  FileCheck,
  GraduationCap,
  Home,
  Layers,
  Lock,
  LogIn,
  PanelsTopLeft,
  Receipt,
  ShieldCheck,
  Smartphone,
  UserPlus,
  Zap,
} from 'lucide-react';
import API, { apiBaseURL } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { PillButton } from '../../components/ui/PillButton';
import { SplashScreen } from '../../components/landing/SplashScreen';
import { AnimatedNumber } from '../../components/landing/AnimatedNumber';

export interface PublicPlan {
  _id: string;
  name: string;
  code: string;
  tagline: string;
  description: string;
  monthlyPrice: number;
  yearlyPrice: number;
  currencySymbol: string;
  includedStudents: number;
  includedStaff: number;
  extraPerStudentMonthly: number;
  features: string[];
  badgeText?: string;
  isPopular?: boolean;
}

const SHOWCASE_PAGES = [
  { id: 0, short: 'Overview', title: 'Platform Overview' },
  { id: 1, short: '9 Portals', title: 'All 9 Role Portals' },
  { id: 2, short: 'Modules', title: 'Complete Campus Suites' },
  { id: 3, short: 'Pricing', title: 'Packages & Calculator' },
  { id: 4, short: 'Launch', title: 'Security & Onboarding' },
];

const ROLE_PORTALS = [
  {
    role: 'Super Admin',
    code: 'SUPER_ADMIN',
    color: 'emerald',
    desc: 'Platform controller: onboard schools, configure monthly/yearly pricing, verify payments & grant/suspend access.',
  },
  {
    role: 'Institution Admin',
    code: 'INSTITUTION_ADMIN',
    color: 'blue',
    desc: 'Full school governance: upload custom School Logo, configure campus identity, manage staff/students & parent approvals.',
  },
  {
    role: 'Principal',
    code: 'PRINCIPAL',
    color: 'indigo',
    desc: 'Executive academic KPIs, exam schedules, parent approvals, leaves desk, staff overview, and verified certificates.',
  },
  {
    role: 'Teacher / Faculty',
    code: 'TEACHER',
    color: 'emerald',
    desc: 'Class/subject allocations, daily attendance marking, homework grading, marksheets, and direct parent messaging.',
  },
  {
    role: 'Accountant',
    code: 'ACCOUNTANT',
    color: 'blue',
    desc: 'Fee structures, automated student invoices, cash/UPI collection, dynamic school-logo PDF receipts, refunds & expense ledger.',
  },
  {
    role: 'Librarian',
    code: 'LIBRARIAN',
    color: 'amber',
    desc: 'Book catalog, issue/return renewals, overdue fine tracking, lost/damaged incident reporting, and receipt printing.',
  },
  {
    role: 'Hostel Warden',
    code: 'WARDEN',
    color: 'indigo',
    desc: 'Hostel blocks & bed capacity, resident allocation, night attendance, outpass approvals, mess menu, and visitor logs.',
  },
  {
    role: 'Student',
    code: 'STUDENT',
    color: 'emerald',
    desc: 'Attendance analytics, live timetable, assignment uploads, report cards, fee dues & downloadable receipts (Web + Mobile).',
  },
  {
    role: 'Parent / Guardian',
    code: 'PARENT',
    color: 'blue',
    desc: 'Approved child linking, fee payments, downloadable receipts, attendance tracking, leave requests & teacher chat.',
  },
];

const MODULE_SUITES = [
  {
    title: 'Academics, Classes & Exams',
    icon: GraduationCap,
    items: [
      'Bulk Class 5–10 section builders & teacher allocations',
      'Editable Day-Time Weekly Timetable matrix',
      'Attendance registers with automated percentage maps',
      'Exam schedules, subject grading & branded PDF report cards',
    ],
  },
  {
    title: 'Treasury & Branded Receipts',
    icon: Receipt,
    items: [
      'School-specific logo, address, affiliation & signatory on every PDF',
      'Fee structures, invoice generation, scholarships & fee refunds',
      'Voucher expense tracking & real-time MIS financial statements',
      'Verified Document Vault with statutory certificates',
    ],
  },
  {
    title: 'Library, Hostel & Transport',
    icon: Home,
    items: [
      'Book issue/return circulation with overdue fine receipts',
      'Hostel rooms, resident beds, night curfew attendance & outpasses',
      'Weekly dining mess schedules & campus visitor pass registry',
      'Transport fleet, routes & Day Scholar vs Hostel segmentation',
    ],
  },
  {
    title: 'Live Communication & Mobile',
    icon: Smartphone,
    items: [
      'Institution-isolated SSE real-time notices & parent-teacher chat',
      'Expo React Native Mobile App for Teachers, Staff, Students & Parents',
      'Offline-resilient API handling with JWT refresh session rotation',
      'One-click CSV & PDF exports across operations & analytics',
    ],
  },
];

export const LandingShowcasePage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [activePage, setActivePage] = useState<number>(0);

  // Live SaaS Plans from Super Admin DB
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [plansLoading, setPlansLoading] = useState<boolean>(true);
  const [liveSyncPulse, setLiveSyncPulse] = useState<boolean>(false);

  // Interactive Calculator State
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'YEARLY'>('YEARLY');
  const [selectedPlanCode, setSelectedPlanCode] = useState<string>('GROWTH');
  const [calcStudents, setCalcStudents] = useState<number>(600);
  const [calcCampuses, setCalcCampuses] = useState<number>(1);

  const fetchPlans = useCallback(async (): Promise<boolean> => {
    try {
      const res = await API.get('/plans/public');
      const list: PublicPlan[] = res.data?.plans || [];
      if (list.length > 0) {
        setPlans(list);
        setSelectedPlanCode((prev) =>
          list.some((p) => p.code === prev) ? prev : (list.find((p) => p.isPopular) || list[0]).code
        );
      }
      return true;
    } catch {
      // Keep previously loaded plans if temporarily unavailable
      return false;
    } finally {
      setPlansLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let es: EventSource | null = null;

    const connectStream = () => {
      if (!active || es) return;
      try {
        es = new EventSource(`${apiBaseURL}/plans/stream`);
        es.addEventListener('plans_updated', (evt: MessageEvent) => {
          try {
            const payload = JSON.parse(evt.data);
            if (Array.isArray(payload?.plans) && payload.plans.length > 0) {
              setPlans(payload.plans);
              setLiveSyncPulse(true);
              window.setTimeout(() => setLiveSyncPulse(false), 1800);
            }
          } catch {
            fetchPlans();
          }
        });
      } catch {
        // Fallback gracefully
      }
    };

    // Wait for initial plans response (waking backend cleanly) before opening SSE stream
    fetchPlans().then((ok) => {
      if (ok) connectStream();
    });

    const onFocus = () => fetchPlans();
    window.addEventListener('focus', onFocus);

    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
      if (es) es.close();
    };
  }, [fetchPlans]);

  const activePlan =
    plans.find((p) => p.code === selectedPlanCode) || plans.find((p) => p.isPopular) || plans[0];

  const computePlanCost = (plan: PublicPlan | undefined, cycle: 'MONTHLY' | 'YEARLY', students: number, campuses: number) => {
    if (!plan) {
      return { base: 0, overage: 0, payable: 0, monthlyEquiv: 0, annualSavings: 0, perStudentMo: 0, extraStudents: 0 };
    }
    const extraStudents = Math.max(0, students - (plan.includedStudents || 300));
    const overageMonthly = extraStudents * (plan.extraPerStudentMonthly || 0);
    const baseMonthly = plan.monthlyPrice + overageMonthly;
    const annualFull = baseMonthly * 12;

    if (cycle === 'MONTHLY') {
      const payable = baseMonthly * campuses;
      const perStudentMo = students > 0 ? payable / (students * campuses) : 0;
      const yearlyEquivalentTotal = (plan.yearlyPrice + overageMonthly * 10) * campuses;
      const potentialSavings = Math.max(0, annualFull * campuses - yearlyEquivalentTotal);
      return {
        base: plan.monthlyPrice * campuses,
        overage: overageMonthly * campuses,
        payable,
        monthlyEquiv: payable,
        annualSavings: potentialSavings,
        perStudentMo,
        extraStudents,
      };
    }

    // Yearly cycle uses Super Admin's yearlyPrice + 10-month effective overage discount rate
    const baseYearly = plan.yearlyPrice + overageMonthly * 10;
    const payable = baseYearly * campuses;
    const monthlyEquiv = Math.round(payable / 12);
    const annualSavings = Math.max(0, annualFull * campuses - payable);
    const perStudentMo = students > 0 ? monthlyEquiv / (students * campuses) : 0;

    return {
      base: plan.yearlyPrice * campuses,
      overage: overageMonthly * 10 * campuses,
      payable,
      monthlyEquiv,
      annualSavings,
      perStudentMo,
      extraStudents,
    };
  };

  const calcResult = computePlanCost(activePlan, billingCycle, calcStudents, calcCampuses);
  const currency = activePlan?.currencySymbol || '₹';

  const handleDashboardRedirect = () => {
    switch (user?.role) {
      case 'SUPER_ADMIN': navigate('/dashboard/super-admin'); break;
      case 'INSTITUTION_ADMIN': navigate('/dashboard/admin'); break;
      case 'PRINCIPAL': navigate('/dashboard/principal'); break;
      case 'TEACHER': navigate('/dashboard/teacher'); break;
      case 'STUDENT': navigate('/dashboard/student'); break;
      case 'PARENT': navigate('/dashboard/parent'); break;
      case 'ACCOUNTANT': navigate('/dashboard/accountant'); break;
      case 'LIBRARIAN': navigate('/dashboard/librarian'); break;
      case 'WARDEN': navigate('/dashboard/hostel'); break;
      default: navigate('/login');
    }
  };

  const handleSelectPlanForSignup = (plan: PublicPlan) => {
    navigate(`/register?role=INSTITUTION_ADMIN&plan=${encodeURIComponent(plan.code)}&cycle=${billingCycle}`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F7FAF8] via-[#EFF6FF]/60 to-[#DCFCE7]/50 text-slate-900 flex flex-col">
      {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}

      {/* Upper Persistent Navigation Header with Login & Sign Up */}
      <header className="sticky top-0 z-40 glass-panel border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActivePage(0)}
            className="flex items-center gap-2.5 text-left cursor-pointer shrink-0"
          >
            <img
              src="/logo.png"
              alt="Edu Sync AI"
              className="w-9 h-9 rounded-xl object-contain bg-white border border-emerald-200/70 p-0.5 shadow-xs"
            />
            <div>
              <p className="text-sm font-black tracking-tight text-slate-900 leading-none">
                Edu Sync <span className="text-emerald-700">AI</span>
              </p>
              <p className="text-[10px] font-bold text-slate-500 mt-0.5 hidden sm:block">
                Multi-Tenant Campus ERP
              </p>
            </div>
          </button>

          {/* Multi-Page Switcher in Header */}
          <nav className="hidden lg:flex items-center gap-1 bg-slate-100/90 p-1 rounded-full border border-slate-200/70">
            {SHOWCASE_PAGES.map((p) => {
              const isCurrent = activePage === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActivePage(p.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-gradient-to-r from-[#166534] to-[#22C55E] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                  }`}
                >
                  {p.id + 1}. {p.short}
                </button>
              );
            })}
          </nav>

          {/* Upper-Right Auth Controls: Login / Sign Up */}
          <div className="flex items-center gap-2 shrink-0">
            {isAuthenticated && user ? (
              <PillButton variant="green" size="sm" onClick={handleDashboardRedirect} icon={<ArrowRight className="w-3.5 h-3.5" />}>
                Open Dashboard
              </PillButton>
            ) : (
              <>
                <Link to="/demo-request" className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-black transition-all hover:bg-emerald-100">
                  30-day Demo
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold transition-all shadow-2xs"
                >
                  <LogIn className="w-3.5 h-3.5 text-blue-600" />
                  Login
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#166534] to-[#22C55E] hover:opacity-95 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile/Tablet Page Stepper Bar */}
        <div className="lg:hidden border-t border-slate-200/60 px-3 py-2 flex items-center gap-1.5 overflow-x-auto bg-white/80">
          {SHOWCASE_PAGES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActivePage(p.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                activePage === p.id
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {p.id + 1}. {p.short}
            </button>
          ))}
        </div>
      </header>

      {/* Main Multi-Page Content Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {/* Top Page Breadcrumb & Live Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-slate-200/80 text-[11px] font-extrabold text-slate-700 shadow-2xs">
            <Layers className="w-3.5 h-3.5 text-emerald-600" />
            Page {activePage + 1} of {SHOWCASE_PAGES.length} — {SHOWCASE_PAGES[activePage].title}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSplash(true)}
              className="text-[11px] font-bold text-slate-500 hover:text-emerald-700 cursor-pointer"
            >
              Replay Splash
            </button>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border transition-all ${
                liveSyncPulse
                  ? 'bg-emerald-100 text-emerald-900 border-emerald-400 scale-105'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              {liveSyncPulse ? 'Pricing Updated Live!' : 'Live Cloud Connected'}
            </span>
          </div>
        </div>

        {/* PAGE 1: PLATFORM OVERVIEW */}
        {activePage === 0 && (
          <div className="space-y-8 animate-fade-in">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                  <PanelsTopLeft className="w-3.5 h-3.5 text-emerald-600" /> Multi-Tenant SaaS • Web &amp; Mobile Unified
                </div>
                <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight leading-[1.12]">
                  One Intelligent ERP for <span className="text-emerald-700">Every School</span> &amp;{' '}
                  <span className="text-blue-700">Every Role</span>.
                </h1>
                <p className="text-sm sm:text-base text-slate-600 font-medium leading-relaxed max-w-2xl">
                  Edu Sync AI powers isolated multi-tenant campuses from a single platform — complete with Super Admin
                  subscription licensing, 9 specialized portals, custom school logos on receipts &amp; certificates, and
                  real-time sync across Web and Expo Mobile apps.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <PillButton variant="green" size="lg" onClick={() => setActivePage(3)} icon={<Calculator className="w-4 h-4" />}>
                    Explore Monthly &amp; Yearly Pricing
                  </PillButton>
                  <PillButton variant="blue" size="lg" onClick={() => setActivePage(1)} icon={<ArrowRight className="w-4 h-4" />}>
                    View All 9 Portals
                  </PillButton>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
                  {[
                    { label: 'Role Portals', val: '9 Roles' },
                    { label: 'Data Isolation', val: '100% Tenant' },
                    { label: 'Branded PDFs', val: 'Dynamic Logo' },
                    { label: 'Platforms', val: 'Web + Mobile' },
                  ].map((item) => (
                    <div key={item.label} className="p-3 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
                      <p className="text-sm font-black text-slate-900">{item.val}</p>
                      <p className="text-[11px] font-semibold text-slate-500">{item.label}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Column: Live Multi-Tenant Architecture Card */}
              <div className="lg:col-span-5 space-y-4">
                <div className="kpi-animated-border kpi-emerald">
                  <div className="bg-white rounded-[1.35rem] p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-emerald-700">
                        Multi-Tenant SaaS Isolation
                      </span>
                      <ShieldCheck className="w-5 h-5 text-emerald-600" />
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
                      <div className="flex items-center justify-between font-bold text-slate-800">
                        <span>Super Admin Control Plane</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
                          Platform Owner
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Manages School onboarding, Monthly/Yearly subscription packages, payment verification, and instant access gating.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                        <p className="font-black text-emerald-900">School A (SCH-A)</p>
                        <p className="text-[10px] text-emerald-800 mt-1">Isolated students, fees, Logo A receipts &amp; Admin A.</p>
                      </div>
                      <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200">
                        <p className="font-black text-blue-900">School B (SCH-B)</p>
                        <p className="text-[10px] text-blue-800 mt-1">Isolated records, Logo B certificates &amp; Admin B.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PAGE 2: ALL 9 ROLE PORTALS */}
        {activePage === 1 && (
          <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  9 Dedicated Role-Based Portals
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
                  Every campus stakeholder gets purpose-built dashboards, workflows, and permissions — including Super Admin &amp; Institution Admin.
                </p>
              </div>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 hover:text-emerald-800"
              >
                Register with Any Role <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {ROLE_PORTALS.map((item) => (
                <div key={item.code} className="card-3d p-5 bg-white flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black text-slate-900">{item.role}</span>
                      <span className="font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {item.code}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-[11px] font-bold">
                    <span className="text-emerald-700 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Access Controlled
                    </span>
                    <Link to="/login" className="text-blue-600 hover:underline">
                      Sign In →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PAGE 3: COMPLETE MODULES & SUITES */}
        {activePage === 2 && (
          <div className="space-y-6 animate-fade-in">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                Complete School &amp; College Management Suites
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
                Everything from admissions and timetables to fee receipts, hostel wardens, library circulation, and transport routes.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {MODULE_SUITES.map((suite) => {
                const Icon = suite.icon;
                return (
                  <div key={suite.title} className="card-3d p-6 bg-white space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-50 to-blue-50 border border-emerald-200/70 flex items-center justify-center text-emerald-700">
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="text-base font-black text-slate-900">{suite.title}</h3>
                    </div>
                    <ul className="space-y-2.5">
                      {suite.items.map((point) => (
                        <li key={point} className="flex items-start gap-2.5 text-xs text-slate-600 font-medium">
                          <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>

            <div className="card-3d p-6 bg-gradient-to-r from-[#166534] to-[#1D4ED8] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm sm:text-base font-black">Every Receipt &amp; Certificate Dynamically Branded</p>
                <p className="text-xs text-emerald-100">
                  When an Institution Admin uploads their school logo &amp; details, every Web &amp; Mobile PDF reflects it automatically.
                </p>
              </div>
              <PillButton variant="outline" size="sm" onClick={() => setActivePage(3)} className="bg-white text-slate-900 border-white shrink-0">
                See Live Pricing →
              </PillButton>
            </div>
          </div>
        )}

        {/* PAGE 4: LIVE MONTHLY/YEARLY PACKAGES + REAL-TIME PRICING CALCULATOR */}
        {activePage === 3 && (
          <div className="space-y-8 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-[11px] font-extrabold mb-2">
                  <Zap className="w-3.5 h-3.5 text-blue-600" />
                  Synced Live with Super Admin Pricing Control
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  Monthly &amp; Yearly Institution Packages
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
                  Transparent per-campus pricing. Updates automatically whenever the Platform Super Admin adjusts package rates.
                </p>
              </div>

              {/* Animated Billing Cycle Switch */}
              <div className="relative inline-flex items-center p-1.5 rounded-full bg-white border border-slate-200 shadow-sm self-start md:self-auto">
                {(['MONTHLY', 'YEARLY'] as const).map((cycleOption) => {
                  const isActiveCycle = billingCycle === cycleOption;
                  return (
                    <button
                      key={cycleOption}
                      type="button"
                      onClick={() => setBillingCycle(cycleOption)}
                      className={`relative px-4 py-2 rounded-full text-xs font-extrabold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                        isActiveCycle ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {isActiveCycle && (
                        <motion.span
                          layoutId="billingCyclePill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className={`absolute inset-0 rounded-full shadow-sm ${
                            cycleOption === 'YEARLY'
                              ? 'bg-gradient-to-r from-[#166534] to-[#22C55E]'
                              : 'bg-slate-900'
                          }`}
                        />
                      )}
                      <span className="relative z-10">
                        {cycleOption === 'MONTHLY' ? 'Monthly Billing' : 'Yearly Billing'}
                      </span>
                      {cycleOption === 'YEARLY' && (
                        <motion.span
                          animate={{ scale: [1, 1.07, 1] }}
                          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                          className="relative z-10 px-2 py-0.5 rounded-full bg-amber-300 text-slate-900 text-[10px] font-black"
                        >
                          Save 20%
                        </motion.span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Package Cards */}
            {plansLoading && plans.length === 0 ? (
              <div className="card-3d p-12 text-center text-xs font-bold text-slate-500">
                Loading live packages from Super Admin pricing database...
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {plans.map((plan, planIdx) => {
                  const shownPrice = billingCycle === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice;
                  const monthlyEquivalent =
                    billingCycle === 'YEARLY' ? Math.round(plan.yearlyPrice / 12) : plan.monthlyPrice;
                  const savingsPct =
                    plan.monthlyPrice > 0
                      ? Math.max(
                          0,
                          Math.round(((plan.monthlyPrice * 12 - plan.yearlyPrice) / (plan.monthlyPrice * 12)) * 100)
                        )
                      : 0;
                  const isSelected = selectedPlanCode === plan.code;

                  const cardBody = (
                    <div
                      onClick={() => setSelectedPlanCode(plan.code)}
                      className={`h-full rounded-[1.35rem] bg-white p-6 flex flex-col justify-between gap-5 cursor-pointer transition-all ${
                        !plan.isPopular
                          ? `border ${isSelected ? 'border-emerald-500 ring-2 ring-emerald-200' : 'border-slate-200'} shadow-md`
                          : ''
                      }`}
                    >
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-lg font-black text-slate-900">{plan.name}</h3>
                            <p className="text-xs text-slate-500 font-medium mt-0.5">{plan.tagline}</p>
                          </div>
                          {(plan.badgeText || plan.isPopular) && (
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${
                                plan.isPopular
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              {plan.badgeText || 'Popular'}
                            </span>
                          )}
                        </div>

                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                          <div className="flex items-baseline gap-1">
                            <AnimatedNumber
                              value={shownPrice}
                              prefix={plan.currencySymbol || '₹'}
                              pulseOnChange
                              className="text-3xl font-black text-slate-900 tracking-tight"
                            />
                            <span className="text-xs font-bold text-slate-500">
                              /{billingCycle === 'YEARLY' ? 'year' : 'month'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between mt-1.5 text-[11px] font-semibold">
                            <span className="text-slate-500">
                              Eq. <AnimatedNumber value={monthlyEquivalent} prefix={plan.currencySymbol || '₹'} pulseOnChange />/mo
                            </span>
                            {billingCycle === 'YEARLY' && savingsPct > 0 && (
                              <span className="text-emerald-700 font-extrabold">Save {savingsPct}% yearly</span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs font-bold text-slate-700 px-1">
                          <span>Includes {plan.includedStudents.toLocaleString('en-IN')} students</span>
                          <span className="text-slate-400">+{plan.currencySymbol || '₹'}{plan.extraPerStudentMonthly}/extra</span>
                        </div>

                        <ul className="space-y-2 pt-1">
                          {plan.features.map((feat) => (
                            <li key={feat} className="flex items-start gap-2 text-xs text-slate-600 font-medium">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <PillButton
                        variant={plan.isPopular || isSelected ? 'green' : 'outline'}
                        size="md"
                        className="w-full"
                        onClick={() => handleSelectPlanForSignup(plan)}
                        icon={<ArrowRight className="w-4 h-4" />}
                      >
                        Choose {plan.name} &amp; Sign Up
                      </PillButton>
                    </div>
                  );

                  return plan.isPopular ? (
                    <motion.div
                      key={plan._id}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: planIdx * 0.08 }}
                      whileHover={{ y: -4 }}
                      className="kpi-animated-border kpi-emerald"
                    >
                      {cardBody}
                    </motion.div>
                  ) : (
                    <motion.div
                      key={plan._id}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: planIdx * 0.08 }}
                      whileHover={{ y: -4 }}
                      className="rounded-[1.35rem]"
                    >
                      {cardBody}
                    </motion.div>
                  );
                })}
              </div>
            )}

            {/* Real-Time Interactive Pricing Calculator Studio */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.15 }}
              className="kpi-animated-border kpi-blue"
            >
              <div className="bg-white rounded-[1.35rem] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-7 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <motion.div
                        animate={{ rotate: [0, -6, 6, 0] }}
                        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                        className="w-10 h-10 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center"
                      >
                        <Calculator className="w-5 h-5" />
                      </motion.div>
                      <div>
                        <h3 className="text-lg font-black text-slate-900">Real-Time Cost &amp; Savings Calculator</h3>
                        <p className="text-xs text-slate-500 font-medium">
                          Adjust student count, campuses &amp; billing cycle to animate instant investment metrics
                        </p>
                      </div>
                    </div>
                    <AnimatePresence>
                      {liveSyncPulse && (
                        <motion.span
                          initial={{ opacity: 0, scale: 0.85 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.85 }}
                          className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold"
                        >
                          Updated from Super Admin DB
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Animated Tier Quick Picker */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-2">1. Select Package Tier</label>
                    <div className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-slate-100/80 border border-slate-200/70">
                      {plans.map((p) => {
                        const isPicked = activePlan?.code === p.code;
                        return (
                          <button
                            key={p.code}
                            type="button"
                            onClick={() => setSelectedPlanCode(p.code)}
                            className={`relative px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                              isPicked ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {isPicked && (
                              <motion.span
                                layoutId="calcTierPill"
                                transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                                className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#166534] to-[#22C55E] shadow-xs"
                              />
                            )}
                            <span className="relative z-10">{p.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Student Slider with Animated Fill Track & Quick Presets */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-700">2. Enrolled Students per Campus</span>
                      <motion.span
                        key={calcStudents}
                        initial={{ scale: 1.08 }}
                        animate={{ scale: 1 }}
                        transition={{ duration: 0.18 }}
                        className="font-mono text-emerald-800 bg-emerald-100/90 border border-emerald-200 px-3 py-0.5 rounded-full"
                      >
                        {calcStudents.toLocaleString('en-IN')} Students
                      </motion.span>
                    </div>

                    <div className="relative pt-1 pb-1">
                      <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <motion.div
                          animate={{ width: `${Math.min(100, Math.max(0, ((calcStudents - 100) / (6000 - 100)) * 100))}%` }}
                          transition={{ type: 'spring', stiffness: 280, damping: 30 }}
                          className="h-full rounded-full bg-gradient-to-r from-[#166534] via-[#22C55E] to-[#3B82F6]"
                        />
                      </div>
                      <input
                        type="range"
                        min={100}
                        max={6000}
                        step={50}
                        value={calcStudents}
                        onChange={(e) => setCalcStudents(Number(e.target.value))}
                        className="absolute inset-0 w-full opacity-0 cursor-pointer"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold text-slate-500">
                      <div className="flex flex-wrap gap-1.5">
                        {[150, 300, 600, 1200, 3000, 5000].map((preset) => (
                          <motion.button
                            key={preset}
                            type="button"
                            whileTap={{ scale: 0.93 }}
                            onClick={() => setCalcStudents(preset)}
                            className={`px-2 py-0.5 rounded-full border transition-colors cursor-pointer ${
                              calcStudents === preset
                                ? 'bg-slate-900 text-white border-slate-900 font-bold'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {preset.toLocaleString('en-IN')}
                          </motion.button>
                        ))}
                      </div>
                      <span>
                        Included: {activePlan?.includedStudents || 300} • Extra:{' '}
                        <strong className={calcResult.extraStudents > 0 ? 'text-amber-600' : 'text-emerald-700'}>
                          {calcResult.extraStudents}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {/* Animated Campuses Stepper */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                    <div>
                      <p className="text-xs font-bold text-slate-700">3. Number of Schools / Campuses</p>
                      <p className="text-[11px] text-slate-500">Each school receives isolated data &amp; custom receipt logo</p>
                    </div>
                    <div className="inline-flex items-center gap-3 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200/70">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        onClick={() => setCalcCampuses((c) => Math.max(1, c - 1))}
                        className="w-7 h-7 rounded-full bg-white font-black text-slate-800 shadow-2xs hover:bg-slate-50 cursor-pointer"
                      >
                        -
                      </motion.button>
                      <div className="w-8 text-center overflow-hidden">
                        <AnimatePresence mode="popLayout">
                          <motion.span
                            key={calcCampuses}
                            initial={{ y: 10, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: -10, opacity: 0 }}
                            transition={{ duration: 0.16 }}
                            className="inline-block text-sm font-black"
                          >
                            {calcCampuses}
                          </motion.span>
                        </AnimatePresence>
                      </div>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        onClick={() => setCalcCampuses((c) => Math.min(25, c + 1))}
                        className="w-7 h-7 rounded-full bg-white font-black text-slate-800 shadow-2xs hover:bg-slate-50 cursor-pointer"
                      >
                        +
                      </motion.button>
                    </div>
                  </div>
                </div>

                {/* Live Animated Calculation Output Card */}
                <motion.div
                  layout
                  className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white p-6 space-y-5 shadow-xl relative overflow-hidden"
                >
                  <motion.div
                    key={`${activePlan?.code}-${billingCycle}-${calcStudents}-${calcCampuses}`}
                    initial={{ opacity: 0.25 }}
                    animate={{ opacity: 0 }}
                    transition={{ duration: 0.45 }}
                    className="absolute inset-0 bg-emerald-400/20 pointer-events-none"
                  />

                  <div className="relative z-10 flex items-center justify-between">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                      Live Calculated Quote
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[10px] font-bold">
                      {billingCycle}
                    </span>
                  </div>

                  <div className="relative z-10">
                    <p className="text-xs text-slate-300 font-semibold">
                      Total {billingCycle === 'YEARLY' ? 'Annual' : 'Monthly'} Payable
                    </p>
                    <div className="flex items-baseline gap-1.5 mt-1">
                      <AnimatedNumber
                        value={calcResult.payable}
                        prefix={currency}
                        pulseOnChange
                        className="text-4xl font-black tracking-tight text-white"
                      />
                      <span className="text-xs text-slate-300">/{billingCycle === 'YEARLY' ? 'yr' : 'mo'}</span>
                    </div>
                  </div>

                  {/* Real-Time Animated Cost Breakdown Bar */}
                  <div className="relative z-10 space-y-1.5">
                    {(() => {
                      const totalSafe = Math.max(1, calcResult.payable);
                      const basePct = Math.round((calcResult.base / totalSafe) * 100);
                      const overagePct = Math.max(0, 100 - basePct);
                      return (
                        <>
                          <div className="flex justify-between text-[10px] font-bold text-slate-300">
                            <span>Base ({basePct}%)</span>
                            <span>Extra Student Capacity ({overagePct}%)</span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden flex">
                            <motion.div
                              animate={{ width: `${basePct}%` }}
                              transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                              className="h-full bg-emerald-400"
                            />
                            <motion.div
                              animate={{ width: `${overagePct}%` }}
                              transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                              className="h-full bg-amber-400"
                            />
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  <div className="relative z-10 space-y-2.5 pt-3 border-t border-white/10 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-300">Base Package ({calcCampuses} campus):</span>
                      <AnimatedNumber value={calcResult.base} prefix={currency} pulseOnChange className="font-bold" />
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-300">Extra Student Capacity ({calcResult.extraStudents}):</span>
                      <AnimatedNumber value={calcResult.overage} prefix={currency} pulseOnChange className="font-bold" />
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-300">Effective Cost / Student / Mo:</span>
                      <AnimatedNumber
                        value={calcResult.perStudentMo}
                        prefix={currency}
                        decimals={2}
                        pulseOnChange
                        className="font-bold text-emerald-300"
                      />
                    </div>
                    <div className="flex justify-between items-center pt-1">
                      <span className="text-slate-300">Annual Savings on Yearly Plan:</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/30">
                        <AnimatedNumber
                          value={calcResult.annualSavings}
                          prefix={currency}
                          pulseOnChange
                          className="font-extrabold text-amber-300"
                        />
                      </span>
                    </div>
                  </div>

                  <div className="relative z-10">
                    <PillButton
                      variant="green"
                      size="md"
                      className="w-full"
                      onClick={() => activePlan && handleSelectPlanForSignup(activePlan)}
                      icon={<ArrowRight className="w-4 h-4" />}
                    >
                      Register School with {activePlan?.name || 'Selected'} Plan
                    </PillButton>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          </div>
        )}

        {/* PAGE 5: MULTI-TENANT SECURITY & LAUNCH */}
        {activePage === 4 && (
          <div className="space-y-6 animate-fade-in">
            <div className="card-3d p-8 bg-white space-y-6">
              <div className="max-w-2xl space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                  <Lock className="w-3.5 h-3.5 text-emerald-600" /> Enterprise Multi-Tenant Readiness
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
                  Built for Complete School-to-School Isolation &amp; Instant Onboarding
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 font-medium">
                  Whether onboarding 2 schools or 200 institutions, every school runs on dedicated tenant boundaries with automated logo branding on receipts and certificates.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2">
                  <Building2 className="w-6 h-6 text-emerald-600" />
                  <h3 className="text-sm font-black text-slate-900">1. School Registration &amp; Package</h3>
                  <p className="text-slate-600 leading-relaxed">
                    Choose a Monthly or Yearly plan and register as an Institution Admin, or join your existing campus with your School Code.
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2">
                  <CreditCard className="w-6 h-6 text-blue-600" />
                  <h3 className="text-sm font-black text-slate-900">2. Super Admin Verification</h3>
                  <p className="text-slate-600 leading-relaxed">
                    Platform Super Admin verifies subscription payment, grants instant institution access, and monitors all campuses centrally.
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2">
                  <FileCheck className="w-6 h-6 text-emerald-600" />
                  <h3 className="text-sm font-black text-slate-900">3. Branded Operations</h3>
                  <p className="text-slate-600 leading-relaxed">
                    Upload your School Logo &amp; campus contact info once — Web &amp; Mobile fee receipts and certificates adapt dynamically.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/register?role=INSTITUTION_ADMIN"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#166534] to-[#22C55E] text-white text-xs font-extrabold shadow-lg shadow-emerald-600/20"
                >
                  <UserPlus className="w-4 h-4" /> Register New School (Admin)
                </Link>
                <Link
                  to="/register?role=SUPER_ADMIN"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-slate-900 text-white text-xs font-extrabold"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-400" /> Super Admin Setup
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-slate-300 bg-white text-slate-800 text-xs font-extrabold hover:bg-slate-50"
                >
                  <LogIn className="w-4 h-4 text-blue-600" /> Existing User Login
                </Link>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Multi-Page Footer Paginator */}
      <footer className="border-t border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={activePage === 0}
            onClick={() => setActivePage((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Previous Page
          </button>

          <div className="flex items-center gap-2">
            {SHOWCASE_PAGES.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-label={p.title}
                onClick={() => setActivePage(p.id)}
                className={`h-2.5 rounded-full transition-all cursor-pointer ${
                  activePage === p.id ? 'w-8 bg-emerald-600' : 'w-2.5 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>

          {activePage < SHOWCASE_PAGES.length - 1 ? (
            <button
              type="button"
              onClick={() => setActivePage((p) => Math.min(SHOWCASE_PAGES.length - 1, p + 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#166534] to-[#22C55E] text-white text-xs font-bold shadow-xs hover:opacity-95 cursor-pointer"
            >
              Next Page <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#3B82F6] text-white text-xs font-bold shadow-xs hover:opacity-95"
            >
              Proceed to Login <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </footer>
    </div>
  );
};
