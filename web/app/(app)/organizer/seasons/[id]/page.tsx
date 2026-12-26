import Link from 'next/link';
import { AssignLeaderDialog, RemoveMemberButton } from '@/features/organizer/AssignLeaderDialog';
import { ClanFormDialog } from '@/features/organizer/ClanFormDialog';
import { EnrollMemberForm } from '@/features/organizer/EnrollMemberForm';
import { SeasonForm } from '@/features/organizer/SeasonForm';
import { SeasonLifecycleButtons } from '@/features/organizer/SeasonLifecycleButtons';
import { OrganizerSeasonHeader } from '@/components/hud/OrganizerNav';
import { Alert } from '@/components/ui-rpg/Field';
import { GamePanel } from '@/components/ui-rpg/GamePanel';
import { TabStrip } from '@/components/ui-rpg/TabStrip';
import { CardStatusChip } from '@/components/ui-rpg/CardStatusChip';
import { ClanBanner } from '@/components/ui-rpg/ClanBanner';
import { ClanLeaderWarning } from '@/components/ui-rpg/ClanLeaderWarning';
import { ClanLeaderPicker } from '@/features/organizer/ClanLeaderPicker';
import { getMe, getSeason, listMembers } from '@/lib/api/reads';
import { availableDemoParticipants } from '@/lib/demo-participants';
import { isDemo } from '@/lib/roles';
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
  const [me, season, members] = await Promise.all([getMe(), getSeason(id), listMembers(id)]);
  const demo = isDemo(me.role);
  const closed = season.status === 'CLOSED';
  const draft = season.status === 'DRAFT';
  const clansReady = season.clans.length >= 2;
  const noLeader = season.clans.filter((c) => c.leaderUserId == null);
  const allHaveMembers = season.clans.length > 0 && season.clans.every((c) => c.memberCount > 0);

  return (
    <>
      <OrganizerSeasonHeader id={id} name={season.name} status={season.status} current="overview" />
      {closed ? <div className="mb-4"><Alert tone="warn">Temporada encerrada: somente leitura. <Link className="underline" href={`/s/${id}/results`}>Ver resultados</Link></Alert></div> : null}
      {!closed ? <ClanLeaderWarning clans={noLeader} seasonStatus={season.status as 'DRAFT' | 'ACTIVE'} href={`/organizer/seasons/${id}?tab=clans`} /> : null}
      <TabStrip items={TABS.map(([k, label]) => ({ key: k, label, href: `/organizer/seasons/${id}?tab=${k}` }))} current={tab} label="Abas" layoutId="season-subtab" />

      {tab === 'config' ? <div className="max-w-3xl"><SeasonForm season={season} /></div> : null}

      {tab === 'clans' ? (
        <section className="space-y-4" aria-label="Clãs">
          <ClanFormDialog seasonId={id} disabled={closed} demo={demo} />
          {season.clans.length < 2 ? <Alert tone="warn">Nenhum clã ou poucos clãs. Crie ao menos dois.</Alert> : null}
          <ul className="grid gap-3 sm:grid-cols-2">
            {season.clans.map((c) => (
              <GamePanel as="li" key={c.clanId} tone={c.leaderUserId == null ? 'warn' : 'default'} className="flex gap-4">
                <ClanBanner variant="shield" size="md" name={c.name} colorHex={c.colorHex} crestUrl={c.crestUrl} />
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-xs text-slate-400">{c.memberCount} membros · {c.colorHex}</p>
                  {c.leaderName ? (
                    <p className="text-sm">Líder: <strong>{c.leaderName}</strong></p>
                  ) : (
                    <p><span className="rounded-full border border-amber-300 px-2 py-0.5 text-xs text-amber-200">Sem líder</span></p>
                  )}
                  {!closed ? (
                    <ClanLeaderPicker
                      seasonId={id}
                      clanId={c.clanId}
                      currentLeaderId={c.leaderMemberId}
                      members={members.filter((m) => m.clanId === c.clanId).map((m) => ({ memberId: m.memberId, name: m.name }))}
                    />
                  ) : null}
                  <ClanFormDialog seasonId={id} clan={c} disabled={closed} demo={demo} />
                </div>
              </GamePanel>
            ))}
          </ul>
        </section>
      ) : null}

      {tab === 'members' ? (
        <section className="space-y-6" aria-label="Membros">
          <EnrollMemberForm seasonId={id} clans={season.clans.map((c) => ({ id: c.clanId, name: c.name }))} disabled={closed} demoCandidates={demo ? availableDemoParticipants(members) : undefined} />
          {members.length === 0 ? <p className="text-slate-400">Nenhum membro inscrito.</p> : null}
          {season.clans.map((c) => {
            const list = members.filter((m) => m.clanId === c.clanId);
            return (
              <GamePanel key={c.clanId} as="div" className="space-y-2">
                <h2 className="font-display text-lg"><ClanBanner name={c.name} colorHex={c.colorHex} /></h2>
                <ul className="space-y-1">
                  {list.map((m) => (
                    <li key={m.memberId} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-700 bg-ink-950/60 px-3 py-2">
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
              </GamePanel>
            );
          })}
        </section>
      ) : null}

      {tab === 'cycle' ? (
        <GamePanel className="max-w-2xl space-y-4" aria-label="Ciclo" title="Pré-requisitos de ativação">
          <ul className="space-y-1 text-sm">
            <li>{clansReady ? '✔' : '✖'} Pelo menos 2 clãs ({season.clans.length})</li>
            <li>{allHaveMembers ? '✔' : '✖'} Cada clã com ao menos 1 membro</li>
            <li>
              {noLeader.length === 0 && season.clans.length > 0 ? '✔' : '✖'} Cada clã com líder definido
              <ul className="ml-5 mt-1 space-y-0.5">
                {season.clans.map((c) => (
                  <li key={c.clanId}>
                    {c.leaderUserId != null ? <span className="text-emerald-300">✔</span> : <span className="text-rose-300">✖</span>} {c.name}
                    {c.leaderUserId == null ? <> — <Link className="underline" href={`/organizer/seasons/${id}?tab=clans`}>Definir</Link></> : null}
                  </li>
                ))}
              </ul>
            </li>
          </ul>
          <SeasonLifecycleButtons
            seasonId={id}
            seasonName={season.name}
            status={season.status}
            canActivate={clansReady && allHaveMembers && noLeader.length === 0}
            missing={[
              ...(clansReady ? [] : ['ao menos 2 clãs']),
              ...(allHaveMembers ? [] : ['membros em todos os clãs']),
              ...(noLeader.length ? [`líder em ${noLeader.map((c) => c.name).join(', ')}`] : []),
            ]}
            clanNames={Object.fromEntries(season.clans.map((c) => [c.clanId, c.name]))}
          />
        </GamePanel>
      ) : null}
    </>
  );
}
