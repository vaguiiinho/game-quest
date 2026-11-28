import { PublishQuestButton, QuestFormDialog } from '@/features/organizer/QuestFormDialog';
import { OrganizerSeasonHeader } from '@/components/hud/OrganizerNav';
import { FilterChips } from '@/components/ui-rpg/FilterChips';
import { GamePanel } from '@/components/ui-rpg/GamePanel';
import { RibbonTag } from '@/components/ui-rpg/RibbonTag';
import { StatusBadge } from '@/components/ui-rpg/PageHeader';
import { StateBlock } from '@/components/ui-rpg/StateBlock';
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
        <FilterChips
          label="Filtro"
          current={filter ?? 'ALL'}
          items={[
            { key: 'ALL', label: 'Todas', href: `/organizer/seasons/${id}/quests` },
            { key: 'INDIVIDUAL_GLOBAL', label: 'Globais', href: `/organizer/seasons/${id}/quests?scope=INDIVIDUAL_GLOBAL` },
            { key: 'CLAN_COLLECTIVE', label: 'Do clã', href: `/organizer/seasons/${id}/quests?scope=CLAN_COLLECTIVE` },
          ]}
        />
        {season.status !== 'CLOSED' ? <QuestFormDialog seasonId={id} /> : null}
      </div>
      {quests.length === 0 ? (
        <StateBlock kind="empty" title="Nenhuma missão" description="Crie a primeira missão da temporada." />
      ) : (
        <GamePanel as="div" className="overflow-x-auto !p-2">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Missões da temporada</caption>
            <thead className="font-display text-xs uppercase tracking-wider text-gold-300"><tr><th scope="col" className="px-3 py-2">Título</th><th scope="col">Escopo</th><th scope="col">XP</th><th scope="col">Prazo</th><th scope="col">Status</th><th scope="col">Ações</th></tr></thead>
            <tbody>
              {quests.map((q) => {
                const full = draftById.get(q.questId);
                return (
                  <tr key={q.questId} className="border-t border-slate-700 transition-colors hover:bg-slate-800/50 motion-reduce:transition-none">
                    <th scope="row" className="px-3 py-2 font-medium">{q.title}</th>
                    <td><RibbonTag tone={q.scope === 'INDIVIDUAL_GLOBAL' ? 'rose' : 'indigo'}>{q.scope === 'INDIVIDUAL_GLOBAL' ? 'Global' : 'Clã'}</RibbonTag></td>
                    <td className="font-mono text-gold-300">{q.baseXp}</td>
                    <td>{formatDateTime(q.deadline)}</td>
                    <td><StatusBadge status={q.status} /></td>
                    <td className="flex flex-wrap gap-2 px-1 py-2">
                      {q.status === 'DRAFT' && full ? <QuestFormDialog seasonId={id} quest={full} /> : null}
                      {q.status === 'DRAFT' ? <PublishQuestButton seasonId={id} questId={q.questId} /> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </GamePanel>
      )}
    </>
  );
}
