import type { ReactNode } from 'react';
import { OUTLINE } from './paint';

const TOP = 'M73 76c0-20 12-32 27-32s27 12 27 32c-6-10-14-14-27-14s-21 4-27 14z';
const BACK_SHAPES: Record<string, string> = {
  'hair-02': 'M72 70c-6 30-4 62 6 78h44c10-16 12-48 6-78z',
  'hair-03': 'M72 70c-6 30-4 62 6 78h44c10-16 12-48 6-78z',
  'hair-14': 'M120 66q22 4 20 36q-2 12-8 16q2-20-12-34z',
  'hair-17': 'M118 48q16 6 14 30q-6-8-14-12z',
  'hair-18': 'M64 76c-10 30-8 66 6 80h60c14-14 16-50 6-80z',
};

export function HairBack({ id, color, clan, sweep = false }: { id: string; color: string; clan: string; sweep?: boolean }) {
  const stroke = { stroke: OUTLINE, strokeWidth: 2 } as const;
  const d = BACK_SHAPES[id];
  let shape: ReactNode = null;
  if (d) {
    shape = (
      <>
        <path d={d} fill={color} {...stroke} />
        <path d={d} fill="#000" opacity="0.15" />
        {id === 'hair-18' ? <path d="M74 100q-2 20 4 40M126 100q2 20-4 40M100 110v34M88 108q-2 16 2 32M112 108q2 16-2 32" fill="none" stroke="#000" strokeOpacity=".15" strokeWidth="2.5" strokeLinecap="round" /> : null}
        {sweep ? <path d={d} fill="#fff" opacity=".25" className="motion-safe:animate-glow-sweep" /> : null}
      </>
    );
  } else if (id === 'hair-07') {
    shape = (
      <>
        <path d="M120 66q26 4 24 38q-2 18-10 24q4-24-14-38z" fill={color} {...stroke} />
        <circle cx="122" cy="68" r="4" fill={clan} {...stroke} />
      </>
    );
  } else if (id === 'hair-09') {
    shape = (
      <>
        <circle cx="100" cy="60" r="34" fill={color} {...stroke} />
        {[[82, 44], [96, 34], [112, 38], [122, 54], [78, 62], [104, 50]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill="#000" opacity="0.15" />)}
      </>
    );
  } else if (id === 'hair-10') {
    shape = <path d="M72 70q-8 24-2 46M128 70q8 24 2 46" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" />;
  }
  if (!shape) return null;
  return <g data-layer="hair-back" data-item={id}>{shape}</g>;
}

/** Formas do cabelo. `ink=false` desenha só o preenchimento (varredura do cabelo arcano). */
function hairShape(id: string, c: string, ink: boolean): ReactNode {
  const st = ink ? ({ stroke: OUTLINE, strokeWidth: 2 } as const) : {};
  const top = <path d={TOP} fill={c} {...st} />;
  const line = (d: string, w: number) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" />;
  switch (id) {
    case 'hair-01':
    case 'hair-07':
      return top;
    case 'hair-02':
      return <path d="M72 80c-4-26 8-38 28-38s32 12 28 38c-4-12-12-20-28-20s-24 8-28 20z" fill={c} {...st} />;
    case 'hair-03':
      return <>{top}{line('M76 82q-6 30 4 54M124 82q6 30-4 54', 7)}</>;
    case 'hair-04':
      return <path d="M74 74l4-26 8 14 8-20 8 18 8-18 8 20 6-14 4 26c-8-10-16-12-28-12s-20 2-26 12z" fill={c} {...st} />;
    case 'hair-05':
      return (
        <>
          <circle cx="100" cy="42" r="10" fill={c} {...st} />
          <path d="M73 76c0-20 12-30 27-30s27 10 27 30c-6-10-14-14-27-14s-21 4-27 14z" fill={c} {...st} />
        </>
      );
    case 'hair-08':
      return <path d="M92 70l2-34 3-4 3 6 3-6 3 6 3-6 2 38z" fill={c} {...st} />;
    case 'hair-09':
      return <path d="M74 70q26-16 52 0" fill={c} {...st} />;
    case 'hair-10':
      return <>{top}{[74, 80, 120, 126].map((x, i) => <g key={x}>{line(`M${x} 70q${i % 2 ? 4 : -4} 26 0 48`, 6)}</g>)}</>;
    case 'hair-11':
      return (
        <>
          <path d="M73 76c0-24 12-40 27-40s27 16 27 40c-6-10-14-14-27-14s-21 4-27 14z" fill={c} {...st} />
          {ink ? <path d="M96 52q-10 14-2 28q8-10 8-26z" fill="#E2E8F0" data-fixed-color="true" {...st} /> : null}
        </>
      );
    case 'hair-12':
      return (
        <>
          <path d="M72 78L70 62l7 4-1-16 9 8 3-16 7 10 5-14 5 14 7-10 3 16 9-8-1 16 7-4-2 16c-6-10-14-14-28-14s-22 4-28 14z" fill={c} {...st} />
          {line('M88 64q-3 8 2 12', 2.5)}{line('M100 62q3 9-1 14', 2.5)}{line('M112 64q4 7 0 12', 2.5)}
        </>
      );
    case 'hair-13':
      return (
        <>
          <path d="M73 76c0-20 12-34 27-34s27 14 27 34c-6-10-14-14-27-14s-21 4-27 14z" fill={c} {...st} />
          <path d="M74 62C92 56 112 62 122 78C106 70 94 72 85 83L77 87z" fill={c} {...st} />
          <path d="M73 76q-3 14 1 24q4-4 4-14z" fill={c} {...st} />
        </>
      );
    case 'hair-14':
      return (
        <>
          <path d="M73 76c0-20 12-32 27-32s27 12 27 32c-6-10-14-14-27-14s-21 4-27 14z" fill={c} {...st} />
          {ink ? <path d="M100 46q-3 8-1 16" fill="none" stroke="#000" strokeOpacity=".2" strokeWidth="1.5" /> : null}
          <circle cx="118" cy="60" r="7" fill={c} {...st} />
          {ink ? <><path d="M112 56l12 8M113 63l9-8" fill="none" stroke="#78350F" strokeWidth="3" strokeLinecap="round" /></> : null}
        </>
      );
    case 'hair-15': {
      const braid = (x: number) => (
        <g key={x}>
          {[0, 1, 2, 3].map((i) => <ellipse key={i} cx={x} cy={84 + i * 10} rx="4.5" ry="6" fill={c} {...st} />)}
          {ink ? <circle cx={x} cy={124} r="3.2" fill="none" stroke="#475569" strokeWidth="3" /> : null}
          {ink ? <circle cx={x} cy={124} r="3.2" fill="none" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="2 8" /> : null}
        </g>
      );
      return <>{top}{braid(80)}{braid(120)}</>;
    }
    case 'hair-16':
      return (
        <>
          <path d={TOP} fill={c} {...st} />
          <circle cx="100" cy="38" r="12" fill={c} {...st} />
          {ink ? <path d="M92 34q8-6 16 0M91 40q9-5 18 0M94 44q6-3 12 0" fill="none" stroke="#000" strokeOpacity=".18" strokeWidth="2" strokeLinecap="round" /> : null}
          {ink ? <path d="M88 47q12 6 24 0" fill="none" stroke="#78350F" strokeWidth="3.5" strokeLinecap="round" /> : null}
        </>
      );
    case 'hair-17':
      return (
        <>
          {ink ? <path d="M74 78q-3-12 3-22M126 78q3-12-3-22" fill="none" stroke="#000" strokeOpacity=".18" strokeWidth="5" strokeLinecap="round" /> : null}
          {line('M91 60q-5-10 1-18', 6)}{line('M100 58q-1-12 2-20', 6)}{line('M109 60q5-10-1-18', 6)}
          {ink ? [91, 100, 109].map((x) => <circle key={x} cx={x} cy={52} r="1.2" fill="#000" opacity=".25" />) : null}
        </>
      );
    case 'hair-18':
      return (
        <>
          <path d="M72 80c-8-20 0-46 28-46s36 26 28 46c-4-12-12-20-28-20s-24 8-28 20z" fill={c} {...st} />
          <path d="M72 80q-10 20-6 40q-8 10-2 24q10 4 14-6q-4-30 4-44z" fill={c} {...st} />
          <path d="M128 80q10 20 6 40q8 10 2 24q-10 4-14-6q4-30-4-44z" fill={c} {...st} />
        </>
      );
    case 'hair-19':
      return (
        <>
          <path d={TOP} fill={c} {...st} />
          <g className="motion-safe:animate-float">
            <path d="M110 50q28-8 36 20q4 24-6 42q-2-26-12-38q-6-14-18-14z" fill={c} {...st} />
            {ink ? <path d="M132 64q4 14 4 30M140 72q2 12 0 26" fill="none" stroke="#000" strokeOpacity=".18" strokeWidth="2" strokeLinecap="round" /> : null}
          </g>
          {ink ? <path d="M114 45l6 6-6 6-6-6z" fill="#CBD5E1" stroke={OUTLINE} strokeWidth="1.5" strokeLinejoin="round" /> : null}
          {ink ? <path d="M112 49l2-2" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" /> : null}
        </>
      );
    default:
      return null;
  }
}

const HIGHLIGHT = new Set(['hair-01', 'hair-02', 'hair-03', 'hair-05', 'hair-07', 'hair-10', 'hair-11', 'hair-12', 'hair-13', 'hair-14', 'hair-15', 'hair-16', 'hair-18', 'hair-19']);

export function Hair({ id, color, hairId, masked = false, p, low = false }: { id: string; color: string; hairId: string; masked?: boolean; p: string; low?: boolean }) {
  const shape = hairShape(id, color, true);
  const sweep = hairId === 'hc-arcane' ? hairShape(id, '#fff', false) : null;
  return (
    <g data-layer="hair" data-item={id} clipPath={masked ? `url(#${p}-hairmask)` : undefined}>
      {shape}
      {sweep && !low ? <g opacity=".25" className="motion-safe:animate-glow-sweep" data-hair-sweep="true">{sweep}</g> : null}
      {shape && HIGHLIGHT.has(id) ? <path d="M84 55q8-7 19-7" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" data-hair-shine="true" /> : null}
      {shape && id !== 'hair-17' ? <g opacity="0.15" fill="#000">{id === 'hair-06' ? null : <rect x="73" y="62" width="54" height="6" />}</g> : null}
    </g>
  );
}
