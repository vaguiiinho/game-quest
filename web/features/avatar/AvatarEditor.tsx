'use client';
import { useMemo, useState, useTransition } from 'react';
import { updateAvatarAction } from '@/lib/actions/gameplay';
import type { AvatarConfig, CatalogItem } from '@/lib/api/types';
import { RANK_INFO, rankAtLeast, type PlayerRank } from '@/lib/rank';
import { messageForCode } from '@/lib/errors/messages';
import { Alert } from '@/components/ui-rpg/Field';
import { RankBadge } from '@/components/ui-rpg/RankBadge';
import { useToast } from '@/components/ui-rpg/Toast';
import { btnGhost, btnPrimary } from '@/components/ui-rpg/styles';
import { itemsBySlot, normalizeSlot, sanitizeConfig, type AvatarSlot } from './catalog';
import { RpgAvatar } from './RpgAvatar';

type Props = {
  initial: Partial<AvatarConfig>;
  rank: PlayerRank;
  userName: string;
  clanColor?: string;
  catalog: CatalogItem[];
};

const SWATCHES = ['#4A2C17', '#2B1B10', '#0F0F0F', '#8B5A2B', '#C68642', '#E5C07B', '#B7410E', '#9CA3AF', '#F3F4F6', '#3B82F6', '#10B981', '#EC4899'];
const TABS: { slot: AvatarSlot; label: string }[] = [
  { slot: 'body', label: 'Corpo' },
  { slot: 'hair', label: 'Cabelo' },
  { slot: 'outfit', label: 'Roupa' },
  { slot: 'accessory', label: 'Acessórios' },
  { slot: 'frame', label: 'Moldura' },
];

export function AvatarEditor({ initial, rank, userName, clanColor, catalog }: Props) {
  const saved = useMemo(() => sanitizeConfig(initial, rank), [initial, rank]);
  const [draft, setDraft] = useState<AvatarConfig>(saved);
  const [savedState, setSavedState] = useState<AvatarConfig>(saved);
  const [tab, setTab] = useState<AvatarSlot>('body');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();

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

  function select(slot: AvatarSlot, id: string) {
    setError(null);
    setDraft((d) => {
      if (slot === 'accessory') {
        const has = d.accessories.includes(id);
        if (has) return { ...d, accessories: d.accessories.filter((a) => a !== id) };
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
        toast('Avatar salvo', 'success');
      } else {
        setError(res.message ?? messageForCode(res.code));
        if (res.code === 'ITEM_LOCKED' || res.code === 'ITEM_NOT_FOUND') setDraft(before);
      }
    });
  }

  const slotItems = items(tab);

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <section aria-label="Pré-visualização" className="flex flex-col items-center gap-3 rounded-md border-2 border-slate-600 bg-slate-900 p-4 lg:sticky lg:top-4 lg:self-start">
        <RpgAvatar config={draft} rank={rank} clanColor={clanColor} size={280} idPrefix="editor" />
        <RankBadge rank={rank} />
        <p className="font-semibold">{userName}</p>
        <p className="text-xs text-slate-400">Cor da roupa: cor do seu clã{clanColor ? '' : ' (sem temporada: cinza neutro)'}</p>
      </section>
      <section aria-label="Itens">
        <div role="tablist" aria-label="Categorias" className="mb-4 flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.slot}
              role="tab"
              type="button"
              aria-selected={tab === t.slot}
              onClick={() => setTab(t.slot)}
              className={`min-h-10 rounded-md border-2 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${tab === t.slot ? 'border-amber-400 text-amber-300' : 'border-slate-600 text-slate-300'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {(
          <div
            role={tab === 'accessory' ? 'group' : 'radiogroup'}
            aria-label={TABS.find((t) => t.slot === tab)?.label}
            className="grid grid-cols-2 gap-3 sm:grid-cols-3"
          >
            {slotItems.map((it) => {
              const unlocked = isUnlocked(it.id, it.requiredRank);
              const selected = tab === 'accessory' ? draft.accessories.includes(it.id) : draft[tab] === it.id;
              const descId = `desc-${it.id}`;
              return (
                <button
                  key={it.id}
                  type="button"
                  role={tab === 'accessory' ? 'checkbox' : 'radio'}
                  aria-checked={selected}
                  aria-disabled={!unlocked}
                  aria-describedby={!unlocked ? descId : undefined}
                  onClick={unlocked ? () => select(tab, it.id) : undefined}
                  className={`relative flex min-h-24 flex-col items-center gap-1 rounded-md border-2 p-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${selected ? 'border-amber-400 bg-amber-400/10' : 'border-slate-600 bg-slate-800'} ${!unlocked ? 'cursor-not-allowed opacity-60' : ''}`}
                >
                  <span style={!unlocked ? { filter: 'grayscale(1) brightness(.6)' } : undefined}>
                    <RpgAvatar
                      config={previewWith(draft, tab, it.id, rank)}
                      rank={unlocked ? rank : (it.requiredRank)}
                      clanColor={clanColor}
                      size={56}
                      title={it.label}
                      idPrefix={`pv-${it.id}`}
                    />
                  </span>
                  <span>{it.label}</span>
                  {!unlocked ? (
                    <span id={descId} className="text-amber-200">
                      <span aria-hidden="true">🔒 </span>bloqueado: requer {RANK_INFO[it.requiredRank].label} ({RANK_INFO[it.requiredRank].minXp} XP)
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}

        {tab === 'accessory' ? <p className="mt-2 text-xs text-slate-400" aria-live="polite">{draft.accessories.length} de 3 acessórios selecionados</p> : null}

        {tab === 'hair' ? (
          <div className="mt-4">
            <p className="mb-2 text-sm font-medium">Cor do cabelo</p>
            <div className="flex flex-wrap gap-2">
              {SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Cor ${c}`}
                  aria-pressed={draft.hairColor.toLowerCase() === c.toLowerCase()}
                  onClick={() => setDraft((d) => ({ ...d, hairColor: c }))}
                  className={`h-10 w-10 rounded-md border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${draft.hairColor.toLowerCase() === c.toLowerCase() ? 'border-amber-400' : 'border-slate-600'}`}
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
        ) : null}

        {error ? <div className="mt-4"><Alert>{error}</Alert></div> : null}

        <div className="mt-6 flex gap-3">
          <button type="button" className={btnPrimary} disabled={!dirty || pending} onClick={save}>
            {pending ? 'Salvando...' : 'Salvar avatar'}
          </button>
          <button type="button" className={btnGhost} disabled={!dirty || pending} onClick={() => setDraft(savedState)}>
            Desfazer
          </button>
        </div>
      </section>
    </div>
  );
}


function previewWith(draft: AvatarConfig, slot: AvatarSlot, id: string, rank: PlayerRank): AvatarConfig {
  void rank;
  if (slot === 'accessory') return { ...draft, accessories: [id] };
  return { ...draft, [slot]: id } as AvatarConfig;
}
