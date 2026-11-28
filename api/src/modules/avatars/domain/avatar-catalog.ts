import type { PlayerRankName } from '../../identity/domain/player-rank.vo';

export type AvatarSlot =
  'body' | 'hair' | 'face' | 'marking' | 'headwear' | 'cape' | 'outfit' | 'accessory' | 'frame';
export type CatalogItem = {
  id: string;
  slot: AvatarSlot;
  label: string;
  requiredRank: PlayerRankName;
};

/**
 * Catalogo estatico (ui-design secao 5, spec V1.1 secao 9.2). Fonte da verdade compartilhada:
 * `docs/contracts/avatar-catalog.json` (paridade garantida por `avatar-catalog-contract.spec.ts`);
 * espelha `web/features/avatar/catalog.ts`.
 */
export const AVATAR_CATALOG: readonly CatalogItem[] = [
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
  { id: 'face-01', slot: 'face', label: 'Sereno', requiredRank: 'NOVICE' },
  { id: 'face-02', slot: 'face', label: 'Determinado', requiredRank: 'NOVICE' },
  { id: 'face-03', slot: 'face', label: 'Sorridente', requiredRank: 'NOVICE' },
  { id: 'face-04', slot: 'face', label: 'Concentrado', requiredRank: 'NOVICE' },
  { id: 'face-05', slot: 'face', label: 'Olhar de campeão', requiredRank: 'CHAMPION' },
  { id: 'mark-freckles', slot: 'marking', label: 'Sardas', requiredRank: 'NOVICE' },
  { id: 'mark-scar', slot: 'marking', label: 'Cicatriz', requiredRank: 'EXPLORER' },
  { id: 'mark-war-paint', slot: 'marking', label: 'Pintura de guerra', requiredRank: 'STRATEGIST' },
  { id: 'mark-rune-glow', slot: 'marking', label: 'Runa brilhante', requiredRank: 'LEGEND' },
  { id: 'hw-hood', slot: 'headwear', label: 'Capuz', requiredRank: 'NOVICE' },
  { id: 'hw-bandana', slot: 'headwear', label: 'Bandana', requiredRank: 'NOVICE' },
  {
    id: 'hw-ranger-hat',
    slot: 'headwear',
    label: 'Chapéu de patrulheiro',
    requiredRank: 'EXPLORER',
  },
  { id: 'hw-circlet', slot: 'headwear', label: 'Diadema', requiredRank: 'STRATEGIST' },
  { id: 'hw-helm', slot: 'headwear', label: 'Elmo', requiredRank: 'CHAMPION' },
  { id: 'hw-legend-halo', slot: 'headwear', label: 'Halo lendário', requiredRank: 'LEGEND' },
  { id: 'cape-traveler', slot: 'cape', label: 'Capa de viagem', requiredRank: 'EXPLORER' },
  { id: 'cape-royal', slot: 'cape', label: 'Capa real', requiredRank: 'CHAMPION' },
  { id: 'cape-legend', slot: 'cape', label: 'Capa estelar', requiredRank: 'LEGEND' },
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
