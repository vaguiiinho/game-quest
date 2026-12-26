import type { Clock } from '../../../shared/application/ports/clock.port';
import type { UnitOfWork } from '../../../shared/application/ports/unit-of-work.port';
import type { WeekCalendar } from '../../../shared/application/ports/week-calendar.port';
import { ClanEngagementService } from '../../arbitration/application/clan-engagement.service';
import type { CardRepository } from '../../arbitration/application/ports/card.repository';
import { ApproveSubmissionUseCase } from '../../arbitration/application/use-cases/approve-submission.use-case';
import type { UserRepository } from '../../identity/application/ports/user.repository';
import type { ClanQuestBonusRepository } from '../../progression/application/ports/clan-quest-bonus.repository';
import type { WeeklyLeaderLogRepository } from '../../progression/application/ports/weekly-leader-log.repository';
import type { XpCounterRepository } from '../../progression/application/ports/xp-counter.repository';
import type { XpLedgerRepository } from '../../progression/application/ports/xp-ledger.repository';
import { AdjustXpUseCase } from '../../progression/application/use-cases/adjust-xp.use-case';
import { AssignWeeklyLeaderUseCase } from '../../progression/application/use-cases/assign-weekly-leader.use-case';
import { XpAwarder } from '../../progression/application/xp-awarder';
import type { QuestRepository } from '../../quests/application/ports/quest.repository';
import type { SubmissionRepository } from '../../quests/application/ports/submission.repository';
import { CreateQuestUseCase } from '../../quests/application/use-cases/create-quest.use-case';
import { PublishQuestUseCase } from '../../quests/application/use-cases/publish-quest.use-case';
import { SubmitClanQuestUseCase } from '../../quests/application/use-cases/submit-clan-quest.use-case';
import { SubmitIndividualQuestUseCase } from '../../quests/application/use-cases/submit-individual-quest.use-case';
import { SeasonsSeasonLookup } from '../../quests/infrastructure/season-lookup.adapter';
import type { ClanRepository } from '../../seasons/application/ports/clan.repository';
import type { SeasonMemberRepository } from '../../seasons/application/ports/season-member.repository';
import type { SeasonRepository } from '../../seasons/application/ports/season.repository';
import { ActivateSeasonUseCase } from '../../seasons/application/use-cases/activate-season.use-case';
import { CreateClanUseCase } from '../../seasons/application/use-cases/create-clan.use-case';
import { CreateSeasonUseCase } from '../../seasons/application/use-cases/create-season.use-case';
import { EnrollMemberUseCase } from '../../seasons/application/use-cases/enroll-member.use-case';
import { NoopSeasonJobScheduler } from '../../seasons/infrastructure/noop-season-job-scheduler';
import { IdentityUserDirectory } from '../../seasons/infrastructure/user-directory.adapter';
import { SeedDemoSandboxUseCase } from '../application/use-cases/seed-demo-sandbox.use-case';
import { NoopObjectStorage, NoopRealtimeNotifier } from './noop-adapters';

export type DemoSandboxPorts = {
  users: UserRepository;
  seasons: SeasonRepository;
  clans: ClanRepository;
  members: SeasonMemberRepository;
  quests: QuestRepository;
  submissions: SubmissionRepository;
  cards: CardRepository;
  ledger: XpLedgerRepository;
  counters: XpCounterRepository;
  leaderLogs: WeeklyLeaderLogRepository;
  bonuses: ClanQuestBonusRepository;
  calendar: WeekCalendar;
  uow: UnitOfWork;
  clock: Clock;
};

/**
 * Wiring manual do seeder (o reset roda fora do Nest). Sem Redis, S3 ou socket: a temporada de
 * exemplo nao agenda a virada semanal (ela e recriada a cada reset diario).
 */
export function composeDemoSandboxSeeder(ports: DemoSandboxPorts): SeedDemoSandboxUseCase {
  const { users, seasons, clans, members, quests, submissions, cards, uow, clock } = ports;
  const directory = new IdentityUserDirectory(users);
  const lookup = new SeasonsSeasonLookup(seasons, members, clans, users);
  const storage = new NoopObjectStorage();
  const notifier = new NoopRealtimeNotifier();
  const awarder = new XpAwarder(ports.counters, ports.ledger, uow);
  const engagement = new ClanEngagementService(
    members,
    clans,
    cards,
    submissions,
    ports.bonuses,
    awarder,
  );
  const submitDeps = { quests, submissions, seasons: lookup, storage, clock };

  return new SeedDemoSandboxUseCase({
    users,
    clock,
    createSeason: new CreateSeasonUseCase(seasons, directory, clock, uow),
    createClan: new CreateClanUseCase(seasons, clans, storage),
    enrollMember: new EnrollMemberUseCase(seasons, clans, members, directory, clock),
    assignLeader: new AssignWeeklyLeaderUseCase(
      seasons,
      clans,
      members,
      directory,
      ports.leaderLogs,
      ports.calendar,
      uow,
      notifier,
      clock,
    ),
    activateSeason: new ActivateSeasonUseCase(
      seasons,
      clans,
      members,
      new NoopSeasonJobScheduler(),
      uow,
      clock,
    ),
    createQuest: new CreateQuestUseCase(quests, lookup, clock),
    publishQuest: new PublishQuestUseCase(quests, lookup, clock),
    submitIndividual: new SubmitIndividualQuestUseCase(submitDeps),
    submitClan: new SubmitClanQuestUseCase(submitDeps),
    approveSubmission: new ApproveSubmissionUseCase(
      submissions,
      quests,
      seasons,
      members,
      cards,
      awarder,
      engagement,
      uow,
      notifier,
      clock,
    ),
    adjustXp: new AdjustXpUseCase(seasons, members, clans, awarder, uow, notifier, clock),
  });
}
