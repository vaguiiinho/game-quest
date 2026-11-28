import { RANKS, RANK_INFO, nextRank as nextOf, rankIndex, type PlayerRank } from '@/lib/rank';
import { formatXp } from '@/lib/format';
import { AnimatedFill } from './AnimatedFill';

type Props = {
  rank: PlayerRank;
  totalXp: number;
  progressPercent: number;
  nextRank?: PlayerRank | null;
  nextRankXp?: number | null;
  seasonId: string;
  compact?: boolean;
};

const SEGMENTS = RANKS.length - 1;

/** Preenchimento total (0..100) da barra de 4 segmentos iguais. */
export function overallPercent(rank: PlayerRank, progressPercent: number): number {
  if (rank === 'LEGEND') return 100;
  const p = Math.max(0, Math.min(100, progressPercent));
  return ((rankIndex(rank) + p / 100) / SEGMENTS) * 100;
}

export function rankValueText(rank: PlayerRank, totalXp: number, progressPercent: number, next: PlayerRank | null): string {
  const xp = `${formatXp(totalXp)} XP`;
  if (!next) return `${xp}, ${RANK_INFO[rank].label}, patente máxima`;
  return `${xp}, ${RANK_INFO[rank].label}, ${Math.round(progressPercent)}% para ${RANK_INFO[next].label}`;
}

/** Barra segmentada por patente (5 marcos, 4 segmentos). SC; só o preenchimento animado é folha client. */
export function RankProgressBar({ rank, totalXp, progressPercent, nextRank, nextRankXp, seasonId, compact = false }: Props) {
  const next = nextRank === undefined ? nextOf(rank) : nextRank;
  const legend = rank === 'LEGEND' || next == null;
  const pct = Math.max(0, Math.min(100, Math.round(progressPercent)));
  const overall = legend ? 100 : overallPercent(rank, progressPercent);
  const current = rankIndex(rank);
  return (
    <div className="w-full" data-testid="rank-progress">
      <div
        role="progressbar"
        aria-label="Progresso de patente"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={legend ? 100 : pct}
        aria-valuetext={rankValueText(rank, totalXp, progressPercent, legend ? null : next)}
        className={`relative overflow-hidden rounded-md border-2 border-gold-700 bg-slate-800 ${compact ? 'h-3.5' : 'h-7'}`}
      >
        <AnimatedFill
          to={overall}
          xp={totalXp}
          storageKey={`xpbar:${seasonId}`}
          className="absolute inset-y-0 left-0 bg-gradient-to-b from-gold-300 via-gold-400 to-gold-500 shadow-[0_0_12px_rgba(251,191,36,.45)] motion-reduce:transition-none"
        />
        {Array.from({ length: SEGMENTS - 1 }, (_, i) => (
          <span key={i} aria-hidden="true" className="absolute inset-y-0 w-px bg-gold-700/80" style={{ left: `${((i + 1) / SEGMENTS) * 100}%` }} />
        ))}
        {compact ? null : (
          <span aria-hidden="true" className="absolute left-2 top-1/2 -translate-y-1/2 font-display text-xs font-bold text-slate-950">
            EXP
          </span>
        )}
      </div>
      <ol className={`mt-1 flex justify-between text-xs ${compact ? 'hidden sm:flex' : ''}`} aria-label="Patentes">
        {RANKS.map((r, i) => {
          const hidden = compact && i !== 0 && i !== RANKS.length - 1;
          const cls = i === current ? 'font-semibold text-gold-300' : i < current ? 'text-slate-200' : 'text-slate-400';
          return (
            <li
              key={r}
              aria-current={i === current ? 'step' : undefined}
              className={`${cls} ${hidden ? 'sr-only' : ''}`}
              style={{ flexBasis: 0, flexGrow: 1, textAlign: i === 0 ? 'left' : i === RANKS.length - 1 ? 'right' : 'center' }}
            >
              {RANK_INFO[r].label}
            </li>
          );
        })}
      </ol>
      <p className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-slate-300">
        <span>
          {formatXp(totalXp)} XP
          {legend ? null : ` · ${pct}% para ${RANK_INFO[next!].label}`}
          {!legend && nextRankXp != null ? ` (${formatXp(nextRankXp)} XP)` : ''}
        </span>
        {legend ? <span className="rounded-sm border border-gold-400 px-1.5 py-0.5 text-gold-300">Patente máxima</span> : null}
      </p>
    </div>
  );
}
