'use client';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { RANK_INFO, type PlayerRank } from '@/lib/rank';
import { RARE_SWATCH_BG, type Preset } from './palettes';

export type RareColor = { id: string; label: string; requiredRank: PlayerRank; unlocked: boolean };

type Props = {
  /** Id do cabeçalho que nomeia o grupo (`aria-labelledby`). */
  labelId: string;
  /** Prefixo único para ids de descrição. */
  idBase: string;
  value: string;
  presets: readonly Preset[];
  rares: readonly RareColor[];
  /** Mensagem quando não há nenhuma rara liberada (texto, não swatch). */
  rareHint?: string;
  clanColor?: string;
  clanName?: string;
  disabled?: boolean;
  onPick: (value: string) => void;
  onLockedClick: (rare: RareColor) => void;
  onPreview: (rare: RareColor | null) => void;
  onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void;
};

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function Check() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" className="absolute inset-0 m-auto drop-shadow">
      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="#0F172A" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" opacity=".5" />
    </svg>
  );
}

function Lock() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" className="absolute -bottom-1 -right-1 drop-shadow-[0_1px_1px_rgba(0,0,0,.9)]">
      <rect x="3" y="7" width="10" height="7" rx="1.5" fill="#fff" stroke="#0F172A" strokeWidth="1" />
      <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="#fff" strokeWidth="1.8" />
    </svg>
  );
}

/** Grupo de cores (olhos, cabelo, tecido): `radiogroup` de swatches 40px, presets livres e depois as raras do contrato. */
export function ColorSwatches({ labelId, idBase, value, presets, rares, rareHint, clanColor, clanName, disabled = false, onPick, onLockedClick, onPreview, onKeyDown }: Props) {
  const [tip, setTip] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const selectedIdx = [...presets.map((x) => x.value), ...rares.map((x) => x.id)].findIndex((v) => same(v, value));
  const tab = (i: number) => (i === selectedIdx || (selectedIdx < 0 && i === 0) ? 0 : -1);
  const anyUnlocked = rares.some((r) => r.unlocked);

  const base = 'relative h-10 w-10 shrink-0 rounded-md border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

  return (
    <div role="radiogroup" aria-labelledby={labelId} onKeyDown={onKeyDown} className="flex flex-wrap items-center gap-2">
      {presets.map((pr, i) => {
        const sel = same(pr.value, value);
        const isClan = pr.value === 'clan';
        const label = isClan ? `Cor do clã: ${clanName ?? 'Sem clã'}` : pr.label;
        return (
          <button
            key={pr.value}
            type="button"
            role="radio"
            aria-checked={sel}
            aria-label={label}
            aria-disabled={disabled || undefined}
            tabIndex={tab(i)}
            title={label}
            onClick={() => { if (!disabled) onPick(pr.value); }}
            className={`${base} ${sel ? 'border-gold-400 ring-2 ring-gold-400' : 'border-slate-500'}`}
            style={{ background: isClan ? `conic-gradient(${clanColor && /^#[0-9A-Fa-f]{6}$/.test(clanColor) ? clanColor : '#64748B'} 0 50%, #0F172A 0 100%)` : pr.value }}
          >
            {sel ? <Check /> : null}
          </button>
        );
      })}
      {isClanLabelNeeded(presets) ? (
        <span className="text-xs text-slate-300">Cor do clã: {clanName ?? 'Sem clã'}</span>
      ) : null}
      {rares.length > 0 ? (
        <>
          <span className="basis-full text-[11px] font-semibold uppercase tracking-wide text-slate-400">Raras</span>
          {!anyUnlocked && rareHint ? <span className="basis-full text-xs text-slate-300">{rareHint}</span> : null}
          {rares.map((r, k) => {
            const i = presets.length + k;
            const sel = same(r.id, value);
            const locked = !r.unlocked;
            const descId = `${idBase}-${r.id}-desc`;
            const tipId = `${idBase}-${r.id}-tip`;
            const open = tip === r.id;
            const req = RANK_INFO[r.requiredRank].label;
            return (
              <span key={r.id} className="relative inline-flex">
                <button
                  type="button"
                  role="radio"
                  aria-checked={sel}
                  aria-label={r.label}
                  aria-disabled={locked || disabled || undefined}
                  aria-describedby={locked ? `${descId}${open ? ` ${tipId}` : ''}` : undefined}
                  tabIndex={tab(i)}
                  data-rare={r.id}
                  onClick={() => {
                    if (locked) return onLockedClick(r);
                    if (!disabled) onPick(r.id);
                  }}
                  onPointerEnter={(e) => {
                    if (!locked || e.pointerType === 'touch') return;
                    onPreview(r);
                    timer.current = setTimeout(() => setTip(r.id), 150);
                  }}
                  onPointerLeave={() => {
                    clearTimeout(timer.current);
                    setTip(null);
                    if (locked) onPreview(null);
                  }}
                  onFocus={() => { if (locked) { onPreview(r); setTip(r.id); } }}
                  onBlur={() => { if (locked) { onPreview(null); setTip(null); } }}
                  onKeyDown={(e) => { if (e.key === 'Escape') { clearTimeout(timer.current); setTip(null); onPreview(null); } }}
                  className={`${base} overflow-visible ${sel ? 'border-gold-400 ring-2 ring-gold-400' : locked ? 'border-slate-500' : 'border-gold-400/70'} ${locked ? 'cursor-not-allowed' : ''}`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute inset-0 rounded-[4px] ${locked ? 'grayscale brightness-75' : ''}`}
                    style={{ background: RARE_SWATCH_BG[r.id] }}
                  />
                  {r.id === 'ec-ruby' ? <span aria-hidden="true" className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-white/80" /> : null}
                  {!locked ? <span aria-hidden="true" className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-white motion-safe:animate-pulse-soft" /> : null}
                  {sel ? <Check /> : null}
                  {locked ? <Lock /> : null}
                </button>
                {locked ? <span id={descId} className="sr-only">Bloqueado: requer {req}</span> : null}
                {open && locked ? (
                  <span id={tipId} role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-100 shadow-lg">
                    Requer {req}
                  </span>
                ) : null}
              </span>
            );
          })}
        </>
      ) : null}
    </div>
  );
}

const isClanLabelNeeded = (presets: readonly Preset[]) => presets.some((x) => x.value === 'clan');
