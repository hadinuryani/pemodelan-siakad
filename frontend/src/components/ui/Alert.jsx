import React from 'react';
import {
  InfoIcon,
  SuccessIcon,
  WarningIcon,
  DangerIcon,
  CloseIcon,
} from '../../assets/icon/IconSvg';

/**
 * Minimalist UI Alert Component
 *
 * @param {'info' | 'success' | 'warning' | 'danger'} variant - Alert visual style
 * @param {string} title - Optional title heading
 * @param {React.ReactNode} icon - Custom icon
 * @param {boolean} dismissible - Show close button
 * @param {() => void} onDismiss - Close callback
 */
export default function Alert({
  children,
  variant = 'info',
  title,
  icon,
  dismissible = false,
  onDismiss,
  className = '',
  ...props
}) {
  const variantStyles = {
    // Medical Blue tint
    info: 'bg-[#F4FAFD] border-[#0878C9]/30 text-[#0878C9]',
    // Healthcare Teal tint
    success: 'bg-[#DDF7F0]/60 border-[#20B5A0]/40 text-[#178b7b]',
    // Soft Amber
    warning: 'bg-amber-50/80 border-amber-200 text-amber-800',
    // Soft Rose
    danger: 'bg-rose-50/80 border-rose-200 text-rose-800',
  };

  const defaultIcons = {
    info: <InfoIcon className="w-5 h-5 text-[#0878C9] shrink-0" />,
    success: <SuccessIcon className="w-5 h-5 text-[#20B5A0] shrink-0" />,
    warning: <WarningIcon className="w-5 h-5 text-amber-600 shrink-0" />,
    danger: <DangerIcon className="w-5 h-5 text-rose-600 shrink-0" />,
  };

  const selectedVariant = variantStyles[variant] || variantStyles.info;
  const activeIcon = icon || defaultIcons[variant];

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 p-4 rounded-xl border text-sm font-sans shadow-xs transition-all ${selectedVariant} ${className}`.trim()}
      {...props}
    >
      {activeIcon && <div className="mt-0.5 shrink-0">{activeIcon}</div>}
      <div className="flex-1 min-w-0">
        {title && <h5 className="font-semibold text-sm mb-1 leading-tight text-[#23364A]">{title}</h5>}
        <div className="text-slate-700 leading-relaxed text-xs sm:text-sm">{children}</div>
      </div>
      {dismissible && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-slate-400 hover:text-slate-600 p-1 rounded-md transition-colors -mr-1 -mt-1"
          aria-label="Tutup"
        >
          <CloseIcon className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
