import Link from 'next/link';
import { StatusBadge } from '@/components/ui-rpg/PageHeader';
import { formatDateTime, formatXp } from '@/lib/format';
import type { QuestListItem } from '@/lib/api/types';

export function QuestCard({ seasonId, quest, lockedForMe }: { seasonId: string; quest: QuestListItem; lockedForMe?: boolean }) {
  return (
    <li className="rounded-md border-2 border-slate-600 bg-slate-900 p-4">
      <Link href={`/s/${seasonId}/quests/${quest.questId}`} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">
        <h3 className="font-semibold text-slate-100">{quest.title}</h3>
        <p className="mt-1 text-sm text-slate-300">
          <span aria-hidden="true">◆ </span>
          <span className="font-mono tabular-nums text-amber-300">{formatXp(quest.baseXp)} XP</span>
          {' · '}prazo <time dateTime={quest.deadline}>{formatDateTime(quest.deadline)}</time>
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
          {quest.requiresEvidence ? <span>Exige evidência</span> : null}
          {quest.allowLate ? <span>Aceita atraso</span> : null}
          {lockedForMe ? <span>Somente o líder envia</span> : null}
          {quest.mySubmissionStatus ? <StatusBadge status={quest.mySubmissionStatus} /> : null}
        </div>
      </Link>
    </li>
  );
}
