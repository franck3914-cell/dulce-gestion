import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function ModalSheet({ open, onClose, title, subtitle, children, footer }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-gray-900/50 backdrop-blur-[2px] sm:items-center sm:p-4 dark:bg-black/70"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="animate-slide-up flex max-h-[92dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-3xl bg-crema shadow-2xl sm:rounded-3xl dark:bg-noche-bg">
        <div className="flex items-start justify-between gap-3 border-b border-rose-100/80 bg-white px-5 py-4 dark:border-noche-border dark:bg-noche-card">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-tinta dark:text-gray-100">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-50 text-gray-500 transition hover:bg-rose-100 hover:text-tinta active:scale-95 dark:bg-noche-soft dark:text-gray-300 dark:hover:bg-noche-border dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="safe-bottom border-t border-rose-100/80 bg-white px-5 py-3.5 dark:border-noche-border dark:bg-noche-card">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
