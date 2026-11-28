import Link from 'next/link';
import { ArbitrationQueue } from '@/features/arbitration/ArbitrationQueue';
import { ReviewPanel } from '@/features/arbitration/ReviewPanel';
import { OrganizerSeasonHeader } from '@/components/hud/OrganizerNav';
import { FilterChips } from '@/components/ui-rpg/FilterChips';
import { GamePanel } from '@/components/ui-rpg/GamePanel';
import { StateBlock } from '@/components/ui-rpg/StateBlock';
import { bonusCap, lateBaseXp } from '@/lib/format';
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
        <GamePanel aria-label="Fila de avaliações" className={selectedId ? 'hidden lg:block' : ''}>
          <h2 className="panel-rpg-title mb-3 flex items-center gap-2 text-lg font-bold text-gold-300">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M14 4l6 6-3 3-6-6zM11 7l-7 7 3 3 7-7M3 21h10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Painel de arbitragem
          </h2>
          <div className="mb-3">
            <FilterChips
              label="Filtro"
              current={scope ?? 'ALL'}
              items={[
                { key: 'ALL', label: 'Todas', href: base },
                { key: 'INDIVIDUAL_GLOBAL', label: 'Individual', href: `${base}?scope=INDIVIDUAL_GLOBAL` },
                { key: 'CLAN_COLLECTIVE', label: 'Clã', href: `${base}?scope=CLAN_COLLECTIVE` },
              ]}
            />
          </div>
          {pending.items.length === 0 ? (
            <StateBlock kind="empty" title="Fila limpa: nenhuma entrega pendente" />
          ) : (
            <ArbitrationQueue
              items={pending.items}
              selectedId={selectedId}
              clanColors={Object.fromEntries(season.clans.map((c) => [c.name, c.colorHex]))}
              hrefFor={(sid) => q({ submission: sid })}
            />
          )}
          {pending.nextCursor ? <p className="mt-3"><Link href={q({ cursor: pending.nextCursor })} className="text-indigo-400 hover:underline">Carregar mais</Link></p> : null}
        </GamePanel>
        <section aria-label="Painel de avaliação" className={selectedId ? '' : 'hidden lg:block'}>{panel}</section>
      </div>
    </>
  );
}
