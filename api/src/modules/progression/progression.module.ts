import { Module } from '@nestjs/common';
import { CLOCK, type Clock } from '../../shared/application/ports/clock.port';
import {
  OBJECT_STORAGE,
  type ObjectStorage,
} from '../../shared/application/ports/object-storage.port';
import {
  REALTIME_NOTIFIER,
  type RealtimeNotifier,
} from '../../shared/application/ports/realtime-notifier.port';
import { UNIT_OF_WORK, type UnitOfWork } from '../../shared/application/ports/unit-of-work.port';
import {
  WEEK_CALENDAR,
  type WeekCalendar,
} from '../../shared/application/ports/week-calendar.port';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../identity/application/ports/user.repository';
import { IdentityModule } from '../identity/identity.module';
import { CLAN_REPOSITORY, type ClanRepository } from '../seasons/application/ports/clan.repository';
import {
  SEASON_MEMBER_REPOSITORY,
  type SeasonMemberRepository,
} from '../seasons/application/ports/season-member.repository';
import {
  SEASON_REPOSITORY,
  type SeasonRepository,
} from '../seasons/application/ports/season.repository';
import {
  USER_DIRECTORY,
  type UserDirectory,
} from '../seasons/application/ports/user-directory.port';
import { SeasonsModule } from '../seasons/seasons.module';
import { CLAN_QUEST_BONUS_REPOSITORY } from './application/ports/clan-quest-bonus.repository';
import {
  WEEKLY_LEADER_LOG_REPOSITORY,
  type WeeklyLeaderLogRepository,
} from './application/ports/weekly-leader-log.repository';
import {
  XP_COUNTER_REPOSITORY,
  type XpCounterRepository,
} from './application/ports/xp-counter.repository';
import {
  XP_LEDGER_REPOSITORY,
  type XpLedgerRepository,
} from './application/ports/xp-ledger.repository';
import { AdjustXpUseCase } from './application/use-cases/adjust-xp.use-case';
import { AssignWeeklyLeaderUseCase } from './application/use-cases/assign-weekly-leader.use-case';
import { GetLeaderboardUseCase } from './application/use-cases/get-leaderboard.use-case';
import { GetPlayerProgressUseCase } from './application/use-cases/get-player-progress.use-case';
import { GetXpLedgerUseCase } from './application/use-cases/get-xp-ledger.use-case';
import { GrantRecognitionTokenUseCase } from './application/use-cases/grant-recognition-token.use-case';
import { RolloverWeekUseCase } from './application/use-cases/rollover-week.use-case';
import { XpAwarder } from './application/xp-awarder';
import { PrismaXpCounterRepository } from './infrastructure/prisma-xp-counter.repository';
import {
  PrismaClanQuestBonusRepository,
  PrismaWeeklyLeaderLogRepository,
  PrismaXpLedgerRepository,
} from './infrastructure/prisma-progression.repositories';
import { ProgressionController } from './presentation/progression.controller';

@Module({
  imports: [IdentityModule, SeasonsModule],
  controllers: [ProgressionController],
  providers: [
    { provide: XP_COUNTER_REPOSITORY, useClass: PrismaXpCounterRepository },
    { provide: XP_LEDGER_REPOSITORY, useClass: PrismaXpLedgerRepository },
    { provide: WEEKLY_LEADER_LOG_REPOSITORY, useClass: PrismaWeeklyLeaderLogRepository },
    { provide: CLAN_QUEST_BONUS_REPOSITORY, useClass: PrismaClanQuestBonusRepository },
    {
      provide: XpAwarder,
      useFactory: (c: XpCounterRepository, l: XpLedgerRepository, u: UnitOfWork) =>
        new XpAwarder(c, l, u),
      inject: [XP_COUNTER_REPOSITORY, XP_LEDGER_REPOSITORY, UNIT_OF_WORK],
    },
    {
      provide: GetLeaderboardUseCase,
      useFactory: (
        s: SeasonRepository,
        m: SeasonMemberRepository,
        c: ClanRepository,
        u: UserRepository,
        o: ObjectStorage,
      ) => new GetLeaderboardUseCase(s, m, c, u, o),
      inject: [
        SEASON_REPOSITORY,
        SEASON_MEMBER_REPOSITORY,
        CLAN_REPOSITORY,
        USER_REPOSITORY,
        OBJECT_STORAGE,
      ],
    },
    {
      provide: GetPlayerProgressUseCase,
      useFactory: (
        s: SeasonRepository,
        m: SeasonMemberRepository,
        c: ClanRepository,
        u: UserRepository,
        l: WeeklyLeaderLogRepository,
        clock: Clock,
      ) => new GetPlayerProgressUseCase(s, m, c, u, l, clock),
      inject: [
        SEASON_REPOSITORY,
        SEASON_MEMBER_REPOSITORY,
        CLAN_REPOSITORY,
        USER_REPOSITORY,
        WEEKLY_LEADER_LOG_REPOSITORY,
        CLOCK,
      ],
    },
    {
      provide: GetXpLedgerUseCase,
      useFactory: (
        s: SeasonRepository,
        m: SeasonMemberRepository,
        l: XpLedgerRepository,
        u: UserRepository,
      ) => new GetXpLedgerUseCase(s, m, l, u),
      inject: [SEASON_REPOSITORY, SEASON_MEMBER_REPOSITORY, XP_LEDGER_REPOSITORY, USER_REPOSITORY],
    },
    {
      provide: AdjustXpUseCase,
      useFactory: (
        s: SeasonRepository,
        m: SeasonMemberRepository,
        c: ClanRepository,
        a: XpAwarder,
        u: UnitOfWork,
        n: RealtimeNotifier,
        clock: Clock,
      ) => new AdjustXpUseCase(s, m, c, a, u, n, clock),
      inject: [
        SEASON_REPOSITORY,
        SEASON_MEMBER_REPOSITORY,
        CLAN_REPOSITORY,
        XpAwarder,
        UNIT_OF_WORK,
        REALTIME_NOTIFIER,
        CLOCK,
      ],
    },
    {
      provide: GrantRecognitionTokenUseCase,
      useFactory: (
        s: SeasonRepository,
        m: SeasonMemberRepository,
        l: WeeklyLeaderLogRepository,
        a: XpAwarder,
        u: UnitOfWork,
        n: RealtimeNotifier,
        clock: Clock,
      ) => new GrantRecognitionTokenUseCase(s, m, l, a, u, n, clock),
      inject: [
        SEASON_REPOSITORY,
        SEASON_MEMBER_REPOSITORY,
        WEEKLY_LEADER_LOG_REPOSITORY,
        XpAwarder,
        UNIT_OF_WORK,
        REALTIME_NOTIFIER,
        CLOCK,
      ],
    },
    {
      provide: AssignWeeklyLeaderUseCase,
      useFactory: (
        s: SeasonRepository,
        c: ClanRepository,
        m: SeasonMemberRepository,
        d: UserDirectory,
        l: WeeklyLeaderLogRepository,
        w: WeekCalendar,
        u: UnitOfWork,
        n: RealtimeNotifier,
        clock: Clock,
      ) => new AssignWeeklyLeaderUseCase(s, c, m, d, l, w, u, n, clock),
      inject: [
        SEASON_REPOSITORY,
        CLAN_REPOSITORY,
        SEASON_MEMBER_REPOSITORY,
        USER_DIRECTORY,
        WEEKLY_LEADER_LOG_REPOSITORY,
        WEEK_CALENDAR,
        UNIT_OF_WORK,
        REALTIME_NOTIFIER,
        CLOCK,
      ],
    },
    {
      provide: RolloverWeekUseCase,
      useFactory: (
        s: SeasonRepository,
        c: ClanRepository,
        m: SeasonMemberRepository,
        d: UserDirectory,
        l: WeeklyLeaderLogRepository,
        x: XpCounterRepository,
        w: WeekCalendar,
        u: UnitOfWork,
        n: RealtimeNotifier,
        clock: Clock,
      ) => new RolloverWeekUseCase(s, c, m, d, l, x, w, u, n, clock),
      inject: [
        SEASON_REPOSITORY,
        CLAN_REPOSITORY,
        SEASON_MEMBER_REPOSITORY,
        USER_DIRECTORY,
        WEEKLY_LEADER_LOG_REPOSITORY,
        XP_COUNTER_REPOSITORY,
        WEEK_CALENDAR,
        UNIT_OF_WORK,
        REALTIME_NOTIFIER,
        CLOCK,
      ],
    },
  ],
  exports: [
    XpAwarder,
    CLAN_QUEST_BONUS_REPOSITORY,
    XP_COUNTER_REPOSITORY,
    XP_LEDGER_REPOSITORY,
    WEEKLY_LEADER_LOG_REPOSITORY,
    RolloverWeekUseCase,
  ],
})
export class ProgressionModule {}
