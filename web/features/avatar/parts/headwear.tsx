import type { ReactNode } from 'react';
import { ST } from './paint';

const HOOD_OUTER = 'M70 84q-4-46 30-48q34 2 30 48l-8 6q2-22-22-24q-24 2-22 24z';

/** Penas do elmo alado: leque de 4 penas retas com ponta em V (`side` = -1 esquerda, 1 direita). */
function wing(side: -1 | 1): ReactNode {
  const base: [number, number] = [side < 0 ? 70 : 130, 66];
  const feathers = [{ t: 25, l: 28 }, { t: 40, l: 30 }, { t: 55, l: 27 }, { t: 70, l: 22 }];
  return feathers.map(({ t, l }, k) => {
    const a = (t * Math.PI) / 180;
    const dx = side * -Math.cos(a);
    const dy = -Math.sin(a);
    const px = -dy * side * -1;
    const py = dx * side * -1;
    const bx = base[0];
    const by = base[1];
    const tx = bx + dx * l;
    const ty = by + dy * l;
    const pts: [number, number][] = [
      [bx + px * 3, by + py * 3],
      [tx + px * 3, ty + py * 3],
      [tx - dx * 4, ty - dy * 4],
      [tx - px * 3, ty - py * 3],
      [bx - px * 3, by - py * 3],
    ];
    return <path key={k} d={`M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`} fill="#E2E8F0" stroke="#0F172A" strokeWidth="1.5" strokeLinejoin="round" />;
  });
}

export function Headwear({ id, cloth, p }: { id: string; cloth: string; p: string }) {
  let shape: ReactNode = null;
  switch (id) {
    case 'hw-hood':
      shape = (
        <>
          <path d="M66 118q34 16 68 0l6 14q-40 18-80 0z" fill={cloth} {...ST} />
          <path d={HOOD_OUTER} fill={cloth} {...ST} />
          <path d="M78 86q0-18 22-20q22 2 22 20" fill="none" stroke="#000" strokeOpacity=".2" strokeWidth="4" />
        </>
      );
      break;
    case 'hw-bandana':
      shape = (
        <>
          <path d="M73 66q27-10 54 0v7q-27-9-54 0z" fill={cloth} {...ST} />
          <path d="M127 66l14-2-6 8zM127 70l12 8-14-2z" fill={cloth} {...ST} />
          {[84, 100, 114].map((x) => <circle key={x} cx={x} cy={67} r="1" fill="#fff" opacity=".6" />)}
        </>
      );
      break;
    case 'hw-ranger-hat':
      shape = (
        <>
          <ellipse cx="100" cy="60" rx="46" ry="9" fill="#6B4F2A" {...ST} />
          <path d="M76 60q0-24 24-24t24 24z" fill="#8A6A3A" {...ST} />
          <path d="M76 54h48v6H76z" fill="#CD7F32" {...ST} />
          <path d="M118 50q12-12 18-6-6 6-12 10z" fill="#10B981" {...ST} />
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
          <path d="M72 80q-2-40 28-42t28 42v6h-8v-10H80v10h-8z" fill="#94A3B8" {...ST} />
          <path d="M80 74h40v6H80z" fill="#0F172A" />
          <path d="M96 38q4-10 8 0v18h-8z" fill="#E2E8F0" {...ST} />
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
    case 'hw-leather-cap':
      shape = (
        <>
          <path d="M72 74q0-30 28-30t28 30q-14-6-28-6t-28 6z" fill="#78350F" {...ST} />
          <path d="M72 74q28-6 56 0v6q-28-6-56 0z" fill="#92400E" {...ST} />
          <path d="M100 47v20" stroke="#D6B27A" strokeWidth="1.5" strokeDasharray="3 3" fill="none" />
        </>
      );
      break;
    case 'hw-wanderer-hood':
      shape = (
        <>
          <path d={HOOD_OUTER} fill={cloth} {...ST} />
          <path d="M71 88l-2 8 5-4 2 7 3-8 3 5M129 88l2 8-5-4-2 7-3-8-3 5" fill={cloth} {...ST} />
          <path d="M78 84q0-16 22-18q22 2 22 18" fill="none" stroke="#000" strokeOpacity=".22" strokeWidth="6" />
        </>
      );
      break;
    case 'hw-leather-band':
      shape = (
        <>
          <path d="M127 66l9-2-3 8zM127 68l8 6-9 0z" fill="#92400E" {...ST} strokeWidth="1.5" />
          <path d="M73 64q27-9 54 0v7q-27-9-54 0z" fill="#92400E" {...ST} />
          <circle cx="100" cy="62.4" r="2.6" fill="#94A3B8" stroke="#0F172A" strokeWidth="1" />
          <circle cx="99.3" cy="61.7" r=".8" fill="#fff" />
        </>
      );
      break;
    case 'hw-iron-cap':
      shape = (
        <>
          <path d="M72 72q-2-34 28-36t28 36z" fill="#475569" {...ST} />
          <path d="M71 68h58v6H71z" fill="#64748B" {...ST} />
          {[78, 89, 100, 111, 122].map((x) => <circle key={x} cx={x} cy={71} r="1.4" fill="#CBD5E1" />)}
          <path d="M84 56q4-8 12-10" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="3" strokeLinecap="round" />
        </>
      );
      break;
    case 'hw-rune-hood':
      shape = (
        <>
          <path d="M68 86q-6-48 32-50q38 2 32 50l-8 6q2-24-24-26q-26 2-24 26z" fill={cloth} {...ST} />
          <path d="M76 84q0-18 24-20q24 2 24 20" fill="none" stroke="#000" strokeOpacity=".2" strokeWidth="5" />
          <g className="motion-safe:animate-glow-sweep" stroke="#CBD5E1" strokeWidth="1.2" strokeLinecap="round" fill="none" data-runes="true">
            {Array.from({ length: 7 }, (_, i) => {
              const x = 80 + i * 6.7;
              const y = 70 - 4 * Math.sin((i * Math.PI) / 6);
              const d = i % 3 === 0 ? `M${x} ${y}v6M${x - 2} ${y + 2}l2 2` : i % 3 === 1 ? `M${x - 2} ${y}h4M${x} ${y}v6` : `M${x} ${y}v6M${x + 2} ${y + 1}l-2 2M${x} ${y + 3}h2`;
              return <path key={i} d={d} />;
            })}
          </g>
        </>
      );
      break;
    case 'hw-nasal-helm':
      shape = (
        <>
          <path d="M72 84q0-42 28-48 28 6 28 48v2h-8v-8H80v8h-8z" fill="#94A3B8" {...ST} />
          <path d="M97 60h6v28h-6z" fill="#94A3B8" {...ST} strokeWidth="1.5" />
          <path d="M74 72h52" stroke="#CBD5E1" strokeWidth="2" fill="none" />
          {[80, 92, 108, 120].map((x) => <circle key={x} cx={x} cy={72} r="1.3" fill="#475569" />)}
          <path d="M80 56l14-14" stroke="#fff" strokeOpacity=".4" strokeWidth="3" strokeLinecap="round" />
        </>
      );
      break;
    case 'hw-ember-circlet':
      shape = (
        <>
          <path d="M74 64q26-14 52 0" fill="none" stroke="#1F2937" strokeWidth="4" strokeLinecap="round" />
          {[[100, 53], [84, 58], [116, 58]].map(([x, y]) => (
            <g key={x}>
              <circle cx={x} cy={y} r="6" fill="#FCD34D" opacity=".4" className="motion-safe:animate-glow-sweep" />
              <path d={`M${x} ${y! - 4.5}l3.5 4.5-3.5 4.5-3.5-4.5z`} fill="#F59E0B" stroke="#B45309" strokeWidth="1.2" strokeLinejoin="round" />
            </g>
          ))}
        </>
      );
      break;
    case 'hw-winged-helm':
      shape = (
        <>
          {wing(-1)}
          {wing(1)}
          <path d="M72 72q-2-34 28-36t28 36z" fill="#CBD5E1" {...ST} />
          <path d="M71 68h58v6H71z" fill="#94A3B8" {...ST} />
          <path d="M72 72q-2-34 28-36t28 36" fill="none" stroke={`url(#${p}-epic)`} strokeWidth="1.5" />
          <path d="M100 38v26" stroke="#94A3B8" strokeWidth="2" />
          <path d="M84 56q4-8 12-10" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="3" strokeLinecap="round" />
        </>
      );
      break;
    default:
      return null;
  }
  return <g data-layer="headwear" data-item={id}>{shape}</g>;
}
