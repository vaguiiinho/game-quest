import Link from 'next/link';
import { Suspense } from 'react';
import { Countdown } from '@/features/hud/Countdown';
import { LiveLeaderboard } from '@/features/hud/LiveLeaderboard';
import { CardAlertToast } from '@/features/hud/CardAlertToast';
import { RankUpToast } from '@/features/hud/RankUpToast';
import { RecognitionTokenDialog } from '@/features/hud/RecognitionTokenDialog';
import { RpgAvatar } from '@/features/avatar/RpgAvatar';
import { parseAvatarJson } from '@/features/avatar/catalog';
import { QuestCard } from '@/components/hud/QuestCard';
import { CardStatusChip } from '@/components/ui-rpg/CardStatusChip';
import { ClanBanner } from '@/components/ui-rpg/ClanBanner';
import { Alert } from '@/components/ui-rpg/Field';
import { RankBadge } from '@/components/ui-rpg/RankBadge';
import { StateBlock } from '@/components/ui-rpg/StateBlock';
import { XpBar } from '@/components/ui-rpg/XpBar';
import { getLeaderboard, getMe, getProgress, getSeason, listMembers, listQuests } from '@/lib/api/reads';
import { isFuture } from '@/lib/time';

type Params = { params: Promise<{ seasonId: string }> };

async function QuestsSection({ seasonId, scope, title, isLeader }: { seasonId: string; scope: 'INDIVIDUAL_GLOBAL' | 'CLAN_COLLECTIVE'; title: string; isLeader: boolean }) {
  const quests = await listQuests(seasonId, scope).catch(() => null);
  if (!quests) return <StateBlock kind="error" title={`Não foi possível carregar: ${title}`} />;
  return (
    <section aria-labelledby={`h-${scope}`}>
      <h2 id={`h-${scope}`} className="mb-3 font-display text-lg text-amber-300">{title}</h2>
      {quests.length === 0 ? (
        <StateBlock kind="empty" title="Nenhuma missão publicada ainda." description="Volte em breve." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {quests.map((q) => <QuestCard key={q.questId} seasonId={seasonId} quest={q} lockedForMe={scope === 'CLAN_COLLECTIVE' && !isLeader} />)}
        </ul>
      )}
    </section>
  );
}

async function RankingSection({ seasonId, myClanId, myMemberId, myUserId }: { seasonId: string; myClanId: string | null; myMemberId?: string; myUserId: string }) {
  const board = await getLeaderboard(seasonId).catch(() => null);
  if (!board) return <StateBlock kind="error" title="Não foi possível carregar o ranking." />;
  return <LiveLeaderboard seasonId={seasonId} initial={board} myClanId={myClanId} myMemberId={myMemberId} myUserId={myUserId} />;
}

export default async function SeasonHudPage({ params }: Params) {
  const { seasonId } = await params;
  const [season, me, progress] = await Promise.all([getSeason(seasonId), getMe(), getProgress(seasonId)]);
  const p = progress.data;
  const myClan = season.clans.find((c) => c.clanId === season.myClanId);
  const clanColor = p?.clanColorHex ?? myClan?.colorHex;
  const isLeader = p?.isWeeklyLeader ?? false;
  const rank = p?.rank ?? me.rank;

  let colleagues: { memberId: string; name: string }[] = [];
  let myMemberId = p?.memberId;
  if (season.myClanId && season.status === 'ACTIVE') {
    const members = await listMembers(seasonId, season.myClanId);
    myMemberId = myMemberId ?? members.find((m) => m.userId === me.userId)?.memberId;
    colleagues = members.filter((m) => m.userId !== me.userId && !isFuture(m.redCardUntil)).map((m) => ({ memberId: m.memberId, name: m.name }));
  }

  return (
    <div className="space-y-6">
      <CardAlertToast myUserId={me.userId} />
      <RankUpToast myUserId={me.userId} />

      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 rounded-md border-2 border-slate-600 bg-slate-900/95 p-3 backdrop-blur">
        <div className="space-y-2">
          <h1 className="font-display text-xl font-bold text-amber-300">{season.name}</h1>
          <Countdown target={season.endsAt} />
          <div className="flex flex-wrap gap-2">
            {season.clans.map((c) => (
              <ClanBanner key={c.clanId} name={c.name} colorHex={c.colorHex} crestUrl={c.crestUrl} highlighted={c.clanId === season.myClanId} />
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <RpgAvatar config={parseAvatarJson(me.avatarConfigJson)} rank={rank} clanColor={clanColor} isLeader={isLeader} size={56} />
          <div className="space-y-1">
            <p className="font-semibold">{me.name}</p>
            <div className="flex items-center gap-2">
              <RankBadge rank={rank} />
              {isLeader ? <span className="rounded-sm border border-amber-400 px-2 py-0.5 text-xs text-amber-300">Líder da semana</span> : null}
            </div>
            {p ? <XpBar historicalXp={p.historicalXp} nextRank={p.nextRank} nextRankXp={p.nextRankXp} percent={p.progressPercent} /> : null}
          </div>
        </div>
        {p && (p.yellowCardPending || isFuture(p.redCardUntil)) ? (
          <div className="flex w-full flex-wrap gap-2">
            {p.yellowCardPending ? <CardStatusChip type="YELLOW" /> : null}
            {isFuture(p.redCardUntil) ? <CardStatusChip type="RED" until={p.redCardUntil} /> : null}
          </div>
        ) : null}
      </header>

      {season.status === 'DRAFT' ? <Alert tone="info">Temporada ainda não começou.</Alert> : null}
      {season.status === 'CLOSED' ? (
        <Alert tone="warn">
          Temporada encerrada. <Link className="underline" href={`/s/${seasonId}/results`}>Ver resultados</Link>
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-8">
          <Suspense fallback={<div className="h-40 animate-pulse rounded-md bg-slate-800 motion-reduce:animate-none" />}>
            <QuestsSection seasonId={seasonId} scope="INDIVIDUAL_GLOBAL" title="Missões Globais" isLeader={isLeader} />
          </Suspense>
          <Suspense fallback={<div className="h-40 animate-pulse rounded-md bg-slate-800 motion-reduce:animate-none" />}>
            <QuestsSection seasonId={seasonId} scope="CLAN_COLLECTIVE" title="Missões do Clã" isLeader={isLeader} />
          </Suspense>
          <p><Link href={`/s/${seasonId}/ledger`} className="text-sm text-indigo-400 hover:underline">Ver extrato de XP</Link></p>
        </div>
        <aside aria-label="Ranking ao vivo" className="space-y-3">
          {isLeader && p?.tokenAvailable ? <RecognitionTokenDialog seasonId={seasonId} colleagues={colleagues} tokenXp={season.rules.recognitionTokenXp} /> : null}
          <Suspense fallback={<div className="h-64 animate-pulse rounded-md bg-slate-800 motion-reduce:animate-none" />}>
            <RankingSection seasonId={seasonId} myClanId={season.myClanId} myMemberId={myMemberId} myUserId={me.userId} />
          </Suspense>
        </aside>
      </div>
    </div>
  );
}
