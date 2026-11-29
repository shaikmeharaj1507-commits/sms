import React from 'react';
import { ElevatedCard } from './ElevatedCard';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  change?: string;
  changeLabel?: string;
  isPositive?: boolean;
  icon: React.ReactNode;
  badgeText?: string;
  colorScheme?: 'green' | 'blue' | 'indigo' | 'amber';
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  change,
  changeLabel,
  isPositive = true,
  icon,
  badgeText,
  colorScheme = 'green',
}) => {
  const schemeStyles = {
    green: {
      bgIcon: 'bg-emerald-50 text-emerald-600 border border-emerald-100',
      badgeBg: 'bg-emerald-100 text-emerald-800',
    },
    blue: {
      bgIcon: 'bg-blue-50 text-blue-600 border border-blue-100',
      badgeBg: 'bg-blue-100 text-blue-800',
    },
    indigo: {
      bgIcon: 'bg-indigo-50 text-indigo-600 border border-indigo-100',
      badgeBg: 'bg-indigo-100 text-indigo-800',
    },
    amber: {
      bgIcon: 'bg-amber-50 text-amber-600 border border-amber-100',
      badgeBg: 'bg-amber-100 text-amber-800',
    },
  };

  return (
    <ElevatedCard hoverable className="relative overflow-hidden">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">{title}</p>
          <h4 className="text-3xl font-extrabold text-slate-900 tracking-tight">{value}</h4>
          
          {change && (
            <div className="flex items-center gap-1 mt-3">
              <span className={`inline-flex items-center text-xs font-bold px-2 py-0.5 rounded-full ${
                isPositive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
              }`}>
                {isPositive ? <ArrowUpRight className="w-3 h-3 mr-0.5" /> : <ArrowDownRight className="w-3 h-3 mr-0.5" />}
                {change}
              </span>
              {changeLabel && (
                <span className="text-xs text-slate-400 font-medium">{changeLabel}</span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className={`p-3 rounded-2xl shadow-xs ${schemeStyles[colorScheme].bgIcon}`}>
            {icon}
          </div>
          {badgeText && (
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${schemeStyles[colorScheme].badgeBg}`}>
              {badgeText}
            </span>
          )}
        </div>
      </div>
    </ElevatedCard>
  );
};
