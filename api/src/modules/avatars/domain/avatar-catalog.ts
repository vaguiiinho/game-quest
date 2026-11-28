import type { PlayerRankName } from '../../identity/domain/player-rank.vo';

export type AvatarSlot = 'body' | 'hair' | 'outfit' | 'accessory' | 'frame';
export type CatalogItem = {
  id: string;
  slot: AvatarSlot;
  label: string;
  requiredRank: PlayerRankName;
};

/** Catalogo estatico (ui-design secao 5); espelha `web/features/avatar/catalog.ts`. */
export const AVATAR_CATALOG: readonly CatalogItem[] = [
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
  {
    id: 'outfit-strategist',
    slot: 'outfit',
    label: 'Manto do estrategista',
    requiredRank: 'STRATEGIST',
  },
  { id: 'outfit-champion', slot: 'outfit', label: 'Armadura de campeão', requiredRank: 'CHAMPION' },
  { id: 'outfit-legend', slot: 'outfit', label: 'Armadura lendária', requiredRank: 'LEGEND' },
  { id: 'acc-bracelet', slot: 'accessory', label: 'Bracelete de ferro', requiredRank: 'NOVICE' },
  { id: 'acc-travel-pouch', slot: 'accessory', label: 'Bolsa de viagem', requiredRank: 'EXPLORER' },
  { id: 'acc-compass', slot: 'accessory', label: 'Bússola', requiredRank: 'EXPLORER' },
  { id: 'acc-scroll', slot: 'accessory', label: 'Pergaminho', requiredRank: 'STRATEGIST' },
  {
    id: 'acc-tactical-badge',
    slot: 'accessory',
    label: 'Insígnia tática',
    requiredRank: 'STRATEGIST',
  },
  {
    id: 'acc-gold-pauldron',
    slot: 'accessory',
    label: 'Ombreira dourada',
    requiredRank: 'CHAMPION',
  },
  { id: 'acc-cape-clasp', slot: 'accessory', label: 'Fecho de capa', requiredRank: 'CHAMPION' },
  {
    id: 'acc-legend-wings-sigil',
    slot: 'accessory',
    label: 'Sigilo alado',
    requiredRank: 'LEGEND',
  },
  { id: 'frame-iron', slot: 'frame', label: 'Moldura de ferro', requiredRank: 'NOVICE' },
  { id: 'frame-bronze', slot: 'frame', label: 'Moldura de bronze', requiredRank: 'EXPLORER' },
  { id: 'frame-silver', slot: 'frame', label: 'Moldura de prata', requiredRank: 'STRATEGIST' },
  { id: 'frame-gold', slot: 'frame', label: 'Moldura de ouro', requiredRank: 'CHAMPION' },
  { id: 'frame-legend', slot: 'frame', label: 'Moldura lendária', requiredRank: 'LEGEND' },
];

export function findCatalogItem(id: string): CatalogItem | undefined {
  return AVATAR_CATALOG.find((item) => item.id === id);
}
