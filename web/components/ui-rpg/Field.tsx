import type { ReactNode } from 'react';

type FieldProps = {
  id: string;
  label: string;
  error?: string;
  help?: string;
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode;
};

/** Label visível + ajuda + erro ligados por aria-describedby. */
export function Field({ id, label, error, help, children }: FieldProps) {
  const describedBy = [error ? `${id}-error` : null, help ? `${id}-help` : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium text-slate-200">
        {label}
      </label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': describedBy })}
      {help ? (
        <p id={`${id}-help`} className="text-xs text-slate-400">
          {help}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-rose-400">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Alert({ children, tone = 'error' }: { children: ReactNode; tone?: 'error' | 'info' | 'warn' | 'success' }) {
  const tones = {
    error: 'border-rose-500 bg-rose-500/10 text-rose-200',
    info: 'border-indigo-400 bg-indigo-400/10 text-indigo-100',
    warn: 'border-amber-300 bg-amber-300/10 text-amber-100',
    success: 'border-emerald-400 bg-emerald-400/10 text-emerald-100',
  } as const;
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-md border-2 px-3 py-2 text-sm ${tones[tone]}`}>
      {children}
    </div>
  );
}
