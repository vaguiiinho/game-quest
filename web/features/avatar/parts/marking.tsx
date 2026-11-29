import type { ReactNode } from 'react';
import { luminance } from '@/lib/color';

export function Marking({ id, clan, skin, p }: { id: string; clan: string; skin: string; p: string }) {
  const dark = luminance(skin) < 0.15;
  let shape: ReactNode = null;
  switch (id) {
    case 'mark-freckles': {
      const c = dark ? '#E7C9A0' : '#7A4A2A';
      shape = [[82, 88], [85.5, 90.5], [89, 88.5], [111, 88.5], [114.5, 90.5], [118, 88]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1" fill={c} />);
      break;
    }
    case 'mark-scar':
      shape = (
        <>
          <path d="M116 67l-9 19" stroke={dark ? '#C9A08A' : '#B07A6A'} strokeWidth="2" strokeLinecap="round" />
          <path d="M112.5 72l-4-1M110.5 77l-4-1M108.5 82l-4-1" stroke="#F1F5F9" strokeOpacity=".6" strokeWidth="1.2" strokeLinecap="round" />
        </>
      );
      break;
    case 'mark-war-paint':
      shape = (
        <>
          <path d="M79 87l10 4M121 87l-10 4" stroke={clan} strokeWidth="4" strokeLinecap="round" opacity=".9" />
          <path d="M79 87l10 4M121 87l-10 4" stroke="#000" strokeOpacity=".3" strokeWidth="1" strokeLinecap="round" />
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
    case 'mark-ash-paint':
      shape = <path d="M78 76q22-5 44 0l-2 3 2 4q-22-5-44 0l3-3z" fill="#9CA3AF" opacity=".75" />;
      break;
    case 'mark-cheek-rune':
      shape = (
        <g stroke={dark ? '#E2E8F0' : '#1E293B'} strokeOpacity=".7" strokeWidth="1.6" strokeLinecap="round" fill="none">
          <path d="M115 85v9M115 88l-2.5-2.5M115 91l2.5-2.5" />
          <circle cx="115" cy="96.5" r=".6" />
        </g>
      );
      break;
    case 'mark-brow-scar':
      shape = <path d="M104 64l-3 12" stroke={dark ? '#F1F5F9' : '#F5D0C5'} strokeOpacity={dark ? 0.7 : 0.85} strokeWidth="2.2" strokeLinecap="round" fill="none" />;
      break;
    case 'mark-rune-tattoo':
      shape = (
        <g stroke={dark ? '#CBD5E1' : '#334155'} strokeOpacity={dark ? 0.6 : 0.8} strokeWidth="1.5" strokeLinecap="round" fill="none">
          <path d="M121 70v16l-3 10v14M121 76h-3M121 82h3M119 90h-3M118 98h3" />
          <circle cx="121" cy="68" r=".8" /><circle cx="116" cy="94" r=".8" /><circle cx="118" cy="106" r=".8" />
        </g>
      );
      break;
    case 'mark-ember-lines':
      shape = (
        <g className="motion-safe:animate-glow-sweep" fill="none" strokeLinecap="round">
          <path d="M82 85q8 3 16 0M102 85q8 3 16 0" stroke="#F59E0B" strokeOpacity=".25" strokeWidth="5" />
          <path d="M82 85q8 3 16 0M102 85q8 3 16 0" stroke="#FCD34D" strokeWidth="2" />
        </g>
      );
      break;
    case 'mark-star-sigil':
      shape = (
        <g className="motion-safe:animate-glow-sweep">
          <path d="M100 54l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill={`url(#${p}-epic)`} fillOpacity=".4" stroke={`url(#${p}-epic)`} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="100" cy="64" r="9" fill="none" stroke={`url(#${p}-epic)`} strokeWidth=".8" strokeDasharray="2 2" />
        </g>
      );
      break;
    default:
      return null;
  }
  return <g data-layer="marking" data-item={id}>{shape}</g>;
}
