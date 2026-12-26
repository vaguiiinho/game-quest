import Link from 'next/link';
import { Suspense } from 'react';
import { BannerRow } from '@/features/hud/BannerRow';
import { CrownDrop } from '@/features/hud/CrownDrop';
import { LeaderCrownBadge } from '@/features/hud/LeaderCrownBadge';
import { SeasonSync } from '@/features/hud/SeasonSync';
import { RankProgressBar } from '@/features/hud/RankProgressBar';
import { SeasonCountdownRibbon } from '@/features/hud/SeasonCountdownRibbon';
import { MotionList } from '@/features/motion/MotionList';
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
import { btnRpg } from '@/components/ui-rpg/styles';
import { getLeaderboard, getMe, getProgress, getSeason, listMembers, listQuests } from '@/lib/api/reads';
import { orNull } from '@/lib/api/safe';
import { requirePlayerArea } from '@/lib/guards';
import { isFuture } from '@/lib/time';

type Params = { params: Promise<{ seasonId: string }> };

type SectionProps = {
  seasonId: string;
  scope: 'INDIVIDUAL_GLOBAL' | 'CLAN_COLLECTIVE';
  title: string;
  isLeader: boolean;
  clanColor?: string;
  clanWithoutLeader?: boolean;
};

async function QuestsSection({ seasonId, scope, title, isLeader, clanColor, clanWithoutLeader }: SectionProps) {
  const quests = await orNull(listQuests(seasonId, scope));
  if (!quests) return <StateBlock kind="error" title={`Não foi possível carregar: ${title}`} />;
  const clanScope = scope === 'CLAN_COLLECTIVE';
  return (
    <section aria-labelledby={`h-${scope}`}>
      <h2 id={`h-${scope}`} className="panel-rpg-title mb-3 text-lg font-bold uppercase text-gold-300">{title}</h2>
      {clanScope && clanWithoutLeader ? (
        <div className="mb-3">
          <Alert tone="warn">Seu clã está sem líder nesta semana. Peça ao organizador para definir um.</Alert>
        </div>
      ) : null}
      {quests.length === 0 ? (
        <StateBlock kind="empty" title="Nenhuma missão publicada ainda." description="Volte em breve." />
      ) : (
        <MotionList className="grid gap-3 pt-2 sm:grid-cols-2">
          {quests.map((q) => (
            <QuestCard
              key={q.questId}
              seasonId={seasonId}
              quest={q}
              clanColor={clanScope ? clanColor : undefined}
              lockedForMe={clanScope && !isLeader}
              clanWithoutLeader={clanScope && clanWithoutLeader}
            />
          ))}
        </MotionList>
      )}
    </section>
  );
}

async function RankingSection({ seasonId, myClanId, myMemberId, myUserId }: { seasonId: string; myClanId: string | null; myMemberId?: string; myUserId: string }) {
  const board = await orNull(getLeaderboard(seasonId));
  if (!board) return <StateBlock kind="error" title="Não foi possível carregar o ranking." />;
  return <LiveLeaderboard seasonId={seasonId} initial={board} myClanId={myClanId} myMemberId={myMemberId} myUserId={myUserId} />;
}

export default async function SeasonHudPage({ params }: Params) {
  const { seasonId } = await params;
  await requirePlayerArea();
  const [season, me, progress] = await Promise.all([getSeason(seasonId), getMe(), getProgress(seasonId)]);
  const p = progress.data;
  const myClan = season.clans.find((c) => c.clanId === season.myClanId);
  const clanColor = p?.clanColorHex ?? myClan?.colorHex;
  const isLeader = p?.isWeeklyLeader ?? false;
  const rank = p?.rank ?? me.rank;
  const clanWithoutLeader = season.status === 'ACTIVE' && !!myClan && myClan.leaderUserId == null;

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
      <SeasonSync seasonId={seasonId} myClanId={season.myClanId} />

      <header className="space-y-4">
        <h1 className="sr-only">{season.name}</h1>
        <SeasonCountdownRibbon
          seasonName={season.name}
          status={season.status}
          startsAt={season.startsAt}
          endsAt={season.endsAt}
          resultsHref={`/s/${seasonId}/results`}
        />
        <div className="panel-rpg ornament-corners relative grid gap-4 p-4 md:grid-cols-[auto_1fr]">
          <section aria-labelledby="team-banners">
            <h2 id="team-banners" className="mb-1 font-display text-sm font-bold uppercase tracking-widest text-slate-300">Banner da equipe</h2>
            <BannerRow>
              {[...season.clans]
                .sort((a, b) => Number(b.clanId === season.myClanId) - Number(a.clanId === season.myClanId))
                .map((c) => (
                  <ClanBanner key={c.clanId} variant="shield" size="md" name={c.name} colorHex={c.colorHex} crestUrl={c.crestUrl} highlighted={c.clanId === season.myClanId} />
                ))}
            </BannerRow>
          </section>
          <section aria-labelledby="player-state" className="min-w-0 space-y-3">
            <h2 id="player-state" className="font-display text-sm font-bold uppercase tracking-widest text-slate-300">Estado do jogador</h2>
            <div className="flex flex-wrap items-center gap-3">
              <RpgAvatar config={parseAvatarJson(me.avatarConfigJson)} rank={rank} clanColor={clanColor} isLeader={isLeader} size={56} />
              <p className="font-display text-2xl font-bold">{me.name}</p>
              <RankBadge rank={rank} />
              {isLeader ? (
                <CrownDrop className="md:absolute md:-top-9 md:right-6">
                  <LeaderCrownBadge />
                </CrownDrop>
              ) : null}
            </div>
            {p ? (
              <RankProgressBar
                rank={rank}
                totalXp={p.historicalXp}
                progressPercent={p.progressPercent}
                nextRank={p.nextRank}
                nextRankXp={p.nextRankXp}
                seasonId={seasonId}
              />
            ) : null}
            {p && (p.yellowCardPending || isFuture(p.redCardUntil)) ? (
              <div className="flex flex-wrap gap-2">
                {p.yellowCardPending ? <CardStatusChip type="YELLOW" /> : null}
                {isFuture(p.redCardUntil) ? <CardStatusChip type="RED" until={p.redCardUntil} /> : null}
              </div>
            ) : null}
          </section>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-8">
          <Suspense fallback={<div className="h-40 animate-pulse rounded-md bg-slate-800 motion-reduce:animate-none" />}>
            <QuestsSection seasonId={seasonId} scope="INDIVIDUAL_GLOBAL" title="Missões Globais" isLeader={isLeader} />
          </Suspense>
          <Suspense fallback={<div className="h-40 animate-pulse rounded-md bg-slate-800 motion-reduce:animate-none" />}>
            <QuestsSection seasonId={seasonId} scope="CLAN_COLLECTIVE" title="Missões do Clã" isLeader={isLeader} clanColor={clanColor} clanWithoutLeader={clanWithoutLeader} />
          </Suspense>
          <p><Link href={`/s/${seasonId}/ledger`} className="text-sm text-indigo-400 hover:underline">Ver extrato de XP</Link></p>
        </div>
        <aside aria-label="Ranking ao vivo" className="space-y-3">
          <Link href={`/s/${seasonId}/map`} className={`${btnRpg} w-full`}>Ver mapa dos clãs</Link>
          {isLeader && p?.tokenAvailable ? <RecognitionTokenDialog seasonId={seasonId} colleagues={colleagues} tokenXp={season.rules.recognitionTokenXp} /> : null}
          <details open className="group">
            <summary className="mb-2 min-h-10 cursor-pointer font-display text-sm font-bold uppercase tracking-widest text-slate-300 lg:hidden">Ranking ao vivo</summary>
            <Suspense fallback={<div className="h-64 animate-pulse rounded-md bg-slate-800 motion-reduce:animate-none" />}>
              <RankingSection seasonId={seasonId} myClanId={season.myClanId} myMemberId={myMemberId} myUserId={me.userId} />
            </Suspense>
          </details>
        </aside>
      </div>
    </div>
  );
}
