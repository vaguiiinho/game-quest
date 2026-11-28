'use client';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { useMemo, useState, useTransition, type KeyboardEvent } from 'react';
import { updateAvatarAction } from '@/lib/actions/gameplay';
import type { AvatarConfig, CatalogItem } from '@/lib/api/types';
import { RANK_INFO, rankAtLeast, nextRank as nextOf, type PlayerRank } from '@/lib/rank';
import { messageForCode } from '@/lib/errors/messages';
import { Alert } from '@/components/ui-rpg/Field';
import { RankBadge } from '@/components/ui-rpg/RankBadge';
import { useToast } from '@/components/ui-rpg/Toast';
import { XpBar } from '@/components/ui-rpg/XpBar';
import { btnGhost, btnRpg } from '@/components/ui-rpg/styles';
import { SPRING } from '@/lib/motion';
import { AvatarCardFrame } from './AvatarCardFrame';
import { AvatarPartButton } from './AvatarPartButton';
import { itemsBySlot, normalizeSlot, sanitizeConfig, type AvatarSlot } from './catalog';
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

const SWATCHES = ['#4A2C17', '#2B1B10', '#0F0F0F', '#8B5A2B', '#C68642', '#E5C07B', '#B7410E', '#9CA3AF', '#F3F4F6', '#3B82F6', '#10B981', '#EC4899'];

type SectionKey = 'outfit' | 'team' | 'face' | 'hair' | 'gear' | 'accessory' | 'frame';
const SECTIONS: { key: SectionKey; label: string }[] = [
  { key: 'outfit', label: 'Roupa' },
  { key: 'team', label: 'Cores da equipe' },
  { key: 'face', label: 'Rosto' },
  { key: 'hair', label: 'Cabelo' },
  { key: 'gear', label: 'Chapéus e capas' },
  { key: 'accessory', label: 'Acessórios' },
  { key: 'frame', label: 'Moldura' },
];

const OPTIONAL: AvatarSlot[] = ['marking', 'headwear', 'cape'];

function onGroupKey(e: KeyboardEvent<HTMLDivElement>) {
  const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
  if (!keys.includes(e.key)) return;
  const btns = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button[role="radio"],button[role="checkbox"]')).filter((b) => b.getAttribute('aria-disabled') !== 'true');
  const i = btns.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0 || btns.length === 0) return;
  e.preventDefault();
  const n = e.key === 'Home' ? 0 : e.key === 'End' ? btns.length - 1 : (i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length;
  btns[n]?.focus();
}

export function AvatarEditor({ initial, rank, userName, clanColor, clanName, isLeader = false, historicalXp, nextRankXp, catalog }: Props) {
  const reduce = useReducedMotion();
  const saved = useMemo(() => sanitizeConfig(initial, rank), [initial, rank]);
  const [draft, setDraft] = useState<AvatarConfig>(saved);
  const [savedState, setSavedState] = useState<AvatarConfig>(saved);
  const [section, setSection] = useState<SectionKey>('outfit');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [equip, setEquip] = useState(0);
  const [pulse, setPulse] = useState(0);
  const [pending, start] = useTransition();
  const toast = useToast();

  const rx = useSpring(useMotionValue(0), SPRING);
  const ry = useSpring(useMotionValue(0), SPRING);

  const unlockedById = useMemo(() => {
    const m = new Map<string, boolean>();
    for (const i of catalog) m.set(i.itemId, i.unlocked);
    return m;
  }, [catalog]);
  const isUnlocked = (id: string, req: PlayerRank) => unlockedById.get(id) ?? rankAtLeast(rank, req);
  const dirty = JSON.stringify(draft) !== JSON.stringify(savedState);

  const items = (slot: AvatarSlot) => {
    const fromApi = catalog.filter((i) => normalizeSlot(i.slot) === slot);
    if (fromApi.length === 0) return itemsBySlot(slot).map((e) => ({ id: e.id, label: e.label, requiredRank: e.requiredRank }));
    return fromApi.map((i) => ({ id: i.itemId, label: i.label, requiredRank: i.requiredRank }));
  };

  function select(slot: AvatarSlot, id: string | null) {
    setError(null);
    setNotice(null);
    setEquip((n) => n + 1);
    setDraft((d) => {
      if (slot === 'accessory') {
        if (id == null) return d;
        if (d.accessories.includes(id)) return { ...d, accessories: d.accessories.filter((a) => a !== id) };
        if (d.accessories.length >= 3) return d;
        return { ...d, accessories: [...d.accessories, id] };
      }
      return { ...d, [slot]: id } as AvatarConfig;
    });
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
        if (res.code === 'ITEM_LOCKED' || res.code === 'ITEM_NOT_FOUND') setDraft(before);
      }
    });
  }

  function current(slot: AvatarSlot): string | null {
    return (draft[slot as keyof AvatarConfig] as string | null | undefined) ?? null;
  }

  function preview(slot: AvatarSlot, id: string, req: PlayerRank, unlocked: boolean) {
    const cfg: AvatarConfig = slot === 'accessory' ? { ...draft, accessories: [id] } : ({ ...draft, [slot]: id } as AvatarConfig);
    return <RpgAvatar config={cfg} rank={unlocked ? rank : req} clanColor={clanColor} size={56} title={id} idPrefix={`pv-${id}`} />;
  }

  function renderGroup({ slot, title, noneLabel, wide }: { slot: AvatarSlot; title: string; noneLabel?: string; wide?: boolean }) {
    const multi = slot === 'accessory';
    const labelId = `grp-${slot}`;
    const optional = OPTIONAL.includes(slot);
    return (
      <div className="space-y-2">
        <h3 id={labelId} className="text-sm font-semibold text-slate-200">{title}</h3>
        <div role={multi ? 'group' : 'radiogroup'} aria-labelledby={labelId} onKeyDown={onGroupKey} className={wide ? 'space-y-2' : 'grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2'}>
          {optional ? (
            <AvatarPartButton
              role="radio"
              label={noneLabel ?? 'Nenhum'}
              selected={current(slot) == null}
              locked={false}
              requiredRank="NOVICE"
              descId={`desc-none-${slot}`}
              onSelect={() => select(slot, null)}
            >
              <svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="#94A3B8" strokeWidth="2" /><path d="M6 18L18 6" stroke="#94A3B8" strokeWidth="2" /></svg>
            </AvatarPartButton>
          ) : null}
          {items(slot).map((it) => {
            const unlocked = isUnlocked(it.id, it.requiredRank);
            const selected = multi ? draft.accessories.includes(it.id) : current(slot) === it.id;
            return (
              <AvatarPartButton
                key={it.id}
                role={multi ? 'checkbox' : 'radio'}
                label={it.label}
                selected={selected}
                locked={!unlocked}
                requiredRank={it.requiredRank}
                descId={`desc-${it.id}`}
                wide={wide}
                onSelect={() => select(slot, it.id)}
                onLockedClick={() => setNotice(`Requer ${RANK_INFO[it.requiredRank].label}`)}
              >
                {preview(slot, it.id, it.requiredRank, unlocked)}
              </AvatarPartButton>
            );
          })}
        </div>
        {multi ? <p className="text-xs text-slate-400" aria-live="polite">{draft.accessories.length} de 3 acessórios selecionados</p> : null}
      </div>
    );
  }

  const next = nextOf(rank);
  const pct = historicalXp != null && nextRankXp ? Math.min(100, (historicalXp / nextRankXp) * 100) : 0;

  const body: Record<SectionKey, React.ReactNode> = {
    outfit: renderGroup({ slot: 'outfit', title: 'Patente (Roupas)', wide: true }),
    team: (
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Cores da equipe</h3>
        <div className="flex items-center gap-3">
          <span
            role="img"
            aria-label={clanName ? `Cor da equipe: ${clanName}` : 'Sem equipe'}
            className="h-14 w-14 rounded-md ring-2 ring-gold-400"
            style={{ backgroundColor: clanColor ?? '#64748B' }}
          />
          <p className="text-sm text-slate-300">{clanColor ? 'Definida pelo seu clã' : 'Você ainda não está em um clã'}</p>
        </div>
        <div className="flex gap-2" aria-hidden="true">
          {['Roupa', 'Capuz', 'Capa'].map((l) => (
            <span key={l} className="h-6 w-6 rounded-sm border border-slate-600" style={{ backgroundColor: clanColor ?? '#64748B' }} title={l} />
          ))}
        </div>
      </div>
    ),
    face: (
      <div className="space-y-4">
        {renderGroup({ slot: 'body', title: 'Pele' })}
        {renderGroup({ slot: 'face', title: 'Rosto' })}
        {renderGroup({ slot: 'marking', title: 'Marcas', noneLabel: 'Nenhuma' })}
      </div>
    ),
    hair: (
      <div className="space-y-4">
        {renderGroup({ slot: 'hair', title: 'Estilo' })}
        <div>
          <p className="mb-2 text-sm font-medium">Cor do cabelo</p>
          <div className="flex flex-wrap gap-2">
            {SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Cor ${c}`}
                aria-pressed={draft.hairColor.toLowerCase() === c.toLowerCase()}
                onClick={() => setDraft((d) => ({ ...d, hairColor: c }))}
                className={`h-10 w-10 rounded-md border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 ${draft.hairColor.toLowerCase() === c.toLowerCase() ? 'border-gold-400' : 'border-slate-600'}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <label htmlFor="hair-hex" className="mt-3 block text-sm">Hex do cabelo</label>
          <input
            id="hair-hex"
            value={draft.hairColor}
            onChange={(e) => setDraft((d) => ({ ...d, hairColor: e.target.value }))}
            aria-invalid={!/^#[0-9A-Fa-f]{6}$/.test(draft.hairColor)}
            className="mt-1 w-32 rounded-md border-2 border-slate-600 bg-slate-800 px-2 py-1 font-mono text-sm"
          />
        </div>
      </div>
    ),
    gear: (
      <div className="space-y-4">
        {renderGroup({ slot: 'headwear', title: 'Chapéus', noneLabel: 'Nenhum' })}
        {renderGroup({ slot: 'cape', title: 'Capas', noneLabel: 'Nenhuma' })}
      </div>
    ),
    accessory: renderGroup({ slot: 'accessory', title: 'Acessórios (máx. 3)' }),
    frame: renderGroup({ slot: 'frame', title: 'Moldura' }),
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <section aria-label="Pré-visualização" className="flex flex-col items-center gap-3 lg:sticky lg:top-4 lg:self-start">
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
          <AvatarCardFrame rank={rank} isLeader={isLeader}>
            <motion.div key={equip} initial={reduce || !equip ? false : { scale: 0.96, opacity: 0.85 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.18 }}>
              <RpgAvatar config={draft} rank={rank} clanColor={clanColor} size={280} idPrefix="editor" isLeader={false} />
            </motion.div>
          </AvatarCardFrame>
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
      </section>

      <section aria-label="Itens" className="min-w-0">
        <div role="tablist" aria-label="Categorias" className="mb-4 flex flex-wrap gap-2 lg:hidden">
          {SECTIONS.map((t) => (
            <button
              key={t.key}
              role="tab"
              type="button"
              aria-selected={section === t.key}
              onClick={() => setSection(t.key)}
              className={`min-h-10 rounded-md border-2 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 ${section === t.key ? 'border-gold-400 text-gold-300' : 'border-slate-600 text-slate-300'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-4">
          {SECTIONS.map((t) => (
            <div
              key={t.key}
              role="region"
              aria-label={t.label}
              className={`panel-rpg p-3 lg:max-h-[560px] lg:overflow-y-auto ${section === t.key ? '' : 'hidden lg:block'} ${t.key === 'outfit' ? 'lg:col-span-2' : ''}`}
            >
              {body[t.key]}
            </div>
          ))}
        </div>

        {notice ? <p role="status" className="mt-3 text-sm text-amber-200">{notice}</p> : null}
        {error ? <div className="mt-4"><Alert>{error}</Alert></div> : null}

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className={btnGhost} disabled={!dirty || pending} onClick={() => setDraft(savedState)}>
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
