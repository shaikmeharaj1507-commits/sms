import React from 'react';

interface PillButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'green' | 'blue' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  children: React.ReactNode;
}

export const PillButton: React.FC<PillButtonProps> = ({
  variant = 'green',
  size = 'md',
  icon,
  children,
  className = '',
  ...props
}) => {
  const sizeClasses = {
    sm: 'px-4 py-1.5 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-7 py-3 text-base',
  };

  const variantClasses = {
    green: 'pill-button-primary',
    blue: 'pill-button-blue',
    outline: 'rounded-full border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 shadow-xs transition-all duration-200',
    ghost: 'rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-all duration-200',
    danger: 'rounded-full bg-gradient-to-r from-red-500 to-rose-600 text-white shadow-md hover:shadow-rose-500/30 hover:scale-[1.02] transition-all duration-200',
  };

  return (
    <button
      className={`inline-flex items-center justify-center font-semibold gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {icon && <span className="text-current">{icon}</span>}
      <span>{children}</span>
    </button>
  );
};
