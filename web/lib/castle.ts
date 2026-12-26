/** Níveis do castelo pela média de XP por membro (R43/R44). Calculado, nunca gravado (R45). */
export const CASTLE_LEVELS = [
  { name: 'Acampamento', min: 0 },
  { name: 'Paliçada', min: 150 },
  { name: 'Forte', min: 400 },
  { name: 'Castelo', min: 900 },
  { name: 'Cidadela', min: 1800 },
] as const;

export type CastleLevelIndex = 0 | 1 | 2 | 3 | 4;
export type CastleStatus = {
  level: CastleLevelIndex;
  name: string;
  average: number;
  /** Progresso dentro do nível atual (0..100). */
  progressPercent: number;
  /** null no nível máximo ou em clã sem membros. */
  next: { name: string; missingXp: number } | null;
};

export function castleStatus(totalXp: number, memberCount: number): CastleStatus {
  const average = memberCount > 0 ? Math.max(0, Math.floor(totalXp / memberCount)) : 0;
  const level = CASTLE_LEVELS.findLastIndex((l) => average >= l.min) as CastleLevelIndex;
  const current = CASTLE_LEVELS[level];
  const next = CASTLE_LEVELS[level + 1];
  return {
    level,
    name: current.name,
    average,
    progressPercent: next ? Math.floor(((average - current.min) / (next.min - current.min)) * 100) : 100,
    next: next && memberCount > 0 ? { name: next.name, missingXp: next.min * memberCount - totalXp } : null,
  };
}
