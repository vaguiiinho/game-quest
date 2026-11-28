import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Client } from 'pg';

/**
 * T-B2 (spec V1.1 secao 5.2, CA-A5): aplica a migration `init`, insere usuarios da V1 e aplica a
 * migration V1.1 numa base DESCARTAVEL (criada e removida pelo proprio teste). Garante que todo
 * usuario pre-existente fica ACTIVE e que o default de novos inserts e PENDING_APPROVAL.
 * Desligado por padrao: E2E_REAL_INFRA=1 DATABASE_URL=postgresql://... (usuario com CREATE DATABASE).
 */
const enabled = process.env.E2E_REAL_INFRA === '1' && !!process.env.DATABASE_URL;
const maybe = enabled ? describe : describe.skip;

const migration = (name: string): string =>
  readFileSync(resolve(__dirname, '../prisma/migrations', name, 'migration.sql'), 'utf8');

maybe('migration 20261128000000_v1_1_accounts (T-B2)', () => {
  const dbName = `gq_migration_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  let admin: Client;
  let db: Client;

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL as string);
    admin = new Client({ connectionString: url.toString() });
    await admin.connect();
    await admin.query(`CREATE DATABASE ${dbName}`);
    url.pathname = `/${dbName}`;
    db = new Client({ connectionString: url.toString() });
    await db.connect();
  });

  afterAll(async () => {
    await db?.end();
    await admin?.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
    await admin?.end();
  });

  const insertV1User = (role: string, email: string) =>
    db.query(
      `INSERT INTO users (id, name, email, password_hash, role, avatar_config, updated_at)
       VALUES ($1, $2, $3, 'hash', $4::"UserRole", '{}'::jsonb, now())`,
      [randomUUID(), email.split('@')[0], email, role],
    );

  it('keeps every pre-existing user ACTIVE and defaults new inserts to PENDING_APPROVAL', async () => {
    await db.query(migration('20261127000000_init'));
    await insertV1User('ORGANIZER', 'org@x.com');
    await insertV1User('PARTICIPANT', 'ana@x.com');
    await insertV1User('PARTICIPANT', 'bia@x.com');

    await db.query(migration('20261128000000_v1_1_accounts'));

    const existing = await db.query(
      `SELECT email, role::text AS role, status::text AS status, status_changed_at, status_changed_by_id
         FROM users ORDER BY email`,
    );
    expect(existing.rows).toEqual([
      expect.objectContaining({ email: 'ana@x.com', role: 'PARTICIPANT', status: 'ACTIVE' }),
      expect.objectContaining({ email: 'bia@x.com', role: 'PARTICIPANT', status: 'ACTIVE' }),
      expect.objectContaining({ email: 'org@x.com', role: 'ORGANIZER', status: 'ACTIVE' }),
    ]);
    expect(
      existing.rows.every((r: { status_changed_at: unknown }) => r.status_changed_at === null),
    ).toBe(true);

    await db.query(
      `INSERT INTO users (id, name, email, password_hash, role, avatar_config, updated_at)
       VALUES ($1, 'Nova', 'nova@x.com', 'hash', 'PARTICIPANT', '{}'::jsonb, now())`,
      [randomUUID()],
    );
    const fresh = await db.query(
      `SELECT status::text AS status FROM users WHERE email = 'nova@x.com'`,
    );
    expect(fresh.rows).toEqual([{ status: 'PENDING_APPROVAL' }]);
  });

  it('exposes the ADMIN role, the status enum and the self-referencing audit FK', async () => {
    const roles = await db.query(`SELECT unnest(enum_range(NULL::"UserRole"))::text AS v`);
    expect(roles.rows.map((r: { v: string }) => r.v)).toEqual([
      'ADMIN',
      'ORGANIZER',
      'PARTICIPANT',
    ]);
    const statuses = await db.query(`SELECT unnest(enum_range(NULL::"UserStatus"))::text AS v`);
    expect(statuses.rows.map((r: { v: string }) => r.v)).toEqual([
      'PENDING_APPROVAL',
      'ACTIVE',
      'DEACTIVATED',
    ]);

    const [admin1] = (
      await db.query(
        `INSERT INTO users (id, name, email, password_hash, role, status, avatar_config, updated_at)
         VALUES ($1, 'Admin', 'admin@x.com', 'hash', 'ADMIN', 'ACTIVE', '{}'::jsonb, now()) RETURNING id`,
        [randomUUID()],
      )
    ).rows as { id: string }[];
    const nova = (await db.query(`SELECT id FROM users WHERE email = 'nova@x.com'`)).rows[0] as {
      id: string;
    };
    await db.query(
      `UPDATE users SET status = 'ACTIVE', status_changed_at = now(), status_changed_by_id = $1 WHERE id = $2`,
      [admin1!.id, nova.id],
    );
    await db.query(`DELETE FROM users WHERE id = $1`, [admin1!.id]);
    const after = await db.query(`SELECT status_changed_by_id FROM users WHERE id = $1`, [nova.id]);
    expect(after.rows).toEqual([{ status_changed_by_id: null }]); // ON DELETE SET NULL
  });
});
