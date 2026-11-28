import type { ReactNode } from 'react';
import { luminance } from '@/lib/color';
import { RANK_INFO, type PlayerRank } from '@/lib/rank';

const SKIN: Record<string, string> = { 'body-01': '#F2C9A5', 'body-02': '#D9A074', 'body-03': '#A8693F', 'body-04': '#6B4226', 'body-05': '#C9A66B', 'body-06': '#4A2C17' };
export const OUTLINE = '#0F172A';
export const skinOf = (id: string) => SKIN[id] ?? SKIN['body-01']!;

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

export function HairBack({ id, color, clan }: { id: string; color: string; clan: string }) {
  const stroke = { stroke: OUTLINE, strokeWidth: 2 } as const;
  let shape: ReactNode = null;
  switch (id) {
    case 'hair-02':
    case 'hair-03':
      shape = (
        <>
          <path d="M72 70c-6 30-4 62 6 78h44c10-16 12-48 6-78z" fill={color} {...stroke} />
          <path d="M72 70c-6 30-4 62 6 78h44c10-16 12-48 6-78z" fill="#000" opacity="0.15" />
        </>
      );
      break;
    case 'hair-07':
      shape = (
        <>
          <path d="M120 66q26 4 24 38q-2 18-10 24q4-24-14-38z" fill={color} {...stroke} />
          <circle cx="122" cy="68" r="4" fill={clan} {...stroke} />
        </>
      );
      break;
    case 'hair-09':
      shape = (
        <>
          <circle cx="100" cy="60" r="34" fill={color} {...stroke} />
          {[[82, 44], [96, 34], [112, 38], [122, 54], [78, 62], [104, 50]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill="#000" opacity="0.15" />)}
        </>
      );
      break;
    case 'hair-10':
      shape = (
        <>
          <path d="M72 70q-8 24-2 46" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" />
          <path d="M128 70q8 24 2 46" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" />
        </>
      );
      break;
    default:
      return null;
  }
  return <g data-layer="hair-back">{shape}</g>;
}

export function Body({ id }: { id: string }) {
  const skin = skinOf(id);
  return (
    <g data-layer="body" data-item={id}>
      <rect x="90" y="96" width="20" height="22" fill={skin} stroke={OUTLINE} strokeWidth="2" />
      <path d="M52 200c0-44 20-80 48-80s48 36 48 80z" fill={skin} stroke={OUTLINE} strokeWidth="2" />
      <circle cx="100" cy="78" r="26" fill={skin} stroke={OUTLINE} strokeWidth="2" />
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

export function Hair({ id, color, p, masked = false }: { id: string; color: string; p: string; masked?: boolean }) {
  const stroke = { stroke: OUTLINE, strokeWidth: 2 } as const;
  const top = <path d="M73 76c0-20 12-32 27-32s27 12 27 32c-6-10-14-14-27-14s-21 4-27 14z" fill={color} {...stroke} />;
  let shape: ReactNode = null;
  switch (id) {
    case 'hair-01':
    case 'hair-07':
      shape = top;
      break;
    case 'hair-02':
      shape = <path d="M72 80c-4-26 8-38 28-38s32 12 28 38c-4-12-12-20-28-20s-24 8-28 20z" fill={color} {...stroke} />;
      break;
    case 'hair-03':
      shape = (
        <>
          {top}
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
    case 'hair-08':
      shape = (
        <>
          <path d="M92 70l2-34 3-4 3 6 3-6 3 6 3-6 2 38z" fill={color} {...stroke} />
          <path d="M76 76q24-22 48 0" fill="none" stroke="#000" strokeOpacity="0.15" strokeWidth="4" />
        </>
      );
      break;
    case 'hair-09':
      shape = <path d="M74 70q26-16 52 0" fill={color} {...stroke} />;
      break;
    case 'hair-10':
      shape = (
        <>
          {top}
          {[76, 84, 92, 108, 116, 124].map((x, i) => (
            <path key={x} d={`M${x} 70q${i % 2 ? 4 : -4} 26 0 48`} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" />
          ))}
        </>
      );
      break;
    case 'hair-11':
      shape = (
        <>
          <path d="M73 76c0-24 12-40 27-40s27 16 27 40c-6-10-14-14-27-14s-21 4-27 14z" fill={color} {...stroke} />
          <path d="M96 52q-10 14-2 28q8-10 8-26z" fill="#E2E8F0" data-fixed-color="true" {...stroke} />
        </>
      );
      break;
    default:
      shape = null;
  }
  return (
    <g data-layer="hair" data-item={id} clipPath={masked ? `url(#${p}-hairmask)` : undefined}>
      {masked ? (
        <defs>
          <clipPath id={`${p}-hairmask`}>
            <rect x="0" y="62" width="200" height="138" />
          </clipPath>
        </defs>
      ) : null}
      {shape}
      {shape ? <g opacity="0.15" fill="#000">{id === 'hair-06' ? null : <rect x="73" y="62" width="54" height="6" />}</g> : null}
    </g>
  );
}

export function Face({ id, low, seed, animate = false }: { id: string; low: boolean; seed: number; animate?: boolean }) {
  const o = { fill: 'none', stroke: OUTLINE, strokeLinecap: 'round' } as const;
  const dot = (cx: number, r = 2.6, ry = r) => <ellipse cx={cx} cy={78} rx={r} ry={ry} fill={OUTLINE} />;
  let eyes: ReactNode;
  let brows: ReactNode = null;
  let mouth: ReactNode;
  switch (id) {
    case 'face-02':
      eyes = <>{dot(91)}{dot(109)}</>;
      brows = <path d="M85 70l12 4M115 70l-12 4" {...o} strokeWidth="2.5" />;
      mouth = <path d="M93 91h14" {...o} strokeWidth="2" />;
      break;
    case 'face-03':
      eyes = <path d="M87 79q4-5 8 0M105 79q4-5 8 0" {...o} strokeWidth="2" />;
      brows = <path d="M86 71q5-3 9 0M105 71q5-3 9 0" {...o} strokeWidth="2" />;
      mouth = (
        <>
          <path d="M91 88q9 11 18 0z" fill="#7F1D1D" stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
          <rect x="94" y="88.5" width="12" height="3" fill="#fff" />
        </>
      );
      break;
    case 'face-04':
      eyes = <>{dot(91, 3, 1.6)}{dot(109, 3, 1.6)}</>;
      brows = <path d="M85 70h12M105 70q5-4 9-1" {...o} strokeWidth="2" />;
      mouth = <path d="M96 91h8" {...o} strokeWidth="2" />;
      break;
    case 'face-05':
      eyes = (
        <>
          {dot(91, 3.4, 2.4)}
          {dot(109, 3.4, 2.4)}
          <circle cx="92" cy="77" r=".9" fill="#fff" />
          <circle cx="110" cy="77" r=".9" fill="#fff" />
          <path d="M86 75h10M104 75h10" {...o} strokeWidth="1.5" />
        </>
      );
      brows = <path d="M84 69l14 5M116 69l-14 5" {...o} strokeWidth="3" />;
      mouth = <path d="M93 90q8 3 15-3" {...o} strokeWidth="2" />;
      break;
    default:
      eyes = <>{dot(91)}{dot(109)}</>;
      mouth = <path d="M92 90q8 6 16 0" {...o} strokeWidth="2" />;
  }
  return (
    <g data-layer="face" data-item={id}>
      <g
        data-eyes="true"
        className={animate ? 'motion-safe:animate-blink' : undefined}
        style={{ transformBox: 'fill-box', transformOrigin: 'center', animationDelay: `-${seed % 5}s` }}
      >
        {eyes}
      </g>
      {low ? null : brows}
      {mouth}
    </g>
  );
}

export function Marking({ id, clan, skin, p }: { id: string; clan: string; skin: string; p: string }) {
  let shape: ReactNode = null;
  switch (id) {
    case 'mark-freckles': {
      const c = luminance(skin) < 0.15 ? '#E7C9A0' : '#7A4A2A';
      shape = [[86, 84], [90, 86], [94, 84], [106, 84], [110, 86], [114, 84], [100, 81]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1" fill={c} />);
      break;
    }
    case 'mark-scar':
      shape = (
        <>
          <path d="M112 68l-10 20" stroke="#7F1D1D" strokeWidth="2" strokeLinecap="round" />
          <path d="M108 74l-5-1M106 79l-5-1M104 84l-5-1" stroke="#F1F5F9" strokeOpacity=".7" strokeWidth="1.5" strokeLinecap="round" />
        </>
      );
      break;
    case 'mark-war-paint':
      shape = (
        <>
          <path d="M82 82l12 6M118 82l-12 6" stroke={clan} strokeWidth="4" strokeLinecap="round" opacity=".9" />
          <path d="M82 82l12 6M118 82l-12 6" stroke="#000" strokeOpacity=".3" strokeWidth="1" strokeLinecap="round" />
        </>
      );
      break;
    case 'mark-rune-glow':
      shape = (
        <g className="motion-safe:animate-glow-sweep" filter={`url(#${p}-glow)`}>
          <defs>
            <filter id={`${p}-glow`} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="1.5" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <path d="M100 56l-5 8h10zm0 8v8m-4-4h8" fill="none" stroke="#C084FC" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
      break;
    default:
      return null;
  }
  return <g data-layer="marking" data-item={id}>{shape}</g>;
}

export function Headwear({ id, clan, p }: { id: string; clan: string; p: string }) {
  const st = { stroke: OUTLINE, strokeWidth: 2 } as const;
  let shape: ReactNode = null;
  switch (id) {
    case 'hw-hood':
      shape = (
        <>
          <path d="M66 118q34 16 68 0l6 14q-40 18-80 0z" fill={clan} {...st} />
          <path d="M70 84q-4-46 30-48q34 2 30 48l-8 6q2-22-22-24q-24 2-22 24z" fill={clan} {...st} />
          <path d="M78 86q0-18 22-20q22 2 22 20" fill="none" stroke="#000" strokeOpacity=".2" strokeWidth="4" />
        </>
      );
      break;
    case 'hw-bandana':
      shape = (
        <>
          <path d="M73 66q27-10 54 0v7q-27-9-54 0z" fill={clan} {...st} />
          <path d="M127 66l14-2-6 8zM127 70l12 8-14-2z" fill={clan} {...st} />
          {[84, 100, 114].map((x) => <circle key={x} cx={x} cy={67} r="1" fill="#fff" opacity=".6" />)}
        </>
      );
      break;
    case 'hw-ranger-hat':
      shape = (
        <>
          <ellipse cx="100" cy="60" rx="46" ry="9" fill="#6B4F2A" {...st} />
          <path d="M76 60q0-24 24-24t24 24z" fill="#8A6A3A" {...st} />
          <path d="M76 54h48v6H76z" fill="#CD7F32" {...st} />
          <path d="M118 50q12-12 18-6-6 6-12 10z" fill="#10B981" {...st} />
        </>
      );
      break;
    case 'hw-circlet':
      shape = (
        <>
          <path d="M74 62q26-14 52 0" fill="none" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" />
          <path d="M100 46l5 6-5 6-5-6z" fill="#818CF8" stroke="#475569" strokeWidth="1.5" />
        </>
      );
      break;
    case 'hw-helm':
      shape = (
        <>
          <path d="M72 80q-2-40 28-42t28 42v6h-8v-10H80v10h-8z" fill="#94A3B8" {...st} />
          <path d="M80 74h40v6H80z" fill="#0F172A" />
          <path d="M96 38q4-10 8 0v18h-8z" fill="#E2E8F0" {...st} />
          <path d="M82 52q6-8 16-10" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="2" />
        </>
      );
      break;
    case 'hw-legend-halo':
      shape = (
        <g className="motion-safe:animate-float">
          <ellipse cx="100" cy="40" rx="26" ry="7" fill="none" stroke={`url(#${p}-epic)`} strokeWidth="4" />
          <ellipse cx="100" cy="40" rx="26" ry="7" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="1" />
        </g>
      );
      break;
    default:
      return null;
  }
  return <g data-layer="headwear" data-item={id}>{shape}</g>;
}

export function Cape({ id, clan, p }: { id: string; clan: string; p: string }) {
  let shape: ReactNode = null;
  switch (id) {
    case 'cape-traveler':
      shape = (
        <>
          <path d="M52 118q-18 40-16 82h128q2-42-16-82l-12 8H64z" fill={clan} stroke={OUTLINE} strokeWidth="2" />
          <path d="M70 130q-6 30-4 70M130 130q6 30 4 70" fill="none" stroke="#000" strokeOpacity=".25" strokeWidth="2" />
        </>
      );
      break;
    case 'cape-royal':
      shape = (
        <>
          <path d="M44 118q-18 40-12 82h136q6-42-12-82l-12 8H56z" fill="#7F1D1D" stroke={OUTLINE} strokeWidth="2" />
          <path d="M44 118q-10 40-8 82h20q-6-40 0-74zM156 118q10 40 8 82h-20q6-40 0-74z" fill="#450A0A" />
          <path d="M34 196h132" stroke="#FACC15" strokeWidth="4" />
          <path d="M34 190h132" stroke="#fff" strokeWidth="1" strokeDasharray="2 3" />
        </>
      );
      break;
    case 'cape-legend':
      shape = (
        <g className="motion-safe:animate-float">
          <defs>
            <linearGradient id={`${p}-cape`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E1B4B" />
              <stop offset="100%" stopColor="#4C1D95" />
            </linearGradient>
          </defs>
          <path d="M50 118q-18 40-14 78q10 8 22 0q10 8 22 0q10 8 20 0q10 8 22 0q12 8 22 0q4-38-14-78l-12 8H62z" fill={`url(#${p}-cape)`} stroke={`url(#${p}-epic)`} strokeWidth="3" />
          {[[56, 150], [70, 176], [84, 140], [96, 168], [110, 146], [124, 180], [138, 154], [146, 172], [62, 128], [136, 130], [100, 190], [76, 158]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={1 + (i % 3) * 0.4} fill="#FDE68A" />
          ))}
        </g>
      );
      break;
    default:
      return null;
  }
  return <g data-layer="cape" data-item={id}>{shape}</g>;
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
