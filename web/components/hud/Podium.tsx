import { ClanBanner } from '@/components/ui-rpg/ClanBanner';
import { luminance } from '@/lib/color';
import { CountUp, PodiumRise, RibbonDrop } from '@/features/results/podium-motion';
import type { PodiumEntry } from '@/lib/api/types';

const HEIGHT: Record<number, string> = { 1: 'sm:min-h-[26rem]', 2: 'sm:min-h-80', 3: 'sm:min-h-64' };
const ORDER: Record<number, string> = { 1: 'sm:order-2', 2: 'sm:order-1', 3: 'sm:order-3' };
const MEDAL: Record<number, { name: string; cls: string }> = {
  1: { name: 'Ouro', cls: 'bg-medal-gold' },
  2: { name: 'Prata', cls: 'bg-medal-silver' },
  3: { name: 'Bronze', cls: 'bg-medal-bronze' },
};
/** Atraso das colunas: 3º primeiro, depois 2º e 1º (stagger 250ms). */
const RISE_DELAY: Record<number, number> = { 3: 0, 2: 0.25, 1: 0.5 };

/** DOM em ordem 1º, 2º, 3º; ordem visual 2º-1º-3º via `order`. */
export function Podium({ entries }: { entries: PodiumEntry[] }) {
  const top = [...entries].sort((a, b) => a.position - b.position).slice(0, 3);
  return (
    <ol className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-center" aria-label="Pódio">
      {top.map((e) => {
        const m = MEDAL[e.position] ?? MEDAL[3]!;
        const nameColor = luminance(e.colorHex) > 0.25 ? e.colorHex : '#fff';
        return (
          <li key={e.clanId} data-testid={`podium-${e.position}`} className={`flex flex-1 flex-col justify-end sm:max-w-64 ${ORDER[e.position] ?? ''}`}>
            <PodiumRise delay={RISE_DELAY[e.position] ?? 0}>
              <div className={`relative flex flex-col items-center justify-end gap-2 rounded-t-md border-2 bg-ink-800 p-4 pt-10 text-center ${HEIGHT[e.position] ?? ''}`} style={{ borderColor: e.colorHex }}>
                <RibbonDrop delay={1 + (3 - e.position) * 0.1} className="absolute -top-4 left-1/2 -translate-x-1/2">
                  <span className={`block rounded-sm px-4 py-1 font-display text-sm font-bold text-slate-950 shadow-lg ${m.cls}`}>
                    {e.position}º Lugar <span className="sr-only">({m.name})</span>
                  </span>
                </RibbonDrop>
                <ClanBanner variant="shield" size="lg" name={e.name} colorHex={e.colorHex} crestUrl={e.crestUrl} highlighted={e.position === 1} />
                <p className="font-display text-base font-bold" style={{ color: nameColor }}>{e.name}</p>
                <p className="text-xs uppercase tracking-widest text-slate-300">Total XP</p>
                <p className={`font-mono font-bold tabular-nums text-gold-300 ${e.position === 1 ? 'text-3xl' : 'text-2xl'}`}>
                  <CountUp value={e.totalXp} delay={1} /> XP
                </p>
              </div>
            </PodiumRise>
          </li>
        );
      })}
    </ol>
  );
}
