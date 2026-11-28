import Link from 'next/link';
import { PageHeader, StatusBadge } from '@/components/ui-rpg/PageHeader';
import { StateBlock } from '@/components/ui-rpg/StateBlock';
import { formatDate } from '@/lib/format';
import { listSeasons } from '@/lib/api/reads';
import { redirectOrganizerToPanel } from '@/lib/guards';

export const metadata = { title: 'Temporadas | Game Quest' };

export default async function SeasonsPage() {
  await redirectOrganizerToPanel();
  const seasons = await listSeasons();
  return (
    <>
      <PageHeader title="Suas temporadas" />
      {seasons.length === 0 ? (
        <StateBlock kind="empty" title="Você ainda não participa de nenhuma temporada." description="Peça ao organizador para inscrever seu e-mail." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {seasons.map((s) => (
            <li key={s.seasonId} className="rounded-md border-2 border-slate-600 bg-slate-900 p-4">
              <Link href={s.status === 'CLOSED' ? `/s/${s.seasonId}/results` : `/s/${s.seasonId}`} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">
                <h2 className="font-display text-lg text-amber-300">{s.name}</h2>
                <p className="mt-1 text-sm text-slate-400">{formatDate(s.startsAt)} a {formatDate(s.endsAt)}</p>
                <div className="mt-3"><StatusBadge status={s.status} /></div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
