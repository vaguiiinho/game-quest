'use client';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Emblem, emblemIndex } from '@/components/ui-rpg/clan-emblems';
import { useLiveBoard } from '@/features/hud/useLiveBoard';
import type { Leaderboard } from '@/lib/api/types';
import { castleStatus, type CastleStatus } from '@/lib/castle';
import { lighten } from '@/lib/color';
import { formatXp } from '@/lib/format';
import { CastleArt } from './CastleArt';
import { LAYOUTS, castleScale, islandsOf, slotsFor, type MapLayout, type Point } from './layout';

type Clan = Leaderboard['clans'][number];
export type IslandTerrain = { wide: ReactNode; tall: ReactNode };
type Props = {
  seasonId: string;
  initial: Leaderboard;
  myClanId: string | null;
  /** Nome do líder da semana por clã. */
  leaders: Record<string, string | null>;
  /** Uma por ilha, desenhada no servidor. */
  terrains: IslandTerrain[];
};
type Rise = { id: number; clanIds: string[]; text: string };

const NAME_LIMIT = 14;
const shorten = (name: string) => (name.length > NAME_LIMIT ? `${name.slice(0, NAME_LIMIT - 1).trimEnd()}…` : name);
const statusOf = (c: Clan) => castleStatus(c.totalXp, c.memberCount);
const describe = (c: Clan, s: CastleStatus) => `${c.name}: ${s.name}, ${formatXp(c.totalXp)} XP, ${c.position}º lugar`;

function Castle({ clan, at: [x, y], scale, uid, selected, rising, onSelect }: { clan: Clan; at: Point; scale: number; uid: string; selected: boolean; rising: boolean; onSelect: () => void }) {
  const status = statusOf(clan);
  return (
    <g
      transform={`translate(${x} ${y}) scale(${scale})`}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={describe(clan, status)}
      data-testid={`castle-${clan.clanId}`}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        onSelect();
      }}
      className="group cursor-pointer outline-none"
    >
      <ellipse cy={6} rx={96} ry={54} fill="#0a2622" opacity={0.16} />
      <ellipse
        cy={4}
        rx={106}
        ry={60}
        fill={clan.colorHex}
        fillOpacity={0.25}
        stroke={lighten(clan.colorHex, 0.28)}
        strokeWidth={2.5}
        className={`transition-opacity duration-[var(--duration-base)] group-hover:opacity-90 group-focus-visible:stroke-gold-400 group-focus-visible:stroke-[5px] group-focus-visible:opacity-100 motion-reduce:transition-none ${selected ? 'opacity-90' : 'opacity-0'}`}
      />
      <g className={rising ? 'origin-bottom animate-castle-rise [transform-box:fill-box] motion-reduce:animate-none' : undefined}>
        <CastleArt level={status.level} colorHex={clan.colorHex} uid={uid} />
      </g>
      {rising ? <circle cy={-40} r={84} fill="none" stroke="#fde68a" strokeWidth={9} opacity={0} className="origin-center animate-castle-burst [transform-box:fill-box] motion-reduce:animate-none" /> : null}
    </g>
  );
}

const SHIELD = 'M-16-20H16V3L0 20-16 3z';

/** Placa com nome, brasão e coroa. Decorativa para leitores de tela: o castelo já se descreve. */
function Plate({ clan, at: [x, y], scale, uid, selected, onSelect }: { clan: Clan; at: Point; scale: number; uid: string; selected: boolean; onSelect: () => void }) {
  const name = shorten(clan.name);
  const w = Math.max(126, name.length * 9.8 + 34);
  return (
    <g aria-hidden="true" transform={`translate(${x} ${y + 76 * scale})`} onClick={onSelect} className="cursor-pointer" data-testid={`plate-${clan.clanId}`}>
      <title>{clan.name}</title>
      <rect x={-w / 2} y={-15} width={w} height={39} rx={9} fill="#0b1220" fillOpacity={0.93} stroke={selected ? '#fbbf24' : lighten(clan.colorHex, 0.28)} strokeWidth={selected ? 2.4 : 1.5} />
      <text x={8} y={1.5} textAnchor="middle" className="font-display" fontWeight={700} fontSize={15.5} fill="#fff">{name}</text>
      <text x={8} y={17} textAnchor="middle" fontSize={12.5} fill="#cbd5e1">{statusOf(clan).name}</text>
      <g transform={`translate(${-w / 2 - 3} 4)`}>
        <path d={SHIELD} fill={clan.colorHex} />
        {clan.crestUrl ? (
          <>
            <clipPath id={`${uid}-crest`}><path d={SHIELD} /></clipPath>
            <image href={clan.crestUrl} x={-16} y={-20} width={32} height={40} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${uid}-crest)`} />
          </>
        ) : (
          <g transform="translate(-10.5 -14.5) scale(.44)"><Emblem index={emblemIndex(clan.name)} /></g>
        )}
        <path d={SHIELD} fill="none" stroke="#fde68a" strokeWidth={2.2} />
      </g>
      {clan.position === 1 ? <path data-part="crown" transform={`translate(${w / 2 - 2} -12) rotate(14)`} d="M-14 3l-2-15 7 6 6-11 6 11 7-6-2 15z" fill="#fbbf24" stroke="#5c3f06" strokeWidth={1.6} strokeLinejoin="round" /> : null}
    </g>
  );
}

type IslandProps = { layout: MapLayout; clans: Clan[]; terrain: ReactNode; uid: string; label: string; selectedId: string | null; rising: string[]; onSelect: (id: string) => void; className: string };

function Island({ layout, clans, terrain, uid, label, selectedId, rising, onSelect, className }: IslandProps) {
  const slots = slotsFor(layout, clans.length);
  const scale = castleScale(layout, clans.length);
  // quem está mais abaixo é pintado por último; as placas vêm depois de todos os castelos
  const placed = clans
    .map((clan, i) => ({ clan, at: slots[i]!, scale, uid: `${uid}-${layout.key}-${i}`, selected: clan.clanId === selectedId, onSelect: () => onSelect(clan.clanId) }))
    .sort((a, b) => a.at[1] - b.at[1]);
  return (
    <svg viewBox={`0 0 ${layout.width} ${layout.height}`} role="group" aria-label={label} data-testid={`island-${layout.key}`} className={`h-auto w-full ${className}`}>
      {terrain}
      {placed.map((p) => <Castle key={p.clan.clanId} {...p} rising={rising.includes(p.clan.clanId)} />)}
      {placed.map((p) => <Plate key={p.clan.clanId} {...p} />)}
    </svg>
  );
}

function ClanDetail({ clan, leader }: { clan: Clan; leader: string | null }) {
  const s = statusOf(clan);
  const rows = [
    ['Construção', `${s.name} (${s.level + 1} de 5)`],
    ['Posição', `${clan.position}º`],
    ['Líder da semana', leader ?? 'Sem líder'],
    ['Membros', String(clan.memberCount)],
    ['XP total', formatXp(clan.totalXp)],
    ['Média por membro', formatXp(s.average)],
  ];
  const hint = s.next ? `Faltam ${formatXp(s.next.missingXp)} XP do clã para virar ${s.next.name}.` : clan.memberCount === 0 ? 'O clã ainda não tem membros.' : 'Nível máximo alcançado.';
  return (
    <section aria-label="Clã selecionado" className="panel-rpg space-y-3 p-4">
      <h2 className="panel-rpg-title break-words text-lg font-bold text-gold-300">{clan.name}</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents"><dt className="text-slate-400">{k}</dt><dd className="text-right tabular-nums">{v}</dd></div>
        ))}
      </dl>
      <div role="progressbar" aria-label="Progresso até o próximo nível" aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.progressPercent} className="h-2.5 overflow-hidden rounded-full border border-slate-600 bg-ink-950">
        <div className="h-full rounded-full transition-[width] duration-[var(--duration-slow)] ease-game motion-reduce:transition-none" style={{ width: `${s.progressPercent}%`, backgroundColor: clan.colorHex }} />
      </div>
      <p className="text-sm text-slate-300">{hint}</p>
    </section>
  );
}

/** Mapa ao vivo: um castelo por clã, com detalhe e classificação equivalente em lista. */
export function LiveClanMap({ seasonId, initial, myClanId, leaders, terrains }: Props) {
  const uid = `map${useId().replace(/\W/g, '')}`;
  const { clans } = useLiveBoard(seasonId, initial);
  const [selectedId, setSelectedId] = useState(myClanId ?? initial.clans[0]?.clanId ?? null);
  const [seen, setSeen] = useState(clans);
  const [rise, setRise] = useState<Rise | null>(null);

  // Compara com o último placar visto: cada subida é anunciada uma vez; queda de nível só redesenha (R45).
  if (seen !== clans) {
    setSeen(clans);
    const before = new Map(seen.map((c) => [c.clanId, statusOf(c).level]));
    const up = clans.filter((c) => statusOf(c).level > (before.get(c.clanId) ?? Infinity));
    if (up.length > 0) {
      setRise({ id: (rise?.id ?? 0) + 1, clanIds: up.map((c) => c.clanId), text: up.map((c) => `${c.name} subiu para ${statusOf(c).name}!`).join(' ') });
    }
  }
  useEffect(() => {
    if (!rise) return;
    const timer = setTimeout(() => setRise(null), 4000);
    return () => clearTimeout(timer);
  }, [rise]);

  const selected = clans.find((c) => c.clanId === selectedId) ?? clans[0];
  const islands = islandsOf(clans);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="relative space-y-4">
        {islands.map((island, i) => {
          const common = {
            clans: island,
            label: islands.length > 1 ? `Mapa dos clãs, ilha ${i + 1}` : 'Mapa dos clãs',
            uid: `${uid}-${i}`,
            selectedId: selected?.clanId ?? null,
            rising: rise?.clanIds ?? [],
            onSelect: setSelectedId,
          };
          return (
            <div key={island[0]!.clanId} className="overflow-hidden rounded-lg border-2 border-gold-500">
              <Island {...common} layout={LAYOUTS.wide} terrain={terrains[i]?.wide} className="hidden sm:block" />
              <Island {...common} layout={LAYOUTS.tall} terrain={terrains[i]?.tall} className="block sm:hidden" />
            </div>
          );
        })}
        <div role="status" className="pointer-events-none sticky bottom-4 z-10 flex justify-center">
          {rise ? <p className="rounded-full border border-gold-400 bg-ink-900 px-5 py-2 text-center font-semibold text-gold-300 shadow-lg">{rise.text}</p> : null}
        </div>
      </div>
      <div className="space-y-4">
        {selected ? <ClanDetail clan={selected} leader={leaders[selected.clanId] ?? null} /> : null}
        <section aria-labelledby={`${uid}-ranking`} className="panel-rpg p-4">
          <h2 id={`${uid}-ranking`} className="panel-rpg-title mb-3 text-lg font-bold text-gold-300">Classificação</h2>
          <ol className="space-y-1.5">
            {clans.map((c) => (
              <li key={c.clanId}>
                <button
                  type="button"
                  aria-pressed={c.clanId === selected?.clanId}
                  onClick={() => setSelectedId(c.clanId)}
                  className="grid min-h-12 w-full grid-cols-[2rem_0.875rem_minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-slate-700 px-3 py-1 text-left text-sm hover:border-gold-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 aria-pressed:border-gold-400"
                >
                  <span className="font-display font-bold tabular-nums">{c.position}º</span>
                  <span aria-hidden="true" className="size-3.5 rounded-sm" style={{ backgroundColor: c.colorHex }} />
                  <span className="min-w-0"><span className="block truncate font-semibold">{c.name}</span><span className="block text-xs text-slate-400">{statusOf(c).name}</span></span>
                  <span className="tabular-nums">{formatXp(c.totalXp)} XP</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
