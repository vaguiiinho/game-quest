import { RANKS, type PlayerRank } from '@/lib/rank';
import { CARD_IN, OUTLINE, chamfer, frameInfo } from './paint';

function star(cx: number, cy: number, r: number) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`;
  }
  return `${d}Z`;
}

export const metalOf = (frame: string, p: string) => (frame === 'frame-legend' ? `url(#${p}-epic)` : `url(#${p}-metal)`);

export function CardBg({ p }: { p: string }) {
  return <path d={CARD_IN} fill={`url(#${p}-bg)`} />;
}

/** Moldura chanfrada; o metal vem do item `frame` equipado (D3). */
export function CardFrame({ frame, rank, p }: { frame: string; rank: PlayerRank; p: string }) {
  const M = metalOf(frame, p);
  const b = frameInfo(frame, rank).border;
  const stud = (x: number, y: number) => <path d={`M${x} ${y - 11}l6 11-6 11-6-11z`} fill={M} stroke={OUTLINE} strokeWidth="1.8" strokeLinejoin="round" />;
  return (
    <g data-layer="frame" data-item={frame} className={frame === 'frame-legend' ? 'motion-safe:animate-pulse-soft' : undefined}>
      <path d={`${chamfer(10, 34, 180, 208, 14)} ${CARD_IN}`} fillRule="evenodd" fill={M} stroke={OUTLINE} strokeWidth="2.5" strokeLinejoin="round" />
      <path d={chamfer(14.5, 38.5, 171, 199, 12)} fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1" />
      <path d={CARD_IN} fill="none" stroke={b} strokeWidth="2" />
      <path d={chamfer(23, 47, 154, 182, 6)} fill="none" stroke="#000" strokeOpacity=".35" strokeWidth="3" />
      {stud(10, 138)}
      {stud(190, 138)}
      <path d="M100 226l15 12-15 11-15-11z" fill={M} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
      <path d="M100 231l8 7-8 6-8-6z" fill="#1E293B" />
    </g>
  );
}

/** Selo de patente: 1..5 estrelas = índice da patente do jogador + 1. */
export function RankSeal({ rank, frame, p }: { rank: PlayerRank; frame: string; p: string }) {
  const n = RANKS.indexOf(rank) + 1;
  const M = metalOf(frame, p);
  return (
    <g data-layer="seal" data-stars={n}>
      <path d={`M16 52h22v${28 + n * 11}l-11-7-11 7z`} fill="#1E293B" stroke={M} strokeWidth="2.5" strokeLinejoin="round" />
      {Array.from({ length: n }, (_, i) => (
        <path key={i} data-star="true" d={star(27, 74 + i * 11, 4.6)} fill="#FACC15" stroke="#92400E" strokeWidth="1.2" strokeLinejoin="round" />
      ))}
      <path d="M12 44q-3 14 10 20M42 44q3 14-10 20" fill="none" stroke={M} strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="27" cy="48" r="13" fill={M} stroke={OUTLINE} strokeWidth="2" />
      <circle cx="27" cy="48" r="8.5" fill="#1E293B" stroke={OUTLINE} strokeWidth="1.5" />
      <path d="M22.5 47l4.5-4 4.5 4M22.5 52l4.5-4 4.5 4" fill="none" stroke={M} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/** Coroa grande acima da carta (só líder). */
export function CardCrown({ clan, p }: { clan: string; p: string }) {
  const g = `url(#${p}-gold)`;
  return (
    <g data-layer="crown" aria-label="Líder da semana">
      <g stroke="#92400E" strokeWidth="2" strokeLinejoin="round">
        <path d="M70 40L63 15L82 27L100 8L118 27L137 15L130 40Z" fill={g} />
        <rect x="67" y="36" width="66" height="9" rx="3" fill={g} />
        {[[63, 15], [100, 8], [137, 15]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.5" fill="#FEF08A" />)}
        <path d="M100 22l6 8-6 8-6-8z" fill={clan} />
        {[82, 118].map((x) => <circle key={x} cx={x} cy={40.5} r="2.2" fill={clan} strokeWidth="1" />)}
      </g>
      {[[48, 30, 4], [54, 15, 5.5], [146, 15, 5.5], [152, 30, 4]].map(([x, y, r]) => (
        <path key={`${x}`} d={star(x!, y!, r!)} fill="#FACC15" stroke="#92400E" strokeWidth="1.2" strokeLinejoin="round" />
      ))}
    </g>
  );
}
