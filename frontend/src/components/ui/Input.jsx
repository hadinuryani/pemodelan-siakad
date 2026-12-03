import React, { forwardRef } from 'react';

/**
 * Minimalist UI Input Component
 *
 * @param {'sm' | 'md' | 'lg'} size - Input sizing
 * @param {React.ReactNode} icon - Left icon element
 * @param {React.ReactNode} endIcon - Right icon or shortcut badge (e.g., Ctrl+K)
 * @param {string} error - Error message string
 * @param {string} helperText - Subtitle or explanation text
 * @param {string} label - Input label
 * @param {boolean} fullWidth - Make full width
 */
const Input = forwardRef(function Input(
  {
    type = 'text',
    size = 'md',
    label,
    error,
    helperText,
    icon,
    endIcon,
    fullWidth = true,
    disabled = false,
    className = '',
    placeholder = '',
    ...props
  },
  ref
) {
  const sizeStyles = {
    sm: 'h-8 text-xs px-2.5 rounded-md',
    md: 'h-10 text-sm px-3.5 rounded-lg',
    lg: 'h-12 text-base px-4 rounded-xl',
  };

  const iconPadding = {
    sm: icon ? 'pl-8' : '',
    md: icon ? 'pl-10' : '',
    lg: icon ? 'pl-12' : '',
  };

  const endIconPadding = {
    sm: endIcon ? 'pr-8' : '',
    md: endIcon ? 'pr-14' : '',
    lg: endIcon ? 'pr-16' : '',
  };

  const selectedSize = sizeStyles[size] || sizeStyles.md;
  const selectedIconPad = iconPadding[size] || '';
  const selectedEndPad = endIconPadding[size] || '';
  const widthStyle = fullWidth ? 'w-full' : '';

  return (
    <div className={`${widthStyle} flex flex-col gap-1.5`}>
      {label && (
        <label className="text-xs font-semibold text-[#23364A] select-none">
          {label}
        </label>
      )}

      <div className="relative flex items-center w-full">
        {icon && (
          <div className="absolute left-3 flex items-center pointer-events-none text-slate-400">
            {icon}
          </div>
        )}

        <input
          ref={ref}
          type={type}
          disabled={disabled}
          placeholder={placeholder}
          className={`w-full bg-white text-[#23364A] font-sans border transition-all duration-150 ease-in-out placeholder:text-slate-400 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed ${
            error
              ? 'border-rose-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-200'
              : 'border-slate-200 focus:border-[#0878C9] focus:ring-2 focus:ring-[#0878C9]/20'
          } ${selectedSize} ${selectedIconPad} ${selectedEndPad} ${className}`.trim()}
          {...props}
        />

        {endIcon && (
          <div className="absolute right-2.5 flex items-center text-slate-400">
            {endIcon}
          </div>
        )}
      </div>

      {(error || helperText) && (
        <span
          className={`text-xs ${
            error ? 'text-rose-500 font-medium' : 'text-slate-500'
          }`}
        >
          {error || helperText}
        </span>
      )}
    </div>
  );
});

Input.displayName = 'Input';

export default Input;
