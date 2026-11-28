import type { ReactNode } from 'react';
import { RANK_INFO, type PlayerRank } from '@/lib/rank';
import { LeaderCrownBadge } from '@/features/hud/LeaderCrownBadge';

/** Moldura de carta do retrato: borda dupla na cor da patente, insígnia no canto e coroa se for líder. */
export function AvatarCardFrame({ rank, isLeader = false, children }: { rank: PlayerRank; isLeader?: boolean; children: ReactNode }) {
  const info = RANK_INFO[rank];
  return (
    <div className="relative pt-8">
      {isLeader ? <LeaderCrownBadge className="absolute left-1/2 top-0 z-10 -translate-x-1/2" /> : null}
      <div className="relative rounded-xl border-4 p-2 shadow-lg" style={{ borderColor: info.border, outline: `2px solid ${info.color}`, outlineOffset: '-10px' }}>
        <span
          aria-hidden="true"
          className="absolute -left-3 -top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border-2 bg-ink-900"
          style={{ borderColor: info.color }}
        >
          <svg viewBox="0 0 16 16" width="18" height="18">
            <path d="M8 1 14 4v4c0 3.5-2.6 6-6 7-3.4-1-6-3.5-6-7V4z" fill={info.border} stroke={info.color} strokeWidth="1.2" />
          </svg>
        </span>
        <span className="absolute left-3 top-5 z-10 rounded-sm px-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-950" style={{ backgroundColor: info.color }}>
          {info.label}
        </span>
        {children}
      </div>
    </div>
  );
}
