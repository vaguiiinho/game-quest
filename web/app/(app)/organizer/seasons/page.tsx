import Link from 'next/link';
import { PageHeader, StatusBadge } from '@/components/ui-rpg/PageHeader';
import { ClanLeaderChip } from '@/components/ui-rpg/ClanLeaderWarning';
import { StateBlock } from '@/components/ui-rpg/StateBlock';
import { btnPrimary, linkCls } from '@/components/ui-rpg/styles';
import { formatDate } from '@/lib/format';
import { listSeasons } from '@/lib/api/reads';

export const metadata = { title: 'Temporadas | Organizador' };

export default async function OrganizerSeasonsPage() {
  const seasons = await listSeasons();
  return (
    <>
      <PageHeader title="Temporadas" actions={<Link href="/organizer/seasons/new" className={btnPrimary}>Nova temporada</Link>} />
      {seasons.length === 0 ? (
        <StateBlock kind="empty" title="Crie sua primeira temporada" action={{ href: '/organizer/seasons/new', label: 'Nova temporada' }} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {seasons.map((s) => (
            <li key={s.seasonId} className="rounded-md border-2 border-slate-600 bg-slate-900 p-4">
              <h2 className="font-display text-lg text-amber-300">{s.name}</h2>
              <p className="mt-1 text-sm text-slate-400">{formatDate(s.startsAt)} a {formatDate(s.endsAt)}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StatusBadge status={s.status} />
                {s.status !== 'CLOSED' ? <ClanLeaderChip count={s.clansWithoutLeader} /> : null}
              </div>
              <Link href={`/organizer/seasons/${s.seasonId}`} className={`${linkCls} mt-3 inline-block text-sm`}>Gerenciar</Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
