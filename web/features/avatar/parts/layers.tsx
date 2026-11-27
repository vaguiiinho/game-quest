import type { ReactNode } from 'react';
import { RANK_INFO, type PlayerRank } from '@/lib/rank';

const SKIN: Record<string, string> = { 'body-01': '#F2C9A5', 'body-02': '#D9A074', 'body-03': '#A8693F', 'body-04': '#6B4226' };
const OUTLINE = '#0F172A';

export function Aura({ p, rank, clan }: { p: string; rank: PlayerRank; clan: string }) {
  return (
    <g data-layer="aura">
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
      </defs>
      <circle cx="100" cy="100" r="92" fill={`url(#${p}-aura)`} />
      {rank === 'CHAMPION' ? <circle cx="100" cy="100" r="86" fill="none" stroke="#FACC15" strokeOpacity="0.35" strokeWidth="6" /> : null}
      {rank === 'LEGEND' ? (
        <g className="origin-center animate-[spin_8s_linear_infinite] motion-reduce:animate-none" style={{ transformOrigin: '100px 100px' }}>
          <circle cx="100" cy="100" r="88" fill="none" stroke={`url(#${p}-epic)`} strokeWidth="2" strokeDasharray="6 6" />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            return <circle key={i} cx={100 + Math.cos(a) * 88} cy={100 + Math.sin(a) * 88} r="3" fill="#FBBF24" />;
          })}
        </g>
      ) : null}
    </g>
  );
}

export function HairBack({ id, color }: { id: string; color: string }) {
  if (id !== 'hair-02' && id !== 'hair-03') return null;
  return (
    <g data-layer="hair-back">
      <path d="M72 70c-6 30-4 62 6 78h44c10-16 12-48 6-78z" fill={color} stroke={OUTLINE} strokeWidth="2" />
      <path d="M72 70c-6 30-4 62 6 78h44c10-16 12-48 6-78z" fill="#000" opacity="0.15" />
    </g>
  );
}

export function Body({ id }: { id: string }) {
  const skin = SKIN[id] ?? SKIN['body-01']!;
  return (
    <g data-layer="body" data-item={id}>
      <rect x="90" y="96" width="20" height="22" fill={skin} stroke={OUTLINE} strokeWidth="2" />
      <path d="M52 200c0-44 20-80 48-80s48 36 48 80z" fill={skin} stroke={OUTLINE} strokeWidth="2" />
      <circle cx="100" cy="78" r="26" fill={skin} stroke={OUTLINE} strokeWidth="2" />
      <circle cx="91" cy="78" r="2.6" fill={OUTLINE} />
      <circle cx="109" cy="78" r="2.6" fill={OUTLINE} />
      <path d="M92 90q8 6 16 0" fill="none" stroke={OUTLINE} strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

const TORSO = 'M50 200c0-40 18-74 50-74s50 34 50 74z';

export function Outfit({ id, clan }: { id: string; clan: string }) {
  const shade = <path d={TORSO} fill="#000" opacity="0.2" clipPath="inset(55% 0 0 0)" />;
  let detail: ReactNode;
  switch (id) {
    case 'outfit-explorer':
      detail = (
        <>
          <path d="M50 200c-2-30 4-52 14-66l12 66z" fill="#9A5B1E" stroke={OUTLINE} strokeWidth="2" />
          <path d="M82 128l18 14 18-14" fill="none" stroke="#CD7F32" strokeWidth="3" />
        </>
      );
      break;
    case 'outfit-strategist':
      detail = (
        <>
          <path d="M78 128l22 18 22-18" fill="none" stroke="#E2E8F0" strokeWidth="3" />
          <rect x="84" y="166" width="32" height="8" fill="#94A3B8" stroke={OUTLINE} strokeWidth="1.5" />
          <circle cx="100" cy="150" r="5" fill="#E2E8F0" stroke={OUTLINE} strokeWidth="1.5" />
        </>
      );
      break;
    case 'outfit-champion':
      detail = (
        <>
          <ellipse cx="62" cy="136" rx="16" ry="9" fill="#FACC15" stroke="#CA8A04" strokeWidth="2" />
          <ellipse cx="138" cy="136" rx="16" ry="9" fill="#FACC15" stroke="#CA8A04" strokeWidth="2" />
          <path d="M80 140q20 14 40 0v34q-20 10-40 0z" fill="#FACC15" opacity="0.85" stroke="#CA8A04" strokeWidth="2" />
        </>
      );
      break;
    case 'outfit-legend':
      detail = (
        <>
          <ellipse cx="60" cy="134" rx="18" ry="10" fill="#FBBF24" stroke="#F472B6" strokeWidth="2" />
          <ellipse cx="140" cy="134" rx="18" ry="10" fill="#FBBF24" stroke="#F472B6" strokeWidth="2" />
          <path d="M78 140q22 16 44 0v36q-22 10-44 0z" fill="#FBBF24" stroke="#C084FC" strokeWidth="2.5" />
          <circle cx="100" cy="156" r="6" fill="#C084FC" stroke="#FBBF24" strokeWidth="2" />
        </>
      );
      break;
    default:
      detail = <path d="M86 128q14 12 28 0" fill="none" stroke={OUTLINE} strokeWidth="2" />;
  }
  return (
    <g data-layer="outfit" data-item={id}>
      <path d={TORSO} fill={clan} stroke={OUTLINE} strokeWidth="2" data-clan-tint="true" />
      {shade}
      {detail}
    </g>
  );
}

export function Hair({ id, color }: { id: string; color: string }) {
  const stroke = { stroke: OUTLINE, strokeWidth: 2 } as const;
  let shape: ReactNode = null;
  switch (id) {
    case 'hair-01':
      shape = <path d="M73 76c0-20 12-32 27-32s27 12 27 32c-6-10-14-14-27-14s-21 4-27 14z" fill={color} {...stroke} />;
      break;
    case 'hair-02':
      shape = <path d="M72 80c-4-26 8-38 28-38s32 12 28 38c-4-12-12-20-28-20s-24 8-28 20z" fill={color} {...stroke} />;
      break;
    case 'hair-03':
      shape = (
        <>
          <path d="M73 76c0-20 12-32 27-32s27 12 27 32c-6-10-14-14-27-14s-21 4-27 14z" fill={color} {...stroke} />
          <path d="M76 82q-6 30 4 54M124 82q6 30-4 54" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" />
        </>
      );
      break;
    case 'hair-04':
      shape = <path d="M74 74l4-26 8 14 8-20 8 18 8-18 8 20 6-14 4 26c-8-10-16-12-28-12s-20 2-26 12z" fill={color} {...stroke} />;
      break;
    case 'hair-05':
      shape = (
        <>
          <circle cx="100" cy="42" r="10" fill={color} {...stroke} />
          <path d="M73 76c0-20 12-30 27-30s27 10 27 30c-6-10-14-14-27-14s-21 4-27 14z" fill={color} {...stroke} />
        </>
      );
      break;
    default:
      shape = null;
  }
  return (
    <g data-layer="hair" data-item={id}>
      {shape}
      {shape ? <g opacity="0.15" fill="#000">{id === 'hair-06' ? null : <rect x="73" y="62" width="54" height="6" />}</g> : null}
    </g>
  );
}

export function Accessory({ id, index }: { id: string; index: number }) {
  const anchors = [
    { x: 58, y: 168 },
    { x: 142, y: 168 },
    { x: 100, y: 188 },
  ];
  const a = anchors[index] ?? anchors[0]!;
  const sprite: Record<string, ReactNode> = {
    'acc-bracelet': <rect x={-9} y={-4} width={18} height={8} rx={3} fill="#94A3B8" stroke={OUTLINE} strokeWidth={1.5} />,
    'acc-travel-pouch': <path d="M-9-6h18l3 14h-24z" fill="#9A5B1E" stroke={OUTLINE} strokeWidth={1.5} />,
    'acc-compass': <><circle r={8} fill="#CD7F32" stroke={OUTLINE} strokeWidth={1.5} /><path d="M0-5l3 5-3 5-3-5z" fill="#F8FAFC" /></>,
    'acc-scroll': <><rect x={-10} y={-5} width={20} height={10} rx={4} fill="#E2E8F0" stroke={OUTLINE} strokeWidth={1.5} /><path d="M-5 0h10" stroke="#64748B" /></>,
    'acc-tactical-badge': <path d="M0-9l8 4v6c0 5-4 8-8 10-4-2-8-5-8-10v-6z" fill="#94A3B8" stroke={OUTLINE} strokeWidth={1.5} />,
    'acc-gold-pauldron': <ellipse rx={11} ry={7} fill="#FACC15" stroke="#CA8A04" strokeWidth={2} />,
    'acc-cape-clasp': <circle r={6} fill="#FACC15" stroke="#CA8A04" strokeWidth={2} />,
    'acc-legend-wings-sigil': <path d="M-12 4q6-14 12-8 6-6 12 8-6-3-12 2-6-5-12-2z" fill="#FBBF24" stroke="#C084FC" strokeWidth={1.5} />,
  };
  const s = sprite[id];
  if (!s) return null;
  return (
    <g data-layer="accessory" data-item={id} transform={`translate(${a.x} ${a.y})`}>
      {s}
    </g>
  );
}

export function Crown({ clan }: { clan: string }) {
  return (
    <g data-layer="crown" aria-label="Líder da semana">
      <path d="M80 54l4-18 8 10 8-16 8 16 8-10 4 18z" fill="#FACC15" stroke="#CA8A04" strokeWidth="2" strokeLinejoin="round" />
      <rect x="80" y="52" width="40" height="6" rx="2" fill="#FACC15" stroke="#CA8A04" strokeWidth="2" />
      <circle cx="92" cy="55" r="2" fill={clan} />
      <circle cx="100" cy="55" r="2" fill={clan} />
      <circle cx="108" cy="55" r="2" fill={clan} />
    </g>
  );
}

export function Frame({ id, rank, p }: { id: string; rank: PlayerRank; p: string }) {
  const legend = id === 'frame-legend';
  const rankOf: Record<string, PlayerRank> = {
    'frame-iron': 'NOVICE', 'frame-bronze': 'EXPLORER', 'frame-silver': 'STRATEGIST', 'frame-gold': 'CHAMPION', 'frame-legend': 'LEGEND',
  };
  const info = RANK_INFO[rankOf[id] ?? rank];
  const color = legend ? `url(#${p}-epic)` : info.color;
  return (
    <g data-layer="frame" data-item={id}>
      <rect x="4" y="4" width="192" height="192" rx="18" fill="none" stroke={info.border} strokeWidth="5" />
      <rect
        x="4" y="4" width="192" height="192" rx="18" fill="none" stroke={color} strokeWidth="2.5"
        className={legend ? 'animate-pulse motion-reduce:animate-none' : undefined}
      />
      {[[10, 10], [190, 10], [10, 190], [190, 190]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="5" fill={color} stroke={info.border} strokeWidth="1.5" />
      ))}
    </g>
  );
}
