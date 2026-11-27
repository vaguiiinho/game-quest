import Link from 'next/link';
import { AssignLeaderDialog, RemoveMemberButton } from '@/features/organizer/AssignLeaderDialog';
import { ClanFormDialog } from '@/features/organizer/ClanFormDialog';
import { EnrollMemberForm } from '@/features/organizer/EnrollMemberForm';
import { SeasonForm } from '@/features/organizer/SeasonForm';
import { SeasonLifecycleButtons } from '@/features/organizer/SeasonLifecycleButtons';
import { OrganizerSeasonHeader } from '@/components/hud/OrganizerNav';
import { Alert } from '@/components/ui-rpg/Field';
import { CardStatusChip } from '@/components/ui-rpg/CardStatusChip';
import { ClanBanner } from '@/components/ui-rpg/ClanBanner';
import { panelCls } from '@/components/ui-rpg/styles';
import { getSeason, listMembers } from '@/lib/api/reads';
import { isFuture } from '@/lib/time';

const TABS = [
  ['config', 'Configuração'],
  ['clans', 'Clãs'],
  ['members', 'Membros'],
  ['cycle', 'Ciclo'],
] as const;

export default async function OrganizerSeasonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, { tab: rawTab }] = await Promise.all([params, searchParams]);
  const tab = TABS.some(([k]) => k === rawTab) ? rawTab! : 'config';
  const [season, members] = await Promise.all([getSeason(id), listMembers(id)]);
  const closed = season.status === 'CLOSED';
  const draft = season.status === 'DRAFT';
  const clansReady = season.clans.length >= 2;
  const allHaveMembers = season.clans.length > 0 && season.clans.every((c) => c.memberCount > 0);

  return (
    <>
      <OrganizerSeasonHeader id={id} name={season.name} status={season.status} current="overview" />
      {closed ? <div className="mb-4"><Alert tone="warn">Temporada encerrada: somente leitura. <Link className="underline" href={`/s/${id}/results`}>Ver resultados</Link></Alert></div> : null}
      <nav aria-label="Abas" className="mb-4 flex flex-wrap gap-2">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/organizer/seasons/${id}?tab=${k}`} aria-current={tab === k ? 'page' : undefined} className={`inline-flex min-h-10 items-center rounded-md px-3 text-sm ${tab === k ? 'bg-slate-800 text-amber-300' : 'text-slate-300 hover:bg-slate-800'}`}>{label}</Link>
        ))}
      </nav>

      {tab === 'config' ? <div className="max-w-3xl"><SeasonForm season={season} /></div> : null}

      {tab === 'clans' ? (
        <section className="space-y-4" aria-label="Clãs">
          <ClanFormDialog seasonId={id} disabled={closed} />
          {season.clans.length < 2 ? <Alert tone="warn">Nenhum clã ou poucos clãs. Crie ao menos dois.</Alert> : null}
          <ul className="grid gap-3 sm:grid-cols-2">
            {season.clans.map((c) => (
              <li key={c.clanId} className={`${panelCls} flex items-center justify-between gap-3`}>
                <div>
                  <ClanBanner name={c.name} colorHex={c.colorHex} crestUrl={c.crestUrl} highlighted />
                  <p className="mt-1 text-xs text-slate-400">{c.memberCount} membros · {c.colorHex}</p>
                </div>
                <ClanFormDialog seasonId={id} clan={c} disabled={closed} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {tab === 'members' ? (
        <section className="space-y-6" aria-label="Membros">
          <EnrollMemberForm seasonId={id} clans={season.clans.map((c) => ({ id: c.clanId, name: c.name }))} disabled={closed} />
          {members.length === 0 ? <p className="text-slate-400">Nenhum membro inscrito.</p> : null}
          {season.clans.map((c) => {
            const list = members.filter((m) => m.clanId === c.clanId);
            return (
              <div key={c.clanId} className="space-y-2">
                <h2 className="font-display text-lg"><ClanBanner name={c.name} colorHex={c.colorHex} /></h2>
                <ul className="space-y-1">
                  {list.map((m) => (
                    <li key={m.memberId} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-slate-900 px-3 py-2">
                      <span>
                        {m.name} {m.isWeeklyLeader ? <span className="text-amber-300">(líder)</span> : null}
                        <span className="ml-2 font-mono text-xs text-slate-400">{m.seasonXp} XP</span>
                      </span>
                      <span className="flex flex-wrap items-center gap-2">
                        {m.yellowCardPending ? <CardStatusChip type="YELLOW" /> : null}
                        {isFuture(m.redCardUntil) ? <CardStatusChip type="RED" until={m.redCardUntil} /> : null}
                        {!closed ? <AssignLeaderDialog seasonId={id} clanId={c.clanId} memberId={m.memberId} memberName={m.name} /> : null}
                        {draft ? <RemoveMemberButton seasonId={id} memberId={m.memberId} memberName={m.name} /> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
      ) : null}

      {tab === 'cycle' ? (
        <section className="max-w-2xl space-y-4" aria-label="Ciclo">
          <h2 className="font-display text-lg">Pré-requisitos de ativação</h2>
          <ul className="space-y-1 text-sm">
            <li>{clansReady ? '✔' : '✖'} Pelo menos 2 clãs ({season.clans.length})</li>
            <li>{allHaveMembers ? '✔' : '✖'} Cada clã com ao menos 1 membro</li>
          </ul>
          <SeasonLifecycleButtons seasonId={id} seasonName={season.name} status={season.status} canActivate={clansReady && allHaveMembers} />
        </section>
      ) : null}
    </>
  );
}
