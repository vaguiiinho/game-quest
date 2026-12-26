import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildGame } from '../../../../testing/game-fixture';
import { AccountStatus } from '../../../identity/domain/account-status.vo';
import { Email } from '../../../identity/domain/email.vo';
import { PasswordHash } from '../../../identity/domain/password-hash.vo';
import { PersonName } from '../../../identity/domain/person-name.vo';
import { User } from '../../../identity/domain/user.entity';
import { composeDemoSandboxSeeder } from '../../infrastructure/compose-demo-sandbox-seeder';
import { DEMO_PARTICIPANTS } from '../../domain/demo-participants';

const HASH = `$2b$12$${'h'.repeat(53)}`;

async function setup() {
  const g = await buildGame();
  const demo = User.create({
    name: PersonName.create('Conta Demo'),
    email: Email.create('demo@x.com'),
    passwordHash: PasswordHash.create(HASH),
    role: 'DEMO',
    status: AccountStatus.active(),
    now: g.clock.now(),
  });
  await g.users.save(demo);
  const seeder = composeDemoSandboxSeeder({ ...g, leaderLogs: g.logs });
  const out = await seeder.execute({
    organizerId: demo.id.value,
    participantPasswordHash: HASH,
  });
  return { g, demo, out };
}

describe('SeedDemoSandboxUseCase', () => {
  it('matches the shared participants contract', () => {
    const contract: unknown = JSON.parse(
      readFileSync(
        resolve(__dirname, '../../../../../../docs/contracts/demo-participants.json'),
        'utf8',
      ),
    );
    expect(DEMO_PARTICIPANTS).toEqual(contract);
  });

  it('builds an ACTIVE season with clans, quests, submissions and an adjustment', async () => {
    const { g, demo, out } = await setup();
    expect(out).toMatchObject({ participants: 8, pendingSubmissions: 4 });

    const season = g.seasons.items.get(out.seasonId)!;
    expect(season.name.value).toBe('Gincana de Exemplo');
    expect(season.status).toBe('ACTIVE');
    expect(season.organizerId.equals(demo.id)).toBe(true);
    const day = 86_400_000;
    expect(season.period.start.getTime()).toBe(g.clock.now().getTime() - 14 * day);
    expect(season.period.end.getTime()).toBe(g.clock.now().getTime() + 30 * day);

    const members = await g.members.findBySeason(season.id);
    expect(members).toHaveLength(6);
    const clans = await g.clans.findBySeason(season.id);
    expect(clans).toHaveLength(2);
    for (const clan of clans) {
      const mine = members.filter((m) => m.clanId.equals(clan.id));
      expect(mine).toHaveLength(3);
      expect(mine.filter((m) => m.isWeeklyLeader)).toHaveLength(1);
    }

    const quests = [...g.quests.items.values()].filter((q) => q.seasonId.equals(season.id));
    expect(quests.map((q) => q.status).sort()).toEqual([
      'DRAFT',
      'PUBLISHED',
      'PUBLISHED',
      'PUBLISHED',
    ]);
    expect(quests.every((q) => !q.requiresEvidence)).toBe(true);

    const submissions = [...g.submissions.items.values()].filter((s) =>
      s.seasonId.equals(season.id),
    );
    expect(submissions.filter((s) => s.status === 'APPROVED')).toHaveLength(2);
    expect(submissions.filter((s) => s.status === 'PENDING')).toHaveLength(4);
  });

  it('keeps the ledger consistent with the counters', async () => {
    const { g, out } = await setup();
    const season = g.seasons.items.get(out.seasonId)!;
    const entries = g.ledger.items.filter((e) => e.seasonId.equals(season.id));
    expect(entries.some((e) => e.type === 'MANUAL_ADJUSTMENT')).toBe(true);
    for (const member of await g.members.findBySeason(season.id)) {
      const applied = entries
        .filter((e) => e.memberId?.equals(member.id))
        .reduce((total, e) => total + e.applied.season, 0);
      expect(member.seasonXp).toBe(applied);
    }
  });

  it('creates 8 DEMO participants, leaving 2 free to be enrolled', async () => {
    const { g, out } = await setup();
    const season = g.seasons.items.get(out.seasonId)!;
    const enrolled = new Set((await g.members.findBySeason(season.id)).map((m) => m.userId.value));
    const participants = [...g.users.items.values()].filter((u) =>
      u.email.value.endsWith('@demo.gamequest.invalid'),
    );
    expect(participants).toHaveLength(8);
    expect(participants.every((u) => u.role === 'DEMO' && u.isActive())).toBe(true);
    expect(participants.filter((u) => !enrolled.has(u.id.value))).toHaveLength(2);
  });
});
