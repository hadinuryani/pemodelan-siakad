import React from 'react';

/**
 * Minimalist UI Card Component
 */
export function Card({ children, className = '', hover = true, ...props }) {
  const hasPaddingOverride = /\bp-0\b/.test(className);
  return (
    <div
      className={`bg-white rounded-2xl border border-slate-200/90 ${
        hasPaddingOverride ? '' : 'p-5 sm:p-6'
      } shadow-xs transition-all duration-200 ${
        hover ? 'hover:shadow-md hover:border-slate-300' : ''
      } ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardBody({ children, className = '', ...props }) {
  return (
    <div className={`space-y-3 ${className}`.trim()} {...props}>
      {children}
    </div>
  );
}

Card.Body = CardBody;

export default Card;
