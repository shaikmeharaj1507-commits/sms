import React, { useEffect, useState } from 'react';
import { ArrowRight, PanelsTopLeft, ShieldCheck } from 'lucide-react';
import { ProductDevicePreview } from './ProductDevicePreview';

interface SplashScreenProps {
  onComplete: () => void;
}

const BOOT_STEPS = [
  'Initializing Multi-Tenant Architecture...',
  'Connecting 9 Campus Role Portals...',
  'Syncing Live Monthly & Yearly Packages...',
  'Ready — Launching Edu Sync AI Showcase',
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
      }, 360)
    );
    timers.push(
      window.setTimeout(() => {
        setProgress(76);
        setStepIdx(2);
      }, 780)
    );
    timers.push(
      window.setTimeout(() => {
        setProgress(100);
        setStepIdx(3);
      }, 1220)
    );
    timers.push(
      window.setTimeout(() => {
        setFadingOut(true);
      }, 1620)
    );
    timers.push(
      window.setTimeout(() => {
        onComplete();
      }, 1980)
    );

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [onComplete]);

  const handleSkip = () => {
    setFadingOut(true);
    window.setTimeout(onComplete, 180);
  };

  return (
    <div
      className={`fixed inset-0 z-50 bg-gradient-to-br from-[#F7FAF8] via-[#EFF6FF] to-[#DCFCE7] flex flex-col items-center justify-center p-6 transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Ambient Brand Glows */}
      <div className="absolute -top-28 -left-28 w-96 h-96 bg-emerald-300/35 rounded-full blur-3xl animate-pulse pointer-events-none" />
      <div className="absolute -bottom-28 -right-28 w-96 h-96 bg-blue-300/35 rounded-full blur-3xl animate-pulse pointer-events-none" />

      <div className="relative z-10 w-full max-w-2xl text-center space-y-3 sm:space-y-4">
        <div className="kpi-animated-border kpi-emerald w-24 h-24 mx-auto shadow-2xl">
          <div className="w-full h-full rounded-[1.35rem] bg-white flex items-center justify-center p-2.5">
            <img
              src="/logo.png"
              alt="Edu Sync AI"
              className="w-full h-full object-contain kpi-icon-float"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100/90 text-emerald-800 text-[11px] font-extrabold tracking-wide uppercase">
            <PanelsTopLeft className="w-3.5 h-3.5 text-emerald-600" />
            Multi-Tenant School & College OS
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Edu Sync <span className="text-emerald-700">AI</span>
          </h1>
          <p className="text-xs font-semibold text-slate-500">
            Unified Web &amp; Mobile Management System for Modern Institutions
          </p>
        </div>

        <ProductDevicePreview />

        {/* Boot Progress Card */}
        <div className="card-3d mx-auto max-w-lg p-4 sm:p-5 bg-white/90 backdrop-blur-xl text-left space-y-3">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-slate-700 truncate pr-2">{BOOT_STEPS[stepIdx]}</span>
            <span className="font-mono text-emerald-700">{progress}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#166534] via-[#22C55E] to-[#3B82F6] transition-all duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between pt-1 text-[10px] font-semibold text-slate-400">
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <ShieldCheck className="w-3.5 h-3.5" /> Strict Tenant Isolation
            </span>
            <span>9 Portals • Branded PDFs</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSkip}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/80 hover:bg-white border border-slate-200 text-xs font-bold text-slate-700 shadow-xs transition-all cursor-pointer"
        >
          Skip Intro &amp; Explore Platform <ArrowRight className="w-3.5 h-3.5 text-emerald-600" />
        </button>

        <div className="pt-3 flex flex-col items-center gap-1.5">
          <span className="text-[9px] font-bold uppercase tracking-[0.22em] text-slate-400">Powered by</span>
          <img
            src="/superlink-watermark.png"
            alt="Superlink IT Services"
            className="h-20 w-20 rounded-full object-contain bg-white p-1 shadow-sm border border-slate-200/80"
          />
        </div>
      </div>
    </div>
  );
};
