import type { CSSProperties } from 'react';
import Link from 'next/link';
import { pillFor, StatusPill } from '@/components/ui-rpg/StatusPill';
import { XpRibbon } from '@/components/ui-rpg/XpRibbon';
import { formatDateTime } from '@/lib/format';
import { isFuture } from '@/lib/time';
import type { QuestListItem } from '@/lib/api/types';

type Props = {
  seasonId: string;
  quest: QuestListItem;
  /** Missão de clã e o jogador não é o líder. */
  lockedForMe?: boolean;
  /** O clã do jogador está sem líder (R13'). */
  clanWithoutLeader?: boolean;
  clanColor?: string;
};

/** Card de missão: o card inteiro é um único link (foco visível no card). Entrada animada vem de `MotionList`. */
export function QuestCard({ seasonId, quest, lockedForMe, clanWithoutLeader, clanColor }: Props) {
  const clan = quest.scope === 'CLAN_COLLECTIVE';
  const status = pillFor(quest.mySubmissionStatus, !isFuture(quest.deadline));
  const lock = clanWithoutLeader ? 'Clã sem líder' : lockedForMe ? 'Somente o líder envia' : null;
  const style = (clan && clanColor ? { '--clan': clanColor } : { '--clan': '#EF4444' }) as CSSProperties;
  return (
    <Link
      href={`/s/${seasonId}/quests/${quest.questId}`}
      style={style}
      data-testid={`quest-${quest.questId}`}
      className={`group/card relative flex min-h-[148px] flex-col rounded-lg border-2 bg-slate-900 p-4 pr-20 transition duration-[var(--duration-fast)] ease-game hover:-translate-y-0.5 hover:glow-clan focus-visible:glow-clan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
        clan ? 'border-[var(--clan)]' : 'border-red-500/60'
      }`}
    >
      <XpRibbon xp={quest.baseXp} scope={clan ? 'CLAN' : 'GLOBAL'} clanColor={clanColor} />
      <h3 className="line-clamp-2 font-display text-base font-semibold text-slate-100">{quest.title}</h3>
      <p className="mt-1 text-sm text-slate-400">
        prazo <time dateTime={quest.deadline}>{formatDateTime(quest.deadline)}</time>
        {quest.allowLate ? ' · aceita atraso' : ''}
      </p>
      <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-3 text-xs">
        <StatusPill status={status} />
        <span className="flex flex-col items-end gap-0.5 text-slate-300">
          {quest.requiresEvidence ? (
            <span className="inline-flex items-center gap-1">
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
                <path d="M2 5h3l1-2h4l1 2h3v8H2z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                <circle cx="8" cy="9" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.4" />
              </svg>
              Exige evidência
            </span>
          ) : null}
          {lock ? (
            <span className="inline-flex items-center gap-1 text-amber-200">
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
                <rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor" />
                <path d="M5 7V5a3 3 0 016 0v2" fill="none" stroke="currentColor" strokeWidth="1.6" />
              </svg>
              {lock}
            </span>
          ) : null}
        </span>
      </div>
    </Link>
  );
}
