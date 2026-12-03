import React, { createContext, useContext, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CloseIcon } from '../../assets/icon/IconSvg';

const DrawerContext = createContext(null);

/**
 * Slide-over Drawer Header
 */
export function DrawerHeader({
  children,
  className = '',
  title,
  subtitle,
  icon,
  onClose,
  showCloseButton = true,
  ...props
}) {
  const context = useContext(DrawerContext);
  const handleClose = onClose || context?.onClose;

  return (
    <div
      className={`px-4 sm:px-6 py-3.5 sm:py-5 border-b border-slate-100 bg-[#F4FAFD] flex items-center justify-between shrink-0 ${className}`.trim()}
      {...props}
    >
      {children || (
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {icon && (
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-100/70 text-[#0878C9] flex items-center justify-center shrink-0 shadow-2xs">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            {subtitle && (
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#0878C9] block truncate">
                {subtitle}
              </span>
            )}
            {title && (
              <h3 className="font-heading font-bold text-sm sm:text-base text-[#23364A] mt-0.5 truncate">
                {title}
              </h3>
            )}
          </div>
        </div>
      )}

      {showCloseButton && handleClose && (
        <button
          type="button"
          onClick={handleClose}
          className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 flex items-center justify-center cursor-pointer transition-colors shrink-0"
          title="Tutup (Esc)"
          aria-label="Tutup"
        >
          <CloseIcon className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}

/**
 * Slide-over Drawer Body
 */
export function DrawerBody({ children, className = '', ...props }) {
  return (
    <div
      className={`flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4 ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Slide-over Drawer Sticky Footer
 */
export function DrawerFooter({ children, className = '', ...props }) {
  const hasJustifyOverride = /\bjustify-/.test(className);
  return (
    <div
      className={`px-4 sm:px-6 py-3 sm:py-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center ${
        hasJustifyOverride ? '' : 'justify-end'
      } shrink-0 ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  );
}

const DRAWER_WIDTH_MAP = {
  'max-w-sm': 'w-full sm:w-[380px] sm:max-w-[380px]',
  'max-w-md': 'w-full sm:w-[460px] sm:max-w-[460px]',
  'max-w-lg': 'w-full sm:w-[540px] sm:max-w-[540px]',
  'max-w-xl': 'w-full sm:w-[600px] sm:max-w-[600px]',
  'max-w-2xl': 'w-full sm:w-[720px] sm:max-w-[720px]',
  'max-w-3xl': 'w-full sm:w-[840px] sm:max-w-[840px]',
  sm: 'w-full sm:w-[380px] sm:max-w-[380px]',
  md: 'w-full sm:w-[460px] sm:max-w-[460px]',
  lg: 'w-full sm:w-[540px] sm:max-w-[540px]',
  xl: 'w-full sm:w-[600px] sm:max-w-[600px]',
  '2xl': 'w-full sm:w-[720px] sm:max-w-[720px]',
};

/**
 * Slide-over Drawer Component (Panel Samping Kanan)
 *
 * @param {boolean} isOpen - Status buka/tutup drawer
 * @param {() => void} onClose - Callback saat drawer ditutup
 * @param {string} title - Judul drawer di header
 * @param {string} subtitle - Kategori/sub-judul di atas judul
 * @param {React.ReactNode} icon - Ikon di header drawer
 * @param {'max-w-sm' | 'max-w-md' | 'max-w-lg' | 'max-w-xl' | 'max-w-2xl'} maxWidth - Lebar drawer
 */
export function Drawer({
  isOpen = false,
  onClose,
  title,
  subtitle,
  icon,
  maxWidth = 'max-w-lg',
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

    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Static width mapping agar dicompile dengan benar oleh Tailwind CSS v4
  const widthClass = DRAWER_WIDTH_MAP[maxWidth] || 'w-full sm:w-[560px] sm:max-w-[560px]';

  const drawerElement = (
    <DrawerContext.Provider value={{ onClose }}>
      <div className="fixed inset-0 z-[100] flex justify-end overflow-hidden">
        {/* Backdrop overlay — meredupkan SELURUH layar termasuk Navbar dan Sidebar */}
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity duration-300"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Side Drawer Panel: Full width di Mobile (<640px), Slide-Over Samping Kanan di Desktop (>=640px) */}
        <div
          className={`relative z-10 ${widthClass} bg-white h-[100dvh] max-h-[100dvh] overflow-hidden shadow-2xl flex flex-col animate-slide-in-right sm:border-l border-slate-200 ${className}`.trim()}
          onClick={(e) => e.stopPropagation()}
          {...props}
        >
          {(title || subtitle) && (
            <DrawerHeader title={title} subtitle={subtitle} icon={icon} onClose={onClose} />
          )}

          {children}
        </div>
      </div>
    </DrawerContext.Provider>
  );

  return typeof document !== 'undefined'
    ? createPortal(drawerElement, document.body)
    : drawerElement;
}

Drawer.Header = DrawerHeader;
Drawer.Body = DrawerBody;
Drawer.Footer = DrawerFooter;

export default Drawer;
