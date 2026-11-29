import { rankAtLeast, type PlayerRank } from '@/lib/rank';
import type { AvatarConfig } from '@/lib/api/types';

export type AvatarSlot = 'body' | 'hair' | 'face' | 'marking' | 'headwear' | 'cape' | 'outfit' | 'accessory' | 'frame' | 'hairColor' | 'eyeColor' | 'clothColor';
export const OPTIONAL_SLOTS = ['marking', 'headwear', 'cape'] as const;
export type CatalogEntry = { id: string; slot: AvatarSlot; label: string; requiredRank: PlayerRank };

/** Espelha `api/.../avatar-catalog.ts`; a API é a fonte da verdade do `unlocked`. */
export const CATALOG: readonly CatalogEntry[] = [
  { id: 'body-01', slot: 'body', label: 'Pele clara', requiredRank: 'NOVICE' },
  { id: 'body-02', slot: 'body', label: 'Pele média', requiredRank: 'NOVICE' },
  { id: 'body-03', slot: 'body', label: 'Pele morena', requiredRank: 'NOVICE' },
  { id: 'body-04', slot: 'body', label: 'Pele escura', requiredRank: 'NOVICE' },
  { id: 'body-05', slot: 'body', label: 'Pele oliva', requiredRank: 'NOVICE' },
  { id: 'body-06', slot: 'body', label: 'Pele retinta', requiredRank: 'NOVICE' },
  { id: 'hair-01', slot: 'hair', label: 'Curto', requiredRank: 'NOVICE' },
  { id: 'hair-02', slot: 'hair', label: 'Longo', requiredRank: 'NOVICE' },
  { id: 'hair-03', slot: 'hair', label: 'Trançado', requiredRank: 'NOVICE' },
  { id: 'hair-04', slot: 'hair', label: 'Espetado', requiredRank: 'NOVICE' },
  { id: 'hair-05', slot: 'hair', label: 'Coque', requiredRank: 'NOVICE' },
  { id: 'hair-06', slot: 'hair', label: 'Careca', requiredRank: 'NOVICE' },
  { id: 'hair-07', slot: 'hair', label: 'Rabo de cavalo', requiredRank: 'NOVICE' },
  { id: 'hair-08', slot: 'hair', label: 'Moicano', requiredRank: 'NOVICE' },
  { id: 'hair-09', slot: 'hair', label: 'Black power', requiredRank: 'NOVICE' },
  { id: 'hair-10', slot: 'hair', label: 'Dreads', requiredRank: 'NOVICE' },
  { id: 'hair-11', slot: 'hair', label: 'Undercut com mecha', requiredRank: 'EXPLORER' },
  { id: 'hair-12', slot: 'hair', label: 'Desgrenhado', requiredRank: 'NOVICE' },
  { id: 'hair-13', slot: 'hair', label: 'Franja longa', requiredRank: 'NOVICE' },
  { id: 'hair-14', slot: 'hair', label: 'Meio preso', requiredRank: 'NOVICE' },
  { id: 'hair-15', slot: 'hair', label: 'Tranças laterais', requiredRank: 'NOVICE' },
  { id: 'hair-16', slot: 'hair', label: 'Coque de batalha', requiredRank: 'EXPLORER' },
  { id: 'hair-17', slot: 'hair', label: 'Raspado com tranças', requiredRank: 'EXPLORER' },
  { id: 'hair-18', slot: 'hair', label: 'Juba selvagem', requiredRank: 'STRATEGIST' },
  { id: 'hair-19', slot: 'hair', label: 'Rabo alto de duelista', requiredRank: 'CHAMPION' },
  { id: 'face-01', slot: 'face', label: 'Sereno', requiredRank: 'NOVICE' },
  { id: 'face-02', slot: 'face', label: 'Determinado', requiredRank: 'NOVICE' },
  { id: 'face-03', slot: 'face', label: 'Sorridente', requiredRank: 'NOVICE' },
  { id: 'face-04', slot: 'face', label: 'Concentrado', requiredRank: 'NOVICE' },
  { id: 'face-05', slot: 'face', label: 'Olhar de campeão', requiredRank: 'CHAMPION' },
  { id: 'mark-freckles', slot: 'marking', label: 'Sardas', requiredRank: 'NOVICE' },
  { id: 'mark-scar', slot: 'marking', label: 'Cicatriz', requiredRank: 'EXPLORER' },
  { id: 'mark-war-paint', slot: 'marking', label: 'Pintura de guerra', requiredRank: 'STRATEGIST' },
  { id: 'mark-rune-glow', slot: 'marking', label: 'Runa brilhante', requiredRank: 'LEGEND' },
  { id: 'mark-ash-paint', slot: 'marking', label: 'Pintura de cinzas', requiredRank: 'NOVICE' },
  { id: 'mark-cheek-rune', slot: 'marking', label: 'Runa na bochecha', requiredRank: 'NOVICE' },
  { id: 'mark-brow-scar', slot: 'marking', label: 'Cicatriz na sobrancelha', requiredRank: 'EXPLORER' },
  { id: 'mark-rune-tattoo', slot: 'marking', label: 'Tatuagem rúnica', requiredRank: 'STRATEGIST' },
  { id: 'mark-ember-lines', slot: 'marking', label: 'Linhas de brasa', requiredRank: 'CHAMPION' },
  { id: 'mark-star-sigil', slot: 'marking', label: 'Sigilo estelar', requiredRank: 'LEGEND' },
  { id: 'hw-hood', slot: 'headwear', label: 'Capuz', requiredRank: 'NOVICE' },
  { id: 'hw-bandana', slot: 'headwear', label: 'Bandana', requiredRank: 'NOVICE' },
  { id: 'hw-ranger-hat', slot: 'headwear', label: 'Chapéu de patrulheiro', requiredRank: 'EXPLORER' },
  { id: 'hw-circlet', slot: 'headwear', label: 'Diadema', requiredRank: 'STRATEGIST' },
  { id: 'hw-helm', slot: 'headwear', label: 'Elmo', requiredRank: 'CHAMPION' },
  { id: 'hw-legend-halo', slot: 'headwear', label: 'Halo lendário', requiredRank: 'LEGEND' },
  { id: 'hw-leather-cap', slot: 'headwear', label: 'Gorro de couro', requiredRank: 'NOVICE' },
  { id: 'hw-wanderer-hood', slot: 'headwear', label: 'Capuz de andarilho', requiredRank: 'NOVICE' },
  { id: 'hw-leather-band', slot: 'headwear', label: 'Faixa de couro', requiredRank: 'NOVICE' },
  { id: 'hw-iron-cap', slot: 'headwear', label: 'Capacete de ferro', requiredRank: 'EXPLORER' },
  { id: 'hw-rune-hood', slot: 'headwear', label: 'Capuz rúnico', requiredRank: 'STRATEGIST' },
  { id: 'hw-nasal-helm', slot: 'headwear', label: 'Elmo de nasal', requiredRank: 'STRATEGIST' },
  { id: 'hw-ember-circlet', slot: 'headwear', label: 'Diadema de brasas', requiredRank: 'CHAMPION' },
  { id: 'hw-winged-helm', slot: 'headwear', label: 'Elmo alado', requiredRank: 'LEGEND' },
  { id: 'cape-traveler', slot: 'cape', label: 'Capa de viagem', requiredRank: 'EXPLORER' },
  { id: 'cape-royal', slot: 'cape', label: 'Capa real', requiredRank: 'CHAMPION' },
  { id: 'cape-legend', slot: 'cape', label: 'Capa estelar', requiredRank: 'LEGEND' },
  { id: 'cape-short', slot: 'cape', label: 'Capa curta', requiredRank: 'NOVICE' },
  { id: 'cape-wanderer', slot: 'cape', label: 'Capa de andarilho', requiredRank: 'NOVICE' },
  { id: 'cape-fur-collar', slot: 'cape', label: 'Capa com gola de pele', requiredRank: 'EXPLORER' },
  { id: 'cape-rune', slot: 'cape', label: 'Capa rúnica', requiredRank: 'STRATEGIST' },
  { id: 'cape-ember', slot: 'cape', label: 'Capa de brasas', requiredRank: 'CHAMPION' },
  { id: 'outfit-novice', slot: 'outfit', label: 'Túnica simples', requiredRank: 'NOVICE' },
  { id: 'outfit-explorer', slot: 'outfit', label: 'Túnica de viagem', requiredRank: 'EXPLORER' },
  { id: 'outfit-strategist', slot: 'outfit', label: 'Manto do estrategista', requiredRank: 'STRATEGIST' },
  { id: 'outfit-champion', slot: 'outfit', label: 'Armadura de campeão', requiredRank: 'CHAMPION' },
  { id: 'outfit-legend', slot: 'outfit', label: 'Armadura lendária', requiredRank: 'LEGEND' },
  { id: 'outfit-leather', slot: 'outfit', label: 'Gibão de couro', requiredRank: 'NOVICE' },
  { id: 'outfit-padded', slot: 'outfit', label: 'Túnica acolchoada', requiredRank: 'NOVICE' },
  { id: 'outfit-chainmail', slot: 'outfit', label: 'Cota de malha', requiredRank: 'EXPLORER' },
  { id: 'outfit-rune-robe', slot: 'outfit', label: 'Manto rúnico', requiredRank: 'STRATEGIST' },
  { id: 'outfit-dark-iron', slot: 'outfit', label: 'Armadura de ferro negro', requiredRank: 'CHAMPION' },
  { id: 'outfit-ember-plate', slot: 'outfit', label: 'Armadura de brasas', requiredRank: 'LEGEND' },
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
  { id: 'hc-silver', slot: 'hairColor', label: 'Prata lunar', requiredRank: 'STRATEGIST' },
  { id: 'hc-gold', slot: 'hairColor', label: 'Ouro', requiredRank: 'CHAMPION' },
  { id: 'hc-arcane', slot: 'hairColor', label: 'Arcano', requiredRank: 'LEGEND' },
  { id: 'ec-amber', slot: 'eyeColor', label: 'Âmbar', requiredRank: 'EXPLORER' },
  { id: 'ec-ruby', slot: 'eyeColor', label: 'Rubi', requiredRank: 'CHAMPION' },
  { id: 'ec-arcane', slot: 'eyeColor', label: 'Brilho arcano', requiredRank: 'LEGEND' },
  { id: 'cc-silver', slot: 'clothColor', label: 'Prata', requiredRank: 'STRATEGIST' },
  { id: 'cc-gold', slot: 'clothColor', label: 'Ouro', requiredRank: 'CHAMPION' },
  { id: 'cc-arcane', slot: 'clothColor', label: 'Lendário', requiredRank: 'LEGEND' },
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
  face: 'face-01',
  marking: null,
  headwear: null,
  cape: null,
  eyeColor: '#5B3A1A',
  clothColor: 'clan',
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

function pickOptional(id: string | null | undefined, slot: AvatarSlot, rank: PlayerRank): string | null {
  if (!id) return null;
  const e = byId.get(id);
  return e && e.slot === slot && rankAtLeast(rank, e.requiredRank) ? id : null;
}

export type ColorTarget = 'hairColor' | 'eyeColor' | 'clothColor';

/** Normalizada: os 12 campos presentes (V1.3 R28'). */
export type SanitizedAvatar = AvatarConfig & { eyeColor: string; clothColor: string };

const HEX = /^#[0-9A-Fa-f]{6}$/;

/**
 * Cor de avatar (R29): `#RRGGBB`; `'clan'` só no tecido; id raro do slot da cor e liberado pela patente.
 * Qualquer outro valor cai no `fallback`, sem lançar.
 */
export function pickColor(value: unknown, target: ColorTarget, rank: PlayerRank, fallback: string): string {
  if (typeof value !== 'string' || value === '') return fallback;
  if (value.startsWith('#')) return HEX.test(value) ? value.toUpperCase() : fallback;
  if (value === 'clan') return target === 'clothColor' ? value : fallback;
  const e = byId.get(value);
  return e && e.slot === target && rankAtLeast(rank, e.requiredRank) ? value : fallback;
}

/** Item desconhecido ou acima da patente cai no fallback, sem lançar (ui-design §5.1). */
export function sanitizeConfig(config: Partial<AvatarConfig> | null | undefined, rank: PlayerRank): SanitizedAvatar {
  const c = config ?? {};
  const seen = new Set<string>();
  const accessories = (Array.isArray(c.accessories) ? c.accessories : [])
    .filter((id) => {
      if (typeof id !== 'string') return false;
      const e = byId.get(id);
      if (!e || e.slot !== 'accessory' || !rankAtLeast(rank, e.requiredRank) || seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .slice(0, 3);
  return {
    body: pick(c.body ?? '', 'body', rank, 'body-01'),
    hair: pick(c.hair ?? '', 'hair', rank, 'hair-01'),
    hairColor: pickColor(c.hairColor, 'hairColor', rank, DEFAULT_AVATAR.hairColor),
    outfit: pick(c.outfit ?? '', 'outfit', rank, 'outfit-novice'),
    accessories,
    frame: pick(c.frame ?? '', 'frame', rank, FRAME_BY_RANK[rank]),
    face: pick(c.face ?? '', 'face', rank, 'face-01'),
    marking: pickOptional(c.marking, 'marking', rank),
    headwear: pickOptional(c.headwear, 'headwear', rank),
    cape: pickOptional(c.cape, 'cape', rank),
    eyeColor: pickColor(c.eyeColor, 'eyeColor', rank, DEFAULT_AVATAR.eyeColor!),
    clothColor: pickColor(c.clothColor, 'clothColor', rank, DEFAULT_AVATAR.clothColor!),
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
  return (['body', 'hair', 'face', 'marking', 'headwear', 'cape', 'outfit', 'accessory', 'frame', 'hairColor', 'eyeColor', 'clothColor'] as const).find((x) => x.toLowerCase() === s) ?? null;
}
