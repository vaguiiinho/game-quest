export type LeaderCandidate = {
  memberId: string;
  weeklyXp: number;
  seasonXp: number;
  joinedAt: Date;
};

export type LeaderElection = { memberId: string | null; weeklyXp: number };

/**
 * R17: entre os candidatos ELEGIVEIS (sem vermelho ativo), vence o maior `weeklyXp`;
 * desempate `seasonXp` desc e `joinedAt` asc. Se o maior `weeklyXp` for 0, mantem o lider
 * atual (se ainda candidato); senao o cla fica sem lider.
 */
export function electWeeklyLeader(
  candidates: readonly LeaderCandidate[],
  currentLeaderMemberId: string | null,
): LeaderElection {
  const sorted = [...candidates].sort(
    (a, b) =>
      b.weeklyXp - a.weeklyXp ||
      b.seasonXp - a.seasonXp ||
      a.joinedAt.getTime() - b.joinedAt.getTime() ||
      a.memberId.localeCompare(b.memberId),
  );
  const best = sorted[0];
  if (!best) return { memberId: null, weeklyXp: 0 };
  if (best.weeklyXp === 0) {
    const current = sorted.find((c) => c.memberId === currentLeaderMemberId);
    return current ? { memberId: current.memberId, weeklyXp: 0 } : { memberId: null, weeklyXp: 0 };
  }
  return { memberId: best.memberId, weeklyXp: best.weeklyXp };
}
