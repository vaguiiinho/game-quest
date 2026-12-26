import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Client } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { createPrismaResetDemo } from '../src/modules/demo/infrastructure/create-prisma-reset-demo';
import { DEMO_PARTICIPANTS } from '../src/modules/demo/domain/demo-participants';
import type { DemoAccountPurger } from '../src/modules/identity/application/ports/demo-account-purger.port';
import { PrismaDemoAccountPurger } from '../src/modules/identity/infrastructure/prisma-demo-account-purger';
import { AuthThrottlerGuard } from '../src/modules/identity/presentation/auth-throttler.guard';
import { OBJECT_STORAGE } from '../src/shared/application/ports/object-storage.port';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service';
import { PrismaTransactionHost } from '../src/shared/infrastructure/prisma/prisma-transaction-host';
import { PrismaUnitOfWork } from '../src/shared/infrastructure/prisma/prisma-unit-of-work';
import { configureApp } from '../src/shared/presentation/configure-app';
import { FakeObjectStorage } from '../src/shared/testing';

/**
 * Specs V1.4/V1.5: migracoes do papel DEMO e do ledger, e o reset do sandbox contra Postgres REAL,
 * em base DESCARTAVEL criada e removida pelo teste (sem Redis: JOBS_ENABLED=false).
 * Desligado por padrao: E2E_REAL_INFRA=1 DATABASE_URL=postgresql://... (usuario com CREATE DATABASE).
 */
const enabled = process.env.E2E_REAL_INFRA === '1' && !!process.env.DATABASE_URL;
const maybe = enabled ? describe : describe.skip;

const migration = (name: string): string =>
  readFileSync(resolve(__dirname, '../prisma/migrations', name, 'migration.sql'), 'utf8');

const EMAIL = 'demo@gamequest.local';
const PASSWORD = 'Demo12345';
const APPEND_ONLY = /append-only/;

/** Todas as tabelas, com a ordenacao usada nas fotografias. */
const TABLES: Record<string, string> = {
  users: 'id',
  seasons: 'id',
  clans: 'id',
  season_members: 'id',
  quests: 'id',
  submissions: 'id',
  cards: 'id',
  xp_ledger_entries: 'id',
  weekly_leader_logs: 'id',
  clan_quest_bonuses: 'id',
  season_results: 'season_id',
};

maybe('demo sandbox reset and ledger trigger (Postgres real)', () => {
  const dbName = `gq_demo_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const baseUrl = process.env.DATABASE_URL as string;
  const originalEnv = { ...process.env };
  let admin: Client;
  let db: Client;
  let prisma: PrismaService;
  let app: INestApplication;

  const reset = (
    email = EMAIL,
    wrap?: (purger: DemoAccountPurger) => DemoAccountPurger,
  ): ReturnType<ReturnType<typeof createPrismaResetDemo>['execute']> =>
    createPrismaResetDemo(prisma, wrap).execute({ email, password: PASSWORD });

  const rows = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
    (await db.query(sql, params)).rows as T[];
  const count = async (table: string, where = 'true'): Promise<number> =>
    Number((await rows<{ n: string }>(`SELECT count(*) AS n FROM ${table} WHERE ${where}`))[0]!.n);

  const snapshot = async (): Promise<Record<string, unknown[]>> => {
    const out: Record<string, unknown[]> = {};
    for (const [table, order] of Object.entries(TABLES)) {
      out[table] = await rows(`SELECT * FROM ${table} ORDER BY ${order}`);
    }
    return out;
  };

  const insertUser = async (role: string, email: string, id = randomUUID()): Promise<string> => {
    await db.query(
      `INSERT INTO users (id, name, email, password_hash, role, status, avatar_config, updated_at)
       VALUES ($1, $2, $3, '$2b$10$' || repeat('a', 53), $4::"UserRole", 'ACTIVE', '{}'::jsonb, now())`,
      [id, email.split('@')[0], email, role],
    );
    return id;
  };

  const demoAccountId = async (): Promise<string> =>
    (await rows<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [EMAIL]))[0]!.id;
  const sampleSeason = async () =>
    (
      await rows<{ seasonId: string; clanId: string; organizerId: string }>(
        `SELECT s.id AS "seasonId", c.id AS "clanId", s.organizer_id AS "organizerId"
         FROM seasons s JOIN clans c ON c.season_id = s.id JOIN users u ON u.id = s.organizer_id
         WHERE u.role = 'DEMO' AND s.name = 'Gincana de Exemplo' ORDER BY c.name LIMIT 1`,
      )
    )[0]!;

  const insertLedger = async (
    seasonId: string,
    actorId: string,
    userId: string | null,
  ): Promise<string> => {
    const id = randomUUID();
    await db.query(
      `INSERT INTO xp_ledger_entries (id, season_id, type, amount, buckets, user_id, actor_id, reason, reference_type, reference_id)
       VALUES ($1, $2, 'MANUAL_ADJUSTMENT', 1, '{CLAN}', $3, $4, 'r', 'MANUAL_ADJUSTMENT', $1)`,
      [id, seasonId, userId, actorId],
    );
    return id;
  };

  const http = () => request(app.getHttpServer());
  const login = async (email: string, password: string): Promise<[string, string]> => {
    const res = await http().post('/api/auth/login').send({ email, password }).expect(200);
    return ['Authorization', `Bearer ${res.body.accessToken as string}`];
  };
  const inDays = (days: number): string => new Date(Date.now() + days * 86_400_000).toISOString();
  const send = async (
    auth: [string, string],
    verb: 'get' | 'post',
    path: string,
    status: number,
    body?: object,
  ) => {
    const url = `/api${path}`;
    const pending = verb === 'get' ? http().get(url) : http().post(url);
    const res = await pending.set(...auth).send(body);
    expect({ path, status: res.status, code: res.body.code }).toMatchObject({ path, status });
    return res.body as { [key: string]: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
  };

  /** Temporada ACTIVE com 2 clas, lideres, missao publicada e um ajuste de XP. */
  const playSeason = async (auth: [string, string], emails: [string, string]) => {
    const { seasonId } = await send(auth, 'post', '/seasons', 201, {
      name: 'Temporada',
      startsAt: inDays(-1),
      endsAt: inDays(30),
    });
    const members: string[] = [];
    for (const [i, name] of ['Um', 'Dois'].entries()) {
      const { clanId } = await send(auth, 'post', `/seasons/${seasonId}/clans`, 201, {
        name,
        colorHex: '#123456',
      });
      const { memberId } = await send(auth, 'post', `/seasons/${seasonId}/members`, 201, {
        clanId,
        participantEmail: emails[i],
      });
      await send(auth, 'post', `/seasons/${seasonId}/clans/${clanId}/leader`, 200, { memberId });
      members.push(memberId as string);
    }
    await send(auth, 'post', `/seasons/${seasonId}/activate`, 200);
    const { questId } = await send(auth, 'post', `/seasons/${seasonId}/quests`, 201, {
      scope: 'INDIVIDUAL_GLOBAL',
      title: 'Missão',
      description: 'desc',
      baseXp: 50,
      deadline: inDays(5),
      allowLate: false,
      requiresEvidence: false,
    });
    await send(auth, 'post', `/quests/${questId}/publish`, 200);
    await send(auth, 'post', `/seasons/${seasonId}/xp-adjustments`, 201, {
      target: 'MEMBER',
      targetId: members[0],
      delta: 10,
      reason: 'Participação',
    });
    return { seasonId: seasonId as string, members, questId: questId as string };
  };

  beforeAll(async () => {
    const url = new URL(baseUrl);
    admin = new Client({ connectionString: url.toString() });
    await admin.connect();
    await admin.query(`CREATE DATABASE ${dbName}`);
    url.pathname = `/${dbName}`;
    db = new Client({ connectionString: url.toString() });
    await db.connect();

    await db.query(migration('20261127000000_init'));
    await db.query(migration('20261128000000_v1_1_accounts'));
    // usuarios pre-existentes (pre V1.4) para provar que a migracao nao os toca
    await insertUser('ADMIN', 'admin@x.com');
    await insertUser('PARTICIPANT', 'ana@x.com');
    await db.query(migration('20261129000000_v1_4_demo_role'));
    await db.query(migration('20261226000000_v1_5_demo_ledger_purge'));

    Object.assign(process.env, {
      DATABASE_URL: url.toString(),
      NODE_ENV: 'test',
      JOBS_ENABLED: 'false',
      JWT_SECRET: 'demo-reset-secret-with-more-than-sixteen-chars',
      S3_BUCKET: 'b',
      S3_ACCESS_KEY: 'k',
      S3_SECRET_KEY: 's',
      S3_ENDPOINT: 'http://localhost:9000',
    });
    prisma = new PrismaService();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(OBJECT_STORAGE)
      .useValue(new FakeObjectStorage())
      .overrideGuard(AuthThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    await prisma?.$disconnect();
    process.env = originalEnv;
    await db?.end();
    await admin?.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
    await admin?.end();
  });

  it('CA-D7: migration only adds DEMO after PARTICIPANT, keeps existing users, is re-appliable', async () => {
    const roles = await rows(`SELECT unnest(enum_range(NULL::"UserRole"))::text AS v`);
    expect(roles.map((r) => r.v)).toEqual(['ADMIN', 'ORGANIZER', 'PARTICIPANT', 'DEMO']);
    expect(await rows(`SELECT email, role::text AS role FROM users ORDER BY email`)).toEqual([
      { email: 'admin@x.com', role: 'ADMIN' },
      { email: 'ana@x.com', role: 'PARTICIPANT' },
    ]);
    await expect(db.query(migration('20261129000000_v1_4_demo_role'))).resolves.toBeDefined();
    await expect(
      db.query(migration('20261226000000_v1_5_demo_ledger_purge')),
    ).resolves.toBeDefined();
  });

  it('CREATED: account (LEGEND, 12000 XP), 8 participants and the sample season', async () => {
    const out = await reset();
    expect(out).toMatchObject({
      action: 'CREATED',
      previousUserId: null,
      sandbox: { participants: 8, pendingSubmissions: 4 },
    });
    expect(
      (
        await rows(
          `SELECT id, name, role::text AS role, status::text AS status, rank::text AS rank, historical_xp FROM users WHERE email = $1`,
          [EMAIL],
        )
      )[0],
    ).toMatchObject({
      id: out.userId,
      name: 'Conta Demo',
      role: 'DEMO',
      status: 'ACTIVE',
      rank: 'LEGEND',
      historical_xp: 12000,
    });
    expect(await count('users', `role = 'DEMO'`)).toBe(9);
    expect(await count('seasons', `status = 'ACTIVE'`)).toBe(1);
    expect(await count('clans')).toBe(2);
    expect(await count('season_members')).toBe(6);
    expect(await count('quests')).toBe(4);
    expect(await count('submissions', `status = 'PENDING'`)).toBe(4);
    expect(await count('submissions', `status = 'APPROVED'`)).toBe(2);
    // contadores batem com o ledger
    expect(
      await rows(
        `SELECT m.id FROM season_members m
         LEFT JOIN xp_ledger_entries l ON l.member_id = m.id
         GROUP BY m.id HAVING m.season_xp <> COALESCE(sum(l.applied_season), 0)`,
      ),
    ).toEqual([]);
  }, 30_000);

  it('CA5: after full use, reset leaves no old demo row and real data is untouched', async () => {
    // dados reais, criados pela API, com ledger
    const orgId = await insertUser('ORGANIZER', 'org@x.com');
    await insertUser('PARTICIPANT', 'bia@x.com');
    const hash = (
      await rows<{ password_hash: string }>(`SELECT password_hash FROM users WHERE email = $1`, [
        EMAIL,
      ])
    )[0]!.password_hash;
    await db.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [hash, orgId]);
    await playSeason(await login('org@x.com', PASSWORD), ['ana@x.com', 'bia@x.com']);
    const real = await snapshot();
    expect(real.xp_ledger_entries!.length).toBeGreaterThan(0);

    const demo = await login(EMAIL, PASSWORD);
    const own = await playSeason(demo, [DEMO_PARTICIPANTS[0].email, DEMO_PARTICIPANTS[1].email]);
    const sample = await sampleSeason();
    const { items } = await send(
      demo,
      'get',
      `/seasons/${sample.seasonId}/submissions/pending`,
      200,
    );
    await send(demo, 'post', `/submissions/${items[0].submissionId}/approve`, 200);
    await send(demo, 'post', `/submissions/${items[1].submissionId}/reject`, 200, {
      feedback: 'Refaça com mais detalhes.',
    });
    for (const [type, extra] of [
      ['YELLOW', {}],
      ['RED', { suspendedUntil: inDays(2) }],
    ] as const) {
      await send(demo, 'post', `/seasons/${own.seasonId}/cards`, 201, {
        type,
        memberId: own.members[1],
        reason: 'Regra quebrada',
        ...extra,
      });
    }
    await send(demo, 'post', `/seasons/${own.seasonId}/close`, 200);
    expect(await count('season_results')).toBe(1);

    const oldSeasons = [own.seasonId, sample.seasonId];
    const oldUsers = (await rows<{ id: string }>(`SELECT id FROM users WHERE role = 'DEMO'`)).map(
      (r) => r.id,
    );
    const previous = await demoAccountId();

    const out = await reset();

    expect(out).toMatchObject({
      action: 'RESET',
      previousUserId: previous,
      purged: { users: 9, seasons: 2, memberships: 8, cards: 2 },
    });
    expect(out.purged.ledgerEntries).toBeGreaterThan(0);
    const seasonScoped = [
      'seasons',
      'clans',
      'season_members',
      'quests',
      'submissions',
      'cards',
      'xp_ledger_entries',
      'weekly_leader_logs',
      'season_results',
    ];
    for (const table of seasonScoped) {
      const column = table === 'seasons' ? 'id' : 'season_id';
      const [left] = await rows<{ n: number }>(
        `SELECT count(*)::int AS n FROM ${table} WHERE ${column} = ANY($1::uuid[])`,
        [oldSeasons],
      );
      expect({ table, n: left!.n }).toEqual({ table, n: 0 });
    }
    expect(await rows(`SELECT id FROM users WHERE id = ANY($1::uuid[])`, [oldUsers])).toEqual([]);
    expect(await count('users', `role = 'DEMO'`)).toBe(9);
    // cada linha real de antes do uso do demo segue igual, inclusive o ledger
    const after = await snapshot();
    const oldIds = new Set([...oldSeasons, ...oldUsers]);
    const sampleIds = new Set([sample.seasonId]);
    for (const [table, before] of Object.entries(real)) {
      const kept = (before as Record<string, unknown>[]).filter(
        (row) =>
          !oldIds.has(row.id as string) &&
          !sampleIds.has(row.season_id as string) &&
          row.role !== 'DEMO' &&
          // linhas filhas do sandbox sem season_id (bonus de cla)
          table !== 'clan_quest_bonuses',
      );
      for (const row of kept) expect(after[table]).toContainEqual(row);
    }
  }, 60_000);

  it('CA6: UPDATE always fails; DELETE only works for pure demo entries', async () => {
    const { seasonId, organizerId } = await sampleSeason();
    const realSeason = (
      await rows<{ id: string; organizer_id: string }>(
        `SELECT s.id, s.organizer_id FROM seasons s JOIN users u ON u.id = s.organizer_id WHERE u.role <> 'DEMO'`,
      )
    )[0]!;
    const ana = (await rows<{ id: string }>(`SELECT id FROM users WHERE email = 'ana@x.com'`))[0]!
      .id;

    const protectedEntries = [
      await insertLedger(realSeason.id, realSeason.organizer_id, ana),
      await insertLedger(realSeason.id, organizerId, organizerId), // temporada real, ator demo
      await insertLedger(seasonId, organizerId, ana), // usuario real
      await insertLedger(seasonId, ana, organizerId), // ator real
    ];
    const pure = [
      await insertLedger(seasonId, organizerId, organizerId),
      await insertLedger(seasonId, organizerId, null),
    ];
    for (const id of [...protectedEntries, ...pure]) {
      await expect(
        db.query(`UPDATE xp_ledger_entries SET reason = 'x' WHERE id = $1`, [id]),
      ).rejects.toThrow(APPEND_ONLY);
    }
    for (const id of protectedEntries) {
      await expect(db.query(`DELETE FROM xp_ledger_entries WHERE id = $1`, [id])).rejects.toThrow(
        APPEND_ONLY,
      );
    }
    for (const id of pure) {
      await expect(
        db.query(`DELETE FROM xp_ledger_entries WHERE id = $1`, [id]),
      ).resolves.toMatchObject({ rowCount: 1 });
    }
    // as linhas protegidas so saem por TRUNCATE (teste), usado para limpar a mistura
    await db.query('TRUNCATE xp_ledger_entries CASCADE');
  });

  it('CA7: reset is idempotent', async () => {
    const first = await reset();
    const second = await reset();
    expect(second).toMatchObject({ action: 'RESET', previousUserId: first.userId });
    expect(second.purged).toMatchObject({ users: 9, seasons: 1 });
    expect(await count('users', `role = 'DEMO'`)).toBe(9);
  }, 30_000);

  it('CA7: a failure after the purge rolls everything back', async () => {
    const before = await snapshot();
    await expect(
      reset(EMAIL, (purger) => ({
        countForeignActions: () => purger.countForeignActions(),
        purgeSandbox: async () => {
          await purger.purgeSandbox(); // apaga de verdade dentro da transacao...
          throw new Error('injected failure'); // ...e falha antes do commit
        },
      })),
    ).rejects.toThrow('injected failure');
    expect(await snapshot()).toEqual(before);
  }, 30_000);

  it('CA7: a failure while seeding also rolls everything back', async () => {
    await reset(); // participantes com ids conhecidos
    await db.query(`UPDATE users SET email = 'moved@x.com' WHERE email = $1`, [
      DEMO_PARTICIPANTS[7].email,
    ]);
    const squatter = await insertUser('ORGANIZER', DEMO_PARTICIPANTS[7].email);
    const before = await snapshot();
    await expect(reset()).rejects.toMatchObject({ code: 'EMAIL_ALREADY_IN_USE' });
    expect(await snapshot()).toEqual(before);
    await db.query(`DELETE FROM users WHERE id = $1`, [squatter]);
  }, 30_000);

  const expectUnsafe = async (details: object): Promise<void> => {
    const before = await snapshot();
    await expect(reset()).rejects.toMatchObject({ code: 'DEMO_RESET_UNSAFE', details });
    expect(await snapshot()).toEqual(before);
  };

  it('UNSAFE: a real user inside a demo season (and the purger alone cannot remove it)', async () => {
    const { seasonId, clanId } = await sampleSeason();
    const ana = (await rows<{ id: string }>(`SELECT id FROM users WHERE email = 'ana@x.com'`))[0]!
      .id;
    const memberId = randomUUID();
    await db.query(
      `INSERT INTO season_members (id, season_id, user_id, clan_id) VALUES ($1, $2, $3, $4)`,
      [memberId, seasonId, ana, clanId],
    );
    await expectUnsafe({ outsidersInDemoSeasons: 1 });

    // defesa em profundidade: sem a checagem, a FK desfaz o purge inteiro
    const before = await snapshot();
    const host = new PrismaTransactionHost(prisma);
    const purger = new PrismaDemoAccountPurger(host);
    await expect(
      new PrismaUnitOfWork(prisma, host).run(() => purger.purgeSandbox()),
    ).rejects.toThrow();
    expect(await snapshot()).toEqual(before);
    await db.query(`DELETE FROM season_members WHERE id = $1`, [memberId]);
  }, 30_000);

  it('UNSAFE: a demo user inside a third-party season', async () => {
    const real = (
      await rows<{ season_id: string; clan_id: string }>(
        `SELECT m.season_id, m.clan_id FROM season_members m JOIN users u ON u.id = m.user_id
         WHERE u.email = 'ana@x.com'`,
      )
    )[0]!;
    const memberId = randomUUID();
    await db.query(
      `INSERT INTO season_members (id, season_id, user_id, clan_id) VALUES ($1, $2, $3, $4)`,
      [memberId, real.season_id, await demoAccountId(), real.clan_id],
    );
    await expectUnsafe({ demoRowsInOtherSeasons: 1 });
    await db.query(`DELETE FROM season_members WHERE id = $1`, [memberId]);
  }, 30_000);

  it('UNSAFE: a demo user changed the status of a real account', async () => {
    await db.query(`UPDATE users SET status_changed_by_id = $1 WHERE email = 'ana@x.com'`, [
      await demoAccountId(),
    ]);
    await expectUnsafe({ statusChanges: 1 });
    await db.query(`UPDATE users SET status_changed_by_id = NULL WHERE email = 'ana@x.com'`);
  }, 30_000);

  it.each(['PARTICIPANT', 'ORGANIZER', 'ADMIN'])(
    'DEMO_RESET_CONFLICT when the e-mail belongs to %s: nothing changes',
    async (role) => {
      const email = `${role.toLowerCase()}-conflict@x.com`;
      await insertUser(role, email);
      const before = await snapshot();
      await expect(reset(email)).rejects.toMatchObject({ code: 'DEMO_RESET_CONFLICT' });
      expect(await snapshot()).toEqual(before);
    },
  );

  it('R37: simultaneous creations never exceed 5 demo seasons', async () => {
    const demo = await login(EMAIL, PASSWORD);
    const body = { name: 'Corrida', startsAt: inDays(0), endsAt: inDays(5) };
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        http()
          .post('/api/seasons')
          .set(...demo)
          .send(body),
      ),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(4);
    expect(results.filter((r) => r.body.code === 'DEMO_SEASON_LIMIT')).toHaveLength(6);
  }, 30_000);
});
