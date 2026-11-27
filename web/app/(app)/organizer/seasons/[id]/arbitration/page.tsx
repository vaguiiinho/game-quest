import Link from 'next/link';
import { ReviewPanel } from '@/features/arbitration/ReviewPanel';
import { OrganizerSeasonHeader } from '@/components/hud/OrganizerNav';
import { StateBlock } from '@/components/ui-rpg/StateBlock';
import { bonusCap, formatDateTime, lateBaseXp } from '@/lib/format';
import { messageForCode } from '@/lib/errors/messages';
import { isFuture } from '@/lib/time';
import { getQuest, getSeason, getSubmission, listCards, listMembers, listPending } from '@/lib/api/reads';
import type { QuestScope } from '@/lib/api/types';

type SP = { submission?: string; scope?: string; cursor?: string };

export default async function ArbitrationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const scope = sp.scope === 'INDIVIDUAL_GLOBAL' || sp.scope === 'CLAN_COLLECTIVE' ? (sp.scope as QuestScope) : undefined;
  const [season, pending] = await Promise.all([getSeason(id), listPending(id, scope, sp.cursor)]);
  const base = `/organizer/seasons/${id}/arbitration`;
  const q = (extra: Record<string, string>) => `${base}?${new URLSearchParams({ ...(scope ? { scope } : {}), ...extra }).toString()}`;
  const selectedId = sp.submission ?? null;
  const idx = pending.items.findIndex((i) => i.submissionId === selectedId);
  const nextItem = pending.items[idx + 1] ?? pending.items.find((i) => i.submissionId !== selectedId);
  const nextHref = nextItem ? q({ submission: nextItem.submissionId }) : q({});

  let panel: React.ReactNode = <StateBlock kind="empty" title="Selecione uma entrega" />;
  if (selectedId) {
    const { data: sub, code } = await getSubmission(selectedId);
    if (!sub) panel = <StateBlock kind="error" title={messageForCode(code)} />;
    else {
      const [{ data: quest }, members] = await Promise.all([getQuest(sub.questId), listMembers(id)]);
      const item = pending.items.find((i) => i.submissionId === selectedId);
      const author =
        members.find((m) => m.memberId === sub.authorMemberId) ??
        members.find((m) => m.name === sub.authorName && season.clans.find((c) => c.clanId === m.clanId)?.name === sub.clanName);
      const cards = author ? (await listCards(id, author.memberId)).filter((c) => c.status === 'ACTIVE') : [];
      const baseXp = quest?.baseXp ?? 0;
      const cap = bonusCap({
        baseXp,
        questMaxBonusPercent: quest?.maxBonusPercent,
        questMaxBonusXp: quest?.maxBonusXp,
        seasonMaxBonusPercent: season.rules.maxBonusPercent,
        seasonMaxBonusXp: season.rules.maxBonusXp,
      });
      panel = (
        <ReviewPanel
          key={sub.submissionId}
          seasonId={id}
          submission={sub}
          baseXp={baseXp}
          effectiveBaseXp={sub.isLate ? lateBaseXp(baseXp, season.rules.latePenaltyPercent) : baseXp}
          bonusCap={cap.cap}
          bonusPercent={cap.percent}
          authorMemberId={author?.memberId ?? null}
          authorSuspended={item?.authorSuspended ?? isFuture(author?.redCardUntil)}
          yellowPending={sub.scope === 'INDIVIDUAL_GLOBAL' && (author?.yellowCardPending ?? false)}
          activeCards={cards}
          nextHref={nextHref}
          listHref={q({})}
        />
      );
    }
  }

  return (
    <>
      <OrganizerSeasonHeader id={id} name={season.name} status={season.status} current="arbitration" />
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <section aria-label="Fila de avaliações" className={selectedId ? 'hidden lg:block' : ''}>
          <nav aria-label="Filtro" className="mb-3 flex gap-3 text-sm">
            <Link href={base} className="text-indigo-400 hover:underline">Todas</Link>
            <Link href={`${base}?scope=INDIVIDUAL_GLOBAL`} className="text-indigo-400 hover:underline">Individual</Link>
            <Link href={`${base}?scope=CLAN_COLLECTIVE`} className="text-indigo-400 hover:underline">Clã</Link>
          </nav>
          {pending.items.length === 0 ? (
            <StateBlock kind="empty" title="Fila limpa: nenhuma entrega pendente" />
          ) : (
            <ul className="space-y-2">
              {pending.items.map((i) => (
                <li key={i.submissionId}>
                  <Link href={q({ submission: i.submissionId })} aria-current={i.submissionId === selectedId ? 'true' : undefined} className={`block rounded-md border-2 p-3 text-sm ${i.submissionId === selectedId ? 'border-amber-400 bg-slate-800' : 'border-slate-600 bg-slate-900'}`}>
                    <span className="font-semibold">{i.questTitle}</span>
                    <span className="block text-slate-300">{i.authorName} · {i.clanName}</span>
                    <span className="block text-xs text-slate-400">{formatDateTime(i.submittedAt)} · {i.evidenceCount} evidência(s)</span>
                    <span className="mt-1 flex gap-1 text-xs">
                      {i.isLate ? <span className="rounded-sm border border-amber-300 px-1">Tardia</span> : null}
                      {i.authorSuspended ? <span className="rounded-sm border border-red-500 px-1">Suspenso</span> : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {pending.nextCursor ? <p className="mt-3"><Link href={q({ cursor: pending.nextCursor })} className="text-indigo-400 hover:underline">Carregar mais</Link></p> : null}
        </section>
        <section aria-label="Painel de avaliação" className={selectedId ? '' : 'hidden lg:block'}>{panel}</section>
      </div>
    </>
  );
}
