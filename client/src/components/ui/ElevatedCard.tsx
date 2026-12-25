import React from 'react';

interface ElevatedCardProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  hoverable?: boolean;
}

export const ElevatedCard: React.FC<ElevatedCardProps> = ({
  children,
  className = '',
  title,
  subtitle,
  action,
  hoverable = true,
}) => {
  return (
    <div
      className={`${
        hoverable
          ? 'card-3d'
          : 'bg-white rounded-2xl border border-[#E2E8F0] shadow-sm transition-colors duration-200 hover:border-[#CBD5E1]'
      } p-6 ${className}`}
    >
      {(title || action) && (
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
          <div>
            {title && <h3 className="text-lg font-bold text-[#292D32] tracking-tight">{title}</h3>}
            {subtitle && <p className="text-xs font-medium text-[#64748B] mt-0.5">{subtitle}</p>}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
};
