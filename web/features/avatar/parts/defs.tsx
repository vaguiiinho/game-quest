import type { PlayerRank } from '@/lib/rank';
import { RANK_INFO } from '@/lib/rank';
import { CARD_IN, FRAME_RANK, HEAD, TORSO } from './paint';

/** <defs> compartilhados; ids prefixados por avatar (`p`). Gradientes raros: `silver`, `gold`, `epic`. */
export function Defs({ p, clan, frame, rank, card, low }: { p: string; clan: string; frame: string; rank: PlayerRank; card: boolean; low: boolean }) {
  const info = RANK_INFO[FRAME_RANK[frame] ?? rank];
  return (
    <defs>
      <radialGradient id={`${p}-aura`}>
        <stop offset="0%" stopColor={clan} stopOpacity="0.35" />
        <stop offset="100%" stopColor={clan} stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${p}-epic`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#C084FC" />
        <stop offset="50%" stopColor="#F472B6" />
        <stop offset="100%" stopColor="#FBBF24" />
      </linearGradient>
      <linearGradient id={`${p}-gold`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="55%" stopColor="#FACC15" />
        <stop offset="100%" stopColor="#A16207" />
      </linearGradient>
      <linearGradient id={`${p}-silver`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#F8FAFC" />
        <stop offset="55%" stopColor="#CBD5E1" />
        <stop offset="100%" stopColor="#64748B" />
      </linearGradient>
      <clipPath id={`${p}-hairmask`}>
        <rect x="0" y="62" width="200" height="138" />
      </clipPath>
      {low ? null : (
        <>
          <clipPath id={`${p}-head`}><path d={HEAD} /></clipPath>
          <clipPath id={`${p}-torso`}><path d={TORSO} /></clipPath>
        </>
      )}
      {card ? (
        <>
          <linearGradient id={`${p}-metal`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="40%" stopColor={info.color} />
            <stop offset="100%" stopColor={info.border} />
          </linearGradient>
          <radialGradient id={`${p}-bg`} cx="50%" cy="38%" r="75%">
            <stop offset="0%" stopColor="#2B3B5E" />
            <stop offset="100%" stopColor="#0D1426" />
          </radialGradient>
          <clipPath id={`${p}-card`}><path d={CARD_IN} /></clipPath>
        </>
      ) : null}
    </defs>
  );
}
