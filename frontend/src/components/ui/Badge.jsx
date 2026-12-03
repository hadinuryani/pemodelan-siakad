import React from 'react';

/**
 * Minimalist UI Badge Component
 * Digunakan untuk menampilkan status, tag, pill indikator, dan kategori.
 *
 * @param {'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral'} variant
 * @param {'xs' | 'sm' | 'md'} size
 */
export default function Badge({
  children,
  variant = 'neutral',
  size = 'md',
  className = '',
  ...props
}) {
  const sizeClasses = {
    xs: 'text-[10px] px-1.5 py-0.5 rounded font-semibold',
    sm: 'text-xs px-2 py-0.5 rounded-md font-semibold',
    md: 'text-xs px-2.5 py-1 rounded-lg font-bold',
  };

  const variantClasses = {
    primary: 'bg-blue-50 text-[#0878C9] border border-blue-200/80',
    success: 'bg-[#DDF7F0] text-[#178b7b] border border-[#20B5A0]/30',
    warning: 'bg-amber-50 text-amber-800 border border-amber-200/80',
    danger: 'bg-rose-50 text-rose-700 border border-rose-200/80',
    info: 'bg-sky-50 text-sky-700 border border-sky-200/80',
    neutral: 'bg-slate-100 text-slate-700 border border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap text-nowrap [word-break:keep-all] shrink-0 text-left leading-none tracking-tight transition-colors ${
        sizeClasses[size] || sizeClasses.md
      } ${variantClasses[variant] || variantClasses.neutral} ${className}`.trim()}
      {...props}
    >
      {children}
    </span>
  );
}
