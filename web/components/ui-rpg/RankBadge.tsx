import { RANK_INFO, type PlayerRank } from '@/lib/rank';

export function RankBadge({ rank, className = '' }: { rank: PlayerRank; className?: string }) {
  const info = RANK_INFO[rank];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-semibold ${className}`}
      style={{ borderColor: info.border, color: info.color }}
    >
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        <path d="M8 1 14 4v4c0 3.5-2.6 6-6 7-3.4-1-6-3.5-6-7V4z" fill={info.border} stroke={info.color} strokeWidth="1.2" />
      </svg>
      {info.label}
    </span>
  );
}
