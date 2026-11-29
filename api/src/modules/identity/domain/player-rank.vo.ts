import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

export type PlayerRankName = 'NOVICE' | 'EXPLORER' | 'STRATEGIST' | 'CHAMPION' | 'LEGEND';

/** Patentes por XP historico (R15), em ordem crescente. */
export const RANK_THRESHOLDS: readonly { rank: PlayerRankName; xp: number }[] = [
  { rank: 'NOVICE', xp: 0 },
  { rank: 'EXPLORER', xp: 1000 },
  { rank: 'STRATEGIST', xp: 3000 },
  { rank: 'CHAMPION', xp: 6500 },
  { rank: 'LEGEND', xp: 12000 },
];

export class PlayerRank extends ValueObject<{ value: PlayerRankName }> {
  private constructor(value: PlayerRankName) {
    super({ value });
  }

  static create(value: string): PlayerRank {
    if (!RANK_THRESHOLDS.some((t) => t.rank === value)) {
      throw new ValidationError(`Unknown rank "${value}"`, 'INVALID_RANK');
    }
    return new PlayerRank(value as PlayerRankName);
  }

  static fromHistoricalXp(xp: number): PlayerRank {
    let current: PlayerRankName = 'NOVICE';
    for (const t of RANK_THRESHOLDS) if (xp >= t.xp) current = t.rank;
    return new PlayerRank(current);
  }

  /** XP historico minimo de uma patente (sem numero magico nos chamadores). */
  static thresholdOf(rank: PlayerRankName): number {
    const entry = RANK_THRESHOLDS.find((t) => t.rank === rank);
    if (!entry) throw new ValidationError(`Unknown rank "${rank}"`, 'INVALID_RANK');
    return entry.xp;
  }

  get value(): PlayerRankName {
    return this.props.value;
  }

  get index(): number {
    return RANK_THRESHOLDS.findIndex((t) => t.rank === this.props.value);
  }

  /** XP historico necessario para a proxima patente; `null` na patente maxima. */
  nextThreshold(): number | null {
    return RANK_THRESHOLDS[this.index + 1]?.xp ?? null;
  }

  /** Proxima patente; `null` na maxima. */
  next(): PlayerRank | null {
    const entry = RANK_THRESHOLDS[this.index + 1];
    return entry ? new PlayerRank(entry.rank) : null;
  }

  /** Progresso (0-100, inteiro) ate a proxima patente dado o XP historico; 100 na maxima. */
  progressPercent(historicalXp: number): number {
    const next = this.nextThreshold();
    if (next === null) return 100;
    const floor = RANK_THRESHOLDS[this.index]?.xp ?? 0;
    return Math.min(100, Math.max(0, Math.floor(((historicalXp - floor) * 100) / (next - floor))));
  }

  isHigherThan(other: PlayerRank): boolean {
    return this.index > other.index;
  }
}
