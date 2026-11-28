import type { AvatarConfig } from '@/lib/api/types';
import { RANK_INFO, type PlayerRank } from '@/lib/rank';
import { NEUTRAL_CLAN_COLOR, findEntry, sanitizeConfig } from './catalog';
import { Accessory, Aura, Body, Cape, Crown, Face, Frame, Hair, HairBack, Headwear, Marking, Outfit, skinOf } from './parts/layers';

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
};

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
 * Avatar em SVG inline. Camadas de trás para frente: aura, cabelo-atrás, capa, [corpo, rosto, marca, roupa, cabelo, chapéu],
 * acessórios, coroa, moldura. Em `size < 48` (`detail=low`) marca, capa e animações não são renderizadas.
 */
export function RpgAvatar({ config, rank, clanColor, isLeader = false, size = 128, title, idPrefix, className, animated }: RpgAvatarProps) {
  const c = sanitizeConfig(config, rank);
  const clan = clanColor && /^#[0-9A-Fa-f]{6}$/.test(clanColor) ? clanColor : NEUTRAL_CLAN_COLOR;
  const p = idPrefix ?? hashPrefix(c, rank, clan);
  const low = size < 48;
  const idle = !low && (animated ?? size >= 96);
  const extras = describe(c);
  const label = title ?? `Avatar de ${RANK_INFO[rank].label}${isLeader ? ', líder da semana' : ''}${extras ? `, ${extras}` : ''}`;
  const masked = c.headwear === 'hw-hood' || c.headwear === 'hw-helm';
  const lift = c.headwear === 'hw-legend-halo' ? 14 : c.headwear ? 8 : 0;
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={label} className={className} data-rank={rank} data-detail={low ? 'low' : 'full'}>
      <title>{label}</title>
      <Aura p={p} rank={rank} clan={clan} />
      <HairBack id={c.hair} color={c.hairColor} clan={clan} />
      {!low && c.cape ? <Cape id={c.cape} clan={clan} p={p} /> : null}
      <g className={idle ? 'motion-safe:animate-breathe' : undefined} style={idle ? { transformOrigin: '100px 200px' } : undefined} data-idle={idle ? 'true' : undefined}>
        <Body id={c.body} />
        <Face id={c.face ?? 'face-01'} low={low} seed={seedOf(p)} animate={idle} />
        {!low && c.marking && !(c.headwear === 'hw-helm' && c.marking === 'mark-rune-glow') ? <Marking id={c.marking} clan={clan} skin={skinOf(c.body)} p={p} /> : null}
        <Outfit id={c.outfit} clan={clan} />
        <Hair id={c.hair} color={c.hairColor} p={p} masked={masked} />
        {c.headwear ? <Headwear id={c.headwear} clan={clan} p={p} /> : null}
      </g>
      {low ? null : c.accessories.map((a, i) => <Accessory key={a} id={a} index={i} />)}
      {isLeader ? <Crown clan={clan} lift={lift} /> : null}
      <Frame id={c.frame} rank={rank} p={p} />
    </svg>
  );
}
