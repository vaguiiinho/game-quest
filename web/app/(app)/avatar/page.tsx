import { AvatarEditor } from '@/features/avatar/AvatarEditor';
import { parseAvatarJson } from '@/features/avatar/catalog';
import { PageHeader } from '@/components/ui-rpg/PageHeader';
import { getAvatarCatalog, getMe, getProgress, getSeason, listSeasons } from '@/lib/api/reads';

export const metadata = { title: 'Avatar | Game Quest' };

export default async function AvatarPage() {
  const [me, catalog] = await Promise.all([getMe(), getAvatarCatalog()]);
  // Cor do clã da temporada ativa mais recente (informativo; sem temporada = cinza neutro).
  let clanColor: string | undefined;
  if (me.role === 'PARTICIPANT') {
    const active = (await listSeasons()).find((s) => s.status === 'ACTIVE');
    if (active) {
      const { data } = await getProgress(active.seasonId);
      clanColor = data?.clanColorHex;
      if (!clanColor) {
        const season = await getSeason(active.seasonId);
        clanColor = season.clans.find((c) => c.clanId === season.myClanId)?.colorHex;
      }
    }
  }
  return (
    <>
      <PageHeader title="Seu avatar" subtitle="Itens bloqueados exigem uma patente maior." />
      <AvatarEditor initial={parseAvatarJson(me.avatarConfigJson)} rank={me.rank} userName={me.name} clanColor={clanColor} catalog={catalog} />
    </>
  );
}
