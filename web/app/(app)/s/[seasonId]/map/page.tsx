import Link from 'next/link';
import { linkCls } from '@/components/ui-rpg/styles';
import { SeasonSync } from '@/features/hud/SeasonSync';
import { ClanMapSection } from '@/features/map/ClanMapSection';
import { getSeason } from '@/lib/api/reads';
import { requirePlayerArea } from '@/lib/guards';

export default async function SeasonMapPage({ params }: { params: Promise<{ seasonId: string }> }) {
  const { seasonId } = await params;
  await requirePlayerArea();
  const season = await getSeason(seasonId);
  return (
    <div className="space-y-5">
      {/* null: o detalhe mostra o líder de qualquer clã, então toda troca recarrega */}
      <SeasonSync seasonId={seasonId} myClanId={null} />
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-gold-300">Mapa dos clãs</h1>
          <p className="text-sm text-slate-300">{season.name}. O castelo cresce com a média de XP por membro.</p>
        </div>
        <Link href={`/s/${seasonId}`} className={`${linkCls} text-sm`}>Voltar à temporada</Link>
      </header>
      <ClanMapSection season={season} />
    </div>
  );
}
