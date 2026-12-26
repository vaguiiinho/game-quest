import { Module } from '@nestjs/common';
import { CLOCK, type Clock } from '../../shared/application/ports/clock.port';
import {
  OBJECT_STORAGE,
  type ObjectStorage,
} from '../../shared/application/ports/object-storage.port';
import { SEASON_ACCESS } from '../../shared/application/ports/season-access.port';
import { UNIT_OF_WORK, type UnitOfWork } from '../../shared/application/ports/unit-of-work.port';
import { SeasonScopeGuard } from '../../shared/presentation/guards/season-scope.guard';
import { IdentityModule } from '../identity/identity.module';
import { CLAN_REPOSITORY, type ClanRepository } from './application/ports/clan.repository';
import {
  SEASON_HIGHLIGHTS_SOURCE,
  type SeasonHighlightsSource,
} from './application/ports/season-highlights-source.port';
import {
  SEASON_JOB_SCHEDULER,
  type SeasonJobScheduler,
} from './application/ports/season-job-scheduler.port';
import {
  SEASON_MEMBER_REPOSITORY,
  type SeasonMemberRepository,
} from './application/ports/season-member.repository';
import {
  SEASON_RESULT_REPOSITORY,
  type SeasonResultRepository,
} from './application/ports/season-result.repository';
import { SEASON_REPOSITORY, type SeasonRepository } from './application/ports/season.repository';
import { USER_DIRECTORY, type UserDirectory } from './application/ports/user-directory.port';
import { SeasonAccessService } from './application/season-access.service';
import { ActivateSeasonUseCase } from './application/use-cases/activate-season.use-case';
import { CloseSeasonUseCase } from './application/use-cases/close-season.use-case';
import { CreateClanUseCase } from './application/use-cases/create-clan.use-case';
import { CreateSeasonUseCase } from './application/use-cases/create-season.use-case';
import { EnrollMemberUseCase } from './application/use-cases/enroll-member.use-case';
import { GetSeasonResultsUseCase } from './application/use-cases/get-season-results.use-case';
import { GetSeasonUseCase } from './application/use-cases/get-season.use-case';
import { ListMembersUseCase } from './application/use-cases/list-members.use-case';
import { ListSeasonsUseCase } from './application/use-cases/list-seasons.use-case';
import { RequestCrestUploadUseCase } from './application/use-cases/request-crest-upload.use-case';
import { RemoveMemberUseCase } from './application/use-cases/remove-member.use-case';
import { UpdateClanUseCase } from './application/use-cases/update-clan.use-case';
import { UpdateSeasonUseCase } from './application/use-cases/update-season.use-case';
import { PrismaSeasonHighlightsSource } from './infrastructure/prisma-season-highlights.source';
import {
  PrismaClanRepository,
  PrismaSeasonMemberRepository,
  PrismaSeasonRepository,
  PrismaSeasonResultRepository,
} from './infrastructure/prisma-season.repositories';
import { IdentityUserDirectory } from './infrastructure/user-directory.adapter';
import { ClansController } from './presentation/clans.controller';
import { MembersController } from './presentation/members.controller';
import { SeasonsController } from './presentation/seasons.controller';

@Module({
  imports: [IdentityModule],
  controllers: [SeasonsController, ClansController, MembersController],
  providers: [
    SeasonScopeGuard,
    { provide: SEASON_REPOSITORY, useClass: PrismaSeasonRepository },
    { provide: CLAN_REPOSITORY, useClass: PrismaClanRepository },
    { provide: SEASON_MEMBER_REPOSITORY, useClass: PrismaSeasonMemberRepository },
    { provide: SEASON_RESULT_REPOSITORY, useClass: PrismaSeasonResultRepository },
    { provide: SEASON_HIGHLIGHTS_SOURCE, useClass: PrismaSeasonHighlightsSource },
    { provide: USER_DIRECTORY, useClass: IdentityUserDirectory },
    // SEASON_JOB_SCHEDULER vem do modulo global de filas (jobs/queue.module.ts)
    {
      provide: SEASON_ACCESS,
      useFactory: (seasons: SeasonRepository, members: SeasonMemberRepository) =>
        new SeasonAccessService(seasons, members),
      inject: [SEASON_REPOSITORY, SEASON_MEMBER_REPOSITORY],
    },
    {
      provide: CreateSeasonUseCase,
      useFactory: (s: SeasonRepository, u: UserDirectory, c: Clock, w: UnitOfWork) =>
        new CreateSeasonUseCase(s, u, c, w),
      inject: [SEASON_REPOSITORY, USER_DIRECTORY, CLOCK, UNIT_OF_WORK],
    },
    {
      provide: UpdateSeasonUseCase,
      useFactory: (s: SeasonRepository, j: SeasonJobScheduler, u: UnitOfWork) =>
        new UpdateSeasonUseCase(s, j, u),
      inject: [SEASON_REPOSITORY, SEASON_JOB_SCHEDULER, UNIT_OF_WORK],
    },
    {
      provide: ActivateSeasonUseCase,
      useFactory: (
        s: SeasonRepository,
        c: ClanRepository,
        m: SeasonMemberRepository,
        j: SeasonJobScheduler,
        u: UnitOfWork,
        clock: Clock,
      ) => new ActivateSeasonUseCase(s, c, m, j, u, clock),
      inject: [
        SEASON_REPOSITORY,
        CLAN_REPOSITORY,
        SEASON_MEMBER_REPOSITORY,
        SEASON_JOB_SCHEDULER,
        UNIT_OF_WORK,
        CLOCK,
      ],
    },
    {
      provide: CloseSeasonUseCase,
      useFactory: (
        s: SeasonRepository,
        c: ClanRepository,
        r: SeasonResultRepository,
        h: SeasonHighlightsSource,
        j: SeasonJobScheduler,
        u: UnitOfWork,
        clock: Clock,
      ) => new CloseSeasonUseCase(s, c, r, h, j, u, clock),
      inject: [
        SEASON_REPOSITORY,
        CLAN_REPOSITORY,
        SEASON_RESULT_REPOSITORY,
        SEASON_HIGHLIGHTS_SOURCE,
        SEASON_JOB_SCHEDULER,
        UNIT_OF_WORK,
        CLOCK,
      ],
    },
    {
      provide: ListSeasonsUseCase,
      useFactory: (
        s: SeasonRepository,
        c: ClanRepository,
        m: SeasonMemberRepository,
        u: UserDirectory,
      ) => new ListSeasonsUseCase(s, c, m, u),
      inject: [SEASON_REPOSITORY, CLAN_REPOSITORY, SEASON_MEMBER_REPOSITORY, USER_DIRECTORY],
    },
    {
      provide: GetSeasonUseCase,
      useFactory: (
        s: SeasonRepository,
        c: ClanRepository,
        m: SeasonMemberRepository,
        o: ObjectStorage,
        u: UserDirectory,
      ) => new GetSeasonUseCase(s, c, m, o, u),
      inject: [
        SEASON_REPOSITORY,
        CLAN_REPOSITORY,
        SEASON_MEMBER_REPOSITORY,
        OBJECT_STORAGE,
        USER_DIRECTORY,
      ],
    },
    {
      provide: GetSeasonResultsUseCase,
      useFactory: (
        s: SeasonRepository,
        m: SeasonMemberRepository,
        r: SeasonResultRepository,
        c: ClanRepository,
        o: ObjectStorage,
      ) => new GetSeasonResultsUseCase(s, m, r, c, o),
      inject: [
        SEASON_REPOSITORY,
        SEASON_MEMBER_REPOSITORY,
        SEASON_RESULT_REPOSITORY,
        CLAN_REPOSITORY,
        OBJECT_STORAGE,
      ],
    },
    {
      provide: CreateClanUseCase,
      useFactory: (s: SeasonRepository, c: ClanRepository, o: ObjectStorage) =>
        new CreateClanUseCase(s, c, o),
      inject: [SEASON_REPOSITORY, CLAN_REPOSITORY, OBJECT_STORAGE],
    },
    {
      provide: UpdateClanUseCase,
      useFactory: (s: SeasonRepository, c: ClanRepository, o: ObjectStorage) =>
        new UpdateClanUseCase(s, c, o),
      inject: [SEASON_REPOSITORY, CLAN_REPOSITORY, OBJECT_STORAGE],
    },
    {
      provide: RequestCrestUploadUseCase,
      useFactory: (s: SeasonRepository, o: ObjectStorage, clock: Clock) =>
        new RequestCrestUploadUseCase(s, o, clock),
      inject: [SEASON_REPOSITORY, OBJECT_STORAGE, CLOCK],
    },
    {
      provide: EnrollMemberUseCase,
      useFactory: (
        s: SeasonRepository,
        c: ClanRepository,
        m: SeasonMemberRepository,
        u: UserDirectory,
        clock: Clock,
      ) => new EnrollMemberUseCase(s, c, m, u, clock),
      inject: [SEASON_REPOSITORY, CLAN_REPOSITORY, SEASON_MEMBER_REPOSITORY, USER_DIRECTORY, CLOCK],
    },
    {
      provide: RemoveMemberUseCase,
      useFactory: (s: SeasonRepository, m: SeasonMemberRepository) => new RemoveMemberUseCase(s, m),
      inject: [SEASON_REPOSITORY, SEASON_MEMBER_REPOSITORY],
    },
    {
      provide: ListMembersUseCase,
      useFactory: (s: SeasonRepository, m: SeasonMemberRepository, u: UserDirectory) =>
        new ListMembersUseCase(s, m, u),
      inject: [SEASON_REPOSITORY, SEASON_MEMBER_REPOSITORY, USER_DIRECTORY],
    },
  ],
  exports: [
    SEASON_ACCESS,
    SEASON_REPOSITORY,
    CLAN_REPOSITORY,
    SEASON_MEMBER_REPOSITORY,
    USER_DIRECTORY,
    SeasonScopeGuard,
  ],
})
export class SeasonsModule {}
