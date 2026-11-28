import type { ReactNode } from 'react';

export type PillStatus = 'NEW' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED' | 'VOIDED' | 'LATE';

const LOOK: Record<PillStatus, { label: string; cls: string; icon: ReactNode }> = {
  NEW: { label: 'Nova', cls: 'border-slate-400 text-slate-200', icon: <circle cx="8" cy="8" r="3" fill="currentColor" /> },
  IN_REVIEW: {
    label: 'Em análise',
    cls: 'border-indigo-400 bg-indigo-400/10 text-indigo-200',
    icon: <path d="M8 3v5l3 2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />,
  },
  APPROVED: {
    label: 'Aprovada',
    cls: 'border-emerald-400 bg-emerald-400/10 text-emerald-200',
    icon: <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />,
  },
  REJECTED: {
    label: 'Rejeitada',
    cls: 'border-rose-400 bg-rose-400/10 text-rose-200',
    icon: <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />,
  },
  VOIDED: {
    label: 'Anulada',
    cls: 'border-slate-500 text-slate-300 line-through',
    icon: <path d="M3 8h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />,
  },
  LATE: {
    label: 'Atrasada',
    cls: 'border-amber-300 bg-amber-300/10 text-amber-200',
    icon: <path d="M8 2l6.5 11.5h-13zM8 6.5v3.2M8 11.5v.1" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />,
  },
};

export const PILL_LABEL: Record<PillStatus, string> = Object.fromEntries(Object.entries(LOOK).map(([k, v]) => [k, v.label])) as Record<PillStatus, string>;

/** Pílula de status da missão: ícone + texto (nunca só cor). */
export function StatusPill({ status }: { status: PillStatus }) {
  const l = LOOK[status];
  return (
    <span data-status={status} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${l.cls}`}>
      <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">
        {l.icon}
      </svg>
      {l.label}
    </span>
  );
}

/** Mapeia o estado do envio do jogador (e o prazo) para a pílula. */
export function pillFor(submission: 'PENDING' | 'APPROVED' | 'REJECTED' | 'VOIDED_BY_CARD' | null, deadlinePassed: boolean): PillStatus {
  if (submission === 'PENDING') return 'IN_REVIEW';
  if (submission === 'APPROVED') return 'APPROVED';
  if (submission === 'REJECTED') return 'REJECTED';
  if (submission === 'VOIDED_BY_CARD') return 'VOIDED';
  return deadlinePassed ? 'LATE' : 'NEW';
}
