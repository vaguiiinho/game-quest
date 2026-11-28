import type { ReactNode } from 'react';

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-wide text-amber-300">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-slate-400">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    DRAFT: ['Rascunho', 'border-slate-500 text-slate-300'],
    ACTIVE: ['Ativa', 'border-emerald-400 text-emerald-300'],
    CLOSED: ['Encerrada', 'border-rose-500 text-rose-300'],
    PUBLISHED: ['Publicada', 'border-emerald-400 text-emerald-300'],
    PENDING: ['Pendente', 'border-amber-300 text-amber-200'],
    APPROVED: ['Aprovada', 'border-emerald-400 text-emerald-300'],
    REJECTED: ['Rejeitada', 'border-rose-500 text-rose-300'],
    VOIDED_BY_CARD: ['Anulada por cartão', 'border-yellow-400 text-yellow-200'],
  };
  const [label, cls] = map[status] ?? [status, 'border-slate-500 text-slate-300'];
  return <span className={`inline-block rounded-full border bg-black/20 px-2.5 py-0.5 text-xs font-medium ${cls}`}>{label}</span>;
}
