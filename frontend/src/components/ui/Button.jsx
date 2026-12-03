import React, { forwardRef } from 'react';
import { SpinnerIcon } from '../../assets/icon/IconSvg';

/**
 * Minimalist UI Button Component
 *
 * @param {'primary' | 'secondary' | 'outline' | 'ghost' | 'soft' | 'danger'} variant - Visual style variant
 * @param {'sm' | 'md' | 'lg'} size - Button size
 * @param {boolean} fullWidth - Make button full container width
 * @param {boolean} isLoading - Show loading spinner and disable interaction
 * @param {string} loadingText - Optional text to show during loading
 * @param {boolean} disabled - Disable button
 * @param {React.ReactNode} icon - Optional icon element
 * @param {'left' | 'right'} iconPosition - Icon placement
 */
const Button = forwardRef(function Button(
  {
    children,
    variant = 'primary',
    size = 'md',
    fullWidth = false,
    isLoading = false,
    loadingText,
    disabled = false,
    icon = null,
    iconPosition = 'left',
    type = 'button',
    className = '',
    ...props
  },
  ref
) {
  // Base styling: Minimalist, clean line height, font Inter, accessible focus ring
  const baseStyles =
    'inline-flex items-center justify-center font-medium font-sans select-none ' +
    'transition-all duration-150 ease-in-out cursor-pointer ' +
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ' +
    'disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed ' +
    'active:scale-[0.985]';

  // Variants according to Indah Care Minimalist UI System
  const variantStyles = {
    // Primary: Medical Blue (#0878C9)
    primary:
      'bg-[#0878C9] text-white hover:bg-[#076bb3] active:bg-[#065b98] ' +
      'focus-visible:ring-[#0878C9]/40 shadow-xs',

    // Secondary: Healthcare Teal (#20B5A0)
    secondary:
      'bg-[#20B5A0] text-white hover:bg-[#1ba08d] active:bg-[#168a7a] ' +
      'focus-visible:ring-[#20B5A0]/40 shadow-xs',

    // Outline: Clean minimalist border, Ice White hover
    outline:
      'border border-slate-200 bg-white text-[#23364A] ' +
      'hover:bg-[#F4FAFD] hover:border-slate-300 hover:text-[#0878C9] ' +
      'focus-visible:ring-[#0878C9]/30 active:bg-slate-100',

    // Ghost: Subtle, zero border for unobtrusive actions
    ghost:
      'text-[#23364A] hover:bg-slate-100/70 hover:text-[#0878C9] ' +
      'active:bg-slate-200/60 focus-visible:ring-slate-300',

    // Soft: Medical Accent Mint (#DDF7F0) with deep blue text
    soft:
      'bg-[#DDF7F0] text-[#0878C9] hover:bg-[#ceefe6] active:bg-[#bde8dc] ' +
      'focus-visible:ring-[#20B5A0]/40',

    // Danger: Clean red for destructive actions
    danger:
      'bg-rose-50 text-rose-600 border border-rose-200/80 ' +
      'hover:bg-rose-600 hover:text-white hover:border-transparent ' +
      'active:bg-rose-700 focus-visible:ring-rose-400',
  };

  // Size specifications
  const sizeStyles = {
    sm: 'text-xs h-8 px-3 gap-1.5 rounded-md',
    md: 'text-sm h-10 px-4 gap-2 rounded-lg',
    lg: 'text-base h-12 px-6 gap-2.5 rounded-xl',
  };

  // Spinner sizing based on button size
  const spinnerSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
  };

  const selectedVariant = variantStyles[variant] || variantStyles.primary;
  const selectedSize = sizeStyles[size] || sizeStyles.md;
  const widthStyle = fullWidth ? 'w-full' : '';

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || isLoading}
      className={`${baseStyles} ${selectedVariant} ${selectedSize} ${widthStyle} ${className}`.trim()}
      {...props}
    >
      {isLoading ? (
        <>
          <SpinnerIcon className={`animate-spin ${spinnerSizes[size] || 'w-4 h-4'} text-current shrink-0`} />
          <span className="inline-flex items-center leading-none">{loadingText || children || 'Memproses...'}</span>
        </>
      ) : (
        <>
          {icon && iconPosition === 'left' && (
            <span className="inline-flex items-center justify-center shrink-0">{icon}</span>
          )}
          {React.Children.count(children) > 1 ? (
            React.Children.map(children, (child) => {
              if (typeof child === 'string' || typeof child === 'number') {
                return <span className="inline-flex items-center leading-none">{child}</span>;
              }
              if (React.isValidElement(child)) {
                return React.cloneElement(child, {
                  className: `${child.props.className || ''} shrink-0`.trim(),
                });
              }
              return child;
            })
          ) : typeof children === 'string' || typeof children === 'number' ? (
            <span className="inline-flex items-center leading-none">{children}</span>
          ) : (
            children
          )}
          {icon && iconPosition === 'right' && (
            <span className="inline-flex items-center justify-center shrink-0">{icon}</span>
          )}
        </>
      )}
    </button>
  );
});

Button.displayName = 'Button';

export default Button;
