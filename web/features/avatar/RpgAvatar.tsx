import type { AvatarConfig } from '@/lib/api/types';
import { RANK_INFO, type PlayerRank } from '@/lib/rank';
import { NEUTRAL_CLAN_COLOR, findEntry, sanitizeConfig } from './catalog';
import { CardBg, CardCrown, CardFrame, RankSeal } from './parts/card';
import { Defs } from './parts/defs';
import { Figure } from './parts/figure';
import { Aura, Crown, Frame } from './parts/frame';
import { paintOf, type Tones } from './parts/paint';

export type AvatarVariant = 'card' | 'square';

export type RpgAvatarProps = {
  config: Partial<AvatarConfig> | null | undefined;
  rank: PlayerRank;
  clanColor?: string;
  isLeader?: boolean;
  size?: number;
  title?: string;
  /** Prefixo único de ids de <defs> (evita colisão com vários avatares na página). */
  idPrefix?: string;
  className?: string;
  /** Idle (respirar/piscar). Padrão: `size >= 96`. Sempre `motion-safe` (reduced motion = estático). */
  animated?: boolean;
  /** `card` (4:5, moldura, selo e coroa) ou `square`. Padrão: `card` se `size >= 96`. */
  variant?: AvatarVariant;
  /** Patente usada só para liberar itens (prévia de bloqueados no editor). Selo, aura e moldura seguem `rank`. */
  unlockRank?: PlayerRank;
};

/** Limite padrão da carta (D1). */
export const CARD_MIN_SIZE = 96;

function hashPrefix(c: AvatarConfig, rank: string, clan: string): string {
  let h = 5381;
  for (const ch of JSON.stringify([c, rank, clan])) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0;
  return `av${h.toString(36)}`;
}

function seedOf(p: string): number {
  let h = 0;
  for (const ch of p) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

function describe(c: AvatarConfig): string {
  const parts = [c.headwear, c.cape].filter((id): id is string => !!id).map((id) => (findEntry(id)?.label ?? '').toLowerCase());
  return parts.length ? `com ${parts.join(' e ')}` : '';
}

/**
 * Avatar em SVG inline. `card`: fundo, aura e figura recortados pelo interior da carta, moldura do item `frame`, selo da patente e coroa (líder).
 * `square`: composição com aura, figura, coroa sobre a cabeça e moldura. Em `size < 48` (`detail=low`) marca, capa e animações não são renderizadas.
 */
export function RpgAvatar({ config, rank, clanColor, isLeader = false, size = 128, title, idPrefix, className, animated, variant, unlockRank }: RpgAvatarProps) {
  const c = sanitizeConfig(config, unlockRank ?? rank);
  const clan = clanColor && /^#[0-9A-Fa-f]{6}$/.test(clanColor) ? clanColor : NEUTRAL_CLAN_COLOR;
  const p = idPrefix ?? hashPrefix(c, rank, clan);
  const low = size < 48;
  const card = (variant ?? (size >= CARD_MIN_SIZE ? 'card' : 'square')) === 'card';
  const idle = !low && (animated ?? size >= 96);
  const extras = describe(c);
  const label = title ?? `Avatar de ${RANK_INFO[rank].label}${isLeader ? ', líder da semana' : ''}${extras ? `, ${extras}` : ''}`;
  const tones: Tones = {
    hair: paintOf(c.hairColor, p, clan),
    eye: paintOf(c.eyeColor, p, clan),
    cloth: paintOf(c.clothColor, p, clan),
    clan,
    hairId: c.hairColor,
    eyeId: c.eyeColor,
    clothId: c.clothColor,
  };
  const figure = <Figure config={c} tones={tones} p={p} low={low} idle={idle} seed={seedOf(p)} />;
  const lift = c.headwear === 'hw-legend-halo' ? 14 : c.headwear ? 8 : 0;
  const common = { role: 'img', 'aria-label': label, className, 'data-rank': rank, 'data-detail': low ? 'low' : 'full', 'data-variant': card ? 'card' : 'square' } as const;
  if (card) {
    return (
      <svg viewBox="0 0 200 250" width={size} height={size * 1.25} {...common}>
        <title>{label}</title>
        <Defs p={p} clan={clan} frame={c.frame} rank={rank} card low={low} />
        <CardBg p={p} />
        <g clipPath={`url(#${p}-card)`}>
          <Aura p={p} rank={rank} cy={138} r={104} />
          <g transform="translate(-20 16) scale(1.2)">{figure}</g>
        </g>
        <CardFrame frame={c.frame} rank={rank} p={p} />
        <RankSeal rank={rank} frame={c.frame} p={p} />
        {isLeader ? <CardCrown clan={clan} p={p} /> : null}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} {...common}>
      <title>{label}</title>
      <Defs p={p} clan={clan} frame={c.frame} rank={rank} card={false} low={low} />
      <Aura p={p} rank={rank} />
      {figure}
      {isLeader ? <Crown clan={clan} lift={lift} /> : null}
      <Frame id={c.frame} rank={rank} p={p} />
    </svg>
  );
}
