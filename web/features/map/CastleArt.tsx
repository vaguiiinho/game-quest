import type { ReactNode } from 'react';
import type { CastleLevelIndex } from '@/lib/castle';
import { darken, lighten } from '@/lib/color';
import {
  GOLD, PALE, STONE, WOOD, box, campfire, cone, crenels, cylinder, flag, gate, hipRoof, slit, stakes, tent, windows,
  type Palette, type XY,
} from './iso';

type Kit = { color: string; shades: Palette; wall: string; roof: string; aura: string };

function camp(k: Kit): ReactNode {
  return (
    <>
      {box(-24, -22, 0, 12, 12, 9, WOOD)}{tent(8, -28, 34, 36, k.shades)}{tent(-30, 12, 30, 30, k.shades)}
      {flag(-2, -2, 0, 62, k.color, 1.3)}{campfire(18, 20)}{tent(38, 6, 24, 24, k.shades)}{box(8, 44, 0, 9, 9, 7, WOOD)}
    </>
  );
}

function palisade(k: Kit): ReactNode {
  const s = 44;
  const row = Array.from({ length: 12 }, (_, i) => -s + i * 7.4);
  const along = (axis: 'x' | 'y', fixed: number, skipGate = false) =>
    stakes(row.filter((v) => !skipGate || Math.abs(v) > 11).map((v): XY => (axis === 'x' ? [v, fixed] : [fixed, v])), axis);
  return (
    <>
      {along('x', -s)}{along('y', -s)}
      {box(26, -24, 0, 17, 17, 50, WOOD)}{windows('r', 32, [[34.5, -24]], 6, 9)}{box(26, -24, 50, 24, 24, 5, WOOD)}{hipRoof(26, -24, 55, 25, 25, 20, k.shades)}{flag(26, -24, 74, 24, k.color)}
      {box(-8, -4, 0, 44, 30, 20, WOOD)}{windows('l', 7, [[-18, 11], [2, 11]])}{hipRoof(-8, -4, 20, 52, 38, 28, k.shades)}
      {along('y', s)}{along('x', s, true)}
      {box(-13, s, 0, 8, 8, 34, WOOD)}{box(13, s, 0, 8, 8, 34, WOOD)}{box(0, s, 30, 36, 7, 5, WOOD)}
    </>
  );
}

function fort(k: Kit): ReactNode {
  const s = 46;
  const len = 2 * s - 20;
  const wall = (x: number, y: number, w: number, d: number) => <>{box(x, y, 0, w, d, 25, STONE)}{crenels(x, y, 25, w - 4, d - 2, STONE, 11)}</>;
  const tower = (x: number, y: number) => <>{box(x, y, 0, 24, 24, 42, STONE)}{box(x, y, 42, 28, 28, 5, k.shades)}{crenels(x, y, 47, 24, 24, STONE)}</>;
  return (
    <>
      {tower(-s, -s)}{wall(0, -s, len, 9)}{wall(-s, 0, 9, len)}{tower(s, -s)}{tower(-s, s)}
      {box(0, 0, 0, 42, 42, 58, STONE)}{windows('l', 34, [[-9, 21], [9, 21]])}{windows('r', 34, [[21, 0]])}{box(0, 0, 58, 48, 48, 5, k.shades)}{crenels(0, 0, 63, 44, 44, STONE, 9)}{flag(0, 0, 64, 40, k.color, 1.4)}
      {wall(0, s, len, 9)}{gate(s + 4.5, 0, 22, 23)}{wall(s, 0, 9, len)}{tower(s, s)}
    </>
  );
}

function castle(k: Kit): ReactNode {
  const s = 50;
  const len = 2 * s - 22;
  const wall = (x: number, y: number, w: number, d: number) => <>{box(x, y, 0, w, d, 32, STONE)}{crenels(x, y, 32, w - 4, d - 2, STONE, 11)}</>;
  const tower = (x: number, y: number) => <>{cylinder(x, y, 0, 13, 58, k.wall)}{slit(x + 5, y + 5, 38)}{cone(x, y, 58, 17, 38, k.roof)}</>;
  return (
    <>
      {tower(-s, -s)}{wall(0, -s, len, 9)}{wall(-s, 0, 9, len)}{tower(s, -s)}{tower(-s, s)}
      {box(0, 0, 0, 52, 52, 60, STONE)}{windows('l', 40, [[-13, 26], [13, 26]])}{windows('r', 40, [[26, -11], [26, 11]])}{crenels(0, 0, 60, 50, 50, STONE, 9)}
      {cylinder(0, 0, 60, 19, 42, k.wall)}{slit(8, 8, 90)}{cone(0, 0, 102, 25, 54, k.roof)}{flag(0, 0, 154, 28, k.color, 1.2)}
      {wall(0, s, len, 9)}{gate(s + 4.5, 0, 26, 30)}{wall(s, 0, 9, len)}{tower(s, s)}
    </>
  );
}

function citadel(k: Kit): ReactNode {
  const s = 56;
  const len = 2 * s - 24;
  const wall = (x: number, y: number, w: number, d: number) => <>{box(x, y, 10, w, d, 34, PALE)}{box(x, y, 44, w, d + 1, 3, GOLD)}{crenels(x, y, 47, w - 4, d - 2, PALE, 11)}</>;
  const tower = (x: number, y: number, h: number, r = 14) => (
    <>{cylinder(x, y, 10, r, h, k.wall)}{slit(x + 5, y + 5, h - 12)}{slit(x + 5, y + 5, h - 34)}{cone(x, y, 10 + h, r + 4.5, 50, k.roof)}{flag(x, y, 58 + h, 15, GOLD[0], 0.75)}</>
  );
  return (
    <>
      <ellipse cy={-70} rx={120} ry={128} fill={k.aura} />
      {box(0, 0, 0, 142, 142, 10, STONE)}
      {tower(-s, -s, 82)}{wall(0, -s, len, 10)}{wall(-s, 0, 10, len)}{tower(s, -s, 72)}{tower(-s, s, 72)}
      {box(0, 0, 10, 66, 66, 56, PALE)}{windows('l', 38, [[-18, 33], [0, 33], [18, 33]], 5, 11)}{windows('r', 38, [[33, -16], [33, 16]], 5, 11)}{box(0, 0, 66, 70, 70, 4, GOLD)}{crenels(0, 0, 70, 64, 64, PALE, 9)}
      {tower(-22, -22, 104, 9)}{tower(23, -23, 92, 9)}{tower(-23, 23, 92, 9)}
      {cylinder(0, 0, 70, 19, 74, k.wall)}{slit(8, 8, 128)}{slit(8, 8, 104)}{cone(0, 0, 144, 25, 70, k.roof)}
      <path className="animate-pulse-soft motion-reduce:animate-none" d="M0-238l9 14-9 17-9-17z" fill="#fff3c4" stroke={k.color} strokeWidth={2} />
      {wall(0, s, len, 10)}{gate(s + 5, 10, 28, 33)}{wall(s, 0, 10, len)}{tower(s, s, 62)}
    </>
  );
}

const DRAW = [camp, palisade, fort, castle, citadel] as const;

/** Castelo na cor do clã, com a base em (0,0). `uid` isola os gradientes de cada instância. */
export function CastleArt({ level, colorHex, uid }: { level: CastleLevelIndex; colorHex: string; uid: string }) {
  const shades: Palette = [lighten(colorHex, 0.28), colorHex, darken(colorHex, 0.38)];
  const url = (part: string) => `url(#${uid}-${part})`;
  return (
    <g data-castle-level={level}>
      <defs>
        <linearGradient id={`${uid}-wall`}><stop offset="0" stopColor="#eef1f7" /><stop offset=".45" stopColor="#b4bccd" /><stop offset="1" stopColor="#626c86" /></linearGradient>
        <linearGradient id={`${uid}-roof`}><stop offset="0" stopColor={shades[0]} /><stop offset=".5" stopColor={colorHex} /><stop offset="1" stopColor={darken(colorHex, 0.5)} /></linearGradient>
        <radialGradient id={`${uid}-aura`}><stop offset="0" stopColor={shades[0]} stopOpacity={0.5} /><stop offset="1" stopColor={colorHex} stopOpacity={0} /></radialGradient>
      </defs>
      {DRAW[level]({ color: colorHex, shades, wall: url('wall'), roof: url('roof'), aura: url('aura') })}
    </g>
  );
}
