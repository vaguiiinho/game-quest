import { RANK_INFO, type PlayerRank } from '@/lib/rank';
import { formatXp } from '@/lib/format';

type Props = { historicalXp: number; nextRank: PlayerRank | null; nextRankXp: number | null; percent: number };

export function XpBar({ historicalXp, nextRank, nextRankXp, percent }: Props) {
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  const label =
    nextRank && nextRankXp != null
      ? `${formatXp(historicalXp)} / ${formatXp(nextRankXp)} XP para ${RANK_INFO[nextRank].label}`
      : 'Patente máxima';
  return (
    <div className="w-full min-w-40">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={nextRank ? pct : 100}
        aria-label="Progresso para a próxima patente"
        className="h-2.5 overflow-hidden rounded-full bg-slate-800"
      >
        <div
          className="h-full rounded-full bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,.4)] transition-[width] duration-500 ease-out motion-reduce:transition-none"
          style={{ width: `${nextRank ? pct : 100}%` }}
        />
      </div>
      <p className="mt-1 font-mono text-xs tabular-nums text-slate-400">{label}</p>
    </div>
  );
}
