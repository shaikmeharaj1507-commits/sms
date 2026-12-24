import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'green' | 'blue' | 'amber' | 'red' | 'neutral';
  size?: 'sm' | 'md';
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'green',
  size = 'md',
}) => {
  const variantStyles = {
    green: 'bg-[#D1FAE5]/80 text-[#078653] border-[#078653]/20',
    blue: 'bg-slate-100 text-[#292D32] border-[#E2E8F0]',
    amber: 'bg-amber-100 text-amber-800 border-amber-200',
    red: 'bg-rose-100 text-rose-800 border-rose-200',
    neutral: 'bg-slate-100 text-[#64748B] border-[#E2E8F0]',
  };

  const sizeStyles = {
    sm: 'text-[10px] px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
  };

  return (
    <span className={`inline-flex items-center font-bold rounded-full border shadow-2xs ${variantStyles[variant]} ${sizeStyles[size]}`}>
      {children}
    </span>
  );
};
