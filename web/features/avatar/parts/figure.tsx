import type { AvatarConfig } from '@/lib/api/types';
import { Accessory } from './accessory';
import { Body } from './body';
import { Cape, CapeFront } from './cape';
import { Face } from './face';
import { Hair, HairBack } from './hair';
import { Headwear } from './headwear';
import { Marking } from './marking';
import { Outfit } from './outfit';
import { COVERS_FOREHEAD, HAIR_MASKS, skinOf, type Tones } from './paint';

type FigureProps = {
  config: AvatarConfig & { eyeColor: string; clothColor: string };
  tones: Tones;
  p: string;
  low: boolean;
  idle: boolean;
  seed: number;
};

/**
 * Figura (espaço 200x200). Ordem de camadas (V1.1 §9.2): hairBack > capeBack > corpo > olhos > marca > roupa > capeFront > cabelo > chapéu,
 * acessórios por último. Em `low`: sem marca, capa, sombreamento/nariz/blush e idle (D2).
 */
export function Figure({ config: c, tones, p, low, idle, seed }: FigureProps) {
  const skin = skinOf(c.body);
  const masked = !!c.headwear && HAIR_MASKS.has(c.headwear);
  const sigilHidden = c.marking === 'mark-star-sigil' && !!c.headwear && COVERS_FOREHEAD.has(c.headwear);
  const runeHidden = c.marking === 'mark-rune-glow' && c.headwear === 'hw-helm';
  const showMark = !low && !!c.marking && !sigilHidden && !runeHidden;
  const underEyes = c.marking === 'mark-ash-paint';
  const mark = showMark ? <Marking id={c.marking!} clan={tones.clan} skin={skin} p={p} /> : null;
  return (
    <>
      <HairBack id={c.hair} color={tones.hair} clan={tones.clan} sweep={tones.hairId === 'hc-arcane' && !low} />
      {!low && c.cape ? <Cape id={c.cape} cloth={tones.cloth} p={p} /> : null}
      <g className={idle ? 'motion-safe:animate-breathe' : undefined} style={idle ? { transformOrigin: '100px 200px' } : undefined} data-idle={idle ? 'true' : undefined}>
        <Body id={c.body} p={p} low={low} />
        {underEyes ? mark : null}
        <Face id={c.face ?? 'face-01'} p={p} low={low} seed={seed} animate={idle} skin={skin} eye={tones.eye} eyeId={tones.eyeId} />
        {underEyes ? null : mark}
        <Outfit id={c.outfit} cloth={tones.cloth} p={p} low={low} />
        {!low && c.cape ? <CapeFront id={c.cape} cloth={tones.cloth} p={p} /> : null}
        <Hair id={c.hair} color={tones.hair} hairId={tones.hairId} p={p} masked={masked} low={low} />
        {c.headwear ? <Headwear id={c.headwear} cloth={tones.cloth} p={p} /> : null}
      </g>
      {low ? null : c.accessories.map((a, i) => <Accessory key={a} id={a} index={i} />)}
    </>
  );
}
