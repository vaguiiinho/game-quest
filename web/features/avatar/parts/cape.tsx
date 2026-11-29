import type { ReactNode } from 'react';
import { OUTLINE, ST } from './paint';

const BACK = 'M50 120q-28 44-24 96h148q4-52-24-96l-12 8H62z';
const SHORT = 'M56 128q-14 22-12 52h112q2-30-12-52l-10 8H66z';
const COL = 'M62 126q38 30 76 0l13 17q-51 33-102 0z';

/** Barra irregular da capa de andarilho (26..174). */
function raggedBack(): string {
  const ys = [215, 207, 216, 206, 214, 208, 216, 207, 215, 206, 214, 208];
  let d = 'M50 120q-28 44-24 88';
  const step = 148 / ys.length;
  ys.forEach((y, i) => { d += `L${(26 + step * (i + 1)).toFixed(1)} ${y}`; });
  return `${d}q4-52-24-88l-12 8H62z`;
}

/** Capa de trás (atrás do corpo). */
export function Cape({ id, cloth, p }: { id: string; cloth: string; p: string }) {
  let shape: ReactNode = null;
  switch (id) {
    case 'cape-traveler':
      shape = (
        <>
          <path d={BACK} fill={cloth} {...ST} />
          <path d={BACK} fill="#000" opacity=".22" />
        </>
      );
      break;
    case 'cape-royal':
      shape = (
        <>
          <path d={BACK} fill="#7F1D1D" {...ST} />
          <path d="M28 206h144" stroke="#FACC15" strokeWidth="4" />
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
          <path d={BACK} fill={`url(#${p}-cape)`} stroke={`url(#${p}-epic)`} strokeWidth="3" />
          {[[56, 150], [70, 176], [84, 140], [96, 168], [110, 146], [124, 180], [138, 154], [146, 172]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="1.2" fill="#FDE68A" />
          ))}
        </g>
      );
      break;
    case 'cape-short':
      shape = (
        <>
          <path d={SHORT} fill={cloth} {...ST} />
          <path d={SHORT} fill="#000" opacity=".22" />
        </>
      );
      break;
    case 'cape-wanderer':
      shape = (
        <>
          <path d={raggedBack()} fill={cloth} {...ST} />
          <path d={raggedBack()} fill="#000" opacity=".3" />
          <path d="M60 150q-4 30-2 50M138 140q4 30 2 56" fill="none" stroke="#fff" strokeOpacity=".1" strokeWidth="2" strokeLinecap="round" />
        </>
      );
      break;
    case 'cape-fur-collar':
      shape = (
        <>
          <path d={BACK} fill={cloth} {...ST} />
          <path d={BACK} fill="#000" opacity=".22" />
        </>
      );
      break;
    case 'cape-rune':
      shape = (
        <>
          <clipPath id={`${p}-capeclip`}><path d={BACK} /></clipPath>
          <path d={BACK} fill={cloth} {...ST} />
          <g clipPath={`url(#${p}-capeclip)`}>
            <path d="M20 202H180V220H20z" fill="#CBD5E1" />
            <path d="M20 202H180" stroke="#64748B" strokeWidth="1" />
            <g stroke={OUTLINE} strokeWidth="1.5" strokeLinecap="round" fill="none">
              {[0, 1, 2, 3, 4, 5].map((i) => {
                const x = 42 + i * 23;
                return <path key={i} d={i % 2 ? `M${x} 205v8M${x - 3} 208l3 3 3-3` : `M${x - 3} 209h6M${x} 205v8`} />;
              })}
            </g>
          </g>
          <path d={BACK} fill="#000" opacity=".15" />
        </>
      );
      break;
    case 'cape-ember':
      shape = (
        <>
          <defs>
            <linearGradient id={`${p}-coal`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1F2937" />
              <stop offset="100%" stopColor="#111827" />
            </linearGradient>
            <linearGradient id={`${p}-hem`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#EA580C" />
            </linearGradient>
            <clipPath id={`${p}-capeclip`}><path d={BACK} /></clipPath>
          </defs>
          <path d={BACK} fill={`url(#${p}-coal)`} {...ST} />
          <g clipPath={`url(#${p}-capeclip)`}><path d="M20 206H180V220H20z" fill={`url(#${p}-hem)`} /></g>
          <g fill="#FCD34D" data-sparks="true">
            {[[44, 196], [66, 202], [90, 198], [112, 203], [136, 197], [158, 201]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={1 + (i % 2) * 0.5} className="motion-safe:animate-spark" style={{ animationDelay: `-${i * 0.8}s` }} />
            ))}
          </g>
        </>
      );
      break;
    default:
      return null;
  }
  return <g data-layer="cape" data-item={id}>{shape}</g>;
}

const FUR = (() => {
  let top = 'M56 126';
  for (let i = 0; i < 7; i++) top += 'q6-7 12 0';
  let bot = '';
  for (let i = 0; i < 7; i++) bot += 'q-6 7-12 0';
  return `${top}l6 14${bot}z`;
})();

/** Gola + broche, desenhados sobre a roupa (capeFront do protótipo). */
export function CapeFront({ id, cloth, p }: { id: string; cloth: string; p: string }) {
  let shape: ReactNode = null;
  switch (id) {
    case 'cape-traveler':
      shape = (
        <>
          <path d={COL} fill={cloth} {...ST} />
          <path d="M66 140q34 22 68 0" fill="none" stroke="#000" strokeOpacity=".25" strokeWidth="2" />
          <circle cx="100" cy="153" r="4.5" fill="#CD7F32" {...ST} />
        </>
      );
      break;
    case 'cape-royal':
      shape = (
        <>
          <path d={COL} fill="#F8FAFC" {...ST} />
          <circle cx="100" cy="153" r="4.5" fill="#FACC15" {...ST} />
        </>
      );
      break;
    case 'cape-legend':
      shape = (
        <>
          <path d={COL} fill={`url(#${p}-cape)`} stroke={`url(#${p}-epic)`} strokeWidth="2.5" />
          <circle cx="100" cy="153" r="4.5" fill="#FBBF24" {...ST} />
        </>
      );
      break;
    case 'cape-short':
      shape = (
        <>
          <path d={COL} fill={cloth} {...ST} />
          <path d="M66 140q34 22 68 0" fill="none" stroke="#000" strokeOpacity=".25" strokeWidth="2" />
          <circle cx="100" cy="153" r="4.5" fill="#CD7F32" {...ST} />
        </>
      );
      break;
    case 'cape-wanderer':
      shape = (
        <>
          <path d="M66 126q34 24 68 0l9 13q-43 26-86 0z" fill={cloth} {...ST} />
          <path d="M66 126q34 24 68 0l9 13q-43 26-86 0z" fill="#000" opacity=".3" />
          <path d="M72 133q28 14 56 0" fill="none" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
        </>
      );
      break;
    case 'cape-fur-collar':
      shape = (
        <>
          <path d={FUR} fill="#E7E5E4" {...ST} strokeWidth="1.8" />
          <g stroke="#A8A29E" strokeWidth="1" strokeLinecap="round" data-fur="true">
            {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${60 + i * 7.2} 129l2 7`} />)}
          </g>
          <circle cx="100" cy="143" r="4" fill="#CBD5E1" {...ST} />
        </>
      );
      break;
    case 'cape-rune':
      shape = (
        <>
          <path d={COL} fill={cloth} {...ST} />
          <path d="M66 140q34 22 68 0" fill="none" stroke="#CBD5E1" strokeWidth="2" />
          <circle cx="100" cy="153" r="4.5" fill="#CBD5E1" {...ST} />
        </>
      );
      break;
    case 'cape-ember':
      shape = (
        <>
          <path d={COL} fill="#1F2937" {...ST} />
          <path d="M66 140q34 22 68 0" fill="none" stroke="#F59E0B" strokeWidth="2" />
          <path d="M100 148l5 5-5 5-5-5z" fill="#F59E0B" stroke="#B45309" strokeWidth="1.2" strokeLinejoin="round" />
        </>
      );
      break;
    default:
      return null;
  }
  return <g data-layer="cape-front" data-item={id}>{shape}</g>;
}
