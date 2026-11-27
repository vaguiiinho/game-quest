import { ClanBanner } from '@/components/ui-rpg/ClanBanner';
import { formatXp } from '@/lib/format';
import type { PodiumEntry } from '@/lib/api/types';

const HEIGHT: Record<number, string> = { 1: 'sm:h-64', 2: 'sm:h-48', 3: 'sm:h-36' };
const ORDER: Record<number, string> = { 1: 'sm:order-2', 2: 'sm:order-1', 3: 'sm:order-3' };
const MEDAL: Record<number, string> = { 1: 'Ouro', 2: 'Prata', 3: 'Bronze' };

/** DOM em ordem 1º, 2º, 3º; ordem visual 2º-1º-3º via `order`. */
export function Podium({ entries }: { entries: PodiumEntry[] }) {
  const top = [...entries].sort((a, b) => a.position - b.position).slice(0, 3);
  return (
    <ol className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-center" aria-label="Pódio">
      {top.map((e) => (
        <li key={e.clanId} className={`flex flex-1 flex-col justify-end sm:max-w-56 ${ORDER[e.position] ?? ''}`}>
          <div className={`flex flex-col items-center justify-end gap-2 rounded-t-md border-2 p-3 text-center ${HEIGHT[e.position] ?? 'sm:h-36'}`} style={{ borderColor: e.colorHex, backgroundColor: `${e.colorHex}26` }}>
            <p className="font-display text-lg">{e.position}º lugar <span className="sr-only">({MEDAL[e.position]})</span></p>
            <ClanBanner name={e.name} colorHex={e.colorHex} highlighted />
            <p className="font-mono text-2xl font-bold tabular-nums text-amber-300">{formatXp(e.totalXp)} XP</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
