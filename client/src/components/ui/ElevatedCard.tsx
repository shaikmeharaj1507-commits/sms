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
    <div className={`${hoverable ? 'card-3d' : 'bg-white rounded-2xl border border-slate-200 shadow-sm'} p-6 ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
          <div>
            {title && <h3 className="text-lg font-bold text-slate-800 tracking-tight">{title}</h3>}
            {subtitle && <p className="text-xs font-medium text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
};
