import Link from 'next/link';
import { HighlightCard } from '@/features/results/HighlightCard';
import { PodiumCelebration } from '@/features/results/PodiumCelebration';
import { Podium } from '@/components/hud/Podium';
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
  const card = (h: (typeof data.highlights)[number], i: number) => {
    const b = BADGES[h.badge] ?? { title: h.badge, unit: '' };
    return <HighlightCard key={`${h.badge}-${h.userId}`} title={b.title} unit={b.unit} highlight={h} delay={1.5 + i * 0.15} />;
  };
  const side = (badges: string[]) => data.highlights.filter((h) => badges.includes(h.badge));
  const rest = data.highlights.filter((h) => !['MVP', 'SPRINTER', 'VELOCISTA'].includes(h.badge));
  return (
    <div className="ornament-corners space-y-10 rounded-lg bg-ink-950 p-6">
      <PodiumCelebration seasonId={seasonId} colors={data.podium.map((p) => p.colorHex)} />
      <header className="panel-rpg-title text-center">
        <h1 className="font-display text-4xl font-bold text-gold-300">Fim da temporada</h1>
        <p className="mb-2 mt-1 text-slate-300">{season.name}</p>
      </header>
      <div className="grid items-end gap-6 lg:grid-cols-[1fr_2fr_1fr]">
        <div className="space-y-4 lg:order-1 order-2">{side(['MVP']).map((h, i) => card(h, i))}</div>
        <div className="order-1 lg:order-2"><Podium entries={data.podium} /></div>
        <div className="space-y-4 order-3">{side(['SPRINTER', 'VELOCISTA']).map((h, i) => card(h, i + 1))}</div>
      </div>
      <section aria-labelledby="destaques">
        <h2 id="destaques" className="sr-only">Destaques</h2>
        {data.highlights.length === 0 ? (
          <p className="text-center text-slate-400">Ninguém se qualificou para destaques individuais.</p>
        ) : (
          <div className="mx-auto max-w-sm space-y-4">{rest.map((h, i) => card(h, i + 2))}</div>
        )}
      </section>
      <p className="text-center"><Link href={`/s/${seasonId}/ledger`} className="text-indigo-400 hover:underline">Ver extrato de XP</Link></p>
    </div>
  );
}
