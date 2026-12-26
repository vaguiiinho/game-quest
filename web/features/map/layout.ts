export type Point = readonly [x: number, y: number];
export type MapLayout = { key: 'wide' | 'tall'; width: number; height: number; center: Point; scale: number };

export const CLANS_PER_ISLAND = 8;
/** `wide` a partir de 640 px; `tall` abaixo disso (duas colunas). */
export const LAYOUTS = {
  wide: { key: 'wide', width: 1200, height: 760, center: [600, 412], scale: 1 },
  tall: { key: 'tall', width: 480, height: 980, center: [240, 520], scale: 0.84 },
} as const satisfies Record<string, MapLayout>;

const SLOTS: Record<MapLayout['key'], Record<number, readonly Point[]>> = {
  wide: {
    2: [[300, 440], [900, 440]],
    4: [[345, 305], [855, 305], [345, 565], [855, 565]],
    6: [[365, 290], [835, 290], [205, 440], [995, 440], [375, 590], [825, 590]],
    8: [[330, 300], [600, 255], [870, 300], [185, 440], [1015, 440], [340, 592], [600, 632], [860, 592]],
  },
  tall: {
    2: [[240, 300], [240, 790]],
    4: [[130, 320], [350, 320], [130, 760], [350, 760]],
    6: [[240, 215], [118, 385], [362, 385], [118, 690], [362, 690], [240, 860]],
    8: [[140, 225], [345, 225], [112, 400], [368, 400], [112, 670], [368, 670], [140, 850], [345, 850]],
  },
};

/** Lugares da ilha para 1 a 8 clãs; quantidade ímpar usa o arranjo par seguinte. */
export function slotsFor(layout: MapLayout, count: number): readonly Point[] {
  const size = Math.min(CLANS_PER_ISLAND, Math.max(2, Math.ceil(count / 2) * 2));
  return SLOTS[layout.key][size]!.slice(0, count);
}

export function castleScale(layout: MapLayout, count: number): number {
  return layout.scale * (count > 6 && layout.key === 'wide' ? 0.88 : 1);
}

/** Divide em ilhas de até 8 clãs, em ordem fixa por `clanId`: o lugar não muda com o ranking (R47/R48). */
export function islandsOf<T extends { clanId: string }>(clans: readonly T[]): T[][] {
  const fixed = [...clans].sort((a, b) => (a.clanId < b.clanId ? -1 : 1));
  const out: T[][] = [];
  for (let i = 0; i < fixed.length; i += CLANS_PER_ISLAND) out.push(fixed.slice(i, i + CLANS_PER_ISLAND));
  return out;
}
