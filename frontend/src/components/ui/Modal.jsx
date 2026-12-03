import React, { createContext, useContext, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Button from './Button';
import { CloseIcon } from '../../assets/icon/IconSvg';

const ModalContext = createContext(null);

const MODAL_SIZE_MAP = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '3xl': 'max-w-3xl',
  'max-w-sm': 'max-w-sm',
  'max-w-md': 'max-w-md',
  'max-w-lg': 'max-w-lg',
  'max-w-xl': 'max-w-xl',
  'max-w-2xl': 'max-w-2xl',
  'max-w-3xl': 'max-w-3xl',
};

/**
 * Minimalist UI Modal Header
 * Mendukung children kustom maupun prop title / subtitle / description / icon.
 */
export function ModalHeader({
  children,
  title,
  subtitle,
  description,
  className = '',
  icon,
  onClose,
  showCloseButton = true,
  ...props
}) {
  const context = useContext(ModalContext);
  const handleClose = onClose || context?.onClose;
  const descText = subtitle || description;

  return (
    <div
      className={`flex items-start justify-between gap-3 px-5 sm:px-6 pt-5 pb-4 border-b border-slate-100 shrink-0 ${className}`.trim()}
      {...props}
    >
      <div className="flex items-start gap-3.5 min-w-0 flex-1">
        {icon && (
          <div className="w-10 h-10 rounded-xl bg-[#F4FAFD] border border-[#0878C9]/15 flex items-center justify-center text-[#0878C9] shrink-0 shadow-2xs">
            {icon}
          </div>
        )}
        <div className="min-w-0 flex-1">
          {children || (
            <>
              {title && (
                <h3 className="text-base sm:text-lg font-heading font-bold text-[#23364A] tracking-tight leading-snug">
                  {title}
                </h3>
              )}
              {descText && (
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  {descText}
                </p>
              )}
            </>
          )}
        </div>
      </div>
      {showCloseButton && handleClose && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleClose}
          className="!w-8 !h-8 !p-0 !rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 -mr-1 -mt-0.5 shrink-0"
          aria-label="Tutup dialog"
          icon={<CloseIcon className="w-4 h-4" />}
        />
      )}
    </div>
  );
}

/**
 * Minimalist UI Modal Body
 */
export function ModalBody({ children, className = '', ...props }) {
  return (
    <div
      className={`flex-1 min-h-0 px-5 sm:px-6 py-4 sm:py-5 overflow-y-auto text-[#23364A] text-sm leading-relaxed ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Minimalist UI Modal Footer
 */
export function ModalFooter({ children, className = '', ...props }) {
  return (
    <div
      className={`flex flex-wrap items-center justify-end gap-2.5 px-5 sm:px-6 py-3.5 sm:py-4 bg-slate-50/80 border-t border-slate-100 shrink-0 rounded-b-2xl sm:rounded-b-3xl ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Premium Minimalist UI Modal Component
 */
export function Modal({
  isOpen = false,
  onClose,
  title,
  subtitle,
  description,
  icon,
  variant = 'default',
  size,
  maxWidth,
  showCloseButton = true,
  closeOnOverlayClick = true,
  children,
  className = '',
  ...props
}) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const variantAccent = {
    default: 'bg-gradient-to-r from-[#0878C9] via-[#20B5A0] to-[#0878C9]',
    primary: 'bg-[#0878C9]',
    success: 'bg-[#20B5A0]',
    warning: 'bg-amber-500',
    danger: 'bg-rose-500',
  };

  const selectedSize =
    MODAL_SIZE_MAP[maxWidth] || MODAL_SIZE_MAP[size] || MODAL_SIZE_MAP.md;
  const accentBar = variantAccent[variant] || variantAccent.default;

  const modalElement = (
    <ModalContext.Provider value={{ onClose }}>
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-[100] flex items-start sm:items-center justify-center p-4 sm:p-6 overflow-y-auto"
      >
        {/* Backdrop dengan subtle blur */}
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-[3px] transition-opacity animate-fade-in"
          onClick={closeOnOverlayClick ? onClose : undefined}
          aria-hidden="true"
        />

        {/* Modal Dialog Card — selalu proporsional & scrollable di desktop/mobile */}
        <div
          className={`relative w-full ${selectedSize} max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-3rem)] my-auto bg-white rounded-2xl sm:rounded-3xl shadow-2xl shadow-slate-900/15 border border-slate-100/90 z-10 overflow-hidden flex flex-col animate-fade-in ${className}`.trim()}
          onClick={(e) => e.stopPropagation()}
          {...props}
        >
          {/* Top Decorative Aesthetic Accent Strip */}
          <div className={`h-1 w-full ${accentBar} shrink-0`} />

          {(title || subtitle || description || icon) && (
            <ModalHeader
              title={title}
              subtitle={subtitle || description}
              icon={icon}
              showCloseButton={showCloseButton}
            />
          )}

          {children}
        </div>
      </div>
    </ModalContext.Provider>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalElement, document.body)
    : modalElement;
}

Modal.Header = ModalHeader;
Modal.Body = ModalBody;
Modal.Footer = ModalFooter;

export default Modal;
