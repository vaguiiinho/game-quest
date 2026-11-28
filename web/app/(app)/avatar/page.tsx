import { AvatarEditor } from '@/features/avatar/AvatarEditor';
import { parseAvatarJson } from '@/features/avatar/catalog';
import { PageHeader } from '@/components/ui-rpg/PageHeader';
import { getAvatarCatalog, getMe, getProgress, getSeason, listSeasons } from '@/lib/api/reads';

export const metadata = { title: 'Avatar | Game Quest' };

export default async function AvatarPage() {
  const [me, catalog] = await Promise.all([getMe(), getAvatarCatalog()]);
  // Cor do clã da temporada ativa mais recente (informativo; sem temporada = cinza neutro).
  let clanColor: string | undefined;
  let clanName: string | undefined;
  let isLeader = false;
  if (me.role === 'PARTICIPANT') {
    const active = (await listSeasons()).find((s) => s.status === 'ACTIVE');
    if (active) {
      const { data } = await getProgress(active.seasonId);
      clanColor = data?.clanColorHex;
      isLeader = data?.isWeeklyLeader ?? false;
      const season = await getSeason(active.seasonId);
      const mine = season.clans.find((c) => c.clanId === season.myClanId);
      clanColor = clanColor ?? mine?.colorHex;
      clanName = mine?.name;
    }
  }
  return (
    <>
      <PageHeader title="Seu avatar" subtitle="Itens bloqueados exigem uma patente maior." />
      <AvatarEditor initial={parseAvatarJson(me.avatarConfigJson)} rank={me.rank} userName={me.name} clanColor={clanColor} clanName={clanName} isLeader={isLeader} historicalXp={me.historicalXp} nextRankXp={me.nextRankXp} catalog={catalog} />
    </>
  );
}
