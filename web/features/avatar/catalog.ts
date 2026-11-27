import { rankAtLeast, type PlayerRank } from '@/lib/rank';
import type { AvatarConfig } from '@/lib/api/types';

export type AvatarSlot = 'body' | 'hair' | 'outfit' | 'accessory' | 'frame';
export type CatalogEntry = { id: string; slot: AvatarSlot; label: string; requiredRank: PlayerRank };

/** Espelha `api/.../avatar-catalog.ts`; a API é a fonte da verdade do `unlocked`. */
export const CATALOG: readonly CatalogEntry[] = [
  { id: 'body-01', slot: 'body', label: 'Pele clara', requiredRank: 'NOVICE' },
  { id: 'body-02', slot: 'body', label: 'Pele média', requiredRank: 'NOVICE' },
  { id: 'body-03', slot: 'body', label: 'Pele morena', requiredRank: 'NOVICE' },
  { id: 'body-04', slot: 'body', label: 'Pele escura', requiredRank: 'NOVICE' },
  { id: 'hair-01', slot: 'hair', label: 'Curto', requiredRank: 'NOVICE' },
  { id: 'hair-02', slot: 'hair', label: 'Longo', requiredRank: 'NOVICE' },
  { id: 'hair-03', slot: 'hair', label: 'Trançado', requiredRank: 'NOVICE' },
  { id: 'hair-04', slot: 'hair', label: 'Espetado', requiredRank: 'NOVICE' },
  { id: 'hair-05', slot: 'hair', label: 'Coque', requiredRank: 'NOVICE' },
  { id: 'hair-06', slot: 'hair', label: 'Careca', requiredRank: 'NOVICE' },
  { id: 'outfit-novice', slot: 'outfit', label: 'Túnica simples', requiredRank: 'NOVICE' },
  { id: 'outfit-explorer', slot: 'outfit', label: 'Túnica de viagem', requiredRank: 'EXPLORER' },
  { id: 'outfit-strategist', slot: 'outfit', label: 'Manto do estrategista', requiredRank: 'STRATEGIST' },
  { id: 'outfit-champion', slot: 'outfit', label: 'Armadura de campeão', requiredRank: 'CHAMPION' },
  { id: 'outfit-legend', slot: 'outfit', label: 'Armadura lendária', requiredRank: 'LEGEND' },
  { id: 'acc-bracelet', slot: 'accessory', label: 'Bracelete de ferro', requiredRank: 'NOVICE' },
  { id: 'acc-travel-pouch', slot: 'accessory', label: 'Bolsa de viagem', requiredRank: 'EXPLORER' },
  { id: 'acc-compass', slot: 'accessory', label: 'Bússola', requiredRank: 'EXPLORER' },
  { id: 'acc-scroll', slot: 'accessory', label: 'Pergaminho', requiredRank: 'STRATEGIST' },
  { id: 'acc-tactical-badge', slot: 'accessory', label: 'Insígnia tática', requiredRank: 'STRATEGIST' },
  { id: 'acc-gold-pauldron', slot: 'accessory', label: 'Ombreira dourada', requiredRank: 'CHAMPION' },
  { id: 'acc-cape-clasp', slot: 'accessory', label: 'Fecho de capa', requiredRank: 'CHAMPION' },
  { id: 'acc-legend-wings-sigil', slot: 'accessory', label: 'Sigilo alado', requiredRank: 'LEGEND' },
  { id: 'frame-iron', slot: 'frame', label: 'Moldura de ferro', requiredRank: 'NOVICE' },
  { id: 'frame-bronze', slot: 'frame', label: 'Moldura de bronze', requiredRank: 'EXPLORER' },
  { id: 'frame-silver', slot: 'frame', label: 'Moldura de prata', requiredRank: 'STRATEGIST' },
  { id: 'frame-gold', slot: 'frame', label: 'Moldura de ouro', requiredRank: 'CHAMPION' },
  { id: 'frame-legend', slot: 'frame', label: 'Moldura lendária', requiredRank: 'LEGEND' },
];

export const FRAME_BY_RANK: Record<PlayerRank, string> = {
  NOVICE: 'frame-iron',
  EXPLORER: 'frame-bronze',
  STRATEGIST: 'frame-silver',
  CHAMPION: 'frame-gold',
  LEGEND: 'frame-legend',
};

export const DEFAULT_AVATAR: AvatarConfig = {
  body: 'body-01',
  hair: 'hair-01',
  hairColor: '#4A2C17',
  outfit: 'outfit-novice',
  accessories: [],
  frame: 'frame-iron',
};

export const NEUTRAL_CLAN_COLOR = '#64748B';

const byId = new Map(CATALOG.map((e) => [e.id, e]));
export const findEntry = (id: string) => byId.get(id);
export const itemsBySlot = (slot: AvatarSlot) => CATALOG.filter((e) => e.slot === slot);

export function isUnlockedFor(entryId: string, rank: PlayerRank): boolean {
  const e = byId.get(entryId);
  return !!e && rankAtLeast(rank, e.requiredRank);
}

function pick(id: string, slot: AvatarSlot, rank: PlayerRank, fallback: string): string {
  const e = byId.get(id);
  return e && e.slot === slot && rankAtLeast(rank, e.requiredRank) ? id : fallback;
}

/** Item desconhecido ou acima da patente cai no fallback, sem lançar (ui-design §5.1). */
export function sanitizeConfig(config: Partial<AvatarConfig> | null | undefined, rank: PlayerRank): AvatarConfig {
  const c = config ?? {};
  const seen = new Set<string>();
  const accessories = (c.accessories ?? [])
    .filter((id) => {
      const e = byId.get(id);
      if (!e || e.slot !== 'accessory' || !rankAtLeast(rank, e.requiredRank) || seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .slice(0, 3);
  return {
    body: pick(c.body ?? '', 'body', rank, 'body-01'),
    hair: pick(c.hair ?? '', 'hair', rank, 'hair-01'),
    hairColor: /^#[0-9A-Fa-f]{6}$/.test(c.hairColor ?? '') ? (c.hairColor as string) : DEFAULT_AVATAR.hairColor,
    outfit: pick(c.outfit ?? '', 'outfit', rank, 'outfit-novice'),
    accessories,
    frame: pick(c.frame ?? '', 'frame', rank, FRAME_BY_RANK[rank]),
  };
}

export function parseAvatarJson(json: string | null | undefined): Partial<AvatarConfig> {
  if (!json) return {};
  try {
    const v = JSON.parse(json);
    return v && typeof v === 'object' ? (v as Partial<AvatarConfig>) : {};
  } catch {
    return {};
  }
}

/** Normaliza o slot vindo da API (`accessory`/`accessories`, caixa alta etc.). */
export function normalizeSlot(slot: string): AvatarSlot | null {
  const s = slot.toLowerCase();
  if (s === 'accessories') return 'accessory';
  return (['body', 'hair', 'outfit', 'accessory', 'frame'] as const).find((x) => x === s) ?? null;
}
