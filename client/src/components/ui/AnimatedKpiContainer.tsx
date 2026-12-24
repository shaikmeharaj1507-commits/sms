import React from 'react';
import { AnimatedNumber } from './AnimatedNumber';

export type KpiTheme = 'emerald' | 'blue' | 'indigo' | 'amber' | 'rose';

interface AnimatedKpiContainerProps {
  title: string;
  numericValue?: number;
  textValue?: string;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  subtitle?: string;
  badgeText?: string;
  icon: React.ReactNode;
  theme?: KpiTheme;
  loading?: boolean;
  delayIndex?: number;
  progressPercent?: number;
  onClick?: () => void;
}

const THEME_MAP: Record<
  KpiTheme,
  {
    borderClass: string;
    innerBg: string;
    iconBox: string;
    badge: string;
    valueText: string;
    barFill: string;
    orb: string;
  }
> = {
  emerald: {
    borderClass: 'kpi-emerald',
    innerBg: 'bg-gradient-to-br from-white via-[#D1FAE5]/30 to-white',
    iconBox: 'bg-[#078653] text-white shadow-md shadow-[#078653]/25',
    badge: 'bg-[#D1FAE5] text-[#078653] border border-[#078653]/20',
    valueText: 'text-[#292D32]',
    barFill: 'from-[#078653] to-emerald-500',
    orb: 'bg-[#D1FAE5]/50',
  },
  blue: {
    borderClass: 'kpi-blue',
    innerBg: 'bg-gradient-to-br from-white via-[#F8FAFC] to-white',
    iconBox: 'bg-[#292D32] text-white shadow-md shadow-slate-900/20',
    badge: 'bg-slate-100 text-[#292D32] border border-[#E2E8F0]',
    valueText: 'text-[#292D32]',
    barFill: 'from-[#292D32] to-slate-600',
    orb: 'bg-slate-200/40',
  },
  indigo: {
    borderClass: 'kpi-indigo',
    innerBg: 'bg-gradient-to-br from-white via-[#F8FAFC] to-[#D1FAE5]/20',
    iconBox: 'bg-[#292D32] text-white shadow-md shadow-slate-900/20',
    badge: 'bg-[#D1FAE5]/70 text-[#078653] border border-[#078653]/20',
    valueText: 'text-[#292D32]',
    barFill: 'from-[#078653] to-[#292D32]',
    orb: 'bg-[#D1FAE5]/35',
  },
  amber: {
    borderClass: 'kpi-amber',
    innerBg: 'bg-gradient-to-br from-white via-amber-50/45 to-orange-50/35',
    iconBox: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/25',
    badge: 'bg-amber-100/90 text-amber-800 border border-amber-200/80',
    valueText: 'text-slate-900',
    barFill: 'from-amber-500 to-orange-500',
    orb: 'bg-amber-400/15',
  },
  rose: {
    borderClass: 'kpi-rose',
    innerBg: 'bg-gradient-to-br from-white via-rose-50/45 to-pink-50/35',
    iconBox: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-lg shadow-rose-500/25',
    badge: 'bg-rose-100/90 text-rose-800 border border-rose-200/80',
    valueText: 'text-slate-900',
    barFill: 'from-rose-500 to-pink-500',
    orb: 'bg-rose-400/15',
  },
};

export const AnimatedKpiContainer: React.FC<AnimatedKpiContainerProps> = ({
  title,
  numericValue,
  textValue,
  decimals = 0,
  prefix = '',
  suffix = '',
  subtitle,
  badgeText,
  icon,
  theme = 'emerald',
  loading = false,
  delayIndex = 0,
  progressPercent,
  onClick,
}) => {
  const styles = THEME_MAP[theme];

  return (
    <div
      onClick={onClick}
      style={{ animationDelay: `${delayIndex * 90}ms` }}
      className={`kpi-animated-border ${styles.borderClass} ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div
        className={`relative overflow-hidden rounded-[calc(1.5rem-2px)] ${styles.innerBg} p-5 h-full flex flex-col justify-between backdrop-blur-sm`}
      >
        {/* Subtle Decorative Ambient Orb */}
        <div
          className={`pointer-events-none absolute -right-8 -top-8 w-28 h-28 rounded-full blur-2xl ${styles.orb}`}
        />

        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
              {title}
            </p>
            <h4 className={`text-3xl font-black tracking-tight mt-2 ${styles.valueText}`}>
              {textValue !== undefined ? (
                <span>{loading ? '...' : textValue}</span>
              ) : (
                <AnimatedNumber
                  value={numericValue ?? 0}
                  decimals={decimals}
                  prefix={prefix}
                  suffix={suffix}
                  loading={loading}
                />
              )}
            </h4>
          </div>

          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 kpi-icon-float ${styles.iconBox}`}>
            {icon}
          </div>
        </div>

        <div className="relative mt-4 pt-3 border-t border-slate-200/60 space-y-2">
          {progressPercent !== undefined && (
            <div className="w-full h-1.5 rounded-full bg-slate-200/70 overflow-hidden">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${styles.barFill} transition-all duration-1000 ease-out`}
                style={{ width: `${Math.max(4, Math.min(100, progressPercent))}%` }}
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-2 flex-wrap">
            {subtitle && (
              <span className="text-[11px] font-bold text-slate-600 truncate">{subtitle}</span>
            )}
            {badgeText && (
              <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${styles.badge}`}>
                {badgeText}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
