'use client';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useReducer, useRef, useState } from 'react';
import { RpgAvatar } from '@/features/avatar/RpgAvatar';
import { DEFAULT_AVATAR } from '@/features/avatar/catalog';
import type { CSSProperties } from 'react';
import { ClanBanner } from '@/components/ui-rpg/ClanBanner';
import { formatXp } from '@/lib/format';
import { DURATION, EASE_OUT, SPRING } from '@/lib/motion';
import type { Leaderboard } from '@/lib/api/types';
import { boardReducer, initBoard, type LeaderboardUpdate, type Move } from './leaderboard-state';
import { useSeasonEvent, useSocketState } from './SocketProvider';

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
      // guarda o valor exibido: se outro evento interromper, a próxima contagem parte dele
      onUpdate: (v) => {
        from.current = v;
        setShown(Math.round(v));
      },
    });
    return () => controls.stop();
  }, [value, reduce]);
  return <span className="font-mono tabular-nums">{formatXp(reduce ? value : shown)}</span>;
}

const TAGS: Record<number, { text: string; cls: string }> = {
  1: { text: 'TOP', cls: 'border-medal-gold text-medal-gold' },
  2: { text: '2º', cls: 'border-medal-silver text-medal-silver' },
  3: { text: '3º', cls: 'border-medal-bronze text-medal-bronze' },
};

function PositionTag({ position }: { position: number }) {
  const t = TAGS[position];
  if (!t) return null;
  return (
    <span aria-hidden="true" className={`rounded-sm border px-1.5 text-[10px] font-bold tracking-widest ${t.cls}`}>
      {t.text}
    </span>
  );
}

function MoveArrow({ move }: { move?: Move }) {
  if (!move) return null;
  return (
    <span aria-hidden="true" data-testid="move-arrow" className={`text-sm font-bold ${move === 'up' ? 'text-emerald-300' : 'text-rose-300'}`}>
      {move === 'up' ? '↑' : '↓'}
    </span>
  );
}

export function LiveLeaderboard({ seasonId, initial, myClanId, myMemberId, myUserId }: Props) {
  const reduce = useReducedMotion() ?? false;
  const { connected } = useSocketState();
  const [tab, setTab] = useState<'clans' | 'members'>('clans');
  const [board, dispatch] = useReducer(boardReducer, initial, initBoard);
  // Dados novos do servidor (router.refresh, reconexão) substituem o estado acumulado pelos eventos.
  if (board.source !== initial) dispatch({ type: 'reset', source: initial });
  const { clans, members, moves } = board;
  const [award, setAward] = useState<{ id: number; amount: number; target: string } | null>(null);
  const seq = useRef(0);
  const maxClanXp = Math.max(1, ...clans.map((c) => c.totalXp));

  useEffect(() => {
    if (Object.keys(moves).length === 0) return;
    const timer = setTimeout(() => dispatch({ type: 'clear-moves' }), 2000);
    return () => clearTimeout(timer);
  }, [moves]);

  useEffect(() => {
    if (!award) return;
    const timer = setTimeout(() => setAward(null), reduce ? 2000 : 1000);
    return () => clearTimeout(timer);
  }, [award, reduce]);

  useSeasonEvent<LeaderboardUpdate>('leaderboard:updated', (update) => {
    if (update.seasonId === seasonId) dispatch({ type: 'update', update });
  });

  useSeasonEvent<XpAwarded>('xp:awarded', (p) => {
    if (p.seasonId !== seasonId) return;
    const mine = (myMemberId && p.memberId === myMemberId) || (myUserId && p.userId === myUserId) || (p.memberId == null && p.clanId === myClanId);
    if (!mine) return;
    setAward({ id: ++seq.current, amount: p.amount, target: p.memberId ?? p.clanId });
  });

  const spring = reduce ? { duration: 0 } : SPRING;
  const barTransition = reduce ? { duration: 0 } : { duration: DURATION.slow, ease: EASE_OUT };

  return (
    <section aria-label="Ranking" className="panel-rpg p-3">
      <div className="mb-3 flex items-center justify-between">
        <div role="tablist" aria-label="Tipo de ranking" className="flex gap-1">
          {(['clans', 'members'] as const).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`min-h-10 rounded-md px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 ${tab === t ? 'bg-slate-800 text-gold-300' : 'text-slate-300'}`}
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

      {award ? (
        <p aria-live="polite" className="mb-2 text-right font-mono text-sm text-gold-300">
          {award.amount >= 0 ? '+' : ''}
          {award.amount} XP
        </p>
      ) : null}

      {(tab === 'clans' ? clans.length : members.length) === 0 ? (
        <p className="py-4 text-center text-sm text-slate-400">Placar zerado: seja o primeiro a pontuar!</p>
      ) : (
        <ol className="space-y-2">
          {tab === 'clans'
            ? clans.map((c) => {
                const mine = c.clanId === myClanId;
                return (
                  <motion.li
                    key={c.clanId}
                    layout={!reduce}
                    transition={spring}
                    data-testid={`clan-${c.clanId}`}
                    style={{ '--clan': c.colorHex } as CSSProperties}
                    className={`flex min-h-16 items-center gap-3 rounded-md border-2 border-[var(--clan)]/70 bg-[var(--clan)]/10 px-3 py-2 ${
                      c.position === 1 || mine ? 'glow-clan' : ''
                    } ${award?.target === c.clanId ? 'ring-2 ring-gold-400' : ''}`}
                  >
                    <span className="w-9 shrink-0 text-center font-display text-2xl font-bold tabular-nums text-slate-100">{c.position}º</span>
                    <span aria-hidden="true" className="shrink-0">
                      <ClanBanner variant="shield" size="sm" name={c.name} colorHex={c.colorHex} crestUrl={c.crestUrl} highlighted={mine} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold">{c.name}</span>
                        <span className="flex items-center gap-1">
                          <MoveArrow move={moves[c.clanId]} />
                          <PositionTag position={c.position} />
                        </span>
                      </div>
                      <div className="my-1 h-2.5 overflow-hidden rounded-full border border-[var(--clan)]/60 bg-slate-800" aria-hidden="true">
                        <motion.div
                          className="h-full rounded-full bg-[var(--clan)]"
                          initial={false}
                          animate={{ width: `${Math.round((c.totalXp / maxClanXp) * 100)}%` }}
                          transition={barTransition}
                        />
                      </div>
                      <p className="flex justify-between text-xs text-slate-300">
                        <span>
                          <AnimatedXp value={c.totalXp} reduce={reduce} /> XP
                        </span>
                        <span>
                          {c.memberCount} {c.memberCount === 1 ? 'jogador' : 'jogadores'}
                        </span>
                      </p>
                    </div>
                  </motion.li>
                );
              })
            : members.map((m) => (
                <motion.li
                  key={m.memberId}
                  layout={!reduce}
                  transition={spring}
                  data-testid={`member-${m.memberId}`}
                  className={`flex items-center gap-3 rounded-md border-2 px-3 py-1.5 ${m.memberId === myMemberId ? 'border-gold-400/70 bg-slate-800' : 'border-slate-700'} ${award?.target === m.memberId ? 'ring-2 ring-gold-400' : ''}`}
                >
                  <span className="w-9 shrink-0 text-center font-display text-xl font-bold tabular-nums text-slate-100">{m.position}º</span>
                  <RpgAvatar config={DEFAULT_AVATAR} rank={m.rank} size={32} isLeader={m.isWeeklyLeader} title={`Avatar de ${m.name}`} idPrefix={`lb-${m.memberId}`} />
                  <span className="truncate text-sm">{m.name}</span>
                  <MoveArrow move={moves[m.memberId]} />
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
