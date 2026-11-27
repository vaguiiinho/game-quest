export type HighlightBadge = 'MVP' | 'VELOCISTA' | 'INABALAVEL';

/** Estatisticas por membro necessarias para os destaques (R21). */
export type MemberHighlightStat = {
  memberId: string;
  userId: string;
  name: string;
  rank: string;
  avatarConfigJson: string;
  seasonXp: number;
  /** Aprovacoes individuais nao-tardias enviadas >= 24h antes do deadline. */
  earlyApprovals: number;
  /** Aprovacoes individuais (status APPROVED). */
  approvals: number;
  /** Recebeu algum cartao na temporada. */
  receivedCard: boolean;
};

export type Highlight = {
  badge: HighlightBadge;
  userId: string;
  name: string;
  rank: string;
  avatarConfigJson: string;
  value: number;
};

function pick(
  stats: readonly MemberHighlightStat[],
  value: (s: MemberHighlightStat) => number,
): { stat: MemberHighlightStat; value: number } | null {
  const sorted = stats
    .filter((s) => value(s) > 0)
    .sort((a, b) => value(b) - value(a) || b.seasonXp - a.seasonXp || a.name.localeCompare(b.name));
  const best = sorted[0];
  return best ? { stat: best, value: value(best) } : null;
}

/**
 * MVP = maior seasonXp; Velocista = mais aprovacoes antecipadas (desempate seasonXp);
 * Inabalavel = mais aprovacoes sem nenhum cartao (desempate seasonXp). Omite destaque sem qualificados.
 */
export function computeHighlights(stats: readonly MemberHighlightStat[]): Highlight[] {
  const result: Highlight[] = [];
  const add = (
    badge: HighlightBadge,
    found: { stat: MemberHighlightStat; value: number } | null,
  ): void => {
    if (!found) return;
    const { stat, value } = found;
    result.push({
      badge,
      userId: stat.userId,
      name: stat.name,
      rank: stat.rank,
      avatarConfigJson: stat.avatarConfigJson,
      value,
    });
  };
  add(
    'MVP',
    pick(stats, (s) => s.seasonXp),
  );
  add(
    'VELOCISTA',
    pick(stats, (s) => s.earlyApprovals),
  );
  add(
    'INABALAVEL',
    pick(
      stats.filter((s) => !s.receivedCard),
      (s) => s.approvals,
    ),
  );
  return result;
}

export type PodiumEntry = {
  position: number;
  clanId: string;
  name: string;
  colorHex: string;
  totalXp: number;
};

/** Top 3 cla por totalXp (desempate: nome asc). */
export function computePodium(
  clans: readonly { clanId: string; name: string; colorHex: string; totalXp: number }[],
): PodiumEntry[] {
  return [...clans]
    .sort((a, b) => b.totalXp - a.totalXp || a.name.localeCompare(b.name))
    .slice(0, 3)
    .map((c, index) => ({ position: index + 1, ...c }));
}

export type SeasonResultSnapshot = {
  seasonId: string;
  podium: PodiumEntry[];
  highlights: Highlight[];
  createdAt: Date;
};
