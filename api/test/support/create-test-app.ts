import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AppModule } from '../../src/app.module';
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
import { CLOCK } from '../../src/shared/application/ports/clock.port';
import { OBJECT_STORAGE } from '../../src/shared/application/ports/object-storage.port';
import { UNIT_OF_WORK } from '../../src/shared/application/ports/unit-of-work.port';
import { PrismaService } from '../../src/shared/infrastructure/prisma/prisma.service';
import { configureApp } from '../../src/shared/presentation/configure-app';
import { FakeObjectStorage, FixedClock, PassthroughUnitOfWork } from '../../src/shared/testing';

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
};

/** Sobe a AppModule completa com repositorios em memoria (sem Postgres/Redis/MinIO). */
export async function createTestApp(): Promise<TestApp> {
  Object.assign(process.env, TEST_ENV);
  const clock = new FixedClock('2026-03-10T12:00:00.000Z');
  const users = new InMemoryUserRepository();
  const seasons = new InMemorySeasonRepository();
  const clans = new InMemoryClanRepository();
  const members = new InMemorySeasonMemberRepository();
  const quests = new InMemoryQuestRepository();
  const submissions = new InMemorySubmissionRepository();
  const storage = new FakeObjectStorage();

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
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
    .overrideGuard(ThrottlerGuard)
    .useValue({ canActivate: () => true })
    .compile();

  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return { app, clock, users, seasons, clans, members, quests, submissions, storage };
}
