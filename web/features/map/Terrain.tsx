import { STONE, box } from './iso';
import { castleScale, slotsFor, type MapLayout, type Point } from './layout';

/** Gerador determinístico: o servidor desenha sempre a mesma ilha. */
function random(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function coastline([cx, cy]: Point, rx: number, ry: number): string {
  const r = random(9);
  const pts = Array.from({ length: 22 }, (_, i): Point => {
    const a = (i / 22) * Math.PI * 2;
    const k = (0.93 + r() * 0.12) / (Math.abs(Math.cos(a)) ** 3 + Math.abs(Math.sin(a)) ** 3) ** (1 / 3);
    return [Math.round(cx + Math.cos(a) * rx * k), Math.round(cy + Math.sin(a) * ry * k)];
  });
  const mid = (a: Point, b: Point) => `${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}`;
  return `M${mid(pts[21]!, pts[0]!)}${pts.map((p, i) => `Q${p.join(' ')} ${mid(p, pts[(i + 1) % 22]!)}`).join('')}Z`;
}

/** Distância do ponto ao segmento centro→castelo (mantém as estradas livres). */
function distanceToRoad([x, y]: Point, [cx, cy]: Point, [a, b]: Point): number {
  const [dx, dy] = [a - cx, b - cy];
  const t = Math.max(0, Math.min(1, ((x - cx) * dx + (y - cy) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - cx - t * dx, y - cy - t * dy);
}

function plantTrees(layout: MapLayout, slots: readonly Point[], land: { cy: number; rx: number; ry: number }) {
  const wide = layout.key === 'wide';
  const r = random(wide ? 77 : 41);
  const { center } = layout;
  const scale = castleScale(layout, slots.length);
  const trees: { x: number; y: number; s: number }[] = [];
  for (let i = 0; i < 900 && trees.length < (wide ? 95 : 70); i++) {
    const [u, v] = [(r() * 2 - 1) * 0.94, (r() * 2 - 1) * 0.92];
    const p: Point = [Math.round(center[0] + u * land.rx), Math.round(land.cy + v * land.ry)];
    if (Math.abs(u) ** 3 + Math.abs(v) ** 3 > 0.7) continue;
    if ([...slots, center].some(([a, b]) => Math.hypot((p[0] - a) / 112, (p[1] - b - 8) / 70) < scale)) continue;
    if (slots.some((slot) => distanceToRoad(p, center, slot) < 36)) continue;
    trees.push({ x: p[0], y: p[1], s: Math.round((0.7 + r() * 0.55) * 100) / 100 });
  }
  return trees.sort((a, b) => a.y - b.y);
}

/** Mar, ilha, estradas, árvores e o marco da temporada. Estático: renderizado no servidor. */
export function Terrain({ layout, count, uid }: { layout: MapLayout; count: number; uid: string }) {
  const { width, height, center } = layout;
  const id = (part: string) => `${uid}-${layout.key}-${part}`;
  const url = (part: string) => `url(#${id(part)})`;
  const slots = slotsFor(layout, count);
  const land = { cy: center[1] + 10, rx: width * 0.445, ry: height * (layout.key === 'wide' ? 0.37 : 0.43) };
  const coast = coastline([center[0], land.cy], land.rx, land.ry);
  const roads = slots
    .map(([x, y]) => `M${center[0]} ${center[1] + 8}Q${Math.round((center[0] + x) / 2 + (y - center[1]) * 0.18)} ${Math.round((center[1] + y) / 2 - (x - center[0]) * 0.08)} ${x} ${y + 12}`)
    .join('');
  const r = random(5);
  const waves = Array.from({ length: 46 }, () => `M${Math.round(r() * width)} ${Math.round(r() * height)}q7-5 14 0t14 0`).join('');
  return (
    <g aria-hidden="true">
      <defs>
        <radialGradient id={id('sea')} r=".75"><stop offset="0" stopColor="#1c6f8c" /><stop offset=".55" stopColor="#123f66" /><stop offset="1" stopColor="#0a1c3a" /></radialGradient>
        <linearGradient id={id('grass')} x2=".5" y2="1"><stop offset="0" stopColor="#5fa274" /><stop offset=".55" stopColor="#3a7d62" /><stop offset="1" stopColor="#255c55" /></linearGradient>
        <linearGradient id={id('cliff')} x2="0" y2="1"><stop offset="0" stopColor="#8a6f58" /><stop offset="1" stopColor="#3b3140" /></linearGradient>
        <g id={id('pine')}>
          <ellipse rx="11" ry="5" fill="#06201c" opacity=".45" />
          <path d="M-2 0v-6h4v6z" fill="#5a3d26" />
          <path d="M0-36L-11-5Q0 1 11-5z" fill="#1f6b52" />
          <path d="M0-36L0-2Q7-1 11-5z" fill="#0d3b33" opacity=".5" />
        </g>
      </defs>
      <rect width={width} height={height} fill={url('sea')} />
      <path d={waves} fill="none" stroke="#8fd6e8" strokeOpacity={0.22} strokeWidth={2} strokeLinecap="round" />
      <path d={coast} transform="translate(0 26)" fill={url('cliff')} stroke="#a9ecf0" strokeOpacity={0.28} strokeWidth={22} paintOrder="stroke" />
      <path d={coast} transform="translate(0 13)" fill={url('cliff')} />
      <path d={coast} fill="#dcc48e" />
      <path d={coast} transform={`translate(${center[0] * 0.028} ${land.cy * 0.028}) scale(.972)`} fill={url('grass')} />
      <path d={roads} fill="none" stroke="#6d5b3f" strokeOpacity={0.5} strokeWidth={17} strokeLinecap="round" />
      <path d={roads} fill="none" stroke="#dcc698" strokeWidth={11} strokeLinecap="round" />
      {plantTrees(layout, slots, land).map((t) => <use key={`${t.x}-${t.y}`} href={`#${id('pine')}`} transform={`translate(${t.x} ${t.y}) scale(${t.s})`} />)}
      <g transform={`translate(${center.join(' ')})`}>
        <ellipse cy={8} rx={50} ry={27} fill="#dcc698" />
        {box(0, 0, 0, 44, 44, 7, STONE)}{box(0, 0, 7, 30, 30, 7, STONE)}
        <ellipse cy={-46} rx={34} ry={42} fill="#7dd3fc" opacity={0.18} />
        <path className="animate-pulse-soft motion-reduce:animate-none" d="M0-82l13 24-13 40-13-40z" fill="#bdeeff" />
        <path d="M0-82l13 24-13 40z" fill="#4aa8dc" opacity={0.75} />
      </g>
    </g>
  );
}
