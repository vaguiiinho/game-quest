import { SeasonRibbon } from '@/components/ui-rpg/RibbonTag';
import { TabStrip } from '@/components/ui-rpg/TabStrip';
import type { SeasonStatus } from '@/lib/api/types';

const STEPS: { status: SeasonStatus; label: string }[] = [
  { status: 'DRAFT', label: 'Rascunho' },
  { status: 'ACTIVE', label: 'Ativa' },
  { status: 'CLOSED', label: 'Encerrada' },
];

export function OrganizerSeasonHeader({ id, name, status, current }: { id: string; name: string; status: SeasonStatus; current: 'overview' | 'quests' | 'arbitration' | 'ledger' | 'map' }) {
  const tabs = [
    { key: 'overview', href: `/organizer/seasons/${id}`, label: 'Temporada' },
    { key: 'quests', href: `/organizer/seasons/${id}/quests`, label: 'Missões' },
    { key: 'arbitration', href: `/organizer/seasons/${id}/arbitration`, label: 'Arbitragem' },
    { key: 'ledger', href: `/organizer/seasons/${id}/ledger`, label: 'Extrato' },
    { key: 'map', href: `/organizer/seasons/${id}/map`, label: 'Mapa' },
  ] as const;
  return (
    <header className="mb-2 space-y-4">
      <div className="panel-rpg ornament-corners flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-bold text-gold-300">{name}</h1>
          <SeasonRibbon status={status} />
        </div>
        <ol className="flex items-center gap-2 text-xs text-slate-400" aria-label="Ciclo da temporada">
          {STEPS.map((s, i) => (
            <li key={s.status} aria-current={s.status === status ? 'step' : undefined} className={`flex items-center gap-2 ${s.status === status ? 'font-bold text-gold-300' : ''}`}>
              {i > 0 ? <span aria-hidden="true" className="h-px w-4 bg-slate-600" /> : null}
              <span aria-hidden="true" className={`size-2 rotate-45 ${s.status === status ? 'bg-gold-400 glow-gold' : 'border border-slate-500'}`} />
              {s.label}
            </li>
          ))}
        </ol>
      </div>
      <TabStrip items={tabs} current={current} label="Seções da temporada" layoutId="organizer-section-tab" />
    </header>
  );
}
