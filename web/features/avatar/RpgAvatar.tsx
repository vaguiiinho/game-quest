import type { AvatarConfig } from '@/lib/api/types';
import { RANK_INFO, type PlayerRank } from '@/lib/rank';
import { NEUTRAL_CLAN_COLOR, sanitizeConfig } from './catalog';
import { Accessory, Aura, Body, Crown, Frame, Hair, HairBack, Outfit } from './parts/layers';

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
};

function hashPrefix(c: AvatarConfig, rank: string, clan: string): string {
  let h = 5381;
  for (const ch of JSON.stringify([c, rank, clan])) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0;
  return `av${h.toString(36)}`;
}

/** Avatar em SVG inline, camadas de trás para frente: aura, cabelo-atrás, corpo, roupa, cabelo, acessórios, coroa, moldura. */
export function RpgAvatar({ config, rank, clanColor, isLeader = false, size = 128, title, idPrefix, className }: RpgAvatarProps) {
  const c = sanitizeConfig(config, rank);
  const clan = clanColor && /^#[0-9A-Fa-f]{6}$/.test(clanColor) ? clanColor : NEUTRAL_CLAN_COLOR;
  const p = idPrefix ?? hashPrefix(c, rank, clan);
  const low = size < 48;
  const label =
    title ?? `Avatar de ${RANK_INFO[rank].label}${isLeader ? ', líder da semana' : ''}`;
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={label} className={className} data-rank={rank}>
      <title>{label}</title>
      <Aura p={p} rank={rank} clan={clan} />
      <HairBack id={c.hair} color={c.hairColor} />
      <Body id={c.body} />
      <Outfit id={c.outfit} clan={clan} />
      <Hair id={c.hair} color={c.hairColor} />
      {low ? null : c.accessories.map((a, i) => <Accessory key={a} id={a} index={i} />)}
      {isLeader ? <Crown clan={clan} /> : null}
      <Frame id={c.frame} rank={rank} p={p} />
    </svg>
  );
}
