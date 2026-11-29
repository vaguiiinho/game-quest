'use client';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { useEffect, useMemo, useRef, useState, useTransition, type KeyboardEvent, type ReactNode } from 'react';
import { updateAvatarAction } from '@/lib/actions/gameplay';
import type { AvatarConfig, CatalogItem } from '@/lib/api/types';
import { RANK_INFO, rankAtLeast, rankIndex, nextRank as nextOf, type PlayerRank } from '@/lib/rank';
import { messageForCode } from '@/lib/errors/messages';
import { Alert } from '@/components/ui-rpg/Field';
import { RankBadge } from '@/components/ui-rpg/RankBadge';
import { useToast } from '@/components/ui-rpg/Toast';
import { XpBar } from '@/components/ui-rpg/XpBar';
import { btnGhost, btnRpg } from '@/components/ui-rpg/styles';
import { SPRING } from '@/lib/motion';
import { AvatarPartButton } from './AvatarPartButton';
import { ColorSwatches, type RareColor } from './ColorSwatches';
import { itemsBySlot, normalizeSlot, sanitizeConfig, type AvatarSlot } from './catalog';
import { CLOTH_PRESETS, EYE_PRESETS, HAIR_PRESETS, type Preset } from './palettes';
import { RpgAvatar } from './RpgAvatar';

type Props = {
  initial: Partial<AvatarConfig>;
  rank: PlayerRank;
  userName: string;
  clanColor?: string;
  clanName?: string;
  isLeader?: boolean;
  historicalXp?: number;
  nextRankXp?: number | null;
  catalog: CatalogItem[];
};

type Full = ReturnType<typeof sanitizeConfig>;
type Entry = { id: string; label: string; requiredRank: PlayerRank };
type Group = { slot: AvatarSlot; title: string; noneLabel?: string; color?: { presets: readonly Preset[]; rareHint: string } };
type TabKey = 'face' | 'hair' | 'outfit' | 'gear' | 'accessory' | 'frame';

const TABS: { key: TabKey; label: string; groups: Group[] }[] = [
  {
    key: 'face',
    label: 'Rosto',
    groups: [
      { slot: 'body', title: 'Pele' },
      { slot: 'face', title: 'Rosto' },
      { slot: 'eyeColor', title: 'Cor dos olhos', color: { presets: EYE_PRESETS, rareHint: 'Raras: desbloqueie com a patente Explorador' } },
      { slot: 'marking', title: 'Marcas', noneLabel: 'Nenhuma' },
    ],
  },
  {
    key: 'hair',
    label: 'Cabelo',
    groups: [
      { slot: 'hair', title: 'Estilo' },
      { slot: 'hairColor', title: 'Cor do cabelo', color: { presets: HAIR_PRESETS, rareHint: 'Raras: desbloqueie com a patente Estrategista' } },
    ],
  },
  {
    key: 'outfit',
    label: 'Traje',
    groups: [
      { slot: 'outfit', title: 'Roupa' },
      { slot: 'clothColor', title: 'Cor do tecido', color: { presets: CLOTH_PRESETS, rareHint: 'Raras: desbloqueie com a patente Estrategista' } },
    ],
  },
  {
    key: 'gear',
    label: 'Chapéus & Capas',
    groups: [
      { slot: 'headwear', title: 'Chapéus', noneLabel: 'Nenhum' },
      { slot: 'cape', title: 'Capas', noneLabel: 'Nenhuma' },
    ],
  },
  { key: 'accessory', label: 'Acessórios', groups: [{ slot: 'accessory', title: 'Acessórios (máx. 3)' }] },
  { key: 'frame', label: 'Moldura', groups: [{ slot: 'frame', title: 'Moldura' }] },
];

const OPTIONAL: AvatarSlot[] = ['marking', 'headwear', 'cape'];
const HEX = /^#[0-9A-Fa-f]{6}$/;
const nowMs = () => Date.now();
const MAX_ACCESSORIES = 3;

/** Roving tabindex: setas/Home/End movem o foco. Itens `aria-disabled` (bloqueados) continuam na ordem para permitir a prévia. */
function onGroupKey(e: KeyboardEvent<HTMLElement>) {
  const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
  if (!keys.includes(e.key)) return;
  const btns = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button[role="radio"],button[role="checkbox"]'));
  const i = btns.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0 || btns.length === 0) return;
  e.preventDefault();
  const n = e.key === 'Home' ? 0 : e.key === 'End' ? btns.length - 1 : (i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length;
  btns[n]?.focus();
}

type Preview = { slot: AvatarSlot; id: string; label: string; required: PlayerRank };

export function AvatarEditor({ initial, rank, userName, clanColor, clanName, isLeader = false, historicalXp, nextRankXp, catalog }: Props) {
  const reduce = useReducedMotion();
  const saved = useMemo(() => sanitizeConfig(initial, rank), [initial, rank]);
  const [draft, setDraft] = useState<Full>(saved);
  const [savedState, setSavedState] = useState<Full>(saved);
  const [hexText, setHexText] = useState(saved.hairColor.startsWith('#') ? saved.hairColor : '');
  const [tab, setTab] = useState<TabKey>('face');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [live, setLive] = useState('');
  const [equip, setEquip] = useState(0);
  const [pulse, setPulse] = useState(0);
  const [pending, start] = useTransition();
  const toast = useToast();
  const errorRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Partial<Record<TabKey, HTMLButtonElement | null>>>({});
  const touchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastSay = useRef(0);
  const sayTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const rx = useSpring(useMotionValue(0), SPRING);
  const ry = useSpring(useMotionValue(0), SPRING);

  useEffect(() => () => { clearTimeout(touchTimer.current); clearTimeout(sayTimer.current); }, []);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);

  const unlockedById = useMemo(() => {
    const m = new Map<string, boolean>();
    for (const i of catalog) m.set(i.itemId, i.unlocked);
    return m;
  }, [catalog]);
  const isUnlocked = (id: string, req: PlayerRank) => unlockedById.get(id) ?? rankAtLeast(rank, req);
  const dirty = JSON.stringify(draft) !== JSON.stringify(savedState);

  /** Itens do slot: API (ou fallback local), por patente e depois pela ordem do contrato. */
  const items = (slot: AvatarSlot): Entry[] => {
    const fromApi = catalog.filter((i) => normalizeSlot(i.slot) === slot);
    const list: Entry[] = fromApi.length === 0
      ? itemsBySlot(slot).map((e) => ({ id: e.id, label: e.label, requiredRank: e.requiredRank }))
      : fromApi.map((i) => ({ id: i.itemId, label: i.label, requiredRank: i.requiredRank }));
    return list
      .map((e, i) => ({ e, i }))
      .sort((a, b) => rankIndex(a.e.requiredRank) - rankIndex(b.e.requiredRank) || a.i - b.i)
      .map(({ e }) => e);
  };
  const countOf = (slots: AvatarSlot[]) => {
    const all = slots.flatMap((s) => items(s));
    return { open: all.filter((e) => isUnlocked(e.id, e.requiredRank)).length, total: all.length };
  };

  /** Anúncio `aria-live` com limite de 1 por 400ms (varredura rápida por setas). */
  function say(msg: string) {
    clearTimeout(sayTimer.current);
    const wait = Math.max(0, 400 - (nowMs() - lastSay.current));
    if (wait === 0) {
      lastSay.current = nowMs();
      setLive(msg);
    } else {
      sayTimer.current = setTimeout(() => { lastSay.current = nowMs(); setLive(msg); }, wait);
    }
  }

  function applyDraft(d: Full) {
    setDraft(d);
    setHexText(d.hairColor.startsWith('#') ? d.hairColor : '');
  }

  function showPreview(slot: AvatarSlot, e: Entry | null) {
    clearTimeout(touchTimer.current);
    if (!e) {
      setPreview((p) => {
        if (p) say('Prévia encerrada');
        return null;
      });
      return;
    }
    setPreview({ slot, id: e.id, label: e.label, required: e.requiredRank });
    say(`Prévia: ${e.label}, requer ${RANK_INFO[e.requiredRank].label}. Seu rascunho não mudou.`);
  }

  function lockedClick(slot: AvatarSlot, e: Entry) {
    setNotice(`Requer ${RANK_INFO[e.requiredRank].label}`);
    showPreview(slot, e);
    // Toque: a prévia dura 4s (ou até tocar em outro item).
    touchTimer.current = setTimeout(() => setPreview(null), 4000);
  }

  function select(slot: AvatarSlot, id: string | null, label?: string) {
    if (pending) return;
    setError(null);
    setNotice(null);
    setPreview(null);
    setEquip((n) => n + 1);
    if (label) say(`${label} equipado`);
    setDraft((d) => {
      if (slot === 'accessory') {
        if (id == null) return d;
        if (d.accessories.includes(id)) return { ...d, accessories: d.accessories.filter((a) => a !== id) };
        if (d.accessories.length >= MAX_ACCESSORIES) return d;
        return { ...d, accessories: [...d.accessories, id] };
      }
      return { ...d, [slot]: id } as Full;
    });
  }

  function pickColor(slot: 'hairColor' | 'eyeColor' | 'clothColor', value: string, label: string) {
    select(slot, value, label);
    if (slot === 'hairColor') setHexText(value.startsWith('#') ? value : '');
  }

  function save() {
    setError(null);
    const before = savedState;
    start(async () => {
      const res = await updateAvatarAction(draft);
      if (res.ok) {
        setSavedState(draft);
        setPulse((n) => n + 1);
        toast('Avatar salvo', 'success');
      } else {
        setError(res.message ?? messageForCode(res.code));
        if (res.code === 'ITEM_LOCKED' || res.code === 'ITEM_NOT_FOUND' || res.code === 'INVALID_COLOR') applyDraft(before);
      }
    });
  }

  const current = (slot: AvatarSlot): string | null => (draft[slot as keyof Full] as string | null | undefined) ?? null;

  /** Configuração exibida no retrato: o rascunho, ou o rascunho + item em prévia (nunca grava no `draft`). */
  const shown: Full = useMemo(() => {
    if (!preview) return draft;
    if (preview.slot === 'accessory') return { ...draft, accessories: [...draft.accessories, preview.id].slice(-MAX_ACCESSORIES) };
    return { ...draft, [preview.slot]: preview.id } as Full;
  }, [draft, preview]);
  const unlockRank: PlayerRank = preview && rankIndex(preview.required) > rankIndex(rank) ? preview.required : rank;

  function thumb(slot: AvatarSlot, e: Entry, unlocked: boolean) {
    const cfg: Full = slot === 'accessory' ? { ...draft, accessories: [e.id] } : ({ ...draft, [slot]: e.id } as Full);
    return (
      <span aria-hidden="true">
        <RpgAvatar config={cfg} rank={rank} unlockRank={unlocked ? rank : e.requiredRank} clanColor={clanColor} size={56} title={e.label} idPrefix={`pv-${e.id}`} />
      </span>
    );
  }

  function counter(slots: AvatarSlot[]) {
    const { open, total } = countOf(slots);
    return `${open} de ${total} liberados`;
  }

  function renderItems({ slot, title, noneLabel }: Group) {
    const multi = slot === 'accessory';
    const labelId = `grp-${slot}`;
    const list = items(slot);
    const full = multi && draft.accessories.length >= MAX_ACCESSORIES;
    const hasLocked = list.some((e) => !isUnlocked(e.id, e.requiredRank));
    const selectedIdx = list.findIndex((e) => (multi ? draft.accessories.includes(e.id) : current(slot) === e.id));
    const noneSelected = OPTIONAL.includes(slot) && current(slot) == null;
    let prevRank: PlayerRank | null = null;
    return (
      <div className="space-y-2" key={slot}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id={labelId} className="text-sm font-semibold text-slate-200">{title}</h3>
          {multi ? null : <span className="text-xs text-slate-300">{title}: {counter([slot])}</span>}
        </div>
        <div
          role={multi ? 'group' : 'radiogroup'}
          aria-labelledby={labelId}
          onKeyDown={(e) => { onGroupKey(e); if (e.key === 'Escape') showPreview(slot, null); }}
          className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-3"
        >
          {OPTIONAL.includes(slot) ? (
            <AvatarPartButton
              role="radio"
              label={noneLabel ?? 'Nenhum'}
              selected={current(slot) == null}
              locked={false}
              requiredRank="NOVICE"
              descId={`desc-none-${slot}`}
              tabIndex={noneSelected || selectedIdx < 0 ? 0 : -1}
              onSelect={() => select(slot, null, noneLabel ?? 'Nenhum')}
            >
              <svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="#94A3B8" strokeWidth="2" /><path d="M6 18L18 6" stroke="#94A3B8" strokeWidth="2" /></svg>
            </AvatarPartButton>
          ) : null}
          {list.map((it, idx) => {
            const unlocked = isUnlocked(it.id, it.requiredRank);
            const selected = multi ? draft.accessories.includes(it.id) : current(slot) === it.id;
            const divider = hasLocked && !unlocked && it.requiredRank !== prevRank ? (
              <p key={`div-${it.id}`} className="col-span-full pt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{RANK_INFO[it.requiredRank].label}</p>
            ) : null;
            if (!unlocked) prevRank = it.requiredRank;
            const roving = selectedIdx >= 0 ? idx === selectedIdx : idx === 0 && !OPTIONAL.includes(slot);
            return (
              <FragmentWith key={it.id} before={divider}>
                <AvatarPartButton
                  role={multi ? 'checkbox' : 'radio'}
                  label={it.label}
                  selected={selected}
                  locked={!unlocked}
                  full={full && !selected}
                  requiredRank={it.requiredRank}
                  descId={`desc-${it.id}`}
                  tabIndex={roving ? 0 : -1}
                  onSelect={() => select(slot, it.id, it.label)}
                  onLockedClick={() => lockedClick(slot, it)}
                  onPreview={(on) => showPreview(slot, on ? it : null)}
                >
                  {thumb(slot, it, unlocked)}
                </AvatarPartButton>
              </FragmentWith>
            );
          })}
        </div>
        {multi ? (
          <p className="text-xs text-slate-300">
            <span aria-live="polite">{draft.accessories.length} de {MAX_ACCESSORIES} acessórios selecionados</span>
            {full ? <span> · Máximo de {MAX_ACCESSORIES}</span> : null}
          </p>
        ) : null}
        {list.length === 0 ? <p className="text-sm text-slate-300">Nada por aqui ainda.</p> : null}
      </div>
    );
  }

  function renderColor({ slot, title, color }: Group) {
    const target = slot as 'hairColor' | 'eyeColor' | 'clothColor';
    const labelId = `grp-${slot}`;
    const rares: RareColor[] = items(slot).map((e) => ({ id: e.id, label: e.label, requiredRank: e.requiredRank, unlocked: isUnlocked(e.id, e.requiredRank) }));
    return (
      <div className="space-y-2" key={slot}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id={labelId} className="text-sm font-semibold text-slate-200">{title}</h3>
          <span className="text-xs text-slate-300">Raras: {counter([slot])}</span>
        </div>
        <ColorSwatches
          labelId={labelId}
          idBase={`sw-${slot}`}
          value={draft[target]}
          presets={color!.presets}
          rares={rares}
          rareHint={color!.rareHint}
          clanColor={clanColor}
          clanName={clanName}
          disabled={pending}
          onPick={(v) => pickColor(target, v, [...color!.presets, ...rares.map((r) => ({ value: r.id, label: r.label }))].find((x) => x.value === v)?.label ?? v)}
          onLockedClick={(r) => lockedClick(slot, { id: r.id, label: r.label, requiredRank: r.requiredRank })}
          onPreview={(r) => showPreview(slot, r ? { id: r.id, label: r.label, requiredRank: r.requiredRank } : null)}
          onKeyDown={(e) => { onGroupKey(e); if (e.key === 'Escape') showPreview(slot, null); }}
        />
        {slot === 'hairColor' ? (
          <div>
            <label htmlFor="hair-hex" className="block text-sm">Hex do cabelo</label>
            <input
              id="hair-hex"
              value={hexText}
              placeholder="#RRGGBB"
              maxLength={7}
              onChange={(e) => {
                const v = e.target.value;
                setHexText(v);
                if (HEX.test(v)) { setError(null); setDraft((d) => ({ ...d, hairColor: v.toUpperCase() })); }
              }}
              aria-invalid={hexText !== '' && !HEX.test(hexText)}
              className="mt-1 w-32 rounded-md border-2 border-slate-600 bg-slate-800 px-2 py-1 font-mono text-sm"
            />
          </div>
        ) : null}
      </div>
    );
  }

  const next = nextOf(rank);
  const pct = historicalXp != null && nextRankXp ? Math.min(100, (historicalXp / nextRankXp) * 100) : 0;
  const active = TABS.find((t) => t.key === tab)!;

  function onTabKey(e: KeyboardEvent<HTMLDivElement>) {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    const i = TABS.findIndex((t) => t.key === document.activeElement?.getAttribute('data-tab'));
    if (i < 0) return;
    e.preventDefault();
    const n = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : (i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + TABS.length) % TABS.length;
    tabRefs.current[TABS[n]!.key]?.focus();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]" onKeyDown={(e) => { if (e.key === 'Escape' && preview) showPreview(active.groups[0]!.slot, null); }}>
      <section aria-label="Pré-visualização" className="sticky top-0 z-10 flex flex-col items-center gap-3 bg-slate-950/90 py-2 backdrop-blur lg:top-4 lg:self-start lg:bg-transparent lg:py-0 lg:backdrop-blur-none">
        <motion.div
          key={pulse}
          animate={!reduce && pulse ? { scale: [1, 1.03, 1] } : undefined}
          transition={{ duration: 0.3 }}
          style={reduce ? undefined : { rotateX: rx, rotateY: ry, transformPerspective: 800 }}
          onPointerMove={(e) => {
            if (reduce) return;
            const r = e.currentTarget.getBoundingClientRect();
            ry.set(((e.clientX - r.left) / r.width - 0.5) * 12);
            rx.set(-((e.clientY - r.top) / r.height - 0.5) * 12);
          }}
          onPointerLeave={() => {
            rx.set(0);
            ry.set(0);
          }}
          className="relative"
        >
          <motion.div key={equip} initial={reduce || !equip ? false : { scale: 0.96, opacity: 0.85 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.18 }}>
            <RpgAvatar
              config={shown}
              rank={rank}
              unlockRank={unlockRank}
              clanColor={clanColor}
              size={280}
              idPrefix="editor"
              isLeader={isLeader}
              className="h-auto w-[200px] lg:w-[280px]"
            />
          </motion.div>
          {preview ? (
            <p
              data-testid="preview-strip"
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-5 bottom-6 flex items-center justify-center gap-1 rounded-sm border border-gold-400/60 bg-slate-950/85 px-2 py-1 text-xs text-slate-100"
            >
              <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="#fff" /><path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="#fff" strokeWidth="1.8" /></svg>
              Prévia: requer {RANK_INFO[preview.required].label}
            </p>
          ) : null}
          <AnimatePresence>
            {!reduce && equip ? (
              <motion.span key={equip} aria-hidden="true" className="pointer-events-none absolute inset-0" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.4 }}>
                {Array.from({ length: 6 }, (_, i) => (
                  <motion.span
                    key={i}
                    className="absolute left-1/2 top-1/2 h-2 w-2 rounded-full bg-gold-400"
                    initial={{ x: 0, y: 0 }}
                    animate={{ x: Math.cos((i * Math.PI) / 3) * 90, y: Math.sin((i * Math.PI) / 3) * 90 }}
                    transition={{ duration: 0.4 }}
                  />
                ))}
              </motion.span>
            ) : null}
          </AnimatePresence>
        </motion.div>
        <RankBadge rank={rank} />
        <p className="font-semibold">{userName}</p>
        {historicalXp != null ? (
          <XpBar historicalXp={historicalXp} nextRank={next} nextRankXp={nextRankXp ?? null} percent={pct} />
        ) : null}
        <p aria-live="polite" className="sr-only" data-testid="avatar-live">{live}</p>
      </section>

      <section aria-label="Itens" className="min-w-0">
        {catalog.length === 0 ? (
          <div className="mb-3"><Alert tone="warn">Não foi possível carregar os itens novos. Mostrando o catálogo básico.</Alert></div>
        ) : null}
        <div className="grid gap-4 lg:grid-cols-[190px_1fr]">
          <div
            role="tablist"
            aria-label="Categorias"
            onKeyDown={onTabKey}
            className="flex snap-x gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible"
          >
            {TABS.map((t) => {
              const { open, total } = countOf(t.groups.map((g) => g.slot));
              const on = tab === t.key;
              return (
                <button
                  key={t.key}
                  ref={(el) => { tabRefs.current[t.key] = el; }}
                  data-tab={t.key}
                  role="tab"
                  id={`tab-${t.key}`}
                  type="button"
                  aria-selected={on}
                  aria-controls={`panel-${t.key}`}
                  aria-label={`${t.label}: ${open} de ${total} liberados`}
                  tabIndex={on ? 0 : -1}
                  onClick={() => { setPreview(null); setTab(t.key); }}
                  className={`min-h-10 shrink-0 snap-start rounded-md border-2 px-3 py-1 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${on ? 'border-gold-400 text-gold-300' : 'border-slate-600 text-slate-300'}`}
                >
                  <span className="block">{t.label}</span>
                  <span aria-hidden="true" className="block text-xs text-slate-300">{open} de {total} liberados</span>
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            id={`panel-${active.key}`}
            aria-labelledby={`tab-${active.key}`}
            aria-busy={pending}
            className="panel-rpg space-y-5 p-3 lg:max-h-[560px] lg:overflow-y-auto"
          >
            {active.groups.map((g) => (g.color ? renderColor(g) : renderItems(g)))}
          </div>
        </div>

        {notice ? <p role="status" className="mt-3 text-sm text-amber-200">{notice}</p> : null}
        {error ? <div ref={errorRef} tabIndex={-1} className="mt-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"><Alert>{error}</Alert></div> : null}

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className={btnGhost} disabled={!dirty || pending} onClick={() => applyDraft(savedState)}>
            Desfazer
          </button>
          <button type="button" className={`${btnRpg} bg-amber-400 !text-slate-950 hover:!bg-amber-300`} disabled={!dirty || pending} onClick={save}>
            {pending ? 'Salvando...' : 'Salvar alterações'}
          </button>
        </div>
      </section>
    </div>
  );
}

/** Fragmento com nó opcional antes (divisor de patente) sem perder a `key`. */
function FragmentWith({ before, children }: { before: ReactNode; children: ReactNode }) {
  return <>{before}{children}</>;
}
