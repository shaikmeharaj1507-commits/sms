import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, PanelsTopLeft, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { ProductDevicePreview } from './ProductDevicePreview';

interface SplashScreenProps {
  onComplete: () => void;
}

const BOOT_STEPS = [
  'Initializing Multi-Tenant Architecture...',
  'Connecting 14 Campus Role Portals...',
  'Syncing Live Monthly & Yearly Packages...',
  'Ready — Launching Edu Sync AI Showcase',
];

const CAPABILITY_BADGES = [
  { label: 'Tenant Isolation', threshold: 10 },
  { label: '14 Live Role Portals', threshold: 42 },
  { label: 'Real-Time SSE & Pricing', threshold: 76 },
  { label: 'Web + Mobile Synced', threshold: 100 },
];

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(10);
  const [stepIdx, setStepIdx] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const timers: number[] = [];

    timers.push(
      window.setTimeout(() => {
        setProgress(42);
        setStepIdx(1);
      }, 420)
    );
    timers.push(
      window.setTimeout(() => {
        setProgress(76);
        setStepIdx(2);
      }, 920)
    );
    timers.push(
      window.setTimeout(() => {
        setProgress(100);
        setStepIdx(3);
      }, 1440)
    );
    timers.push(
      window.setTimeout(() => {
        setFadingOut(true);
      }, 1960)
    );
    timers.push(
      window.setTimeout(() => {
        onComplete();
      }, 2320)
    );

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [onComplete]);

  const handleSkip = () => {
    setFadingOut(true);
    window.setTimeout(onComplete, 200);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: fadingOut ? 0 : 1 }}
      transition={{ duration: 0.3 }}
      className={`fixed inset-0 z-50 overflow-y-auto bg-gradient-to-br from-[#F7FAF8] via-[#EFF6FF] to-[#DCFCE7] flex flex-col items-center justify-center p-4 sm:p-6 ${
        fadingOut ? 'pointer-events-none' : ''
      }`}
    >
      {/* Animated Ambient Glows */}
      <motion.div
        animate={{ scale: [1, 1.12, 1], opacity: [0.35, 0.55, 0.35] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
        className="fixed -top-28 -left-28 w-96 h-96 bg-emerald-300/40 rounded-full blur-3xl pointer-events-none"
      />
      <motion.div
        animate={{ scale: [1.08, 0.96, 1.08], opacity: [0.3, 0.5, 0.3] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        className="fixed -bottom-28 -right-28 w-96 h-96 bg-blue-300/40 rounded-full blur-3xl pointer-events-none"
      />

      <div className="relative z-10 w-full max-w-2xl text-center space-y-3 sm:space-y-4 my-auto py-2">
        {/* Orbital Animated Brand Mark */}
        <motion.div
          initial={{ opacity: 0, scale: 0.78, y: -12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          className="relative w-24 h-24 mx-auto"
        >
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
            className="absolute -inset-2 rounded-[1.75rem] border border-dashed border-emerald-400/60 pointer-events-none"
          />
          <div className="kpi-animated-border kpi-emerald w-24 h-24 shadow-2xl">
            <div className="w-full h-full rounded-[1.35rem] bg-white flex items-center justify-center p-2.5">
              <img
                src="/logo.png"
                alt="Edu Sync AI"
                className="w-full h-full object-contain kpi-icon-float"
              />
            </div>
          </div>
        </motion.div>

        {/* Brand Heading */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08 }}
          className="space-y-1.5"
        >
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100/90 border border-emerald-200/80 text-emerald-800 text-[11px] font-extrabold tracking-wide uppercase">
            <PanelsTopLeft className="w-3.5 h-3.5 text-emerald-600" />
            Multi-Tenant School &amp; College OS
            <Sparkles className="w-3 h-3 text-amber-500" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Edu Sync <span className="text-emerald-700">AI</span>
          </h1>
          <p className="text-xs font-semibold text-slate-500">
            Unified Web &amp; Mobile Management System for Modern Institutions
          </p>
        </motion.div>

        <ProductDevicePreview compact />

        {/* Boot Progress Card */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.22 }}
          className="card-3d mx-auto max-w-lg p-4 sm:p-5 bg-white/95 backdrop-blur-xl text-left space-y-3"
        >
          <div className="flex items-center justify-between text-[11px] font-bold gap-2">
            <AnimatePresence mode="wait">
              <motion.span
                key={stepIdx}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 8 }}
                transition={{ duration: 0.2 }}
                className="text-slate-700 truncate flex items-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                {BOOT_STEPS[stepIdx]}
              </motion.span>
            </AnimatePresence>
            <span className="font-mono text-emerald-700 shrink-0">{progress}%</span>
          </div>

          <div className="relative h-2.5 w-full rounded-full bg-slate-100 overflow-hidden p-0.5">
            <motion.div
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              className="relative h-full rounded-full bg-gradient-to-r from-[#166534] via-[#22C55E] to-[#3B82F6] overflow-hidden"
            >
              <motion.div
                animate={{ x: ['-100%', '220%'] }}
                transition={{ duration: 1.1, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent"
              />
            </motion.div>
          </div>

          {/* Live Step Activation Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
            {CAPABILITY_BADGES.map((cap) => {
              const active = progress >= cap.threshold;
              return (
                <motion.div
                  key={cap.label}
                  animate={{
                    scale: active ? 1 : 0.96,
                    opacity: active ? 1 : 0.5,
                  }}
                  transition={{ duration: 0.25 }}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 truncate ${
                    active
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-slate-50 border-slate-200/70 text-slate-400'
                  }`}
                >
                  <CheckCircle2 className={`w-3 h-3 shrink-0 ${active ? 'text-emerald-600' : 'text-slate-300'}`} />
                  <span className="truncate">{cap.label}</span>
                </motion.div>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-1 text-[10px] font-semibold text-slate-400 border-t border-slate-100">
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <ShieldCheck className="w-3.5 h-3.5" /> Strict Tenant Isolation
            </span>
            <span>14 Portals • 30-Day Demo Trial</span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.32 }}
          className="flex flex-col items-center gap-3 pt-1"
        >
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleSkip}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-white/90 hover:bg-white border border-slate-200 text-xs font-extrabold text-slate-700 shadow-sm transition-shadow cursor-pointer"
          >
            Skip Intro &amp; Explore Platform <ArrowRight className="w-3.5 h-3.5 text-emerald-600" />
          </motion.button>

          <div className="flex flex-col items-center gap-1">
            <span className="text-[9px] font-bold uppercase tracking-[0.22em] text-slate-400">Powered by</span>
            <img
              src="/superlink-watermark.png"
              alt="Superlink IT Services"
              className="h-16 w-16 rounded-full object-contain bg-white p-1 shadow-sm border border-slate-200/80"
            />
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};
