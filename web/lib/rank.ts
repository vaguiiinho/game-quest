export const RANKS = ['NOVICE', 'EXPLORER', 'STRATEGIST', 'CHAMPION', 'LEGEND'] as const;
export type PlayerRank = (typeof RANKS)[number];

export const RANK_INFO: Record<
  PlayerRank,
  { label: string; minXp: number; color: string; border: string }
> = {
  NOVICE: { label: 'Novato', minXp: 0, color: '#94A3B8', border: '#64748B' },
  EXPLORER: { label: 'Explorador', minXp: 1000, color: '#CD7F32', border: '#9A5B1E' },
  STRATEGIST: { label: 'Estrategista', minXp: 3000, color: '#E2E8F0', border: '#94A3B8' },
  CHAMPION: { label: 'Campeão', minXp: 6500, color: '#FACC15', border: '#CA8A04' },
  LEGEND: { label: 'Lenda', minXp: 12000, color: '#C084FC', border: '#F472B6' },
};

export function isPlayerRank(value: unknown): value is PlayerRank {
  return typeof value === 'string' && (RANKS as readonly string[]).includes(value);
}

export function rankIndex(rank: PlayerRank): number {
  return RANKS.indexOf(rank);
}

/** `rank` atinge pelo menos `required`. */
export function rankAtLeast(rank: PlayerRank, required: PlayerRank): boolean {
  return rankIndex(rank) >= rankIndex(required);
}

export function rankFromHistoricalXp(xp: number): PlayerRank {
  let current: PlayerRank = 'NOVICE';
  for (const r of RANKS) {
    if (xp >= RANK_INFO[r].minXp) current = r;
  }
  return current;
}

export function nextRank(rank: PlayerRank): PlayerRank | null {
  return RANKS[rankIndex(rank) + 1] ?? null;
}

export function rankLabel(rank: PlayerRank): string {
  return RANK_INFO[rank].label;
}
