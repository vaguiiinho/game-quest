import { StateBlock } from '@/components/ui-rpg/StateBlock';
import type { Season } from '@/lib/api/types';
import { getLeaderboard } from '@/lib/api/reads';
import { orNull } from '@/lib/api/safe';
import { LAYOUTS, islandsOf } from './layout';
import { LiveClanMap } from './LiveClanMap';
import { Terrain } from './Terrain';

/** Carrega o placar e desenha o terreno no servidor; só os castelos vão para a folha cliente. */
export async function ClanMapSection({ season }: { season: Season }) {
  const board = await orNull(getLeaderboard(season.seasonId));
  if (!board) return <StateBlock kind="error" title="Não foi possível carregar o mapa." />;
  if (board.clans.length === 0) return <StateBlock kind="empty" title="Nenhum clã nesta temporada ainda." />;
  return (
    <LiveClanMap
      seasonId={season.seasonId}
      initial={board}
      myClanId={season.myClanId}
      leaders={Object.fromEntries(season.clans.map((c) => [c.clanId, c.leaderName]))}
      terrains={islandsOf(board.clans).map((clans, i) => ({
        wide: <Terrain layout={LAYOUTS.wide} count={clans.length} uid={`terrain${i}`} />,
        tall: <Terrain layout={LAYOUTS.tall} count={clans.length} uid={`terrain${i}`} />,
      }))}
    />
  );
}
