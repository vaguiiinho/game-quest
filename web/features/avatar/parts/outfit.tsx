import type { ReactNode } from 'react';
import { OUTLINE, ST, TORSO } from './paint';

/** Roupas cujo tronco NÃO é tingido por `clothColor` (metal/brasa). */
const UNTINTED: Record<string, string> = { 'outfit-ember-plate': '#1F2937' };

const RUNE = (x: number, y: number, i: number) =>
  i % 2 ? `M${x - 3} ${y}h6M${x} ${y - 3}v6M${x - 2} ${y - 2}l4 4` : `M${x} ${y - 4}v8M${x - 3} ${y - 1}l3 3 3-3M${x + 3} ${y - 3}h-3`;

export function Outfit({ id, cloth, p, low = false }: { id: string; cloth: string; p: string; low?: boolean }) {
  let detail: ReactNode;
  let extraBelow: ReactNode = null;
  switch (id) {
    case 'outfit-explorer':
      detail = (
        <>
          <path d="M50 200c-2-30 4-52 14-66l12 66z" fill="#9A5B1E" {...ST} />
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
    case 'outfit-leather':
      detail = (
        <>
          <path d="M70 128l10 40M130 128l-10 40" stroke="#78350F" strokeWidth="8" fill="none" />
          <path d="M70 128l10 40M130 128l-10 40" stroke="#92400E" strokeWidth="4" fill="none" />
          <path d="M52 188h96v10H52z" fill="#92400E" {...ST} />
          <rect x="94" y="186" width="12" height="14" fill="none" stroke="#CBD5E1" strokeWidth="2.5" />
          <path d="M86 128q14 12 28 0" fill="none" {...ST} />
        </>
      );
      break;
    case 'outfit-padded':
      extraBelow = (
        <>
          <pattern id={`${p}-quilt`} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0h12M0 0v12" stroke="#000" strokeOpacity=".22" strokeWidth="1.2" fill="none" />
          </pattern>
          <path d={TORSO} fill={`url(#${p}-quilt)`} />
        </>
      );
      detail = <path d="M84 124q16 10 32 0v14q-16 8-32 0z" fill={cloth} {...ST} />;
      break;
    case 'outfit-chainmail':
      extraBelow = (
        <>
          <pattern id={`${p}-mail`} width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M0 3q3 3 6 0" stroke="#000" strokeOpacity=".28" strokeWidth="1" fill="none" />
            <circle cx="3" cy="1" r=".6" fill="#fff" opacity=".3" />
          </pattern>
          <path d="M40 196C40 166 56 140 86 128Q100 138 114 128C144 140 160 166 160 196Z" fill="#94A3B8" {...ST} />
          <path d="M40 196C40 166 56 140 86 128Q100 138 114 128C144 140 160 166 160 196Z" fill={`url(#${p}-mail)`} />
          <path d="M40 196h120v6H40z" fill="#78350F" {...ST} />
        </>
      );
      detail = <path d="M86 128q14 12 28 0" fill="none" {...ST} />;
      break;
    case 'outfit-rune-robe':
      detail = (
        <>
          <path d="M92 130h16v86H92z" fill={cloth} />
          <path d="M92 130h16v86H92z" fill="#fff" opacity=".12" />
          <path d="M36 208H164" stroke="#CBD5E1" strokeWidth="2" fill="none" />
          <g stroke="#CBD5E1" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
            {[0, 1, 2, 3, 4].map((i) => <path key={i} d={RUNE(100, 146 + i * 14, i)} />)}
          </g>
          <path d="M86 128q14 12 28 0" fill="none" {...ST} />
        </>
      );
      break;
    case 'outfit-dark-iron':
    case 'outfit-ember-plate': {
      const ember = id === 'outfit-ember-plate';
      const iron = ember ? '#111827' : '#1F2937';
      detail = (
        <>
          <path d="M70 176h60v8H70z" fill={iron} {...ST} strokeWidth="1.5" />
          <path d="M74 134q26 14 52 0v40q-26 12-52 0z" fill={iron} {...ST} />
          <ellipse cx="62" cy="136" rx="17" ry="10" fill={ember ? '#1F2937' : '#374151'} stroke="#CA8A04" strokeWidth="2" />
          <ellipse cx="138" cy="136" rx="17" ry="10" fill={ember ? '#1F2937' : '#374151'} stroke="#CA8A04" strokeWidth="2" />
          {[[54, 138], [62, 142], [70, 138]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.3" fill="#CBD5E1" />)}
          {[[130, 138], [138, 142], [146, 138]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.3" fill="#CBD5E1" />)}
          <path d="M80 142q6 3 12 3" fill="none" stroke="#fff" strokeOpacity=".2" strokeWidth="2" strokeLinecap="round" />
          {ember ? (
            <g className="motion-safe:animate-glow-sweep" data-embers="true" fill="none" strokeLinecap="round">
              <path d="M82 148q18 12 36 0M84 158q16 10 32 0M86 168q14 8 28 0" stroke="#F59E0B" strokeWidth="2" />
              <path d="M50 134q12-6 24 0M126 134q12-6 24 0" stroke="#EA580C" strokeWidth="2" />
              <path d="M100 143l6 6-6 6-6-6z" fill="#FCD34D" stroke="#B45309" strokeWidth="1.2" strokeLinejoin="round" />
              {low ? null : <circle cx="100" cy="149" r="9" fill="#FCD34D" opacity=".3" stroke="none" />}
            </g>
          ) : null}
        </>
      );
      break;
    }
    default:
      detail = <path d="M86 128q14 12 28 0" fill="none" {...ST} />;
  }
  const base = UNTINTED[id];
  return (
    <g data-layer="outfit" data-item={id}>
      <path d={TORSO} fill={base ?? cloth} {...ST} {...(base ? {} : { 'data-clan-tint': 'true' })} />
      {extraBelow}
      <path d="M36 216c0-26 6-42 14-54h100c8 12 14 28 14 54z" fill="#000" opacity=".18" />
      <path d="M58 150q-4 30-2 66M142 150q4 30 2 66" fill="none" stroke="#000" strokeOpacity=".25" strokeWidth="2" strokeLinecap="round" />
      {detail}
    </g>
  );
}
