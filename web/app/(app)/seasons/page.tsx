import { PageHeader } from '@/components/ui-rpg/PageHeader';
import { CampaignCard } from '@/components/ui-rpg/CampaignCard';
import { ClanBanner } from '@/components/ui-rpg/ClanBanner';
import { StateBlock } from '@/components/ui-rpg/StateBlock';
import { MotionList } from '@/features/motion/MotionList';
import { formatDate } from '@/lib/format';
import { orNull } from '@/lib/api/safe';
import { getSeason, listSeasons } from '@/lib/api/reads';
import { redirectOrganizerToPanel } from '@/lib/guards';
import type { Season } from '@/lib/api/types';

export const metadata = { title: 'Temporadas | Game Quest' };

export default async function SeasonsPage() {
  await redirectOrganizerToPanel();
  const seasons = await listSeasons();
  // Clã do jogador: leitura existente por temporada; falha isolada não derruba a lista.
  const details = new Map<string, Season | null>(
    await Promise.all(seasons.map(async (s) => [s.seasonId, await orNull(getSeason(s.seasonId))] as const)),
  );
  return (
    <>
      <PageHeader title="Suas temporadas" subtitle="Escolha sua campanha" />
      {seasons.length === 0 ? (
        <StateBlock kind="empty" title="Você ainda não participa de nenhuma temporada." description="Peça ao organizador para inscrever seu e-mail." />
      ) : (
        <MotionList className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" stagger={0.06}>
          {seasons.map((s) => {
            const detail = details.get(s.seasonId);
            const mine = detail?.clans.find((c) => c.clanId === detail.myClanId);
            return (
              <CampaignCard
                key={s.seasonId}
                href={s.status === 'CLOSED' ? `/s/${s.seasonId}/results` : `/s/${s.seasonId}`}
                name={s.name}
                status={s.status}
                cta={s.status === 'CLOSED' ? 'Ver resultados' : 'Entrar'}
                ctaLabel={`${s.status === 'CLOSED' ? 'Ver resultados de' : 'Entrar em'} ${s.name}`}
                meta={<>{formatDate(s.startsAt)} a {formatDate(s.endsAt)}</>}
                body={mine ? <ClanBanner variant="shield" size="md" name={mine.name} colorHex={mine.colorHex} crestUrl={mine.crestUrl} /> : null}
              />
            );
          })}
        </MotionList>
      )}
    </>
  );
}
