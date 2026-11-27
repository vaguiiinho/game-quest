'use client';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { RpgAvatar } from '@/features/avatar/RpgAvatar';
import { DEFAULT_AVATAR } from '@/features/avatar/catalog';
import { ClanBanner } from '@/components/ui-rpg/ClanBanner';
import { formatXp } from '@/lib/format';
import type { Leaderboard } from '@/lib/api/types';
import { useSeasonEvent, useSocketState } from './SocketProvider';

type LeaderboardUpdate = {
  seasonId: string;
  clans: { clanId: string; totalXp: number }[];
  members: { memberId: string; seasonXp: number }[];
};
type XpAwarded = { seasonId: string; amount: number; memberId: string | null; userId: string | null; clanId: string };

type Props = {
  seasonId: string;
  initial: Leaderboard;
  myClanId: string | null;
  myMemberId?: string | null;
  myUserId?: string | null;
};

function AnimatedXp({ value, reduce }: { value: number; reduce: boolean }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (reduce) {
      from.current = value;
      return;
    }
    const controls = animate(from.current, value, {
      duration: 0.6,
      onUpdate: (v) => setShown(Math.round(v)),
      onComplete: () => {
        from.current = value;
      },
    });
    return () => controls.stop();
  }, [value, reduce]);
  return <span className="font-mono tabular-nums">{formatXp(reduce ? value : shown)}</span>;
}

function rankRows<T extends { position: number }>(rows: T[], xp: (r: T) => number): T[] {
  return [...rows].sort((a, b) => xp(b) - xp(a) || a.position - b.position).map((r, i) => ({ ...r, position: i + 1 }));
}

export function LiveLeaderboard({ seasonId, initial, myClanId, myMemberId, myUserId }: Props) {
  const reduce = useReducedMotion() ?? false;
  const { connected } = useSocketState();
  const [tab, setTab] = useState<'clans' | 'members'>('clans');
  const [clans, setClans] = useState(initial.clans);
  const [members, setMembers] = useState(initial.members);
  const [delta, setDelta] = useState<{ id: number; amount: number } | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const seq = useRef(0);

  useSeasonEvent<LeaderboardUpdate>('leaderboard:updated', (p) => {
    if (p.seasonId !== seasonId) return;
    if (p.clans.length) {
      const byId = new Map(p.clans.map((c) => [c.clanId, c.totalXp]));
      setClans((cur) => rankRows(cur.map((c) => (byId.has(c.clanId) ? { ...c, totalXp: byId.get(c.clanId)! } : c)), (c) => c.totalXp));
    }
    if (p.members.length) {
      const byId = new Map(p.members.map((m) => [m.memberId, m.seasonXp]));
      setMembers((cur) => rankRows(cur.map((m) => (byId.has(m.memberId) ? { ...m, seasonXp: byId.get(m.memberId)! } : m)), (m) => m.seasonXp));
    }
  });

  useSeasonEvent<XpAwarded>('xp:awarded', (p) => {
    if (p.seasonId !== seasonId) return;
    const mine = (myMemberId && p.memberId === myMemberId) || (myUserId && p.userId === myUserId) || (p.memberId == null && p.clanId === myClanId);
    if (!mine) return;
    const id = ++seq.current;
    setDelta({ id, amount: p.amount });
    setFlash(p.memberId ?? p.clanId);
    setTimeout(() => {
      setDelta((d) => (d?.id === id ? null : d));
      setFlash(null);
    }, reduce ? 2000 : 1000);
  });

  const spring = reduce ? { duration: 0 } : { type: 'spring' as const, stiffness: 300, damping: 30 };

  return (
    <section aria-label="Ranking" className="rounded-md border-2 border-slate-600 bg-slate-900 p-3">
      <div className="mb-3 flex items-center justify-between">
        <div role="tablist" aria-label="Tipo de ranking" className="flex gap-1">
          {(['clans', 'members'] as const).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`min-h-10 rounded-md px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${tab === t ? 'bg-slate-800 text-amber-300' : 'text-slate-300'}`}
            >
              {t === 'clans' ? 'Clãs' : 'Jogadores (top 50)'}
            </button>
          ))}
        </div>
        <span className="flex items-center gap-1 text-xs text-slate-300" role="status">
          <span aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-amber-300'}`} />
          {connected ? 'Ao vivo' : 'Reconectando...'}
        </span>
      </div>

      {delta ? (
        <p aria-live="polite" className="mb-2 text-right font-mono text-sm text-amber-300">
          {delta.amount >= 0 ? '+' : ''}
          {delta.amount} XP
        </p>
      ) : null}

      {(tab === 'clans' ? clans.length : members.length) === 0 ? (
        <p className="py-4 text-center text-sm text-slate-400">Placar zerado: seja o primeiro a pontuar!</p>
      ) : (
        <ol className="space-y-1">
          {tab === 'clans'
            ? clans.map((c) => (
                <motion.li
                  key={c.clanId}
                  layout={!reduce}
                  transition={spring}
                  data-testid={`clan-${c.clanId}`}
                  className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${c.clanId === myClanId ? 'bg-slate-800' : ''} ${flash === c.clanId ? 'ring-2 ring-amber-400' : ''}`}
                >
                  <span className="w-6 font-mono text-sm tabular-nums text-slate-400">{c.position}º</span>
                  <ClanBanner name={c.name} colorHex={c.colorHex} highlighted={c.clanId === myClanId} />
                  <span className="ml-auto text-sm">
                    <AnimatedXp value={c.totalXp} reduce={reduce} /> XP
                  </span>
                </motion.li>
              ))
            : members.map((m) => (
                <motion.li
                  key={m.memberId}
                  layout={!reduce}
                  transition={spring}
                  data-testid={`member-${m.memberId}`}
                  className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${m.memberId === myMemberId ? 'bg-slate-800' : ''} ${flash === m.memberId ? 'ring-2 ring-amber-400' : ''}`}
                >
                  <span className="w-6 font-mono text-sm tabular-nums text-slate-400">{m.position}º</span>
                  <RpgAvatar config={DEFAULT_AVATAR} rank={m.rank} size={32} isLeader={m.isWeeklyLeader} title={`Avatar de ${m.name}`} idPrefix={`lb-${m.memberId}`} />
                  <span className="truncate text-sm">{m.name}</span>
                  <span className="ml-auto text-sm">
                    <AnimatedXp value={m.seasonXp} reduce={reduce} /> XP
                  </span>
                </motion.li>
              ))}
        </ol>
      )}
    </section>
  );
}
