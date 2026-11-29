import { RANK_INFO, type PlayerRank } from '@/lib/rank';

export const OUTLINE = '#0F172A';
/** Contorno padrão (ui-design §1). */
export const ST = { stroke: OUTLINE, strokeWidth: 2, strokeLinejoin: 'round' } as const;
/** Traço de linha sem preenchimento. */
export const OL = { fill: 'none', stroke: OUTLINE, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const SKIN: Record<string, string> = { 'body-01': '#F2C9A5', 'body-02': '#D9A074', 'body-03': '#A8693F', 'body-04': '#6B4226', 'body-05': '#C9A66B', 'body-06': '#4A2C17' };
export const skinOf = (id: string) => SKIN[id] ?? SKIN['body-01']!;

/** Espaço da figura (viewBox 200): cabeça, torso e retângulo interno da carta. */
export const HEAD = 'M74 74C74 54 85 46 100 46S126 54 126 74C126 92 116 104 100 107C84 104 74 92 74 74Z';
export const TORSO = 'M36 216C36 166 54 136 86 126Q100 136 114 126C146 136 164 166 164 216Z';

/** Retângulo chanfrado. */
export const chamfer = (x: number, y: number, w: number, h: number, c: number) =>
  `M${x + c} ${y}H${x + w - c}L${x + w} ${y + c}V${y + h - c}L${x + w - c} ${y + h}H${x + c}L${x} ${y + h - c}V${y + c}Z`;
export const CARD_IN = chamfer(20, 44, 160, 188, 8);

export const FRAME_RANK: Record<string, PlayerRank> = {
  'frame-iron': 'NOVICE',
  'frame-bronze': 'EXPLORER',
  'frame-silver': 'STRATEGIST',
  'frame-gold': 'CHAMPION',
  'frame-legend': 'LEGEND',
};
export const frameInfo = (frame: string, fallback: PlayerRank) => RANK_INFO[FRAME_RANK[frame] ?? fallback];

const RARE_GRADIENT: Record<string, 'silver' | 'gold' | 'epic'> = {
  'hc-silver': 'silver', 'hc-gold': 'gold', 'hc-arcane': 'epic',
  'cc-silver': 'silver', 'cc-gold': 'gold', 'cc-arcane': 'epic',
  'ec-arcane': 'epic',
};
const RARE_FLAT: Record<string, string> = { 'ec-amber': '#F59E0B', 'ec-ruby': '#DC2626' };

/** Valor de cor de avatar (hex, `clan` ou id raro) => valor de `fill`/`stroke`. */
export function paintOf(value: string, p: string, clan: string): string {
  if (value === 'clan') return clan;
  const g = RARE_GRADIENT[value];
  if (g) return `url(#${p}-${g})`;
  return RARE_FLAT[value] ?? value;
}

/** Cabelo, olho e tecido já resolvidos para `fill`, mais os ids originais (efeitos raros). */
export type Tones = { hair: string; eye: string; cloth: string; clan: string; hairId: string; eyeId: string; clothId: string };

/** Peças que cobrem a testa: escondem `mark-star-sigil` (ui-design §5.4). */
export const COVERS_FOREHEAD = new Set(['hw-hood', 'hw-helm', 'hw-wanderer-hood', 'hw-rune-hood', 'hw-iron-cap', 'hw-nasal-helm', 'hw-winged-helm', 'hw-leather-cap']);
/** Peças `M` (hairMask): escondem o topo do cabelo. */
export const HAIR_MASKS = new Set(['hw-hood', 'hw-helm', 'hw-wanderer-hood', 'hw-rune-hood', 'hw-iron-cap', 'hw-nasal-helm', 'hw-winged-helm', 'hw-leather-cap']);
