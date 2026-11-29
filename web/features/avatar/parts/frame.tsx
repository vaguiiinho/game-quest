import { RANK_INFO, type PlayerRank } from '@/lib/rank';
import { FRAME_RANK } from './paint';

/** Aura atrás da figura. Centro/raio variam entre `square` (100,100,92) e `card` (100,138,104). */
export function Aura({ p, rank, cy = 100, r = 92 }: { p: string; rank: PlayerRank; cy?: number; r?: number }) {
  return (
    <g data-layer="aura">
      <circle cx="100" cy={cy} r={r} fill={`url(#${p}-aura)`} />
      {rank === 'CHAMPION' ? <circle cx="100" cy={cy} r={r - 6} fill="none" stroke="#FACC15" strokeOpacity="0.35" strokeWidth="6" /> : null}
      {rank === 'LEGEND' ? (
        <g className="origin-center animate-[spin_8s_linear_infinite] motion-reduce:animate-none" style={{ transformOrigin: `100px ${cy}px` }}>
          <circle cx="100" cy={cy} r={r - 4} fill="none" stroke={`url(#${p}-epic)`} strokeWidth="2" strokeDasharray="6 6" />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            return <circle key={i} cx={100 + Math.cos(a) * (r - 4)} cy={cy + Math.sin(a) * (r - 4)} r="3" fill="#FBBF24" />;
          })}
        </g>
      ) : null}
    </g>
  );
}

/** Coroa da variante `square` (sobre a cabeça). */
export function Crown({ clan, lift = 0 }: { clan: string; lift?: number }) {
  return (
    <g data-layer="crown" aria-label="Líder da semana" transform={lift ? `translate(0 ${-lift})` : undefined}>
      <path d="M80 54l4-18 8 10 8-16 8 16 8-10 4 18z" fill="#FACC15" stroke="#CA8A04" strokeWidth="2" strokeLinejoin="round" />
      <rect x="80" y="52" width="40" height="6" rx="2" fill="#FACC15" stroke="#CA8A04" strokeWidth="2" />
      <circle cx="92" cy="55" r="2" fill={clan} />
      <circle cx="100" cy="55" r="2" fill={clan} />
      <circle cx="108" cy="55" r="2" fill={clan} />
    </g>
  );
}

/** Moldura da variante `square`. */
export function Frame({ id, rank, p }: { id: string; rank: PlayerRank; p: string }) {
  const legend = id === 'frame-legend';
  const info = RANK_INFO[FRAME_RANK[id] ?? rank];
  const color = legend ? `url(#${p}-epic)` : info.color;
  return (
    <g data-layer="frame" data-item={id}>
      <rect x="4" y="4" width="192" height="192" rx="18" fill="none" stroke={info.border} strokeWidth="5" />
      <rect x="4" y="4" width="192" height="192" rx="18" fill="none" stroke={color} strokeWidth="2.5" className={legend ? 'animate-pulse motion-reduce:animate-none' : undefined} />
      {[[10, 10], [190, 10], [10, 190], [190, 190]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="5" fill={color} stroke={info.border} strokeWidth="1.5" />
      ))}
    </g>
  );
}
