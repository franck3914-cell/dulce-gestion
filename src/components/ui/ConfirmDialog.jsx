import React from 'react';
import { AlertTriangle } from 'lucide-react';

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'danger',
  onConfirm,
  onCancel
}) {
  if (!open) return null;

  const confirmStyles =
    variant === 'danger'
      ? 'bg-rose-500 hover:bg-rose-600 text-white'
      : 'bg-rosa-400 hover:bg-rosa-500 text-white';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-900/55 p-4 backdrop-blur-[2px] dark:bg-black/75"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel?.();
      }}
    >
      <div className="animate-slide-up w-full max-w-[360px] rounded-2xl border border-transparent bg-white p-5 shadow-2xl dark:border-noche-border dark:bg-noche-card">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-300">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-tinta dark:text-gray-100">{title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-300">{message}</p>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 active:scale-95 dark:border-noche-border dark:bg-noche-soft dark:text-gray-200 dark:hover:bg-noche-border"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition active:scale-95 ${confirmStyles}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
