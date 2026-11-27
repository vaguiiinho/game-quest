import Link from 'next/link';
import type { ReactNode } from 'react';
import { btnRpg, linkCls } from './styles';

type Props = {
  kind: 'empty' | 'error';
  title: string;
  description?: ReactNode;
  action?: { href: string; label: string };
  onRetry?: () => void;
};

export function StateBlock({ kind, title, description, action, onRetry }: Props) {
  return (
    <div
      role={kind === 'error' ? 'alert' : undefined}
      className={`rounded-md border-2 border-dashed p-6 text-center ${kind === 'error' ? 'border-rose-500/70' : 'border-slate-600'}`}
    >
      <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true" className="mx-auto mb-2">
        <path
          d="M10 8h24a4 4 0 0 1 4 4v24a4 4 0 0 0 4 4H14a4 4 0 0 1-4-4z"
          fill="none"
          stroke={kind === 'error' ? '#F43F5E' : '#64748B'}
          strokeWidth="2.5"
        />
        <path d="M16 18h16M16 25h16M16 32h9" stroke={kind === 'error' ? '#F43F5E' : '#64748B'} strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <p className="font-semibold text-slate-100">{title}</p>
      {description ? <p className="mt-1 text-sm text-slate-400">{description}</p> : null}
      {action ? (
        <Link href={action.href} className={`${linkCls} mt-3 inline-block text-sm`}>
          {action.label}
        </Link>
      ) : null}
      {onRetry ? (
        <button type="button" onClick={onRetry} className={`${btnRpg} mt-3`}>
          Tentar novamente
        </button>
      ) : null}
    </div>
  );
}
