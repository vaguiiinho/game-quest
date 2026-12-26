import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import { AuthThrottlerGuard } from '../../src/modules/identity/presentation/auth-throttler.guard';
import { AppModule } from '../../src/app.module';
import { ACCOUNT_ACCESS } from '../../src/shared/application/ports/account-access.port';
import { ACCOUNT_MEMBERSHIP_GATEWAY } from '../../src/modules/identity/application/ports/account-membership.gateway';
import { RepositoryAccountAccess } from '../../src/modules/identity/infrastructure/in-memory/in-memory-account-access';
import { InMemoryAccountMembershipGateway } from '../../src/modules/identity/infrastructure/in-memory/in-memory-account-membership.gateway';
import { DateFnsWeekCalendar } from '../../src/shared/infrastructure/time/date-fns-week-calendar';
import { PASSWORD_HASHER } from '../../src/modules/identity/application/ports/password-hasher.port';
import { USER_REPOSITORY } from '../../src/modules/identity/application/ports/user.repository';
import { FakePasswordHasher } from '../../src/modules/identity/infrastructure/in-memory/fake-auth';
import { InMemoryUserRepository } from '../../src/modules/identity/infrastructure/in-memory/in-memory-user.repository';
import { QUEST_REPOSITORY } from '../../src/modules/quests/application/ports/quest.repository';
import { SUBMISSION_REPOSITORY } from '../../src/modules/quests/application/ports/submission.repository';
import {
  InMemoryQuestRepository,
  InMemorySubmissionRepository,
} from '../../src/modules/quests/infrastructure/in-memory/in-memory-quest-repositories';
import { CLAN_REPOSITORY } from '../../src/modules/seasons/application/ports/clan.repository';
import { SEASON_HIGHLIGHTS_SOURCE } from '../../src/modules/seasons/application/ports/season-highlights-source.port';
import { SEASON_MEMBER_REPOSITORY } from '../../src/modules/seasons/application/ports/season-member.repository';
import { SEASON_RESULT_REPOSITORY } from '../../src/modules/seasons/application/ports/season-result.repository';
import { SEASON_REPOSITORY } from '../../src/modules/seasons/application/ports/season.repository';
import {
  InMemoryClanRepository,
  InMemorySeasonMemberRepository,
  InMemorySeasonRepository,
  InMemorySeasonResultRepository,
  StubSeasonHighlightsSource,
} from '../../src/modules/seasons/infrastructure/in-memory/in-memory-repositories';
import { CARD_REPOSITORY } from '../../src/modules/arbitration/application/ports/card.repository';
import { InMemoryCardRepository } from '../../src/modules/arbitration/infrastructure/in-memory/in-memory-card.repository';
import { CLAN_QUEST_BONUS_REPOSITORY } from '../../src/modules/progression/application/ports/clan-quest-bonus.repository';
import { WEEKLY_LEADER_LOG_REPOSITORY } from '../../src/modules/progression/application/ports/weekly-leader-log.repository';
import { XP_COUNTER_REPOSITORY } from '../../src/modules/progression/application/ports/xp-counter.repository';
import { XP_LEDGER_REPOSITORY } from '../../src/modules/progression/application/ports/xp-ledger.repository';
import {
  InMemoryClanQuestBonusRepository,
  InMemoryWeeklyLeaderLogRepository,
  InMemoryXpCounterRepository,
  InMemoryXpLedgerRepository,
} from '../../src/modules/progression/infrastructure/in-memory/in-memory-progression-repositories';
import { REALTIME_NOTIFIER } from '../../src/shared/application/ports/realtime-notifier.port';
import { CLOCK } from '../../src/shared/application/ports/clock.port';
import { OBJECT_STORAGE } from '../../src/shared/application/ports/object-storage.port';
import { UNIT_OF_WORK } from '../../src/shared/application/ports/unit-of-work.port';
import { PrismaService } from '../../src/shared/infrastructure/prisma/prisma.service';
import { configureApp } from '../../src/shared/presentation/configure-app';
import {
  FakeObjectStorage,
  FixedClock,
  PassthroughUnitOfWork,
  RecordingRealtimeNotifier,
} from '../../src/shared/testing';

export const TEST_ENV: Record<string, string> = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://u:p@localhost:5432/test',
  JWT_SECRET: 'e2e-secret-with-more-than-sixteen-chars',
  JWT_EXPIRES_IN: '1h',
  S3_BUCKET: 'gamequest',
  S3_ACCESS_KEY: 'k',
  S3_SECRET_KEY: 's',
  S3_ENDPOINT: 'http://localhost:9000',
};

export type TestApp = {
  app: INestApplication;
  clock: FixedClock;
  users: InMemoryUserRepository;
  seasons: InMemorySeasonRepository;
  clans: InMemoryClanRepository;
  members: InMemorySeasonMemberRepository;
  quests: InMemoryQuestRepository;
  submissions: InMemorySubmissionRepository;
  storage: FakeObjectStorage;
  cards: InMemoryCardRepository;
  ledger: InMemoryXpLedgerRepository;
  logs: InMemoryWeeklyLeaderLogRepository;
  bonuses: InMemoryClanQuestBonusRepository;
  notifier: RecordingRealtimeNotifier;
};

export type TestAppOptions = {
  /** `true` mantem o `SocketIoRealtimeNotifier`/gateway reais (testes de Socket.IO). */
  realRealtime?: boolean;
  /** `true` mantem os rate limits reais, de auth e de escrita do demo (testes de rate limit). */
  realThrottler?: boolean;
};

/** Sobe a AppModule completa com repositorios em memoria (sem Postgres/Redis/MinIO). */
export async function createTestApp(options: TestAppOptions = {}): Promise<TestApp> {
  Object.assign(process.env, TEST_ENV);
  const clock = new FixedClock('2026-03-10T12:00:00.000Z');
  const users = new InMemoryUserRepository();
  const seasons = new InMemorySeasonRepository();
  const clans = new InMemoryClanRepository();
  const members = new InMemorySeasonMemberRepository();
  const quests = new InMemoryQuestRepository();
  const submissions = new InMemorySubmissionRepository();
  const storage = new FakeObjectStorage();
  const cards = new InMemoryCardRepository();
  const ledger = new InMemoryXpLedgerRepository();
  const logs = new InMemoryWeeklyLeaderLogRepository();
  const bonuses = new InMemoryClanQuestBonusRepository();
  const notifier = new RecordingRealtimeNotifier();

  const builder = Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue({})
    .overrideProvider(UNIT_OF_WORK)
    .useValue(new PassthroughUnitOfWork())
    .overrideProvider(CLOCK)
    .useValue(clock)
    .overrideProvider(OBJECT_STORAGE)
    .useValue(storage)
    .overrideProvider(PASSWORD_HASHER)
    .useValue(new FakePasswordHasher())
    .overrideProvider(USER_REPOSITORY)
    .useValue(users)
    .overrideProvider(ACCOUNT_ACCESS)
    .useValue(new RepositoryAccountAccess(users))
    .overrideProvider(ACCOUNT_MEMBERSHIP_GATEWAY)
    .useValue(new InMemoryAccountMembershipGateway(seasons, members, new DateFnsWeekCalendar()))
    .overrideProvider(SEASON_REPOSITORY)
    .useValue(seasons)
    .overrideProvider(CLAN_REPOSITORY)
    .useValue(clans)
    .overrideProvider(SEASON_MEMBER_REPOSITORY)
    .useValue(members)
    .overrideProvider(SEASON_RESULT_REPOSITORY)
    .useValue(new InMemorySeasonResultRepository())
    .overrideProvider(SEASON_HIGHLIGHTS_SOURCE)
    .useValue(new StubSeasonHighlightsSource())
    .overrideProvider(QUEST_REPOSITORY)
    .useValue(quests)
    .overrideProvider(SUBMISSION_REPOSITORY)
    .useValue(submissions)
    .overrideProvider(CARD_REPOSITORY)
    .useValue(cards)
    .overrideProvider(XP_COUNTER_REPOSITORY)
    .useValue(new InMemoryXpCounterRepository(members, clans, users))
    .overrideProvider(XP_LEDGER_REPOSITORY)
    .useValue(ledger)
    .overrideProvider(WEEKLY_LEADER_LOG_REPOSITORY)
    .useValue(logs)
    .overrideProvider(CLAN_QUEST_BONUS_REPOSITORY)
    .useValue(bonuses);
  if (!options.realThrottler) {
    builder.overrideGuard(AuthThrottlerGuard).useValue({ canActivate: () => true });
    // guard global (APP_GUARD) nao aceita overrideGuard: o contador e que nunca bloqueia
    builder.overrideProvider(ThrottlerStorage).useValue({
      increment: () =>
        Promise.resolve({ totalHits: 1, timeToExpire: 60, isBlocked: false, timeToBlockExpire: 0 }),
    });
  }

  if (!options.realRealtime) builder.overrideProvider(REALTIME_NOTIFIER).useValue(notifier);
  const moduleRef = await builder.compile();

  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return {
    app,
    clock,
    users,
    seasons,
    clans,
    members,
    quests,
    submissions,
    storage,
    cards,
    ledger,
    logs,
    bonuses,
    notifier,
  };
}

/** V1.1: cadastros nascem PENDING_APPROVAL; atalho de teste que ativa todas as contas em memoria. */
export function activateAllUsers(t: Pick<TestApp, 'users' | 'clock'>): void {
  for (const user of t.users.items.values()) user.ensureActive(t.clock.now());
}
