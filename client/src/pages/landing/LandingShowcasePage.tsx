import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookMarked,
  BookOpen,
  Building2,
  Calculator,
  Calendar,
  Check,
  CheckCircle2,
  CreditCard,
  FileCheck,
  GraduationCap,
  HeartHandshake,
  Home,
  Layers,
  Lock,
  LogIn,
  Palette,
  PanelsTopLeft,
  Receipt,
  School,
  ShieldCheck,
  Smartphone,
  UserPlus,
  Users,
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
    icon: ShieldCheck,
    theme: {
      top: '#078653',
      bg: 'linear-gradient(180deg, #ECFDF5 0%, #FFFFFF 42%)',
      border: '#A7F3D0',
      iconBg: '#D1FAE5',
      iconFg: '#078653',
      badgeBg: '#078653',
      badgeFg: '#FFFFFF',
      actionFg: '#078653',
    },
    desc: 'Platform controller: onboard schools, configure monthly/yearly pricing, verify payments & grant/suspend access.',
  },
  {
    role: 'Institution Admin',
    code: 'INSTITUTION_ADMIN',
    icon: School,
    theme: {
      top: '#292D32',
      bg: 'linear-gradient(180deg, #F1F5F9 0%, #FFFFFF 42%)',
      border: '#CBD5E1',
      iconBg: '#292D32',
      iconFg: '#FFFFFF',
      badgeBg: '#292D32',
      badgeFg: '#FFFFFF',
      actionFg: '#292D32',
    },
    desc: 'Full school governance: upload custom School Logo, configure campus identity, manage staff/students & parent approvals.',
  },
  {
    role: 'Principal',
    code: 'PRINCIPAL',
    icon: GraduationCap,
    theme: {
      top: '#0D9488',
      bg: 'linear-gradient(180deg, #F0FDFA 0%, #FFFFFF 42%)',
      border: '#99F6E4',
      iconBg: '#CCFBF1',
      iconFg: '#0F766E',
      badgeBg: '#0F766E',
      badgeFg: '#FFFFFF',
      actionFg: '#0F766E',
    },
    desc: 'Executive academic KPIs, exam schedules, parent approvals, leaves desk, staff overview, and verified certificates.',
  },
  {
    role: 'Teacher / Faculty',
    code: 'TEACHER',
    icon: BookOpen,
    theme: {
      top: '#D97706',
      bg: 'linear-gradient(180deg, #FFFBEB 0%, #FFFFFF 42%)',
      border: '#FDE68A',
      iconBg: '#FEF3C7',
      iconFg: '#B45309',
      badgeBg: '#D97706',
      badgeFg: '#FFFFFF',
      actionFg: '#B45309',
    },
    desc: 'Class/subject allocations, daily attendance marking, homework grading, marksheets, and direct parent messaging.',
  },
  {
    role: 'Accountant',
    code: 'ACCOUNTANT',
    icon: Receipt,
    theme: {
      top: '#059669',
      bg: 'linear-gradient(180deg, #ECFDF5 0%, #FFFFFF 42%)',
      border: '#6EE7B7',
      iconBg: '#D1FAE5',
      iconFg: '#047857',
      badgeBg: '#059669',
      badgeFg: '#FFFFFF',
      actionFg: '#047857',
    },
    desc: 'Fee structures, automated student invoices, cash/UPI collection, dynamic school-logo PDF receipts, refunds & expense ledger.',
  },
  {
    role: 'Librarian',
    code: 'LIBRARIAN',
    icon: BookMarked,
    theme: {
      top: '#E11D48',
      bg: 'linear-gradient(180deg, #FFF1F2 0%, #FFFFFF 42%)',
      border: '#FECDD3',
      iconBg: '#FFE4E6',
      iconFg: '#BE123C',
      badgeBg: '#E11D48',
      badgeFg: '#FFFFFF',
      actionFg: '#BE123C',
    },
    desc: 'Book catalog, issue/return renewals, overdue fine tracking, lost/damaged incident reporting, and receipt printing.',
  },
  {
    role: 'Hostel Warden',
    code: 'WARDEN',
    icon: Home,
    theme: {
      top: '#7C3AED',
      bg: 'linear-gradient(180deg, #F5F3FF 0%, #FFFFFF 42%)',
      border: '#DDD6FE',
      iconBg: '#EDE9FE',
      iconFg: '#6D28D9',
      badgeBg: '#7C3AED',
      badgeFg: '#FFFFFF',
      actionFg: '#6D28D9',
    },
    desc: 'Hostel blocks & bed capacity, resident allocation, night attendance, outpass approvals, mess menu, and visitor logs.',
  },
  {
    role: 'Student',
    code: 'STUDENT',
    icon: Award,
    theme: {
      top: '#EA580C',
      bg: 'linear-gradient(180deg, #FFF7ED 0%, #FFFFFF 42%)',
      border: '#FED7AA',
      iconBg: '#FFEDD5',
      iconFg: '#C2410C',
      badgeBg: '#EA580C',
      badgeFg: '#FFFFFF',
      actionFg: '#C2410C',
    },
    desc: 'Attendance analytics, live timetable, assignment uploads, report cards, fee dues & downloadable receipts (Web + Mobile).',
  },
  {
    role: 'Parent / Guardian',
    code: 'PARENT',
    icon: HeartHandshake,
    theme: {
      top: '#16A34A',
      bg: 'linear-gradient(180deg, #F0FDF4 0%, #FFFFFF 42%)',
      border: '#BBF7D0',
      iconBg: '#DCFCE7',
      iconFg: '#15803D',
      badgeBg: '#16A34A',
      badgeFg: '#FFFFFF',
      actionFg: '#15803D',
    },
    desc: 'Approved child linking, fee payments, downloadable receipts, attendance tracking, leave requests & teacher chat.',
  },
];

const MODULE_SUITES = [
  {
    title: 'Academics, Classes & Exams',
    tag: 'Academics Suite',
    icon: GraduationCap,
    theme: {
      top: '#078653',
      bg: 'linear-gradient(180deg, #ECFDF5 0%, #FFFFFF 38%)',
      border: '#A7F3D0',
      iconBg: '#D1FAE5',
      iconFg: '#078653',
      badgeBg: '#078653',
      badgeFg: '#FFFFFF',
    },
    items: [
      'Bulk Class 5–10 section builders & teacher allocations',
      'Editable Day-Time Weekly Timetable matrix',
      'Attendance registers with automated percentage maps',
      'Exam schedules, subject grading & branded PDF report cards',
    ],
  },
  {
    title: 'Treasury & Branded Receipts',
    tag: 'Finance & Audit',
    icon: Receipt,
    theme: {
      top: '#D97706',
      bg: 'linear-gradient(180deg, #FFFBEB 0%, #FFFFFF 38%)',
      border: '#FDE68A',
      iconBg: '#FEF3C7',
      iconFg: '#B45309',
      badgeBg: '#D97706',
      badgeFg: '#FFFFFF',
    },
    items: [
      'School-specific logo, address, affiliation & signatory on every PDF',
      'Fee structures, invoice generation, scholarships & fee refunds',
      'Voucher expense tracking & real-time MIS financial statements',
      'Verified Document Vault with statutory certificates',
    ],
  },
  {
    title: 'Library, Hostel & Transport',
    tag: 'Campus Operations',
    icon: Home,
    theme: {
      top: '#7C3AED',
      bg: 'linear-gradient(180deg, #F5F3FF 0%, #FFFFFF 38%)',
      border: '#DDD6FE',
      iconBg: '#EDE9FE',
      iconFg: '#6D28D9',
      badgeBg: '#7C3AED',
      badgeFg: '#FFFFFF',
    },
    items: [
      'Book issue/return circulation with overdue fine receipts',
      'Hostel rooms, resident beds, night curfew attendance & outpasses',
      'Weekly dining mess schedules & campus visitor pass registry',
      'Transport fleet, routes & Day Scholar vs Hostel segmentation',
    ],
  },
  {
    title: 'Live Communication & Mobile',
    tag: 'Web + Expo Sync',
    icon: Smartphone,
    theme: {
      top: '#0D9488',
      bg: 'linear-gradient(180deg, #F0FDFA 0%, #FFFFFF 38%)',
      border: '#99F6E4',
      iconBg: '#CCFBF1',
      iconFg: '#0F766E',
      badgeBg: '#0F766E',
      badgeFg: '#FFFFFF',
    },
    items: [
      'Institution-isolated SSE real-time notices & parent-teacher chat',
      'Expo React Native Mobile App for Teachers, Staff, Students & Parents',
      'Offline-resilient API handling with JWT refresh session rotation',
      'One-click CSV & PDF exports across operations & analytics',
    ],
  },
];

const LAUNCH_STEPS = [
  {
    step: 'STEP 01',
    title: '1. School Registration & Package',
    meta: 'Instant Self-Serve Onboarding',
    icon: Building2,
    theme: {
      top: '#078653',
      bg: 'linear-gradient(180deg, #ECFDF5 0%, #FFFFFF 44%)',
      border: '#A7F3D0',
      iconBg: '#D1FAE5',
      iconFg: '#078653',
      badgeBg: '#078653',
      badgeFg: '#FFFFFF',
    },
    desc: 'Choose a Monthly or Yearly plan and register as an Institution Admin, or join your existing campus with your School Code.',
  },
  {
    step: 'STEP 02',
    title: '2. Super Admin Verification',
    meta: 'Tenant Isolation Provisioned',
    icon: CreditCard,
    theme: {
      top: '#292D32',
      bg: 'linear-gradient(180deg, #F1F5F9 0%, #FFFFFF 44%)',
      border: '#CBD5E1',
      iconBg: '#292D32',
      iconFg: '#FFFFFF',
      badgeBg: '#292D32',
      badgeFg: '#FFFFFF',
    },
    desc: 'Platform Super Admin verifies subscription payment, grants instant institution access, and monitors all campuses centrally.',
  },
  {
    step: 'STEP 03',
    title: '3. Branded Operations',
    meta: 'Dynamic Web & Mobile Sync',
    icon: FileCheck,
    theme: {
      top: '#D97706',
      bg: 'linear-gradient(180deg, #FFFBEB 0%, #FFFFFF 44%)',
      border: '#FDE68A',
      iconBg: '#FEF3C7',
      iconFg: '#B45309',
      badgeBg: '#D97706',
      badgeFg: '#FFFFFF',
    },
    desc: 'Upload your School Logo & campus contact info once — Web & Mobile fee receipts and certificates adapt dynamically.',
  },
];

const DEFAULT_CAMPUS_IMAGE = '/default-campus.jpg';

const HERO_LINE_1_WORDS = ['One', 'Intelligent', 'ERP', 'for', 'Every'];
const HERO_LINE_2_WORDS = ['School', '&', 'Every', 'Role.'];

const AnimatedHeroLine: React.FC<{ words: string[]; startCharIndex: number }> = ({ words, startCharIndex }) => {
  let cursor = startCharIndex;
  return (
    <>
      {words.map((word, wIdx) => {
        const chars = word.split('');
        return (
          <React.Fragment key={`${word}-${wIdx}`}>
            <span className="inline-block whitespace-nowrap text-[#292D32]">
              {chars.map((ch, cIdx) => {
                const delayMs = cursor * 18;
                cursor += 1;
                return (
                  <span
                    key={`${cIdx}-${ch}`}
                    className="hero-letter text-[#292D32]"
                    style={{ animationDelay: `${delayMs}ms` }}
                  >
                    {ch}
                  </span>
                );
              })}
            </span>
            {wIdx < words.length - 1 && ' '}
          </React.Fragment>
        );
      })}
    </>
  );
};

export const LandingShowcasePage: React.FC = () => {
  const { user, institution, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [heroAnimKey, setHeroAnimKey] = useState<number>(0);
  const [activePage, setActivePage] = useState<number>(0);

  // Tenant-scoped campus image for landing hero bottom-right showcase
  const [campusImageUrl, setCampusImageUrl] = useState<string>('');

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
        es.addEventListener('overview_campus_updated', () => {
          window.dispatchEvent(new Event('eduos_institution_settings_updated'));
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

  const fetchCampusImage = useCallback(async () => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const schoolParam = searchParams.get('school') || searchParams.get('institutionCode') || '';

      if (isAuthenticated && !schoolParam) {
        if (institution?.campusImage) {
          setCampusImageUrl(institution.campusImage);
          return;
        }
      }

      const res = await API.get('/institutions/public/campus-image', {
        params: schoolParam ? { school: schoolParam } : undefined,
      });
      const fetched = typeof res.data?.campusImage === 'string' ? res.data.campusImage : '';
      setCampusImageUrl(fetched);
    } catch {
      setCampusImageUrl('');
    }
  }, [isAuthenticated, institution?.campusImage]);

  useEffect(() => {
    fetchCampusImage();
    const handleBrandingSync = () => {
      fetchCampusImage();
    };
    window.addEventListener('eduos_institution_settings_updated', handleBrandingSync);
    return () => window.removeEventListener('eduos_institution_settings_updated', handleBrandingSync);
  }, [fetchCampusImage]);

  const resolvedCampusImage =
    (isAuthenticated && institution?.campusImage) || campusImageUrl || DEFAULT_CAMPUS_IMAGE;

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
    <div className="min-h-screen bg-[#F8FAFC] text-[#292D32] flex flex-col relative overflow-x-clip">
      {/* Clean ambient floating mint backdrop waves */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="hero-orb-float absolute -top-32 right-[-8%] w-[640px] h-[640px] rounded-full bg-[#D1FAE5]/45 blur-3xl" />
        <div
          className="hero-orb-float absolute bottom-[-120px] right-[4%] w-[720px] h-[420px] rounded-full bg-[#D1FAE5]/55 blur-3xl"
          style={{ animationDelay: '3s' }}
        />
        <div
          className="hero-orb-float absolute top-[22%] left-[-10%] w-[420px] h-[420px] rounded-full bg-[#D1FAE5]/25 blur-3xl"
          style={{ animationDelay: '6s' }}
        />
      </div>

      {showSplash && (
        <SplashScreen
          onComplete={() => {
            setShowSplash(false);
            setHeroAnimKey((k) => k + 1);
          }}
        />
      )}

      {/* Upper Persistent Navigation Header with Login & Sign Up */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActivePage(0)}
            className="flex items-center gap-2.5 text-left cursor-pointer shrink-0"
          >
            <img
              src="/logo.png"
              alt="Edu Sync AI"
              className="w-9 h-9 rounded-xl object-contain bg-white border border-[#D1FAE5] p-0.5 shadow-xs"
            />
            <div>
              <p className="text-sm font-black tracking-tight text-[#292D32] leading-none">
                Edu Sync <span className="text-[#078653]">AI</span>
              </p>
              <p className="text-[10px] font-bold text-[#64748B] mt-0.5 hidden sm:block">
                Multi-Tenant Campus ERP
              </p>
            </div>
          </button>

          {/* Multi-Page Switcher in Header */}
          <nav className="hidden lg:flex items-center gap-1 bg-[#F8FAFC] p-1 rounded-full border border-[#E2E8F0] shadow-2xs">
            {SHOWCASE_PAGES.map((p) => {
              const isCurrent = activePage === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActivePage(p.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-[#078653] text-white shadow-sm shadow-[#078653]/25'
                      : 'text-[#292D32] hover:text-[#078653] hover:bg-white'
                  }`}
                >
                  {p.id + 1}. {p.short}
                </button>
              );
            })}
          </nav>

          {/* Upper-Right Auth Controls: 30-day Demo / Login / Sign Up */}
          <div className="flex items-center gap-2 shrink-0">
            {isAuthenticated && user ? (
              <PillButton variant="green" size="sm" onClick={handleDashboardRedirect} icon={<ArrowRight className="w-3.5 h-3.5" />}>
                Open Dashboard
              </PillButton>
            ) : (
              <>
                <Link
                  to="/demo-request"
                  className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] text-[#078653] text-xs font-extrabold transition-all hover:bg-[#D1FAE5]"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  30-day Demo
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#292D32] text-xs font-bold transition-all shadow-2xs"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#078653]" />
                  Login
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#078653] to-[#10B981] hover:opacity-95 text-white text-xs font-bold shadow-md shadow-[#078653]/20 transition-all"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile/Tablet Page Stepper Bar */}
        <div className="lg:hidden border-t border-[#E2E8F0] px-3 py-2 flex items-center gap-1.5 overflow-x-auto bg-white">
          {SHOWCASE_PAGES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActivePage(p.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer transition-all ${
                activePage === p.id
                  ? 'bg-[#078653] text-white'
                  : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#292D32]'
              }`}
            >
              {p.id + 1}. {p.short}
            </button>
          ))}
        </div>
      </header>

      {/* Main Multi-Page Content Viewport */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-6">
        {/* Top Page Breadcrumb & Live Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white border border-[#E2E8F0] text-[11px] font-extrabold text-[#292D32] shadow-2xs">
            <Layers className="w-3.5 h-3.5 text-[#078653]" />
            Page {activePage + 1} of {SHOWCASE_PAGES.length} — {SHOWCASE_PAGES[activePage].title}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSplash(true)}
              className="text-[11px] font-bold text-[#64748B] hover:text-[#078653] cursor-pointer transition-colors"
            >
              Replay Splash
            </button>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border transition-all ${
                liveSyncPulse
                  ? 'bg-[#D1FAE5] text-[#078653] border-[#078653] scale-105'
                  : 'bg-white text-[#64748B] border-[#E2E8F0]'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-[#078653] animate-pulse" />
              {liveSyncPulse ? 'Pricing Updated Live!' : 'Live Cloud Connected'}
            </span>
          </div>
        </div>

        {/* PAGE 1: PLATFORM OVERVIEW */}
        {activePage === 0 && (
          <div key={`hero-${heroAnimKey}`} className="relative">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
              {/* Left Column: Hero Headline (Letter Animation), Description, CTAs & 4 Feature Cards */}
              <div className="lg:col-span-7 space-y-5 lg:pt-2">
                <div
                  className="hero-stagger inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#D1FAE5] text-[#078653] text-xs font-extrabold border border-[#A7F3D0]/80 shadow-2xs"
                  style={{ animationDelay: '30ms' }}
                >
                  <PanelsTopLeft className="w-3.5 h-3.5 text-[#078653]" />
                  <span>Multi-Tenant SaaS • Web &amp; Mobile Unified</span>
                </div>

                <div>
                  <h1 className="text-3xl sm:text-[42px] lg:text-[48px] font-black text-[#292D32] tracking-tight leading-[1.14] max-w-[650px]">
                    <AnimatedHeroLine words={HERO_LINE_1_WORDS} startCharIndex={0} />
                    <br className="hidden sm:inline" />{' '}
                    <AnimatedHeroLine words={HERO_LINE_2_WORDS} startCharIndex={28} />
                    <span
                      className="hero-stagger hero-dot-pulse inline-block w-2.5 h-2.5 rounded-full bg-[#078653] ml-2 align-baseline"
                      style={{ animationDelay: '780ms' }}
                      aria-hidden="true"
                    />
                  </h1>
                  <div
                    className="hero-underline-draw mt-3 h-[3px] w-28 sm:w-36 rounded-full bg-[#078653]"
                    style={{ animationDelay: '520ms' }}
                    aria-hidden="true"
                  />
                </div>

                <p
                  className="hero-stagger text-sm sm:text-base text-[#64748B] font-medium leading-relaxed max-w-2xl"
                  style={{ animationDelay: '500ms' }}
                >
                  Edu Sync AI powers isolated multi-tenant campuses from a single platform — complete with Super Admin
                  subscription licensing, 9 specialized portals, custom school logos on receipts &amp; certificates, and
                  real-time sync across Web and Expo Mobile apps.
                </p>

                <div
                  className="hero-stagger flex flex-wrap items-center gap-3.5 pt-2"
                  style={{ animationDelay: '620ms' }}
                >
                  <PillButton
                    variant="green"
                    size="lg"
                    className="cta-shine hover:-translate-y-0.5 active:scale-[0.98]"
                    onClick={() => setActivePage(3)}
                    icon={<Calculator className="w-4 h-4" />}
                  >
                    Explore Monthly &amp; Yearly Pricing
                  </PillButton>
                  <PillButton
                    variant="charcoal"
                    size="lg"
                    className="hover:-translate-y-0.5 active:scale-[0.98]"
                    onClick={() => setActivePage(1)}
                    icon={<ArrowRight className="w-4 h-4" />}
                  >
                    View All 9 Portals
                  </PillButton>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 pt-4">
                  {[
                    { label: 'Role Portals', val: '9 Roles', icon: Users },
                    { label: 'Data Isolation', val: '100% Tenant', icon: ShieldCheck },
                    { label: 'Branded PDFs', val: 'Dynamic Logo', icon: Palette },
                    { label: 'Platforms', val: 'Web + Mobile', icon: Smartphone },
                  ].map((item, idx) => {
                    const FeatureIcon = item.icon;
                    return (
                      <div
                        key={item.label}
                        className="hero-stagger group p-3 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs hover:shadow-lg hover:shadow-[#078653]/10 hover:-translate-y-1 hover:border-[#A7F3D0] transition-all duration-300 flex items-center gap-2.5 cursor-default"
                        style={{ animationDelay: `${700 + idx * 85}ms` }}
                      >
                        <div className="w-8 h-8 rounded-xl bg-[#D1FAE5]/75 text-[#078653] flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                          <FeatureIcon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-black text-[#292D32] leading-tight">{item.val}</p>
                          <p className="text-[11px] font-semibold text-[#64748B] leading-tight mt-0.5">{item.label}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Multi-Tenant SaaS Isolation Card + School Campus Photograph */}
              <div className="lg:col-span-5 space-y-5">
                <div className="hero-slide-right" style={{ animationDelay: '320ms' }}>
                  <div className="kpi-animated-border kpi-emerald">
                    <div className="rounded-[1.38rem] bg-white p-5 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-[#078653]">
                        Multi-Tenant SaaS Isolation
                      </span>
                      <ShieldCheck className="w-5 h-5 text-[#078653] kpi-icon-float" />
                    </div>

                    <div
                      className="hero-stagger p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5 text-xs hover:border-[#A7F3D0] transition-colors"
                      style={{ animationDelay: '480ms' }}
                    >
                      <div className="flex items-center justify-between font-bold text-[#292D32]">
                        <span>Super Admin Control Plane</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#D1FAE5] text-[#078653] text-[10px] font-extrabold">
                          Platform Owner
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] leading-relaxed">
                        Manages School onboarding, Monthly/Yearly subscription packages, payment verification, and instant access gating.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div
                        className="hero-stagger group p-3.5 rounded-2xl bg-[#ECFDF5] border border-[#D1FAE5] hover:-translate-y-0.5 hover:shadow-md hover:border-[#078653]/40 transition-all duration-300"
                        style={{ animationDelay: '580ms' }}
                      >
                        <div className="flex items-center gap-1.5 font-black text-[#292D32]">
                          <School className="w-3.5 h-3.5 text-[#078653] shrink-0 transition-transform group-hover:scale-110" />
                          <span>School A (SCH-A)</span>
                        </div>
                        <p className="text-[10px] text-[#64748B] mt-1.5 leading-relaxed">
                          Isolated students, fees, Logo A receipts &amp; Admin A.
                        </p>
                      </div>
                      <div
                        className="hero-stagger group p-3.5 rounded-2xl bg-[#ECFDF5] border border-[#D1FAE5] hover:-translate-y-0.5 hover:shadow-md hover:border-[#078653]/40 transition-all duration-300"
                        style={{ animationDelay: '680ms' }}
                      >
                        <div className="flex items-center gap-1.5 font-black text-[#292D32]">
                          <School className="w-3.5 h-3.5 text-[#078653] shrink-0 transition-transform group-hover:scale-110" />
                          <span>School B (SCH-B)</span>
                        </div>
                        <p className="text-[10px] text-[#64748B] mt-1.5 leading-relaxed">
                          Isolated records, Logo B certificates &amp; Admin B.
                        </p>
                      </div>
                    </div>
                  </div>
                  </div>
                </div>

                {/* Blended Bottom-Right School / College Campus Visual with gentle Ken Burns motion */}
                <div
                  className="campus-image-enter group relative rounded-3xl overflow-hidden border border-[#E2E8F0] bg-[#ECFDF5]/60 shadow-md hover:shadow-xl hover:shadow-[#078653]/12 transition-shadow duration-500"
                  style={{ animationDelay: '600ms' }}
                >
                  <img
                    src={resolvedCampusImage}
                    alt="School Campus"
                    className="campus-ken-burns w-full h-[225px] sm:h-[250px] object-cover object-center block transition-transform duration-700 group-hover:scale-[1.08]"
                    onError={(e) => {
                      if (e.currentTarget.src !== `${window.location.origin}${DEFAULT_CAMPUS_IMAGE}`) {
                        e.currentTarget.src = DEFAULT_CAMPUS_IMAGE;
                      }
                    }}
                  />
                  {/* Subtle edge blend into surrounding mint hero wash */}
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(248,250,252,0.45) 0%, rgba(248,250,252,0) 22%), linear-gradient(180deg, rgba(248,250,252,0.35) 0%, rgba(248,250,252,0) 24%, rgba(209,250,229,0.22) 100%)',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PAGE 2: ALL 9 ROLE PORTALS */}
        {activePage === 1 && (
          <div className="space-y-6 animate-fade-in">
            <div className="page-header-reveal flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl sm:text-3xl font-black text-[#292D32] tracking-tight">
                  9 Dedicated Role-Based Portals
                </h2>
                <div className="hero-underline-draw mt-2 h-[3px] w-20 rounded-full bg-[#078653]" style={{ animationDelay: '180ms' }} />
                <p className="text-xs sm:text-sm text-[#64748B] font-medium mt-2">
                  Every campus stakeholder gets purpose-built dashboards, workflows, and permissions — including Super Admin &amp; Institution Admin.
                </p>
              </div>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#078653] hover:underline shrink-0"
              >
                Register with Any Role <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {ROLE_PORTALS.map((item, idx) => {
                const RoleIcon = item.icon;
                const t = item.theme;
                return (
                  <div
                    key={item.code}
                    className="hero-stagger exec-card-sheen group rounded-2xl p-5 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between gap-4"
                    style={{
                      animationDelay: `${idx * 65}ms`,
                      background: t.bg,
                      border: `1px solid ${t.border}`,
                      borderTop: `4px solid ${t.top}`,
                    }}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3 shadow-2xs"
                            style={{ backgroundColor: t.iconBg, color: t.iconFg }}
                          >
                            <RoleIcon className="w-4 h-4" />
                          </div>
                          <span className="text-sm font-black text-[#292D32] truncate">{item.role}</span>
                        </div>
                        <span
                          className="font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0 shadow-2xs"
                          style={{ backgroundColor: t.badgeBg, color: t.badgeFg }}
                        >
                          {item.code}
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B] leading-relaxed">{item.desc}</p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-[#E2E8F0]/75 text-[11px] font-bold">
                      <span className="text-[#078653] inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Access Controlled
                      </span>
                      <Link
                        to="/login"
                        className="hover:underline inline-flex items-center gap-1 transition-transform group-hover:translate-x-0.5"
                        style={{ color: t.actionFg }}
                      >
                        Sign In →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* PAGE 3: COMPLETE MODULES & SUITES */}
        {activePage === 2 && (
          <div className="space-y-6 animate-fade-in">
            <div className="page-header-reveal flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl sm:text-3xl font-black text-[#292D32] tracking-tight">
                  Complete School &amp; College Management Suites
                </h2>
                <div className="hero-underline-draw mt-2 h-[3px] w-24 rounded-full bg-[#078653]" style={{ animationDelay: '180ms' }} />
                <p className="text-xs sm:text-sm text-[#64748B] font-medium mt-2">
                  Everything from admissions and timetables to fee receipts, hostel wardens, library circulation, and transport routes.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D1FAE5] text-[#078653] text-[11px] font-extrabold border border-[#A7F3D0] shrink-0 self-start sm:self-auto">
                <Layers className="w-3.5 h-3.5" /> 4 Integrated Suites
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {MODULE_SUITES.map((suite, idx) => {
                const Icon = suite.icon;
                const t = suite.theme;
                return (
                  <div
                    key={suite.title}
                    className="hero-stagger exec-card-sheen group rounded-2xl p-6 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 space-y-4"
                    style={{
                      animationDelay: `${idx * 90}ms`,
                      background: t.bg,
                      border: `1px solid ${t.border}`,
                      borderTop: `4px solid ${t.top}`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3 shadow-2xs"
                          style={{ backgroundColor: t.iconBg, color: t.iconFg }}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <h3 className="text-base font-black text-[#292D32] truncate">{suite.title}</h3>
                      </div>
                      <span
                        className="text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0 shadow-2xs"
                        style={{ backgroundColor: t.badgeBg, color: t.badgeFg }}
                      >
                        {suite.tag}
                      </span>
                    </div>
                    <ul className="space-y-2.5 pt-1">
                      {suite.items.map((point, pIdx) => (
                        <li
                          key={point}
                          className="list-item-slide flex items-start gap-2.5 text-xs text-[#64748B] font-medium"
                          style={{ animationDelay: `${idx * 90 + 140 + pIdx * 55}ms` }}
                        >
                          <Check className="w-4 h-4 shrink-0 mt-0.5" style={{ color: t.top }} />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>

            <div
              className="hero-stagger exec-card-sheen rounded-3xl p-6 bg-gradient-to-r from-[#292D32] via-[#1B3B2B] to-[#078653] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg"
              style={{ animationDelay: '380ms' }}
            >
              <div className="space-y-1">
                <p className="text-sm sm:text-base font-black">Every Receipt &amp; Certificate Dynamically Branded</p>
                <p className="text-xs text-[#D1FAE5]">
                  When an Institution Admin uploads their school logo &amp; details, every Web &amp; Mobile PDF reflects it automatically.
                </p>
              </div>
              <PillButton
                variant="outline"
                size="sm"
                onClick={() => setActivePage(3)}
                className="cta-shine bg-white text-[#292D32] border-white hover:-translate-y-0.5 shrink-0"
              >
                See Live Pricing →
              </PillButton>
            </div>
          </div>
        )}

        {/* PAGE 4: LIVE MONTHLY/YEARLY PACKAGES + REAL-TIME PRICING CALCULATOR */}
        {activePage === 3 && (
          <div className="space-y-8 animate-fade-in">
            <div className="page-header-reveal flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D1FAE5] text-[#078653] text-[11px] font-extrabold mb-2">
                  <Zap className="w-3.5 h-3.5 text-[#078653]" />
                  Synced Live with Super Admin Pricing Control
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-[#292D32] tracking-tight">
                  Monthly &amp; Yearly Institution Packages
                </h2>
                <div className="hero-underline-draw mt-2 h-[3px] w-24 rounded-full bg-[#078653]" style={{ animationDelay: '180ms' }} />
                <p className="text-xs sm:text-sm text-[#64748B] font-medium mt-2">
                  Transparent per-campus pricing. Updates automatically whenever the Platform Super Admin adjusts package rates.
                </p>
              </div>

              {/* Animated Billing Cycle Switch */}
              <div className="inline-flex items-center p-1.5 rounded-full bg-white border border-[#E2E8F0] shadow-sm self-start md:self-auto">
                <button
                  type="button"
                  onClick={() => setBillingCycle('MONTHLY')}
                  className={`px-4 py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                    billingCycle === 'MONTHLY'
                      ? 'bg-[#292D32] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#292D32]'
                  }`}
                >
                  Monthly Billing
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('YEARLY')}
                  className={`px-4 py-2 rounded-full text-xs font-extrabold transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                    billingCycle === 'YEARLY'
                      ? 'bg-gradient-to-r from-[#078653] to-[#10B981] text-white shadow-sm'
                      : 'text-[#64748B] hover:text-[#292D32]'
                  }`}
                >
                  Yearly Billing
                  <span className="px-2 py-0.5 rounded-full bg-amber-300 text-[#292D32] text-[10px] font-black">
                    Save 20%
                  </span>
                </button>
              </div>
            </div>

            {/* Package Cards */}
            {plansLoading && plans.length === 0 ? (
              <div className="card-3d p-12 text-center text-xs font-bold text-slate-500">
                Loading live packages from Super Admin pricing database...
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {plans.map((plan) => {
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
                      className={`exec-card-sheen h-full rounded-[1.35rem] bg-white p-6 flex flex-col justify-between gap-5 cursor-pointer transition-all duration-300 ${
                        isSelected && !plan.isPopular ? 'ring-2 ring-[#D1FAE5]' : ''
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
                                  ? 'bg-[#D1FAE5] text-[#078653]'
                                  : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#292D32]'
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
                              className="text-3xl font-black text-slate-900 tracking-tight"
                            />
                            <span className="text-xs font-bold text-slate-500">
                              /{billingCycle === 'YEARLY' ? 'year' : 'month'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between mt-1.5 text-[11px] font-semibold">
                            <span className="text-slate-500">
                              Eq. <AnimatedNumber value={monthlyEquivalent} prefix={plan.currencySymbol || '₹'} />/mo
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
                        variant="green"
                        size="sm"
                        className="w-full cta-shine py-2.5 text-xs sm:text-[13px]"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectPlanForSignup(plan);
                        }}
                        icon={<ArrowRight className="w-4 h-4" />}
                      >
                        Choose {plan.name} &amp; Sign Up
                      </PillButton>
                    </div>
                  );

                  const planIdx = plans.indexOf(plan);

                  return (
                    <div
                      key={plan._id}
                      className="hero-stagger h-full"
                      style={{ animationDelay: `${planIdx * 100}ms` }}
                    >
                      <div className="kpi-animated-border kpi-emerald h-full">
                        {cardBody}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Real-Time Interactive Pricing Calculator Studio */}
            <div className="hero-stagger" style={{ animationDelay: '240ms' }}>
              <div className="kpi-animated-border kpi-emerald">
                <div
                  className="exec-card-sheen rounded-[1.35rem] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
                  style={{ background: 'linear-gradient(145deg, #FFFFFF 0%, #ECFDF5 100%)' }}
                >
                <div className="lg:col-span-7 space-y-5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-[#D1FAE5] text-[#078653] flex items-center justify-center shadow-2xs">
                      <Calculator className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-[#292D32]">Real-Time Cost &amp; Savings Calculator</h3>
                      <p className="text-xs text-[#64748B] font-medium">
                        Adjust your student count, campuses, and billing cycle to see live investment metrics
                      </p>
                    </div>
                  </div>

                  {/* Tier Quick Picker */}
                  <div>
                    <label className="block text-xs font-bold text-[#292D32] mb-2">1. Select Package Tier</label>
                    <div className="flex flex-wrap gap-2">
                      {plans.map((p) => (
                        <button
                          key={p.code}
                          type="button"
                          onClick={() => setSelectedPlanCode(p.code)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            activePlan?.code === p.code
                              ? 'bg-[#078653] text-white border-[#078653] shadow-xs'
                              : 'bg-white text-[#292D32] border-[#A7F3D0] hover:bg-[#ECFDF5]'
                          }`}
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Student Slider */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-[#292D32]">2. Enrolled Students per Campus</span>
                      <span className="font-mono text-[#078653] bg-[#D1FAE5] px-2.5 py-0.5 rounded-full">
                        {calcStudents.toLocaleString('en-IN')} Students
                      </span>
                    </div>
                    <input
                      type="range"
                      min={100}
                      max={6000}
                      step={50}
                      value={calcStudents}
                      onChange={(e) => setCalcStudents(Number(e.target.value))}
                      className="w-full accent-[#078653] cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] font-semibold text-[#64748B]">
                      <span>100 Students</span>
                      <span>
                        Included: {activePlan?.includedStudents || 300} • Extra: {calcResult.extraStudents}
                      </span>
                      <span>6,000 Students</span>
                    </div>
                  </div>

                  {/* Campuses Stepper */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                    <div>
                      <p className="text-xs font-bold text-[#292D32]">3. Number of Schools / Campuses</p>
                      <p className="text-[11px] text-[#64748B]">Each school receives isolated data &amp; custom receipt logo</p>
                    </div>
                    <div className="inline-flex items-center gap-3 bg-[#D1FAE5]/75 border border-[#A7F3D0] px-3 py-1.5 rounded-full">
                      <button
                        type="button"
                        onClick={() => setCalcCampuses((c) => Math.max(1, c - 1))}
                        className="w-7 h-7 rounded-full bg-white font-black text-[#292D32] shadow-2xs hover:bg-[#ECFDF5] cursor-pointer transition-colors"
                      >
                        -
                      </button>
                      <span className="text-sm font-black w-8 text-center text-[#292D32]">{calcCampuses}</span>
                      <button
                        type="button"
                        onClick={() => setCalcCampuses((c) => Math.min(25, c + 1))}
                        className="w-7 h-7 rounded-full bg-white font-black text-[#292D32] shadow-2xs hover:bg-[#ECFDF5] cursor-pointer transition-colors"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Animated Calculation Output Card */}
                <div
                  className="lg:col-span-5 rounded-3xl text-white p-6 space-y-5 shadow-xl shadow-[#078653]/25"
                  style={{ background: 'linear-gradient(145deg, #065F46 0%, #078653 55%, #047857 100%)' }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#D1FAE5]">
                      Live Calculated Quote
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-white text-[10px] font-bold">
                      {billingCycle}
                    </span>
                  </div>

                  <div>
                    <p className="text-xs text-[#D1FAE5] font-semibold">Total {billingCycle === 'YEARLY' ? 'Annual' : 'Monthly'} Payable</p>
                    <div className="flex items-baseline gap-1.5 mt-1">
                      <AnimatedNumber
                        value={calcResult.payable}
                        prefix={currency}
                        className="text-4xl font-black tracking-tight text-white"
                      />
                      <span className="text-xs text-[#D1FAE5]">/{billingCycle === 'YEARLY' ? 'yr' : 'mo'}</span>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-3 border-t border-white/15 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#D1FAE5]">Base Package ({calcCampuses} campus):</span>
                      <AnimatedNumber value={calcResult.base} prefix={currency} className="font-bold text-white" />
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#D1FAE5]">Extra Student Capacity ({calcResult.extraStudents}):</span>
                      <AnimatedNumber value={calcResult.overage} prefix={currency} className="font-bold text-white" />
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#D1FAE5]">Effective Cost / Student / Mo:</span>
                      <AnimatedNumber value={calcResult.perStudentMo} prefix={currency} decimals={2} className="font-bold text-[#A7F3D0]" />
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#D1FAE5]">Annual Savings on Yearly Plan:</span>
                      <AnimatedNumber value={calcResult.annualSavings} prefix={currency} className="font-extrabold text-[#FDE68A]" />
                    </div>
                  </div>

                  <PillButton
                    variant="outline"
                    size="md"
                    className="cta-shine w-full !bg-white !text-[#078653] !border-white hover:!bg-[#ECFDF5] font-extrabold shadow-md"
                    onClick={() => activePlan && handleSelectPlanForSignup(activePlan)}
                    icon={<ArrowRight className="w-4 h-4" />}
                  >
                    Register School with {activePlan?.name || 'Selected'} Plan
                  </PillButton>
                </div>
              </div>
              </div>
            </div>
          </div>
        )}

        {/* PAGE 5: MULTI-TENANT SECURITY & LAUNCH */}
        {activePage === 4 && (
          <div className="space-y-6 animate-fade-in">
            <div className="kpi-animated-border kpi-emerald">
              <div className="rounded-[1.38rem] p-6 sm:p-8 bg-white space-y-6">
                <div className="page-header-reveal max-w-2xl space-y-2.5">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D1FAE5] text-[#078653] text-xs font-extrabold border border-[#A7F3D0]">
                    <Lock className="w-3.5 h-3.5 text-[#078653]" /> Enterprise Multi-Tenant Readiness
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black text-[#292D32] tracking-tight">
                    Built for Complete School-to-School Isolation &amp; Instant Onboarding
                  </h2>
                  <div className="hero-underline-draw h-[3px] w-24 rounded-full bg-[#078653]" style={{ animationDelay: '180ms' }} />
                  <p className="text-xs sm:text-sm text-[#64748B] font-medium pt-0.5">
                    Whether onboarding 2 schools or 200 institutions, every school runs on dedicated tenant boundaries with automated logo branding on receipts and certificates.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
                  {LAUNCH_STEPS.map((item, idx) => {
                    const StepIcon = item.icon;
                    const t = item.theme;
                    return (
                      <div
                        key={item.step}
                        className="hero-stagger exec-card-sheen group rounded-2xl p-5 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between gap-4"
                        style={{
                          animationDelay: `${100 + idx * 110}ms`,
                          background: t.bg,
                          border: `1px solid ${t.border}`,
                          borderTop: `4px solid ${t.top}`,
                        }}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <div
                              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3 shadow-2xs"
                              style={{ backgroundColor: t.iconBg, color: t.iconFg }}
                            >
                              <StepIcon className="w-5 h-5" />
                            </div>
                            <span
                              className="font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-2xs"
                              style={{ backgroundColor: t.badgeBg, color: t.badgeFg }}
                            >
                              {item.step}
                            </span>
                          </div>
                          <h3 className="text-sm font-black text-[#292D32]">{item.title}</h3>
                          <p className="text-[#64748B] leading-relaxed">{item.desc}</p>
                        </div>
                        <div className="pt-3 border-t border-[#E2E8F0]/75 flex items-center justify-between text-[11px] font-bold">
                          <span style={{ color: t.top }}>{item.meta}</span>
                          <CheckCircle2 className="w-3.5 h-3.5" style={{ color: t.top }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div
                  className="hero-stagger flex flex-wrap items-center gap-3 pt-2"
                  style={{ animationDelay: '440ms' }}
                >
                  <Link
                    to="/register?role=INSTITUTION_ADMIN"
                    className="cta-shine inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#078653] to-[#10B981] text-white text-xs font-extrabold shadow-lg shadow-[#078653]/20 hover:-translate-y-0.5 transition-all"
                  >
                    <UserPlus className="w-4 h-4" /> Register New School (Admin)
                  </Link>
                  <Link
                    to="/register?role=SUPER_ADMIN"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#292D32] hover:bg-[#1E2226] text-white text-xs font-extrabold hover:-translate-y-0.5 transition-all"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#D1FAE5]" /> Super Admin Setup
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-[#E2E8F0] bg-white text-[#292D32] text-xs font-extrabold hover:bg-[#F8FAFC] hover:border-[#078653]/40 hover:-translate-y-0.5 transition-all"
                  >
                    <LogIn className="w-4 h-4 text-[#078653]" /> Existing User Login
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Multi-Page Footer Paginator */}
      <footer className="relative z-10 border-t border-[#E2E8F0] bg-white/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={activePage === 0}
            onClick={() => setActivePage((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E2E8F0] text-xs font-bold text-[#292D32] hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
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
                  activePage === p.id ? 'w-8 bg-[#078653]' : 'w-2.5 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>

          {activePage < SHOWCASE_PAGES.length - 1 ? (
            <button
              type="button"
              onClick={() => setActivePage((p) => Math.min(SHOWCASE_PAGES.length - 1, p + 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#078653] to-[#10B981] text-white text-xs font-bold shadow-xs hover:opacity-95 cursor-pointer transition-all"
            >
              Next Page <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-[#078653] to-[#10B981] text-white text-xs font-bold shadow-xs hover:opacity-95 transition-all"
            >
              Proceed to Login <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </footer>
    </div>
  );
};
