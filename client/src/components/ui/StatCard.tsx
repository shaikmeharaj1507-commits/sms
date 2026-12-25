import React, { useMemo } from 'react';
import { ElevatedCard } from './ElevatedCard';
import { AnimatedNumber } from './AnimatedNumber';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface StatCardProps {
  title: string;
  value?: string | number;
  numericValue?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  loading?: boolean;
  delayIndex?: number;
  change?: string;
  changeLabel?: string;
  isPositive?: boolean;
  icon: React.ReactNode;
  badgeText?: string;
  colorScheme?: 'green' | 'blue' | 'indigo' | 'amber';
  disableAnimation?: boolean;
}

const parseNumericDisplay = (
  val: string | number | undefined
): { numeric: number; prefix: string; suffix: string; decimals: number } | null => {
  if (val === undefined || val === null) return null;
  if (typeof val === 'number' && Number.isFinite(val)) {
    const str = String(val);
    const dot = str.indexOf('.');
    return { numeric: val, prefix: '', suffix: '', decimals: dot >= 0 ? str.length - dot - 1 : 0 };
  }
  const raw = String(val).trim();
  if (!raw || raw === '...' || raw === '—') return null;

  const match = raw.match(/^([₹+$]?)\s*([\d,]+(?:\.\d+)?)(.*)$/);
  if (!match) return null;

  const [, pre, numStr, rest] = match;
  if (rest && /^\s*\//.test(rest)) return null;

  const parsed = Number(numStr.replace(/,/g, ''));
  if (!Number.isFinite(parsed)) return null;

  const dotIdx = numStr.indexOf('.');
  const decimals = dotIdx >= 0 ? numStr.length - dotIdx - 1 : 0;
  return { numeric: parsed, prefix: pre, suffix: rest, decimals };
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  numericValue,
  prefix = '',
  suffix = '',
  decimals = 0,
  loading = false,
  delayIndex,
  change,
  changeLabel,
  isPositive = true,
  icon,
  badgeText,
  colorScheme = 'green',
  disableAnimation = false,
}) => {
  const schemeStyles = {
    green: {
      bgIcon: disableAnimation
        ? 'bg-[#D1FAE5]/75 text-[#078653] border border-[#078653]/15'
        : 'bg-[#D1FAE5]/75 text-[#078653] border border-[#078653]/15 group-hover:bg-[#078653] group-hover:text-white group-hover:border-[#078653]',
      badgeBg: 'bg-[#D1FAE5] text-[#078653]',
    },
    blue: {
      bgIcon: disableAnimation
        ? 'bg-slate-100 text-[#292D32] border border-[#E2E8F0]'
        : 'bg-slate-100 text-[#292D32] border border-[#E2E8F0] group-hover:bg-[#292D32] group-hover:text-white group-hover:border-[#292D32]',
      badgeBg: 'bg-slate-100 text-[#292D32]',
    },
    indigo: {
      bgIcon: disableAnimation
        ? 'bg-[#F8FAFC] text-[#292D32] border border-[#E2E8F0]'
        : 'bg-[#F8FAFC] text-[#292D32] border border-[#E2E8F0] group-hover:bg-[#078653] group-hover:text-white group-hover:border-[#078653]',
      badgeBg: 'bg-[#D1FAE5]/60 text-[#078653]',
    },
    amber: {
      bgIcon: disableAnimation
        ? 'bg-amber-50 text-amber-700 border border-amber-200/70'
        : 'bg-amber-50 text-amber-700 border border-amber-200/70 group-hover:bg-amber-600 group-hover:text-white group-hover:border-amber-600',
      badgeBg: 'bg-amber-100 text-amber-800',
    },
  };

  const parsedValue = useMemo(() => {
    if (numericValue !== undefined) return null;
    return parseNumericDisplay(value);
  }, [numericValue, value]);

  const isLoadingDisplay = loading || value === '...';
  const staticFormattedNumeric =
    numericValue !== undefined
      ? `${prefix}${Number(numericValue).toLocaleString('en-IN', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })}${suffix}`
      : null;

  return (
    <div
      style={!disableAnimation && delayIndex !== undefined ? { animationDelay: `${delayIndex * 80}ms` } : undefined}
      className={disableAnimation ? 'h-full' : 'dashboard-fade-up h-full'}
    >
      <ElevatedCard hoverable={!disableAnimation} className="group relative overflow-hidden h-full">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1.5">{title}</p>
            <h4 className="text-3xl font-extrabold text-[#292D32] tracking-tight tabular-nums">
              {disableAnimation ? (
                isLoadingDisplay ? (
                  <span className="text-slate-400">...</span>
                ) : staticFormattedNumeric !== null ? (
                  staticFormattedNumeric
                ) : (
                  value
                )
              ) : numericValue !== undefined ? (
                <AnimatedNumber
                  value={numericValue}
                  prefix={prefix}
                  suffix={suffix}
                  decimals={decimals}
                  loading={isLoadingDisplay}
                />
              ) : isLoadingDisplay ? (
                <span className="animate-pulse text-slate-400">...</span>
              ) : parsedValue ? (
                <AnimatedNumber
                  value={parsedValue.numeric}
                  prefix={parsedValue.prefix}
                  suffix={parsedValue.suffix}
                  decimals={parsedValue.decimals}
                />
              ) : (
                value
              )}
            </h4>

            {change && (
              <div className="flex items-center gap-1 mt-3">
                <span
                  className={`inline-flex items-center text-xs font-bold px-2 py-0.5 rounded-full ${
                    isPositive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {isPositive ? (
                    <ArrowUpRight className="w-3 h-3 mr-0.5" />
                  ) : (
                    <ArrowDownRight className="w-3 h-3 mr-0.5" />
                  )}
                  {change}
                </span>
                {changeLabel && (
                  <span className="text-xs text-slate-400 font-medium">{changeLabel}</span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col items-end gap-2 shrink-0">
            <div
              className={`p-3 rounded-2xl shadow-xs ${disableAnimation ? '' : 'transition-all duration-300 group-hover:scale-105'} ${schemeStyles[colorScheme].bgIcon}`}
            >
              {icon}
            </div>
            {badgeText && (
              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${schemeStyles[colorScheme].badgeBg}`}>
                {badgeText}
              </span>
            )}
          </div>
        </div>
      </ElevatedCard>
    </div>
  );
};
