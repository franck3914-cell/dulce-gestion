import React from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';

export default function Toast({ toast }) {
  if (!toast) return null;
  const isError = toast.type === 'error';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex justify-center px-4">
      <div
        className={`animate-slide-up flex max-w-[440px] items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium shadow-lg ${
          isError
            ? 'bg-rose-600 text-white'
            : 'bg-tinta text-white dark:border dark:border-noche-border dark:bg-noche-card dark:text-gray-100'
        }`}
      >
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-200" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-rosa-300" />
        )}
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
