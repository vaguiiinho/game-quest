/**
 * Galeria estática para revisão visual (R30). Só roda com GALLERY=1:
 *   cd web && GALLERY=1 npx vitest run features/avatar/gallery.test.tsx
 * Saída: docs/design/prototypes/avatar-v2/gallery.html (autocontido).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PlayerRank } from '@/lib/rank';
import { RANKS as RANK_ORDER } from '@/lib/rank';
import { CATALOG, DEFAULT_AVATAR, FRAME_BY_RANK, type CatalogEntry } from './catalog';
import { RpgAvatar } from './RpgAvatar';

const NEW_IDS = new Set([
  ...['12', '13', '14', '15', '16', '17', '18', '19'].map((n) => `hair-${n}`),
  'hw-leather-cap', 'hw-wanderer-hood', 'hw-leather-band', 'hw-iron-cap', 'hw-rune-hood', 'hw-nasal-helm', 'hw-ember-circlet', 'hw-winged-helm',
  'outfit-leather', 'outfit-padded', 'outfit-chainmail', 'outfit-rune-robe', 'outfit-dark-iron', 'outfit-ember-plate',
  'cape-short', 'cape-wanderer', 'cape-fur-collar', 'cape-rune', 'cape-ember',
  'mark-ash-paint', 'mark-cheek-rune', 'mark-brow-scar', 'mark-rune-tattoo', 'mark-ember-lines', 'mark-star-sigil',
]);

const RANKS = RANK_ORDER as readonly PlayerRank[];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
let n = 0;

function avatar(config: Record<string, unknown>, rank: PlayerRank, size: number, variant: 'card' | 'square', extra: Record<string, unknown> = {}) {
  return renderToStaticMarkup(
    <RpgAvatar config={{ ...DEFAULT_AVATAR, frame: FRAME_BY_RANK[rank], ...config }} rank={rank} clanColor="#2563EB" size={size} variant={variant} idPrefix={`g${n++}`} {...extra} />,
  );
}
const cell = (svg: string, label: string, sub: string) => `<figure>${svg}<figcaption><b>${esc(label)}</b><br><code>${esc(sub)}</code></figcaption></figure>`;
const section = (title: string, cells: string[]) => `<h2>${esc(title)}</h2><div class="grid">${cells.join('')}</div>`;

describe.runIf(process.env.GALLERY === '1')('avatar v2 gallery', () => {
  it('writes the static gallery', () => {
    const slotKey: Record<string, string> = { hair: 'hair', headwear: 'headwear', outfit: 'outfit', cape: 'cape', marking: 'marking', hairColor: 'hairColor', eyeColor: 'eyeColor', clothColor: 'clothColor' };
    const items = CATALOG.filter((e: CatalogEntry) => NEW_IDS.has(e.id));
    expect(items).toHaveLength(33);
    const rares = CATALOG.filter((e) => ['hairColor', 'eyeColor', 'clothColor'].includes(e.slot));
    expect(rares).toHaveLength(9);

    const itemCells = items.map((e) => cell(avatar({ [slotKey[e.slot] as string]: e.id }, e.requiredRank, 160, 'card'), e.label, `${e.id} · ${e.slot} · ${e.requiredRank}`));
    const rareCells = rares.map((e) => {
      const cfg = e.slot === 'hairColor' ? { hair: 'hair-18', hairColor: e.id } : { [e.slot]: e.id };
      return cell(avatar(cfg, e.requiredRank, 160, 'card'), e.label, `${e.id} · ${e.slot} · ${e.requiredRank}`);
    });

    const combos: Record<PlayerRank, Record<string, unknown>> = {
      NOVICE: { hair: 'hair-13', hairColor: '#7C3A12', headwear: 'hw-wanderer-hood', outfit: 'outfit-leather', cape: 'cape-short', marking: 'mark-ash-paint', eyeColor: '#1D4ED8', clothColor: '#14532D' },
      EXPLORER: { hair: 'hair-16', hairColor: '#1F2937', headwear: 'hw-iron-cap', outfit: 'outfit-chainmail', cape: 'cape-fur-collar', marking: 'mark-brow-scar', eyeColor: 'ec-amber' },
      STRATEGIST: { hair: 'hair-18', hairColor: 'hc-silver', headwear: 'hw-rune-hood', outfit: 'outfit-rune-robe', cape: 'cape-rune', marking: 'mark-rune-tattoo', clothColor: 'cc-silver' },
      CHAMPION: { hair: 'hair-19', hairColor: 'hc-gold', headwear: 'hw-ember-circlet', outfit: 'outfit-dark-iron', cape: 'cape-ember', marking: 'mark-ember-lines', eyeColor: 'ec-ruby', clothColor: 'cc-gold' },
      LEGEND: { hair: 'hair-18', hairColor: 'hc-arcane', headwear: 'hw-winged-helm', outfit: 'outfit-ember-plate', cape: 'cape-legend', marking: 'mark-star-sigil', eyeColor: 'ec-arcane', clothColor: 'cc-arcane' },
    };
    const comboCells = RANKS.map((r) => cell(avatar(combos[r], r, 160, 'card', { isLeader: r === 'LEGEND' }), `Combo ${r}${r === 'LEGEND' ? ' (líder)' : ''}`, r));
    const smallCells = RANKS.flatMap((r) => [56, 32].map((s) => cell(avatar(combos[r], r, s, 'square'), `${r} ${s}px`, `square ${s}`)));
    const legacy = cell(avatar({ body: 'body-02', hair: 'hair-03', hairColor: '#AABBCC', eyeColor: undefined, clothColor: undefined }, 'NOVICE', 160, 'card'), 'Config V1 (sem eyeColor/clothColor)', 'legado');

    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Avatar v2 - galeria</title><style>
body{margin:0;padding:24px;background:#0b0f19;color:#e2e8f0;font:14px system-ui,sans-serif}
h1{font-size:22px}h2{margin:32px 0 12px;font-size:16px;border-bottom:1px solid #334155;padding-bottom:6px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:16px}
figure{margin:0;padding:10px;background:#111827;border:1px solid #1f2937;border-radius:8px;text-align:center}
figure svg{max-width:100%;height:auto}figcaption{margin-top:6px;font-size:12px}code{color:#94a3b8}
</style></head><body><h1>Avatar v2 - galeria de revisão (R30)</h1><p>Gerado por <code>GALLERY=1 npx vitest run features/avatar/gallery.test.tsx</code> (web/).</p>
${section(`Itens novos (${items.length})`, itemCells)}${section(`Cores raras (${rares.length})`, rareCells)}${section('Combos completos por patente', comboCells)}${section('Square 56 e 32', smallCells)}${section('Regressão', [legacy])}
</body></html>`;
    const out = resolve(__dirname, '../../../docs/design/prototypes/avatar-v2/gallery.html');
    mkdirSync(resolve(out, '..'), { recursive: true });
    writeFileSync(out, html);
    expect(html).not.toMatch(/<script|undefined|NaN/);
  });
});
