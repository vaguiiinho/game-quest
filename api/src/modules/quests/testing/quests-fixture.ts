import { FakeObjectStorage, FixedClock } from '../../../shared/testing';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { CreateQuestUseCase } from '../application/use-cases/create-quest.use-case';
import { GetQuestUseCase } from '../application/use-cases/get-quest.use-case';
import { GetSubmissionUseCase } from '../application/use-cases/get-submission.use-case';
import { ListQuestsUseCase } from '../application/use-cases/list-quests.use-case';
import { PublishQuestUseCase } from '../application/use-cases/publish-quest.use-case';
import { RequestEvidenceUploadUseCase } from '../application/use-cases/request-evidence-upload.use-case';
import { SubmitClanQuestUseCase } from '../application/use-cases/submit-clan-quest.use-case';
import { SubmitIndividualQuestUseCase } from '../application/use-cases/submit-individual-quest.use-case';
import { UpdateQuestUseCase } from '../application/use-cases/update-quest.use-case';
import type { SeasonInfo } from '../application/ports/season-lookup.port';
import {
  InMemoryQuestRepository,
  InMemorySeasonLookup,
  InMemorySubmissionRepository,
} from '../infrastructure/in-memory/in-memory-quest-repositories';

const id = (): string => UniqueEntityId.create().value;

export function buildQuestsFixture() {
  const clock = new FixedClock('2026-03-10T12:00:00.000Z');
  const quests = new InMemoryQuestRepository();
  const submissions = new InMemorySubmissionRepository();
  const lookup = new InMemorySeasonLookup();
  const storage = new FakeObjectStorage();
  const deps = { quests, submissions, seasons: lookup, storage, clock };

  const organizerId = id();
  const season: SeasonInfo = {
    id: id(),
    organizerId,
    status: 'ACTIVE',
    latePenaltyPercent: 20,
    maxBonusPercent: 50,
    maxBonusXp: null,
  };
  lookup.seasons.set(season.id, season);
  const clanA = id();
  const clanB = id();
  lookup.clanNames.set(clanA, 'Fênix');
  lookup.clanNames.set(clanB, 'Dragão');

  const addMember = (
    name: string,
    clanId: string,
    opts: { leader?: boolean; redCardUntil?: Date } = {},
  ) => {
    const member = {
      id: id(),
      userId: id(),
      seasonId: season.id,
      clanId,
      isWeeklyLeader: opts.leader ?? false,
      redCardUntil: opts.redCardUntil ?? null,
    };
    lookup.members.push(member);
    lookup.userNames.set(member.userId, name);
    return member;
  };

  const ana = addMember('Ana', clanA, { leader: true });
  const caio = addMember('Caio', clanA);
  const bia = addMember('Bia', clanB);

  /** Registra um upload no storage fake e devolve a chave. */
  const uploadFor = (userId: string, seasonId = season.id): string => {
    const key = `seasons/${seasonId}/submissions/${userId}/${id()}.png`;
    storage.uploaded.add(key);
    return key;
  };

  const createQuest = new CreateQuestUseCase(quests, lookup, clock);
  return {
    clock,
    quests,
    submissions,
    lookup,
    storage,
    season,
    organizerId,
    clanA,
    clanB,
    ana,
    caio,
    bia,
    uploadFor,
    addMember,
    createQuest,
    updateQuest: new UpdateQuestUseCase(quests, lookup, clock),
    publishQuest: new PublishQuestUseCase(quests, lookup, clock),
    listQuests: new ListQuestsUseCase(quests, submissions, lookup),
    getQuest: new GetQuestUseCase(quests, submissions, lookup, clock),
    requestUpload: new RequestEvidenceUploadUseCase(quests, lookup, storage, clock),
    submitIndividual: new SubmitIndividualQuestUseCase(deps),
    submitClan: new SubmitClanQuestUseCase(deps),
    getSubmission: new GetSubmissionUseCase(submissions, quests, lookup, storage),
    /** Cria (e opcionalmente publica) uma missao valida com prazo 7 dias a frente. */
    async newQuest(
      over: Partial<Parameters<CreateQuestUseCase['execute']>[0]> = {},
      publish = true,
    ): Promise<string> {
      const { questId } = await createQuest.execute({
        actorId: organizerId,
        seasonId: season.id,
        scope: 'INDIVIDUAL_GLOBAL',
        title: 'Missão',
        description: 'desc',
        baseXp: 100,
        deadline: '2026-03-17T12:00:00.000Z',
        allowLate: false,
        requiresEvidence: false,
        ...over,
      });
      if (publish)
        await new PublishQuestUseCase(quests, lookup, clock).execute({
          actorId: organizerId,
          questId,
        });
      return questId;
    },
  };
}

export type QuestsFixture = ReturnType<typeof buildQuestsFixture>;
