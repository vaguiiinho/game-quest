import { OrganizerSeasonHeader } from '@/components/hud/OrganizerNav';
import { SeasonSync } from '@/features/hud/SeasonSync';
import { SocketProvider } from '@/features/hud/SocketProvider';
import { ClanMapSection } from '@/features/map/ClanMapSection';
import { getMe, getSeason } from '@/lib/api/reads';
import { isDemo } from '@/lib/roles';

export default async function OrganizerMapPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [me, season] = await Promise.all([getMe(), getSeason(id)]);
  const map = <ClanMapSection season={season} />;
  return (
    <>
      <OrganizerSeasonHeader id={id} name={season.name} status={season.status} current="map" />
      <h2 className="sr-only">Mapa dos clãs</h2>
      <p className="mb-4 text-sm text-slate-300">O castelo cresce com a média de XP por membro.</p>
      {/* A API recusa o socket da conta demo (ADR 0010): ela vê o mapa do carregamento. */}
      {isDemo(me.role) ? map : <SocketProvider seasonId={id}><SeasonSync seasonId={id} myClanId={null} />{map}</SocketProvider>}
    </>
  );
}
