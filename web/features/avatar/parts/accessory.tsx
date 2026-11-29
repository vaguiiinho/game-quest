import type { ReactNode } from 'react';
import { OUTLINE } from './paint';

const ANCHORS = [
  { x: 58, y: 162 },
  { x: 142, y: 162 },
  { x: 100, y: 176 },
];

export function Accessory({ id, index }: { id: string; index: number }) {
  const a = ANCHORS[index] ?? ANCHORS[0]!;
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
