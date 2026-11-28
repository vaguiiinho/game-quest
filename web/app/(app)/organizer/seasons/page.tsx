import Link from 'next/link';
import { PageHeader } from '@/components/ui-rpg/PageHeader';
import { CampaignCard } from '@/components/ui-rpg/CampaignCard';
import { ClanBanner } from '@/components/ui-rpg/ClanBanner';
import { ClanLeaderChip } from '@/components/ui-rpg/ClanLeaderWarning';
import { StateBlock } from '@/components/ui-rpg/StateBlock';
import { btnPrimary } from '@/components/ui-rpg/styles';
import { MotionList } from '@/features/motion/MotionList';
import { formatDate } from '@/lib/format';
import { orNull } from '@/lib/api/safe';
import { getSeason, listSeasons } from '@/lib/api/reads';
import type { ClanSummary } from '@/lib/api/types';

export const metadata = { title: 'Temporadas | Organizador' };

export default async function OrganizerSeasonsPage() {
  const seasons = await listSeasons();
  // Escudos dos clãs: leitura existente por temporada; falha isolada não derruba a lista.
  const clansBySeason = new Map<string, ClanSummary[]>(
    await Promise.all(seasons.map(async (s) => [s.seasonId, (await orNull(getSeason(s.seasonId)))?.clans ?? ([] as ClanSummary[])] as const)),
  );
  return (
    <>
      <PageHeader title="Temporadas" subtitle="Suas campanhas" actions={<Link href="/organizer/seasons/new" className={btnPrimary}>Nova temporada</Link>} />
      {seasons.length === 0 ? (
        <StateBlock kind="empty" title="Crie sua primeira temporada" action={{ href: '/organizer/seasons/new', label: 'Nova temporada' }} />
      ) : (
        <MotionList className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" stagger={0.06}>
          {seasons.map((s) => (
            <CampaignCard
              key={s.seasonId}
              href={`/organizer/seasons/${s.seasonId}`}
              name={s.name}
              status={s.status}
              cta="Gerenciar"
              ctaLabel={`Gerenciar ${s.name}`}
              meta={<>{formatDate(s.startsAt)} a {formatDate(s.endsAt)}</>}
              body={
                <>
                  {(clansBySeason.get(s.seasonId) ?? []).map((c) => (
                    <ClanBanner key={c.clanId} variant="shield" size="sm" name={c.name} colorHex={c.colorHex} crestUrl={c.crestUrl} />
                  ))}
                  {s.status !== 'CLOSED' ? <ClanLeaderChip count={s.clansWithoutLeader} /> : null}
                </>
              }
            />
          ))}
        </MotionList>
      )}
    </>
  );
}
