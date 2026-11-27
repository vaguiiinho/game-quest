import { PublishQuestButton, QuestFormDialog } from '@/features/organizer/QuestFormDialog';
import { OrganizerSeasonHeader } from '@/components/hud/OrganizerNav';
import { StatusBadge } from '@/components/ui-rpg/PageHeader';
import { StateBlock } from '@/components/ui-rpg/StateBlock';
import Link from 'next/link';
import { formatDateTime } from '@/lib/format';
import { getQuest, getSeason, listQuests } from '@/lib/api/reads';
import type { QuestScope } from '@/lib/api/types';

export default async function OrganizerQuestsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ scope?: string }> }) {
  const [{ id }, { scope }] = await Promise.all([params, searchParams]);
  const filter = scope === 'INDIVIDUAL_GLOBAL' || scope === 'CLAN_COLLECTIVE' ? (scope as QuestScope) : undefined;
  const [season, quests] = await Promise.all([getSeason(id), listQuests(id, filter)]);
  const drafts = await Promise.all(quests.filter((q) => q.status === 'DRAFT').map(async (q) => (await getQuest(q.questId)).data));
  const draftById = new Map(drafts.filter((d) => d != null).map((d) => [d.questId, d]));

  return (
    <>
      <OrganizerSeasonHeader id={id} name={season.name} status={season.status} current="quests" />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filtro" className="flex gap-3 text-sm">
          <Link href={`/organizer/seasons/${id}/quests`} className="text-indigo-400 hover:underline">Todas</Link>
          <Link href={`/organizer/seasons/${id}/quests?scope=INDIVIDUAL_GLOBAL`} className="text-indigo-400 hover:underline">Globais</Link>
          <Link href={`/organizer/seasons/${id}/quests?scope=CLAN_COLLECTIVE`} className="text-indigo-400 hover:underline">Do clã</Link>
        </nav>
        {season.status !== 'CLOSED' ? <QuestFormDialog seasonId={id} /> : null}
      </div>
      {quests.length === 0 ? (
        <StateBlock kind="empty" title="Nenhuma missão" description="Crie a primeira missão da temporada." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Missões da temporada</caption>
            <thead className="text-slate-400"><tr><th scope="col" className="py-2">Título</th><th scope="col">Escopo</th><th scope="col">XP</th><th scope="col">Prazo</th><th scope="col">Status</th><th scope="col">Ações</th></tr></thead>
            <tbody>
              {quests.map((q) => {
                const full = draftById.get(q.questId);
                return (
                  <tr key={q.questId} className="border-t border-slate-700">
                    <th scope="row" className="py-2 font-medium">{q.title}</th>
                    <td>{q.scope === 'INDIVIDUAL_GLOBAL' ? 'Global' : 'Clã'}</td>
                    <td className="font-mono">{q.baseXp}</td>
                    <td>{formatDateTime(q.deadline)}</td>
                    <td><StatusBadge status={q.status} /></td>
                    <td className="flex flex-wrap gap-2 py-2">
                      {q.status === 'DRAFT' && full ? <QuestFormDialog seasonId={id} quest={full} /> : null}
                      {q.status === 'DRAFT' ? <PublishQuestButton seasonId={id} questId={q.questId} /> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
