import { Module } from '@nestjs/common';
import { CLOCK, type Clock } from '../../shared/application/ports/clock.port';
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
import {
  CLAN_QUEST_BONUS_REPOSITORY,
  type ClanQuestBonusRepository,
} from '../progression/application/ports/clan-quest-bonus.repository';
import { XpAwarder } from '../progression/application/xp-awarder';
import { ProgressionModule } from '../progression/progression.module';
import {
  QUEST_REPOSITORY,
  type QuestRepository,
} from '../quests/application/ports/quest.repository';
import {
  SUBMISSION_REPOSITORY,
  type SubmissionRepository,
} from '../quests/application/ports/submission.repository';
import { QuestsModule } from '../quests/quests.module';
import { CLAN_REPOSITORY, type ClanRepository } from '../seasons/application/ports/clan.repository';
import {
  SEASON_MEMBER_REPOSITORY,
  type SeasonMemberRepository,
} from '../seasons/application/ports/season-member.repository';
import {
  SEASON_REPOSITORY,
  type SeasonRepository,
} from '../seasons/application/ports/season.repository';
import { SeasonsModule } from '../seasons/seasons.module';
import { ClanEngagementService } from './application/clan-engagement.service';
import { CARD_REPOSITORY, type CardRepository } from './application/ports/card.repository';
import {
  RED_CARD_EXPIRY_SCHEDULER,
  type RedCardExpiryScheduler,
} from './application/ports/red-card-expiry-scheduler.port';
import { ApproveSubmissionUseCase } from './application/use-cases/approve-submission.use-case';
import { ExpireRedCardUseCase } from './application/use-cases/expire-red-card.use-case';
import { IssueRedCardUseCase } from './application/use-cases/issue-red-card.use-case';
import { IssueYellowCardUseCase } from './application/use-cases/issue-yellow-card.use-case';
import { ListMemberCardsUseCase } from './application/use-cases/list-member-cards.use-case';
import { ListPendingSubmissionsUseCase } from './application/use-cases/list-pending-submissions.use-case';
import { RejectSubmissionUseCase } from './application/use-cases/reject-submission.use-case';
import { PrismaCardRepository } from './infrastructure/prisma-card.repository';
import { ArbitrationController } from './presentation/arbitration.controller';

@Module({
  imports: [IdentityModule, SeasonsModule, QuestsModule, ProgressionModule],
  controllers: [ArbitrationController],
  providers: [
    // RED_CARD_EXPIRY_SCHEDULER vem do modulo global de filas (jobs/queue.module.ts)
    { provide: CARD_REPOSITORY, useClass: PrismaCardRepository },
    {
      provide: ClanEngagementService,
      useFactory: (
        m: SeasonMemberRepository,
        c: ClanRepository,
        cards: CardRepository,
        s: SubmissionRepository,
        b: ClanQuestBonusRepository,
        a: XpAwarder,
      ) => new ClanEngagementService(m, c, cards, s, b, a),
      inject: [
        SEASON_MEMBER_REPOSITORY,
        CLAN_REPOSITORY,
        CARD_REPOSITORY,
        SUBMISSION_REPOSITORY,
        CLAN_QUEST_BONUS_REPOSITORY,
        XpAwarder,
      ],
    },
    {
      provide: ApproveSubmissionUseCase,
      useFactory: (
        sub: SubmissionRepository,
        q: QuestRepository,
        s: SeasonRepository,
        m: SeasonMemberRepository,
        c: CardRepository,
        a: XpAwarder,
        e: ClanEngagementService,
        u: UnitOfWork,
        n: RealtimeNotifier,
        clock: Clock,
      ) => new ApproveSubmissionUseCase(sub, q, s, m, c, a, e, u, n, clock),
      inject: [
        SUBMISSION_REPOSITORY,
        QUEST_REPOSITORY,
        SEASON_REPOSITORY,
        SEASON_MEMBER_REPOSITORY,
        CARD_REPOSITORY,
        XpAwarder,
        ClanEngagementService,
        UNIT_OF_WORK,
        REALTIME_NOTIFIER,
        CLOCK,
      ],
    },
    {
      provide: RejectSubmissionUseCase,
      useFactory: (sub: SubmissionRepository, s: SeasonRepository, u: UnitOfWork, clock: Clock) =>
        new RejectSubmissionUseCase(sub, s, u, clock),
      inject: [SUBMISSION_REPOSITORY, SEASON_REPOSITORY, UNIT_OF_WORK, CLOCK],
    },
    {
      provide: IssueYellowCardUseCase,
      useFactory: (
        s: SeasonRepository,
        m: SeasonMemberRepository,
        c: CardRepository,
        u: UnitOfWork,
        n: RealtimeNotifier,
        clock: Clock,
      ) => new IssueYellowCardUseCase(s, m, c, u, n, clock),
      inject: [
        SEASON_REPOSITORY,
        SEASON_MEMBER_REPOSITORY,
        CARD_REPOSITORY,
        UNIT_OF_WORK,
        REALTIME_NOTIFIER,
        CLOCK,
      ],
    },
    {
      provide: IssueRedCardUseCase,
      useFactory: (
        s: SeasonRepository,
        m: SeasonMemberRepository,
        c: CardRepository,
        sch: RedCardExpiryScheduler,
        w: WeekCalendar,
        u: UnitOfWork,
        n: RealtimeNotifier,
        clock: Clock,
      ) => new IssueRedCardUseCase(s, m, c, sch, w, u, n, clock),
      inject: [
        SEASON_REPOSITORY,
        SEASON_MEMBER_REPOSITORY,
        CARD_REPOSITORY,
        RED_CARD_EXPIRY_SCHEDULER,
        WEEK_CALENDAR,
        UNIT_OF_WORK,
        REALTIME_NOTIFIER,
        CLOCK,
      ],
    },
    {
      provide: ExpireRedCardUseCase,
      useFactory: (
        c: CardRepository,
        m: SeasonMemberRepository,
        u: UnitOfWork,
        n: RealtimeNotifier,
        clock: Clock,
      ) => new ExpireRedCardUseCase(c, m, u, n, clock),
      inject: [CARD_REPOSITORY, SEASON_MEMBER_REPOSITORY, UNIT_OF_WORK, REALTIME_NOTIFIER, CLOCK],
    },
    {
      provide: ListMemberCardsUseCase,
      useFactory: (
        s: SeasonRepository,
        m: SeasonMemberRepository,
        u: UserRepository,
        c: CardRepository,
        clock: Clock,
      ) => new ListMemberCardsUseCase(s, m, u, c, clock),
      inject: [
        SEASON_REPOSITORY,
        SEASON_MEMBER_REPOSITORY,
        USER_REPOSITORY,
        CARD_REPOSITORY,
        CLOCK,
      ],
    },
    {
      provide: ListPendingSubmissionsUseCase,
      useFactory: (
        s: SeasonRepository,
        sub: SubmissionRepository,
        q: QuestRepository,
        m: SeasonMemberRepository,
        c: ClanRepository,
        u: UserRepository,
        clock: Clock,
      ) => new ListPendingSubmissionsUseCase(s, sub, q, m, c, u, clock),
      inject: [
        SEASON_REPOSITORY,
        SUBMISSION_REPOSITORY,
        QUEST_REPOSITORY,
        SEASON_MEMBER_REPOSITORY,
        CLAN_REPOSITORY,
        USER_REPOSITORY,
        CLOCK,
      ],
    },
  ],
  exports: [ExpireRedCardUseCase, CARD_REPOSITORY],
})
export class ArbitrationModule {}
