import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { AuthThrottlerGuard } from '../src/modules/identity/presentation/auth-throttler.guard';
import type { INestApplication } from '@nestjs/common';
import { AppModule } from '../src/app.module';
import { ExpireRedCardUseCase } from '../src/modules/arbitration/application/use-cases/expire-red-card.use-case';
import { BullMqRuntime } from '../src/modules/jobs/infrastructure/bullmq-runtime';
import { RolloverWeekUseCase } from '../src/modules/progression/application/use-cases/rollover-week.use-case';
import { REALTIME_NOTIFIER } from '../src/shared/application/ports/realtime-notifier.port';
import { OBJECT_STORAGE } from '../src/shared/application/ports/object-storage.port';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service';
import {
  SEASON_JOB_SCHEDULER,
  type SeasonJobScheduler,
} from '../src/modules/seasons/application/ports/season-job-scheduler.port';
import { configureApp } from '../src/shared/presentation/configure-app';
import { FakeObjectStorage, RecordingRealtimeNotifier } from '../src/shared/testing';
import { setupGame, type GameSetup } from './support/game-setup';

/**
 * Validacao contra Postgres + Redis REAIS (repositorios Prisma, UnitOfWork, UPDATE GREATEST,
 * FOR UPDATE, BullMQ). Desligado por padrao: rode com
 *   E2E_REAL_INFRA=1 DATABASE_URL=postgresql://... REDIS_URL=redis://... npm run test:e2e -w api
 * (o banco precisa das migrations aplicadas; as tabelas sao TRUNCADAS).
 */
const enabled = process.env.E2E_REAL_INFRA === '1';
const maybe = enabled ? describe : describe.skip;

type Row = Record<string, number | string | null>;

maybe('real Postgres + Redis (Prisma repositories, locks, BullMQ)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let g: GameSetup;
  const notifier = new RecordingRealtimeNotifier();

  const sql = (query: string): Promise<Row[]> => prisma.$queryRawUnsafe<Row[]>(query);

  beforeAll(async () => {
    Object.assign(process.env, {
      NODE_ENV: 'test',
      JOBS_ENABLED: 'true',
      JWT_SECRET: 'real-infra-secret-with-more-than-sixteen-chars',
      S3_BUCKET: 'b',
      S3_ACCESS_KEY: 'k',
      S3_SECRET_KEY: 's',
      S3_ENDPOINT: 'http://localhost:9000',
    });
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(OBJECT_STORAGE)
      .useValue(new FakeObjectStorage())
      .overrideProvider(REALTIME_NOTIFIER)
      .useValue(notifier)
      .overrideGuard(AuthThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.$executeRawUnsafe(
      'TRUNCATE users, seasons, clans, season_members, quests, submissions, cards, xp_ledger_entries, weekly_leader_logs, clan_quest_bonuses, season_results CASCADE',
    );
    g = await setupGame({ app, clock: { now: () => new Date() } });
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it('activation registers the weekly-rollover repeatable job in the season time zone', async () => {
    const schedulers = await app.get(BullMqRuntime).queue('weekly-rollover').getJobSchedulers();
    const mine = schedulers.find((s) => s.key === `season-${g.seasonId}`);
    expect(mine).toMatchObject({ pattern: '0 0 * * 1', tz: 'America/Sao_Paulo' });
  });

  it('the rollover job of a season that no longer exists drops its own scheduler (R41)', async () => {
    const queue = app.get(BullMqRuntime).queue('weekly-rollover');
    const seasonId = randomUUID();
    await app.get<SeasonJobScheduler>(SEASON_JOB_SCHEDULER).scheduleWeeklyRollover(seasonId, 'UTC');
    const job = await queue.add('weekly-rollover', { seasonId });
    const deadline = Date.now() + 10_000;
    while ((await job.getState()) !== 'completed' && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 100));
    }
    expect(await job.getState()).toBe('completed');
    const keys = (await queue.getJobSchedulers()).map((s) => s.key);
    expect(keys).not.toContain(`season-${seasonId}`);
    expect(keys).toContain(`season-${g.seasonId}`);
  }, 20_000);

  it('approves with bonus, clamps at zero, and keeps ledger == counters (CA3/CA4/CA7/CA9)', async () => {
    const quest = await g.newQuest({ baseXp: 200 });
    const submission = await g.submit('ana', quest);
    const ok = await g
      .approve(submission, { bonusXp: 100, bonusJustification: 'Trabalho excepcional' })
      .expect(200);
    expect(ok.body).toMatchObject({ baseXpAwarded: 200, bonusXpAwarded: 100 });
    await g
      .http()
      .post(`/api/seasons/${g.seasonId}/xp-adjustments`)
      .set(...g.auth('org'))
      .send({
        target: 'MEMBER',
        targetId: g.memberIds.ana,
        delta: -9999,
        reason: 'Penalidade por infracao',
      })
      .expect(201);
    const [member] = await sql(
      `SELECT season_xp, weekly_xp FROM season_members WHERE id = '${g.memberIds.ana}'`,
    );
    expect(member).toMatchObject({ season_xp: 0, weekly_xp: 0 });
    const [user] = await sql(`SELECT historical_xp, rank FROM users WHERE id = '${g.userIds.ana}'`);
    expect(user).toMatchObject({ historical_xp: 300, rank: 'NOVICE' });
    const [bonus] = await sql(
      `SELECT reason, reference_id FROM xp_ledger_entries WHERE type = 'SUBMISSION_EXCELLENCE_BONUS'`,
    );
    expect(bonus).toMatchObject({ reason: 'Trabalho excepcional', reference_id: submission });
  });

  it('a ledger entry cannot be updated or deleted (trigger, R16)', async () => {
    await expect(
      prisma.$executeRawUnsafe(`UPDATE xp_ledger_entries SET amount = 1`),
    ).rejects.toThrow();
    await expect(prisma.$executeRawUnsafe(`DELETE FROM xp_ledger_entries`)).rejects.toThrow();
  });

  it('an edit racing with the closing of a season never reopens it', async () => {
    const created = await g
      .http()
      .post('/api/seasons')
      .set(...g.auth('org'))
      .send({
        name: 'Temporada em corrida',
        startsAt: new Date(Date.now() - 86_400_000).toISOString(),
        endsAt: new Date(Date.now() + 86_400_000).toISOString(),
      })
      .expect(201);
    const seasonId = (created.body as { seasonId: string }).seasonId;
    const patch = async (): Promise<number> =>
      (
        await g
          .http()
          .patch(`/api/seasons/${seasonId}`)
          .set(...g.auth('org'))
          .send({ name: 'Nome novo' })
      ).status;
    let edit: Promise<number> | undefined;
    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        `UPDATE seasons SET status = 'CLOSED', closed_at = now() WHERE id = '${seasonId}'`,
      );
      edit = patch(); // le a temporada antes do commit do encerramento
      await new Promise((r) => setTimeout(r, 500));
    });
    expect(await edit).toBe(409);
    const [row] = await sql(`SELECT status, name FROM seasons WHERE id = '${seasonId}'`);
    expect(row).toMatchObject({ status: 'CLOSED', name: 'Temporada em corrida' });
  });

  it('XP, cards and approvals racing with the closing are refused instead of landing after the podium', async () => {
    const submission = await g.submit('ana', await g.newQuest({ baseXp: 90 }));
    const ledgerSize = async () =>
      (await sql('SELECT count(*)::int AS n FROM xp_ledger_entries'))[0]!.n;
    const before = await ledgerSize();
    const post = (path: string, body: object) =>
      g
        .http()
        .post(path)
        .set(...g.auth('org'))
        .send(body);
    let racing: Promise<{ status: number; body: { code?: string } }[]> | undefined;
    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        `UPDATE seasons SET status = 'CLOSED', closed_at = now() WHERE id = '${g.seasonId}'`,
      );
      racing = Promise.all([
        g.approve(submission),
        post(`/api/seasons/${g.seasonId}/xp-adjustments`, {
          target: 'MEMBER',
          targetId: g.memberIds.ana,
          delta: 50,
          reason: 'Ajuste durante o encerramento',
        }),
        post(`/api/seasons/${g.seasonId}/cards`, {
          memberId: g.memberIds.caio,
          type: 'YELLOW',
          reason: 'Cartao durante o encerramento',
        }),
      ]);
      await new Promise((r) => setTimeout(r, 500));
    });
    const outcomes = await racing!;
    const after = await ledgerSize();
    await sql(
      `UPDATE seasons SET status = 'ACTIVE', closed_at = NULL WHERE id = '${g.seasonId}' RETURNING id`,
    );
    expect(outcomes.map((r) => [r.status, r.body.code])).toEqual(
      Array(3).fill([409, 'SEASON_NOT_ACTIVE']),
    );
    expect(after).toBe(before);
  });

  it('concurrent double approval of one submission: exactly one wins and XP is credited once', async () => {
    const quest = await g.newQuest({ baseXp: 70 });
    const submission = await g.submit('bia', quest);
    const [a, b] = await Promise.all([g.approve(submission), g.approve(submission)]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const [row] = await sql(
      `SELECT count(*)::int AS n, coalesce(sum(applied_season),0)::int AS xp FROM xp_ledger_entries WHERE reference_id = '${submission}'`,
    );
    expect(row).toMatchObject({ n: 1, xp: 70 });
  });

  it('concurrent last approvals of a clan grant the engagement bonus exactly once (R12)', async () => {
    for (let round = 0; round < 3; round += 1) {
      const quest = await g.newQuest({ baseXp: 10, title: `Missão concorrente ${round}` });
      const [s1, s2] = [await g.submit('ana', quest), await g.submit('caio', quest)];
      const [a, b] = await Promise.all([g.approve(s1), g.approve(s2)]);
      expect([a.status, b.status]).toEqual([200, 200]);
      const bonuses = await sql(
        `SELECT id FROM clan_quest_bonuses WHERE quest_id = '${quest}' AND clan_id = '${g.fenix}'`,
      );
      expect(bonuses).toHaveLength(1);
      const [entries] = await sql(
        `SELECT count(*)::int AS n FROM xp_ledger_entries WHERE type = 'CLAN_FULL_ENGAGEMENT_BONUS' AND reference_id = '${quest}'`,
      );
      expect(entries).toMatchObject({ n: 1 });
    }
  });

  it('parallel adjustments are atomic (GREATEST + FOR UPDATE) and the ledger still sums to the counters', async () => {
    const adjust = (delta: number) =>
      g
        .http()
        .post(`/api/seasons/${g.seasonId}/xp-adjustments`)
        .set(...g.auth('org'))
        .send({
          target: 'MEMBER',
          targetId: g.memberIds.davi,
          delta,
          reason: 'Ajuste concorrente',
        });
    await Promise.all(Array.from({ length: 12 }, () => adjust(5).expect(201)));
    const [after] = await sql(
      `SELECT season_xp FROM season_members WHERE id = '${g.memberIds.davi}'`,
    );
    expect(after).toMatchObject({ season_xp: 60 });
    await Promise.all(Array.from({ length: 4 }, () => adjust(-20).expect(201)));
    const [floored] = await sql(
      `SELECT season_xp FROM season_members WHERE id = '${g.memberIds.davi}'`,
    );
    expect(floored).toMatchObject({ season_xp: 0 });

    // CA7: soma(applied*) == contador, para todos os membros, clas e usuarios
    const members = await sql(`
      SELECT m.id, m.season_xp,
             coalesce((SELECT sum(applied_season) FROM xp_ledger_entries e WHERE e.member_id = m.id),0)::int AS ledger_season,
             m.weekly_xp,
             coalesce((SELECT sum(applied_weekly) FROM xp_ledger_entries e WHERE e.member_id = m.id),0)::int AS ledger_weekly
        FROM season_members m`);
    for (const m of members) {
      expect(m.season_xp).toBe(m.ledger_season);
      expect(m.weekly_xp).toBe(m.ledger_weekly);
    }
    const clans = await sql(`
      SELECT c.total_xp,
             coalesce((SELECT sum(applied_clan) FROM xp_ledger_entries e WHERE e.clan_id = c.id),0)::int AS ledger_clan
        FROM clans c`);
    for (const c of clans) expect(c.total_xp).toBe(c.ledger_clan);
    const users = await sql(`
      SELECT u.historical_xp,
             coalesce((SELECT sum(applied_historical) FROM xp_ledger_entries e WHERE e.user_id = u.id),0)::int AS ledger_hist
        FROM users u`);
    for (const u of users) expect(u.historical_xp).toBe(u.ledger_hist);
  });

  it('yellow card voids exactly the next approval (CA5) and the red card blocks, then expires via BullMQ (CA6)', async () => {
    await g
      .http()
      .post(`/api/seasons/${g.seasonId}/cards`)
      .set(...g.auth('org'))
      .send({ memberId: g.memberIds.bia, type: 'YELLOW', reason: 'Comportamento inadequado' })
      .expect(201);
    const quest = await g.newQuest({ baseXp: 40, title: 'Missão do cartão' });
    const submission = await g.submit('bia', quest);
    expect(
      (
        await g
          .approve(submission, { bonusXp: 5, bonusJustification: 'Trabalho excepcional' })
          .expect(200)
      ).body,
    ).toMatchObject({
      status: 'VOIDED_BY_CARD',
      baseXpAwarded: 0,
      bonusXpAwarded: 0,
    });
    const [card] = await sql(
      `SELECT status, consumed_by_submission_id FROM cards WHERE member_id = '${g.memberIds.bia}' AND type = 'YELLOW'`,
    );
    expect(card).toMatchObject({ status: 'CONSUMED', consumed_by_submission_id: submission });

    notifier.events.length = 0;
    const until = new Date(Date.now() + 2500).toISOString();
    const red = await g
      .http()
      .post(`/api/seasons/${g.seasonId}/cards`)
      .set(...g.auth('org'))
      .send({
        memberId: g.memberIds.bia,
        type: 'RED',
        reason: 'Comportamento inadequado',
        suspendedUntil: until,
      })
      .expect(201);
    const blocked = await g
      .http()
      .post(`/api/quests/${await g.newQuest({ title: 'Missão bloqueada' })}/submissions`)
      .set(...g.auth('bia'))
      .send({ evidenceKeys: [] })
      .expect(403);
    expect(blocked.body.code).toBe('MEMBER_SUSPENDED');

    const deadline = Date.now() + 15_000;
    while (!notifier.names().includes('cardExpired') && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 100));
    }
    expect(notifier.names()).toContain('cardExpired'); // worker BullMQ executou o job atrasado
    const [expired] = await sql(
      `SELECT status FROM cards WHERE id = '${red.body.cardId as string}'`,
    );
    expect(expired).toMatchObject({ status: 'EXPIRED' });
    await g
      .http()
      .post(`/api/quests/${await g.newQuest({ title: 'Missão liberada' })}/submissions`)
      .set(...g.auth('bia'))
      .send({ evidenceKeys: [] })
      .expect(201);
    expect(
      await app.get(ExpireRedCardUseCase).execute({ cardId: red.body.cardId as string }),
    ).toMatchObject({ expired: false });
  }, 30_000);

  it('weekly rollover is idempotent for the same week (unique rolloverKey) and resets weeklyXp (CA11)', async () => {
    await g.assignLeader(g.fenix, 'ana').expect(200);
    const rollover = app.get(RolloverWeekUseCase);
    const now = new Date(Date.now() + 8 * 86_400_000).toISOString();
    const first = await rollover.execute({ seasonId: g.seasonId, now });
    expect(first.leaders).toHaveLength(2);
    const second = await rollover.execute({ seasonId: g.seasonId, now });
    expect(second.leaders).toEqual([]);
    const [logs] = await sql(
      `SELECT count(*)::int AS n FROM weekly_leader_logs WHERE source = 'AUTO' AND season_id = '${g.seasonId}'`,
    );
    expect(logs).toMatchObject({ n: 2 });
    const [weekly] = await sql(`SELECT coalesce(sum(weekly_xp),0)::int AS n FROM season_members`);
    expect(weekly).toMatchObject({ n: 0 });
    const board = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/leaderboard`)
      .set(...g.auth('ana'))
      .expect(200);
    expect(
      (board.body.members as { isWeeklyLeader: boolean }[]).filter((m) => m.isWeeklyLeader),
    ).toHaveLength(2);

    // token: um por log vigente; o log AUTO novo concede novo token ao lider eleito
    const leaderName = (
      board.body.members as { name: string; clanId: string; isWeeklyLeader: boolean }[]
    )
      .find((m) => m.clanId === g.fenix && m.isWeeklyLeader)!
      .name.toLowerCase() as 'ana' | 'caio';
    const colleague = leaderName === 'ana' ? 'caio' : 'ana';
    const token = (who: 'ana' | 'caio') =>
      g
        .http()
        .post(`/api/seasons/${g.seasonId}/recognition-tokens`)
        .set(...g.auth(who))
        .send({ targetMemberId: g.memberIds[colleague], reason: 'Ajudou muito o time' });
    await token(leaderName).expect(201);
    expect((await token(leaderName).expect(409)).body.code).toBe('TOKEN_ALREADY_USED');
  });

  describe('V1.1 accounts on real Postgres', () => {
    let adminAuth: [string, string];

    beforeAll(async () => {
      const res = await g
        .http()
        .post('/api/auth/login')
        .send({ email: 'admin@x.com', password: 'Admin12345' })
        .expect(200);
      adminAuth = ['Authorization', `Bearer ${res.body.accessToken as string}`];
    });

    it('PrismaAccountAccess + list-users: pending signup, counts, keyset pagination, search', async () => {
      const created = await g
        .http()
        .post('/api/auth/register')
        .send({ name: 'Pendente', email: 'pendente@x.com', password: 'Senha1234' })
        .expect(201);
      expect(created.body.status).toBe('PENDING_APPROVAL');
      const [row] = await sql(`SELECT status::text AS s FROM users WHERE email = 'pendente@x.com'`);
      expect(row).toMatchObject({ s: 'PENDING_APPROVAL' });
      const pending = await g
        .http()
        .get('/api/admin/users?status=PENDING_APPROVAL')
        .set(...adminAuth)
        .expect(200);
      expect(pending.body.items.map((u: { email: string }) => u.email)).toEqual(['pendente@x.com']);
      expect(pending.body.counts.pending).toBe(1);
      const first = await g
        .http()
        .get('/api/admin/users?limit=2')
        .set(...adminAuth)
        .expect(200);
      expect(first.body.items).toHaveLength(2);
      const next = await g
        .http()
        .get(`/api/admin/users?limit=2&cursor=${first.body.nextCursor as string}`)
        .set(...adminAuth)
        .expect(200);
      expect(next.body.items[0].userId).not.toBe(first.body.items[1].userId);
      const found = await g
        .http()
        .get('/api/admin/users?q=PENDENTE')
        .set(...adminAuth)
        .expect(200);
      expect(found.body.items).toHaveLength(1);
    });

    it('role change counts open memberships/seasons in the real transaction (D7, A7)', async () => {
      const promote = (userId: string, role: string) =>
        g
          .http()
          .patch(`/api/admin/users/${userId}/role`)
          .set(...adminAuth)
          .send({ role });
      expect((await promote(g.userIds.caio, 'ORGANIZER').expect(409)).body.code).toBe(
        'USER_HAS_OPEN_MEMBERSHIPS',
      );
      expect((await promote(g.userIds.org, 'PARTICIPANT').expect(409)).body.code).toBe(
        'USER_OWNS_OPEN_SEASONS',
      );
      expect(
        (
          await g
            .http()
            .post(`/api/admin/users/${g.userIds.org}/deactivate`)
            .set(...adminAuth)
            .expect(409)
        ).body.code,
      ).toBe('USER_OWNS_OPEN_SEASONS');
      const [org] = await sql(
        `SELECT role::text AS r, status::text AS s FROM users WHERE id = '${g.userIds.org}'`,
      );
      expect(org).toMatchObject({ r: 'ORGANIZER', s: 'ACTIVE' });
    });

    it('CA-A4: deactivating a weekly leader clears it in the DB, blocks the token and excludes the user from the rollover', async () => {
      await g.assignLeader(g.dragao, 'bia').expect(200);
      const out = await g
        .http()
        .post(`/api/admin/users/${g.userIds.bia}/deactivate`)
        .set(...adminAuth)
        .expect(200);
      expect(out.body).toEqual({
        userId: g.userIds.bia,
        status: 'DEACTIVATED',
        leadershipsCleared: 1,
      });
      const [m] = await sql(
        `SELECT is_weekly_leader AS l FROM season_members WHERE id = '${g.memberIds.bia}'`,
      );
      expect(m).toMatchObject({ l: false });
      expect(
        (
          await g
            .http()
            .get('/api/me')
            .set(...g.auth('bia'))
            .expect(401)
        ).body.code,
      ).toBe('ACCOUNT_INACTIVE');
      expect(notifier.events.some((e) => e.name === 'accountDeactivated')).toBe(true);

      await sql(`UPDATE season_members SET weekly_xp = 50 WHERE id = '${g.memberIds.bia}'`);
      await sql(`UPDATE season_members SET weekly_xp = 10 WHERE id = '${g.memberIds.davi}'`);
      const now = new Date(Date.now() + 15 * 86_400_000).toISOString();
      const out2 = await app.get(RolloverWeekUseCase).execute({ seasonId: g.seasonId, now });
      expect(out2.leaders.find((l) => l.clanId === g.dragao)?.userId).toBe(g.userIds.davi);

      expect((await g.assignLeader(g.dragao, 'bia').expect(422)).body.code).toBe('USER_NOT_ACTIVE');
      await g
        .http()
        .post(`/api/admin/users/${g.userIds.bia}/approve`)
        .set(...adminAuth)
        .expect(200);
      await g
        .http()
        .get('/api/me')
        .set(...g.auth('bia'))
        .expect(200);
    }, 30_000);
  });
});
