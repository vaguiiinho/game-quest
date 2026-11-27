import Link from 'next/link';
import { RpgAvatar } from '@/features/avatar/RpgAvatar';
import { parseAvatarJson } from '@/features/avatar/catalog';
import { PodiumCelebration } from '@/features/results/PodiumCelebration';
import { Podium } from '@/components/hud/Podium';
import { RankBadge } from '@/components/ui-rpg/RankBadge';
import { StateBlock } from '@/components/ui-rpg/StateBlock';
import { getSeason, getSeasonResults } from '@/lib/api/reads';
import { messageForCode } from '@/lib/errors/messages';

const BADGES: Record<string, { title: string; unit: string }> = {
  MVP: { title: 'MVP da Temporada', unit: 'XP' },
  VELOCISTA: { title: 'Velocista', unit: 'entregas' },
  SPRINTER: { title: 'Velocista', unit: 'entregas' },
  INABALAVEL: { title: 'Inabalável', unit: 'entregas' },
  UNSHAKEABLE: { title: 'Inabalável', unit: 'entregas' },
};

export default async function ResultsPage({ params }: { params: Promise<{ seasonId: string }> }) {
  const { seasonId } = await params;
  const [season, { data, code }] = await Promise.all([getSeason(seasonId), getSeasonResults(seasonId)]);
  if (!data) {
    return (
      <StateBlock kind="empty" title={code === 'SEASON_NOT_CLOSED' ? messageForCode(code) : messageForCode(code)} action={{ href: `/s/${seasonId}`, label: 'Voltar ao HUD' }} />
    );
  }
  return (
    <div className="space-y-10">
      <PodiumCelebration seasonId={seasonId} colors={data.podium.map((p) => p.colorHex)} />
      <header className="text-center">
        <h1 className="font-display text-4xl font-bold text-amber-300">Fim da temporada</h1>
        <p className="mt-1 text-slate-300">{season.name}</p>
      </header>
      <Podium entries={data.podium} />
      <section aria-labelledby="destaques">
        <h2 id="destaques" className="mb-4 text-center font-display text-xl">Destaques</h2>
        {data.highlights.length === 0 ? (
          <p className="text-center text-slate-400">Ninguém se qualificou para destaques individuais.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-3">
            {data.highlights.map((h) => {
              const b = BADGES[h.badge] ?? { title: h.badge, unit: '' };
              return (
                <li key={`${h.badge}-${h.userId}`} className="flex flex-col items-center gap-2 rounded-md border-2 border-slate-600 bg-slate-900 p-4 text-center">
                  <h3 className="font-display text-amber-300">{b.title}</h3>
                  <RpgAvatar config={parseAvatarJson(h.avatarConfigJson)} rank={h.rank} size={96} idPrefix={`hl-${h.badge}`} title={`Avatar de ${h.name}`} />
                  <p className="font-semibold">{h.name}</p>
                  <RankBadge rank={h.rank} />
                  <p className="font-mono tabular-nums">{h.value} {b.unit}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <p className="text-center"><Link href={`/s/${seasonId}/ledger`} className="text-indigo-400 hover:underline">Ver extrato de XP</Link></p>
    </div>
  );
}
