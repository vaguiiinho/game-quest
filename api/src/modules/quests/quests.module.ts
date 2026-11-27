import { Module } from '@nestjs/common';
import { CLOCK, type Clock } from '../../shared/application/ports/clock.port';
import {
  OBJECT_STORAGE,
  type ObjectStorage,
} from '../../shared/application/ports/object-storage.port';
import { IdentityModule } from '../identity/identity.module';
import { SeasonsModule } from '../seasons/seasons.module';
import { QUEST_REPOSITORY, type QuestRepository } from './application/ports/quest.repository';
import { SEASON_LOOKUP, type SeasonLookup } from './application/ports/season-lookup.port';
import {
  SUBMISSION_REPOSITORY,
  type SubmissionRepository,
} from './application/ports/submission.repository';
import { CreateQuestUseCase } from './application/use-cases/create-quest.use-case';
import { GetQuestUseCase } from './application/use-cases/get-quest.use-case';
import { GetSubmissionUseCase } from './application/use-cases/get-submission.use-case';
import { ListQuestsUseCase } from './application/use-cases/list-quests.use-case';
import { PublishQuestUseCase } from './application/use-cases/publish-quest.use-case';
import { RequestEvidenceUploadUseCase } from './application/use-cases/request-evidence-upload.use-case';
import { SubmitClanQuestUseCase } from './application/use-cases/submit-clan-quest.use-case';
import { SubmitIndividualQuestUseCase } from './application/use-cases/submit-individual-quest.use-case';
import { UpdateQuestUseCase } from './application/use-cases/update-quest.use-case';
import {
  PrismaQuestRepository,
  PrismaSubmissionRepository,
} from './infrastructure/prisma-quest.repositories';
import { SeasonsSeasonLookup } from './infrastructure/season-lookup.adapter';
import { QuestsController } from './presentation/quests.controller';
import { SubmissionsController } from './presentation/submissions.controller';

@Module({
  imports: [IdentityModule, SeasonsModule],
  controllers: [QuestsController, SubmissionsController],
  providers: [
    { provide: QUEST_REPOSITORY, useClass: PrismaQuestRepository },
    { provide: SUBMISSION_REPOSITORY, useClass: PrismaSubmissionRepository },
    { provide: SEASON_LOOKUP, useClass: SeasonsSeasonLookup },
    {
      provide: CreateQuestUseCase,
      useFactory: (q: QuestRepository, s: SeasonLookup, c: Clock) =>
        new CreateQuestUseCase(q, s, c),
      inject: [QUEST_REPOSITORY, SEASON_LOOKUP, CLOCK],
    },
    {
      provide: UpdateQuestUseCase,
      useFactory: (q: QuestRepository, s: SeasonLookup, c: Clock) =>
        new UpdateQuestUseCase(q, s, c),
      inject: [QUEST_REPOSITORY, SEASON_LOOKUP, CLOCK],
    },
    {
      provide: PublishQuestUseCase,
      useFactory: (q: QuestRepository, s: SeasonLookup, c: Clock) =>
        new PublishQuestUseCase(q, s, c),
      inject: [QUEST_REPOSITORY, SEASON_LOOKUP, CLOCK],
    },
    {
      provide: ListQuestsUseCase,
      useFactory: (q: QuestRepository, sub: SubmissionRepository, s: SeasonLookup) =>
        new ListQuestsUseCase(q, sub, s),
      inject: [QUEST_REPOSITORY, SUBMISSION_REPOSITORY, SEASON_LOOKUP],
    },
    {
      provide: GetQuestUseCase,
      useFactory: (q: QuestRepository, sub: SubmissionRepository, s: SeasonLookup, c: Clock) =>
        new GetQuestUseCase(q, sub, s, c),
      inject: [QUEST_REPOSITORY, SUBMISSION_REPOSITORY, SEASON_LOOKUP, CLOCK],
    },
    {
      provide: RequestEvidenceUploadUseCase,
      useFactory: (q: QuestRepository, s: SeasonLookup, o: ObjectStorage, c: Clock) =>
        new RequestEvidenceUploadUseCase(q, s, o, c),
      inject: [QUEST_REPOSITORY, SEASON_LOOKUP, OBJECT_STORAGE, CLOCK],
    },
    {
      provide: SubmitIndividualQuestUseCase,
      useFactory: (
        quests: QuestRepository,
        submissions: SubmissionRepository,
        seasons: SeasonLookup,
        storage: ObjectStorage,
        clock: Clock,
      ) => new SubmitIndividualQuestUseCase({ quests, submissions, seasons, storage, clock }),
      inject: [QUEST_REPOSITORY, SUBMISSION_REPOSITORY, SEASON_LOOKUP, OBJECT_STORAGE, CLOCK],
    },
    {
      provide: SubmitClanQuestUseCase,
      useFactory: (
        quests: QuestRepository,
        submissions: SubmissionRepository,
        seasons: SeasonLookup,
        storage: ObjectStorage,
        clock: Clock,
      ) => new SubmitClanQuestUseCase({ quests, submissions, seasons, storage, clock }),
      inject: [QUEST_REPOSITORY, SUBMISSION_REPOSITORY, SEASON_LOOKUP, OBJECT_STORAGE, CLOCK],
    },
    {
      provide: GetSubmissionUseCase,
      useFactory: (
        sub: SubmissionRepository,
        q: QuestRepository,
        s: SeasonLookup,
        o: ObjectStorage,
      ) => new GetSubmissionUseCase(sub, q, s, o),
      inject: [SUBMISSION_REPOSITORY, QUEST_REPOSITORY, SEASON_LOOKUP, OBJECT_STORAGE],
    },
  ],
  exports: [QUEST_REPOSITORY, SUBMISSION_REPOSITORY, SEASON_LOOKUP],
})
export class QuestsModule {}
