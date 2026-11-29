import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Client } from 'pg';
import { ResetDemoAccountUseCase } from '../src/modules/identity/application/use-cases/reset-demo-account.use-case';
import { BcryptPasswordHasher } from '../src/modules/identity/infrastructure/bcrypt-password-hasher';
import { PrismaDemoAccountPurger } from '../src/modules/identity/infrastructure/prisma-demo-account-purger';
import { PrismaUserRepository } from '../src/modules/identity/infrastructure/prisma-user.repository';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service';
import { PrismaTransactionHost } from '../src/shared/infrastructure/prisma/prisma-transaction-host';
import { PrismaUnitOfWork } from '../src/shared/infrastructure/prisma/prisma-unit-of-work';
import { SystemClock } from '../src/shared/infrastructure/time/system-clock';
import type { DemoAccountPurger } from '../src/modules/identity/application/ports/demo-account-purger.port';

/**
 * Q3 (spec V1.4): migracao 20261129000000_v1_4_demo_role (sobre V1.1) e ResetDemoAccountUseCase
 * contra Postgres REAL, em base DESCARTAVEL criada e removida pelo teste.
 * Desligado por padrao: E2E_REAL_INFRA=1 DATABASE_URL=postgresql://... (usuario com CREATE DATABASE).
 */
const enabled = process.env.E2E_REAL_INFRA === '1' && !!process.env.DATABASE_URL;
const maybe = enabled ? describe : describe.skip;

const migration = (name: string): string =>
  readFileSync(resolve(__dirname, '../prisma/migrations', name, 'migration.sql'), 'utf8');

const EMAIL = 'demo@gamequest.local';

maybe('migration v1_4_demo_role + ResetDemoAccountUseCase (Postgres real, Q3)', () => {
  const dbName = `gq_demo_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const baseUrl = process.env.DATABASE_URL as string;
  let admin: Client;
  let db: Client;
  let prisma: PrismaService;
  let purger: DemoAccountPurger;
  let hostRef: PrismaTransactionHost;
  let originalUrl: string | undefined;

  const useCase = (p: DemoAccountPurger = purger) =>
    new ResetDemoAccountUseCase(
      new PrismaUserRepository(hostRef),
      p,
      new BcryptPasswordHasher(),
      new PrismaUnitOfWork(prisma, hostRef),
      new SystemClock(),
    );

  const insertUser = async (role: string, email: string, id = randomUUID()): Promise<string> => {
    await db.query(
      `INSERT INTO users (id, name, email, password_hash, role, status, avatar_config, updated_at)
       VALUES ($1, $2, $3, '$2b$10$' || repeat('a', 53), $4::"UserRole", 'ACTIVE', '{}'::jsonb, now())`,
      [id, email.split('@')[0], email, role],
    );
    return id;
  };

  const count = async (table: string): Promise<number> =>
    Number((await db.query(`SELECT count(*) AS n FROM ${table}`)).rows[0].n);

  /** Cria uma temporada de outro organizador e toda a trilha em que `demoId` e sujeito. */
  const fabricateDemoRows = async (
    demoId: string,
    withLedger = true,
  ): Promise<{ seasonId: string }> => {
    const orgId = await insertUser('ORGANIZER', `org-${randomUUID()}@x.com`);
    const seasonId = randomUUID();
    const clanId = randomUUID();
    const memberId = randomUUID();
    const questId = randomUUID();
    const submissionId = randomUUID();
    const ledgerId = randomUUID();
    await db.query(
      `INSERT INTO seasons (id, organizer_id, name, starts_at, ends_at, updated_at)
       VALUES ($1, $2, 'S', now(), now() + interval '30 days', now())`,
      [seasonId, orgId],
    );
    await db.query(
      `INSERT INTO clans (id, season_id, name, color_hex, updated_at) VALUES ($1, $2, 'C', '#112233', now())`,
      [clanId, seasonId],
    );
    await db.query(
      `INSERT INTO season_members (id, season_id, user_id, clan_id) VALUES ($1, $2, $3, $4)`,
      [memberId, seasonId, demoId, clanId],
    );
    await db.query(
      `INSERT INTO quests (id, season_id, scope, title, description, base_xp, deadline, updated_at)
       VALUES ($1, $2, 'INDIVIDUAL_GLOBAL', 'Q', 'D', 10, now() + interval '1 day', now())`,
      [questId, seasonId],
    );
    await db.query(
      `INSERT INTO submissions (id, quest_id, season_id, scope, member_id, clan_id, submitted_by_user_id, evidence_keys)
       VALUES ($1, $2, $3, 'INDIVIDUAL_GLOBAL', $4, $5, $6, '{}')`,
      [submissionId, questId, seasonId, memberId, clanId, demoId],
    );
    await db.query(
      `INSERT INTO cards (id, season_id, member_id, type, reason, issued_by_id, consumed_by_submission_id)
       VALUES ($1, $2, $3, 'YELLOW', 'r', $4, $5)`,
      [randomUUID(), seasonId, memberId, orgId, submissionId],
    );
    if (withLedger) {
      await db.query(
        `INSERT INTO xp_ledger_entries (id, season_id, type, amount, user_id, member_id, clan_id, actor_id, reason, reference_type, reference_id)
       VALUES ($1, $2, 'SUBMISSION_APPROVED', 10, $3, $4, $5, $6, 'r', 'SUBMISSION', $7)`,
        [ledgerId, seasonId, demoId, memberId, clanId, orgId, submissionId],
      );
      await db.query(
        `INSERT INTO clan_quest_bonuses (id, quest_id, clan_id, ledger_entry_id) VALUES ($1, $2, $3, $4)`,
        [randomUUID(), questId, clanId, ledgerId],
      );
    }
    await db.query(
      `INSERT INTO weekly_leader_logs (id, season_id, clan_id, member_id, user_id, week_start, source)
       VALUES ($1, $2, $3, $4, $5, now(), 'AUTO')`,
      [randomUUID(), seasonId, clanId, memberId, demoId],
    );
    return { seasonId };
  };

  const relatedCounts = async () => ({
    members: await count('season_members'),
    submissions: await count('submissions'),
    cards: await count('cards'),
    ledger: await count('xp_ledger_entries'),
    leaders: await count('weekly_leader_logs'),
    bonuses: await count('clan_quest_bonuses'),
  });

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

    originalUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = url.toString();
    prisma = new PrismaService();
    hostRef = new PrismaTransactionHost(prisma);
    purger = new PrismaDemoAccountPurger(hostRef);
  }, 60_000);

  afterAll(async () => {
    await prisma?.$disconnect();
    if (originalUrl !== undefined) process.env.DATABASE_URL = originalUrl;
    await db?.end();
    await admin?.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
    await admin?.end();
  });

  it('CA-D7: migration only adds DEMO after PARTICIPANT, keeps existing users, is re-appliable', async () => {
    const roles = await db.query(`SELECT unnest(enum_range(NULL::"UserRole"))::text AS v`);
    expect(roles.rows.map((r: { v: string }) => r.v)).toEqual([
      'ADMIN',
      'ORGANIZER',
      'PARTICIPANT',
      'DEMO',
    ]);
    const users = await db.query(`SELECT email, role::text AS role FROM users ORDER BY email`);
    expect(users.rows).toEqual([
      { email: 'admin@x.com', role: 'ADMIN' },
      { email: 'ana@x.com', role: 'PARTICIPANT' },
    ]);
    await expect(db.query(migration('20261129000000_v1_4_demo_role'))).resolves.toBeDefined();
  });

  it('CREATED when the e-mail does not exist: LEGEND, ACTIVE, 12000 XP, default avatar', async () => {
    const out = await useCase().execute({ email: EMAIL, password: 'Demo12345' });
    expect(out).toMatchObject({ action: 'CREATED', previousUserId: null });
    const row = (
      await db.query(
        `SELECT id, name, role::text AS role, status::text AS status, rank::text AS rank, historical_xp FROM users WHERE email = $1`,
        [EMAIL],
      )
    ).rows[0];
    expect(row).toMatchObject({
      id: out.userId,
      name: 'Conta Demo',
      role: 'DEMO',
      status: 'ACTIVE',
      rank: 'LEGEND',
      historical_xp: 12000,
    });
  });

  it('RESET purges every subject row, recreates with a new id, then is idempotent', async () => {
    const before = (await db.query(`SELECT id FROM users WHERE email = $1`, [EMAIL])).rows[0].id;
    await fabricateDemoRows(before, false);
    expect(await relatedCounts()).toEqual({
      members: 1,
      submissions: 1,
      cards: 1,
      ledger: 0,
      leaders: 1,
      bonuses: 0,
    });

    const first = await useCase().execute({ email: EMAIL, password: 'Demo12345' });
    expect(first).toMatchObject({
      action: 'RESET',
      previousUserId: before,
      purged: {
        memberships: 1,
        submissions: 1,
        cards: 1,
        leaderLogs: 1,
      },
    });
    expect(first.userId).not.toBe(before);
    expect(await relatedCounts()).toEqual({
      members: 0,
      submissions: 0,
      cards: 0,
      ledger: 0,
      leaders: 0,
      bonuses: 0,
    });
    const demos = await db.query(`SELECT id, rank::text AS rank FROM users WHERE email = $1`, [
      EMAIL,
    ]);
    expect(demos.rows).toEqual([{ id: first.userId, rank: 'LEGEND' }]);

    const second = await useCase().execute({ email: EMAIL, password: 'Demo12345' });
    expect(second).toMatchObject({
      action: 'RESET',
      previousUserId: first.userId,
      purged: {
        memberships: 0,
        submissions: 0,
        cards: 0,
        leaderLogs: 0,
      },
    });
    expect(
      (await db.query(`SELECT count(*)::int AS n FROM users WHERE email = $1`, [EMAIL])).rows[0].n,
    ).toBe(1);
  });

  it('rolls back everything when the purge fails midway', async () => {
    const current = (await db.query(`SELECT id FROM users WHERE email = $1`, [EMAIL])).rows[0].id;
    await fabricateDemoRows(current, false);
    const before = await relatedCounts();
    const failing: DemoAccountPurger = {
      countForeignActions: (id) => purger.countForeignActions(id),
      purgeAccount: async (id) => {
        await purger.purgeAccount(id); // apaga de verdade dentro da transacao...
        throw new Error('injected failure'); // ...e falha antes do commit
      },
    };
    await expect(useCase(failing).execute({ email: EMAIL, password: 'Demo12345' })).rejects.toThrow(
      'injected failure',
    );
    expect(await relatedCounts()).toEqual(before);
    expect((await db.query(`SELECT id FROM users WHERE email = $1`, [EMAIL])).rows).toEqual([
      { id: current },
    ]);
  });

  it('DEMO_RESET_UNSAFE (demo organizes a season): nothing is deleted', async () => {
    const current = (await db.query(`SELECT id FROM users WHERE email = $1`, [EMAIL])).rows[0].id;
    await db.query(
      `INSERT INTO seasons (id, organizer_id, name, starts_at, ends_at, updated_at)
       VALUES ($1, $2, 'Demo season', now(), now() + interval '1 day', now())`,
      [randomUUID(), current],
    );
    const before = await relatedCounts();
    await expect(useCase().execute({ email: EMAIL, password: 'Demo12345' })).rejects.toMatchObject({
      code: 'DEMO_RESET_UNSAFE',
    });
    expect(await relatedCounts()).toEqual(before);
    expect((await db.query(`SELECT id FROM users WHERE email = $1`, [EMAIL])).rows).toEqual([
      { id: current },
    ]);
    await db.query(`DELETE FROM seasons WHERE organizer_id = $1`, [current]);
  });

  it.each(['PARTICIPANT', 'ORGANIZER', 'ADMIN'])(
    'DEMO_RESET_CONFLICT when the e-mail belongs to %s: row and related data intact',
    async (role) => {
      const email = `${role.toLowerCase()}-conflict@x.com`;
      const id = await insertUser(role, email);
      const snapshot = (await db.query(`SELECT * FROM users WHERE id = $1`, [id])).rows[0];
      const usersBefore = await count('users');
      await expect(useCase().execute({ email, password: 'Demo12345' })).rejects.toMatchObject({
        code: 'DEMO_RESET_CONFLICT',
      });
      expect((await db.query(`SELECT * FROM users WHERE id = $1`, [id])).rows[0]).toEqual(snapshot);
      expect(await count('users')).toBe(usersBefore);
    },
  );

  it('purger refuses to delete a non-DEMO user even when handed its id (defense in depth)', async () => {
    const id = await insertUser('PARTICIPANT', 'victim@x.com');
    await fabricateDemoRows(id);
    const before = await relatedCounts();
    const counts = await new PrismaUnitOfWork(prisma, hostRef).run(() => purger.purgeAccount(id));
    expect(counts.memberships).toBe(0);
    expect(await relatedCounts()).toEqual(before);
    expect((await db.query(`SELECT 1 FROM users WHERE id = $1`, [id])).rowCount).toBe(1);
  });

  it('DEMO_RESET_UNSAFE when the demo has ledger rows (append-only, R16): nothing is deleted', async () => {
    const current = (await db.query(`SELECT id FROM users WHERE email = $1`, [EMAIL])).rows[0].id;
    await fabricateDemoRows(current, true);
    const before = await relatedCounts();
    await expect(useCase().execute({ email: EMAIL, password: 'Demo12345' })).rejects.toMatchObject({
      code: 'DEMO_RESET_UNSAFE',
      details: { ledgerEntries: 1 },
    });
    expect(await relatedCounts()).toEqual(before);
    expect((await db.query(`SELECT id FROM users WHERE email = $1`, [EMAIL])).rows).toEqual([
      { id: current },
    ]);
  });
});
