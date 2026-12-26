import type { Leaderboard } from '@/lib/api/types';

export type Move = 'up' | 'down';
/** Totais absolutos de `leaderboard:updated`; traz só quem mudou. */
export type LeaderboardUpdate = {
  seasonId: string;
  clans: { clanId: string; totalXp: number }[];
  members: { memberId: string; seasonXp: number }[];
};
export type BoardState = Leaderboard & { source: Leaderboard; moves: Record<string, Move> };
export type BoardAction =
  | { type: 'update'; update: LeaderboardUpdate }
  | { type: 'reset'; source: Leaderboard }
  | { type: 'clear-moves' };

export const initBoard = (source: Leaderboard): BoardState => ({ ...source, source, moves: {} });

function rankRows<T extends { position: number }>(rows: T[], xp: (r: T) => number): T[] {
  return [...rows].sort((a, b) => xp(b) - xp(a) || a.position - b.position).map((r, i) => ({ ...r, position: i + 1 }));
}

function diffMoves<T extends { position: number }>(before: T[], after: T[], key: (r: T) => string): Record<string, Move> {
  const prev = new Map(before.map((r) => [key(r), r.position]));
  const out: Record<string, Move> = {};
  for (const r of after) {
    const old = prev.get(key(r));
    if (old != null && old !== r.position) out[key(r)] = r.position < old ? 'up' : 'down';
  }
  return out;
}

/** Puro: dois eventos no mesmo tick se acumulam em vez de o segundo sobrescrever o primeiro. */
export function boardReducer(state: BoardState, action: BoardAction): BoardState {
  if (action.type === 'reset') return initBoard(action.source);
  if (action.type === 'clear-moves') return { ...state, moves: {} };
  const clanXp = new Map(action.update.clans.map((c) => [c.clanId, c.totalXp]));
  const memberXp = new Map(action.update.members.map((m) => [m.memberId, m.seasonXp]));
  const clans = rankRows(state.clans.map((c) => ({ ...c, totalXp: clanXp.get(c.clanId) ?? c.totalXp })), (c) => c.totalXp);
  const members = rankRows(state.members.map((m) => ({ ...m, seasonXp: memberXp.get(m.memberId) ?? m.seasonXp })), (m) => m.seasonXp);
  const fresh = {
    ...diffMoves(state.clans, clans, (c) => c.clanId),
    ...diffMoves(state.members, members, (m) => m.memberId),
  };
  // sem troca de posição, mantém a referência: o relógio que apaga as setas não reinicia
  const moves = Object.keys(fresh).length > 0 ? { ...state.moves, ...fresh } : state.moves;
  return { ...state, clans, members, moves };
}
