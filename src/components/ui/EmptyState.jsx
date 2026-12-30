import React from 'react';

export default function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-rose-200 bg-white/80 px-6 py-10 text-center dark:border-noche-border dark:bg-noche-card/70">
      {Icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rosa-100 text-rosa-500 dark:bg-rosa-500/20 dark:text-rosa-300">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-base font-bold text-tinta dark:text-gray-100">{title}</h3>
      {description && (
        <p className="mt-1 max-w-[280px] text-sm text-gray-500 dark:text-gray-400">{description}</p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 rounded-xl bg-rosa-400 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rosa-500 active:scale-95"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
