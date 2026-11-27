import Link from 'next/link';
import { StatusBadge } from '@/components/ui-rpg/PageHeader';
import type { SeasonStatus } from '@/lib/api/types';

const STEPS: { status: SeasonStatus; label: string }[] = [
  { status: 'DRAFT', label: 'Rascunho' },
  { status: 'ACTIVE', label: 'Ativa' },
  { status: 'CLOSED', label: 'Encerrada' },
];

export function OrganizerSeasonHeader({ id, name, status, current }: { id: string; name: string; status: SeasonStatus; current: 'overview' | 'quests' | 'arbitration' | 'ledger' }) {
  const tabs = [
    { key: 'overview', href: `/organizer/seasons/${id}`, label: 'Temporada' },
    { key: 'quests', href: `/organizer/seasons/${id}/quests`, label: 'Missões' },
    { key: 'arbitration', href: `/organizer/seasons/${id}/arbitration`, label: 'Arbitragem' },
    { key: 'ledger', href: `/organizer/seasons/${id}/ledger`, label: 'Extrato' },
  ] as const;
  return (
    <header className="mb-6 space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-bold text-amber-300">{name}</h1>
        <StatusBadge status={status} />
      </div>
      <ol className="flex gap-2 text-xs text-slate-400" aria-label="Ciclo da temporada">
        {STEPS.map((s, i) => (
          <li key={s.status} aria-current={s.status === status ? 'step' : undefined} className={s.status === status ? 'font-bold text-amber-300' : ''}>
            {i > 0 ? '→ ' : ''}{s.label}
          </li>
        ))}
      </ol>
      <nav aria-label="Seções da temporada" className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link key={t.key} href={t.href} aria-current={t.key === current ? 'page' : undefined} className={`inline-flex min-h-10 items-center rounded-md border-2 px-3 text-sm ${t.key === current ? 'border-amber-400 text-amber-300' : 'border-slate-600 text-slate-300 hover:bg-slate-800'}`}>
            {t.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
