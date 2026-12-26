import type { ReactNode } from 'react';

/** Primitivas isométricas: x desce para a direita, y desce para a esquerda, z sobe. */
export type Palette = readonly [top: string, left: string, right: string];
export type XY = readonly [x: number, y: number];

export const STONE: Palette = ['#e3e7f0', '#a9b2c7', '#6c7690'];
export const PALE: Palette = ['#f5f1e4', '#c9c3b2', '#857f78'];
export const WOOD: Palette = ['#c99a63', '#99683b', '#6a4526'];
export const GOLD: Palette = ['#fde68a', '#e0ae2b', '#9a6d12'];

const n1 = (v: number) => Math.round(v * 10) / 10;
export const project = (x: number, y: number, z: number): XY => [n1((x - y) * 0.866), n1((x + y) * 0.5 - z)];
const face = (...pts: [number, number, number][]) => `M${pts.map((p) => project(...p).join(' ')).join('L')}Z`;

type Faces = { top: string; left: string; right: string };
function boxFaces(x: number, y: number, z: number, w: number, d: number, h: number): Faces {
  const [a, b, c, e, t] = [x - w / 2, x + w / 2, y - d / 2, y + d / 2, z + h];
  return {
    left: face([a, e, z], [b, e, z], [b, e, t], [a, e, t]),
    right: face([b, c, z], [b, e, z], [b, e, t], [b, c, t]),
    top: face([a, c, t], [b, c, t], [b, e, t], [a, e, t]),
  };
}

export function box(x: number, y: number, z: number, w: number, d: number, h: number, p: Palette): ReactNode {
  const f = boxFaces(x, y, z, w, d, h);
  return <><path d={f.left} fill={p[1]} /><path d={f.right} fill={p[2]} /><path d={f.top} fill={p[0]} /></>;
}

/** Fileira de caixas iguais em três paths. `hidden` é a face que a caixa seguinte da fileira cobre. */
function boxRow(at: XY[], z: number, w: number, h: number, p: Palette, hidden: 'left' | 'right' = 'right'): ReactNode {
  const all = at.map(([x, y]) => boxFaces(x, y, z, w, w, h));
  const join = (k: keyof Faces) => all.map((f) => f[k]).join('');
  const shown = hidden === 'right' ? 'left' : 'right';
  const color = { left: p[1], right: p[2] };
  return <><path d={join(hidden)} fill={color[hidden]} /><path d={join(shown)} fill={color[shown]} /><path d={join('top')} fill={p[0]} /></>;
}

/** Ameias nas quatro bordas do topo. */
export function crenels(x: number, y: number, z: number, w: number, d: number, p: Palette, step = 8): ReactNode {
  const at: XY[] = [];
  const n = Math.max(2, Math.round(w / step));
  const m = Math.max(2, Math.round(d / step));
  for (let i = 0; i <= n; i++) for (const s of [-1, 1]) at.push([x - w / 2 + (w * i) / n, y + (s * d) / 2]);
  for (let i = 1; i < m; i++) for (const s of [-1, 1]) at.push([x + (s * w) / 2, y - d / 2 + (d * i) / m]);
  return boxRow(at, z, 4, 5, p);
}

/** Estacas pontudas em fileira ao longo de um eixo. */
export function stakes(at: XY[], axis: 'x' | 'y'): ReactNode {
  const tips = (k: 'left' | 'right') =>
    at.map(([x, y]) => (k === 'left'
      ? face([x - 3, y + 3, 23], [x + 3, y + 3, 23], [x, y, 30])
      : face([x + 3, y - 3, 23], [x + 3, y + 3, 23], [x, y, 30]))).join('');
  return <>{boxRow(at, 0, 6, 23, WOOD, axis === 'x' ? 'right' : 'left')}<path d={tips('left')} fill={WOOD[1]} /><path d={tips('right')} fill={WOOD[2]} /></>;
}

export function hipRoof(x: number, y: number, z: number, w: number, d: number, h: number, p: Palette): ReactNode {
  const [a, b, c, e] = [x - w / 2, x + w / 2, y - d / 2, y + d / 2];
  const k: [number, number, number] = [x, y, z + h];
  return (
    <>
      <path d={face([a, c, z], [a, e, z], k)} fill={p[0]} />
      <path d={face([a, c, z], [b, c, z], k) + face([a, e, z], [b, e, z], k)} fill={p[1]} />
      <path d={face([b, c, z], [b, e, z], k)} fill={p[2]} />
    </>
  );
}

export function cylinder(x: number, y: number, z: number, r: number, h: number, fill: string): ReactNode {
  const [cx, by] = project(x, y, z);
  const [rx, ry, ty] = [n1(r * 1.225), n1(r * 0.707), n1(by - h)];
  return <><path d={`M${n1(cx - rx)} ${ty}V${by}A${rx} ${ry} 0 0 0 ${n1(cx + rx)} ${by}V${ty}Z`} fill={fill} /><ellipse cx={cx} cy={ty} rx={rx} ry={ry} fill="#dfe4ef" /></>;
}

export function cone(x: number, y: number, z: number, r: number, h: number, fill: string): ReactNode {
  const [cx, by] = project(x, y, z);
  const [rx, ry] = [n1(r * 1.225), n1(r * 0.707)];
  return <path d={`M${n1(cx - rx)} ${by}L${cx} ${n1(by - h)}L${n1(cx + rx)} ${by}A${rx} ${ry} 0 0 1 ${n1(cx - rx)} ${by}Z`} fill={fill} />;
}

export function flag(x: number, y: number, z: number, h: number, color: string, s = 1): ReactNode {
  const [cx, by] = project(x, y, z);
  const t = n1(by - h);
  return (
    <>
      <path d={`M${cx} ${by}V${t}`} stroke="#e9d8a6" strokeWidth={1.8} />
      <path className="origin-left animate-flag [transform-box:fill-box] motion-reduce:animate-none" d={`M${cx} ${t}l${17 * s} ${4 * s} ${-5 * s} ${4 * s} ${5 * s} ${5 * s} ${-17 * s} ${s}z`} fill={color} stroke="#000" strokeOpacity={0.25} />
    </>
  );
}

const LIT = 'animate-pulse-soft motion-reduce:animate-none';

/** Janelas acesas: `l` na face esquerda (y+), `r` na direita (x+). */
export function windows(side: 'l' | 'r', z: number, at: XY[], w = 4, h = 8): ReactNode {
  const d = at.map(([x, y]) => (side === 'l'
    ? face([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y, z + h], [x - w / 2, y, z + h])
    : face([x, y - w / 2, z], [x, y + w / 2, z], [x, y + w / 2, z + h], [x, y - w / 2, z + h]))).join('');
  return <path d={d} fill="#ffd47a" className={LIT} />;
}

export function slit(x: number, y: number, z: number): ReactNode {
  const [cx, cy] = project(x, y, z);
  return <rect x={n1(cx - 1.6)} y={cy} width={3.4} height={8} rx={1.7} fill="#ffd47a" className={LIT} />;
}

export function gate(y: number, z: number, w: number, h: number): ReactNode {
  const arch = (i: number, k: number) => face([-w / 2 + i, y, z], [w / 2 - i, y, z], [w / 2 - i, y, z + h * 0.7 * k], [0, y, z + h * k], [-w / 2 + i, y, z + h * 0.7 * k]);
  return <><path d={arch(0, 1)} fill="#2a1a12" /><path d={arch(2.5, 0.85)} fill="#f3a94a" opacity={0.75} /></>;
}

export function tent(x: number, y: number, w: number, h: number, p: Palette): ReactNode {
  return <>{hipRoof(x, y, 0, w, w, h, p)}<path d={face([x - 5, y + w / 2, 0], [x + 5, y + w / 2, 0], [x, y + w / 4, h / 2])} fill="#1a1320" /></>;
}

export function campfire(x: number, y: number): ReactNode {
  const [cx, cy] = project(x, y, 0);
  const flame = 'origin-bottom animate-flame [transform-box:fill-box] motion-reduce:animate-none';
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <ellipse rx={24} ry={13} fill="#ffb347" opacity={0.22} />
      <path d="M-8 2l16-4M-8-2l16 4" stroke="#5b3a21" strokeWidth={3.4} strokeLinecap="round" />
      <path className={flame} d="M0-21q9 10 6 17-6 5-12 0-3-7 6-17z" fill="#ff8a2a" />
      <path className={flame} d="M0-13q5 6 3 11-3 2-6 0-2-5 3-11z" fill="#ffe08a" />
    </g>
  );
}
