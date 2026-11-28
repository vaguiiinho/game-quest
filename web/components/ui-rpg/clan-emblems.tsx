import type { ReactNode } from 'react';

/** Emblemas autorais do fallback do brasão (viewBox 0 0 48 48), escolhidos por hash do nome. */
export const EMBLEM_NAMES = ['leão', 'dragão', 'grifo', 'lobo', 'torre', 'estrela'] as const;

/** FNV-1a 32 bits: estável entre telas/renders (mesmo clã => mesmo emblema). */
export function hashName(name: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function emblemIndex(name: string): number {
  return hashName(name.trim().toLowerCase()) % EMBLEM_NAMES.length;
}

export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return (words[0]![0]! + words[1]![0]!).toUpperCase();
}

const PATHS: ReactNode[] = [
  // leão: juba pontuda + focinho
  <g key="lion">
    <path d="M24 3l4 5 6-3 2 6 6 1-2 6 5 4-5 4 2 6-6 1-2 6-6-3-4 5-4-5-6 3-2-6-6-1 2-6-5-4 5-4-2-6 6-1 2-6 6 3z" />
    <circle cx="24" cy="25" r="9" fill="#000" fillOpacity=".28" />
    <path d="M20 24h2v3h-2zM26 24h2v3h-2zM22 30h4l-2 3z" fill="#fff" />
  </g>,
  // dragão: cabeça com chifres + asa recortada
  <g key="dragon">
    <path d="M6 38l8-20-4-12 10 8 8-8 2 10 10-2-6 10 2 14-12-6-8 10z" />
    <path d="M30 22l10 8-12 0z" fill="#000" fillOpacity=".25" />
    <circle cx="22" cy="20" r="2" fill="#000" fillOpacity=".5" />
  </g>,
  // grifo: bico + asa
  <g key="griffin">
    <path d="M8 36q2-18 16-22l6-8 4 8 10 4-8 4q4 12-8 20-12-2-20-6z" />
    <path d="M16 30q8-12 20-8-6 4-8 12z" fill="#000" fillOpacity=".22" />
    <circle cx="30" cy="16" r="1.6" fill="#000" fillOpacity=".55" />
  </g>,
  // lobo: orelhas pontudas + focinho
  <g key="wolf">
    <path d="M6 5l11 9h14l11-9-2 18-8 18H16L8 23z" />
    <path d="M18 28h12l-6 10z" fill="#000" fillOpacity=".25" />
    <path d="M17 22l5 2-5 1zM31 22l-5 2 5 1z" fill="#000" fillOpacity=".55" />
  </g>,
  // torre: ameias + porta
  <g key="tower">
    <path d="M11 43V17h4V9h5v6h8V9h5v8h4v26z" />
    <path d="M20 43v-9a4 4 0 018 0v9z" fill="#000" fillOpacity=".3" />
    <rect x="22" y="21" width="4" height="7" fill="#000" fillOpacity=".3" />
  </g>,
  // estrela de 5 pontas
  <g key="star">
    <path d="M24 3l5.9 12.2 13.4 1.8-9.7 9.4 2.3 13.3L24 33.4l-11.9 6.3 2.3-13.3-9.7-9.4 13.4-1.8z" />
  </g>,
];

export function Emblem({ index }: { index: number }) {
  return (
    <g fill="#fff" fillOpacity={0.92} stroke="#000" strokeOpacity={0.3} strokeWidth={1} strokeLinejoin="round" data-emblem={EMBLEM_NAMES[index]}>
      {PATHS[index] ?? PATHS[0]}
    </g>
  );
}
