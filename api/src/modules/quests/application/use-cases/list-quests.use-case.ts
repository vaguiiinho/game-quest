import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { QuestScope } from '../../domain/quest-scope.vo';
import type { QuestRepository } from '../ports/quest.repository';
import type { SeasonLookup } from '../ports/season-lookup.port';
import type { SubmissionRepository } from '../ports/submission.repository';
import { loadSeasonInfo, resolveActorScope } from '../quest-access';

export type ListQuestsInput = { actorId: string; seasonId: string; scope?: string };
export type ListQuestsOutput = {
  items: {
    questId: string;
    scope: string;
    title: string;
    baseXp: number;
    deadline: string;
    allowLate: boolean;
    requiresEvidence: boolean;
    status: string;
    mySubmissionStatus: string | null;
    mySubmissionId: string | null;
  }[];
};

export class ListQuestsUseCase {
  constructor(
    private readonly quests: QuestRepository,
    private readonly submissions: SubmissionRepository,
    private readonly seasons: SeasonLookup,
  ) {}

  async execute(input: ListQuestsInput): Promise<ListQuestsOutput> {
    const season = await loadSeasonInfo(this.seasons, input.seasonId);
    const actor = await resolveActorScope(this.seasons, season, input.actorId);
    const scope = input.scope === undefined ? undefined : QuestScope.create(input.scope).value;

    const quests = await this.quests.findBySeason(UniqueEntityId.restore(season.id), {
      scope,
      status: actor.role === 'PARTICIPANT' ? 'PUBLISHED' : undefined,
    });
    quests.sort((a, b) => a.deadline.value.getTime() - b.deadline.value.getTime());

    const mine =
      actor.role === 'PARTICIPANT'
        ? await this.submissions.findMine(
            quests.map((q) => q.id),
            UniqueEntityId.restore(actor.member.id),
            UniqueEntityId.restore(actor.member.clanId),
          )
        : [];

    return {
      items: quests.map((quest) => {
        // `findMine` devolve do mais recente para o mais antigo: a primeira da missao e a vigente.
        const submission = mine.find((s) => s.questId.equals(quest.id));
        return {
          questId: quest.id.value,
          scope: quest.scope.value,
          title: quest.title.value,
          baseXp: quest.baseXp.value,
          deadline: quest.deadline.value.toISOString(),
          allowLate: quest.allowLate,
          requiresEvidence: quest.requiresEvidence,
          status: quest.status,
          mySubmissionStatus: submission?.status ?? null,
          mySubmissionId: submission?.id.value ?? null,
        };
      }),
    };
  }
}
