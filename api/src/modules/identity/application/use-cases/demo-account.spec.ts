import { ConflictError } from '../../../../shared/domain/errors/domain-error';
import { FixedClock, PassthroughUnitOfWork } from '../../../../shared/testing';
import { AccountStatus } from '../../domain/account-status.vo';
import { AssignableRole } from '../../domain/assignable-role.vo';
import { Email } from '../../domain/email.vo';
import { PasswordHash } from '../../domain/password-hash.vo';
import type { DemoSandboxSeeder, SeedDemoSandboxInput } from '../ports/demo-sandbox-seeder.port';
import { PersonName } from '../../domain/person-name.vo';
import { DEFAULT_AVATAR_CONFIG, User } from '../../domain/user.entity';
import { FakePasswordHasher } from '../../infrastructure/in-memory/fake-auth';
import { InMemoryDemoAccountPurger } from '../../infrastructure/in-memory/in-memory-demo-account-purger';
import { InMemoryUserRepository } from '../../infrastructure/in-memory/in-memory-user.repository';
import { ApproveUserUseCase } from './approve-user.use-case';
import { BootstrapAdminUseCase } from './bootstrap-admin.use-case';
import { ChangeUserRoleUseCase } from './change-user-role.use-case';
import { DeactivateUserUseCase } from './deactivate-user.use-case';
import { ListUsersUseCase } from './list-users.use-case';
import { ResetDemoAccountUseCase } from './reset-demo-account.use-case';

const HASH = `$2b$12$${'x'.repeat(53)}`;
const clock = new FixedClock('2026-03-10T12:00:00.000Z');
const DEMO_EMAIL = 'demo@x.com';

function setup() {
  const users = new InMemoryUserRepository();
  const purger = new InMemoryDemoAccountPurger(users);
  const uow = new PassthroughUnitOfWork();
  const hasher = new FakePasswordHasher();
  const seeded: SeedDemoSandboxInput[] = [];
  const seeder: DemoSandboxSeeder = {
    execute: (input) => {
      seeded.push(input);
      return Promise.resolve({ seasonId: 's', participants: 8, pendingSubmissions: 4 });
    },
  };
  const reset = new ResetDemoAccountUseCase(users, purger, seeder, hasher, uow, clock);
  const add = async (name: string, email: string, role: 'ADMIN' | 'ORGANIZER' | 'PARTICIPANT') => {
    const user = User.create({
      name: PersonName.create(name),
      email: Email.create(email),
      passwordHash: PasswordHash.create(HASH),
      role,
      status: AccountStatus.active(),
      now: clock.now(),
    });
    await users.save(user);
    return user;
  };
  const input = { email: DEMO_EMAIL, password: 'Demo12345' };
  return { users, purger, uow, reset, add, input, seeded };
}

describe('User.createDemo / changeRole (D1, D6, R31)', () => {
  const demo = () =>
    User.createDemo({
      name: PersonName.create('Conta Demo'),
      email: Email.create(DEMO_EMAIL),
      passwordHash: PasswordHash.create(HASH),
      now: clock.now(),
    });

  it('createDemoParticipant: DEMO, ACTIVE, 0 XP, reserved domain only', () => {
    const input = {
      name: PersonName.create('Lia Aurora'),
      passwordHash: PasswordHash.create(HASH),
      now: clock.now(),
    };
    const user = User.createDemoParticipant({
      ...input,
      email: Email.create('lia@demo.gamequest.invalid'),
    });
    expect(user.role).toBe('DEMO');
    expect(user.isActive()).toBe(true);
    expect(user.historicalXp).toBe(0);
    expect(() =>
      User.createDemoParticipant({ ...input, email: Email.create('lia@x.com') }),
    ).toThrow(expect.objectContaining({ code: 'INVALID_DEMO_PARTICIPANT_EMAIL' }));
  });

  it('is ACTIVE, LEGEND, with default avatar', () => {
    const user = demo();
    expect(user.role).toBe('DEMO');
    expect(user.isActive()).toBe(true);
    expect(user.rank.value).toBe('LEGEND');
    expect(user.historicalXp).toBe(12000);
    expect(user.avatarConfig).toEqual(DEFAULT_AVATAR_CONFIG);
  });

  it('changeRole throws CANNOT_MODIFY_DEMO', () => {
    expect(() => demo().changeRole(AssignableRole.create('ORGANIZER'))).toThrow(
      expect.objectContaining({ code: 'CANNOT_MODIFY_DEMO', category: 'FORBIDDEN' }),
    );
  });

  it('DEMO is never assignable', () => {
    expect(() => AssignableRole.create('DEMO')).toThrow(
      expect.objectContaining({ code: 'INVALID_ROLE' }),
    );
  });
});

describe('ResetDemoAccountUseCase (R32, D7, D8)', () => {
  it('CREATED when the account does not exist', async () => {
    const s = setup();
    const out = await s.reset.execute(s.input);
    expect(out).toMatchObject({ action: 'CREATED', previousUserId: null });
    const stored = s.users.items.get(out.userId)!;
    expect(stored.role).toBe('DEMO');
    expect(stored.name.value).toBe('Conta Demo');
    expect(s.uow.calls).toBe(1);
  });

  it('RESET purges, gets a new id, LEGEND, default avatar, and is idempotent', async () => {
    const s = setup();
    const first = await s.reset.execute(s.input);
    s.users.items.get(first.userId)!.changeAvatar({ ...DEFAULT_AVATAR_CONFIG, hair: 'hair-09' });
    s.purger.purged = { ...s.purger.purged, memberships: 1 };
    const second = await s.reset.execute(s.input);
    expect(second.action).toBe('RESET');
    expect(second.previousUserId).toBe(first.userId);
    expect(second.userId).not.toBe(first.userId);
    expect(second.purged.memberships).toBe(1);
    expect(s.users.items.has(first.userId)).toBe(false);
    const stored = s.users.items.get(second.userId)!;
    expect(stored.rank.value).toBe('LEGEND');
    expect(stored.avatarConfig).toEqual(DEFAULT_AVATAR_CONFIG);
    expect([...s.users.items.values()]).toHaveLength(1);
    s.purger.purged = { ...s.purger.purged, memberships: 0 };
    expect((await s.reset.execute(s.input)).action).toBe('RESET');
  });

  it.each(['PARTICIPANT', 'ORGANIZER', 'ADMIN'] as const)(
    'e-mail of a %s => DEMO_RESET_CONFLICT and nothing changes',
    async (role) => {
      const s = setup();
      const other = await s.add('Outro', DEMO_EMAIL, role);
      await expect(s.reset.execute(s.input)).rejects.toMatchObject({
        code: 'DEMO_RESET_CONFLICT',
        category: 'CONFLICT',
      });
      expect(s.purger.purgedIds).toEqual([]);
      expect(s.users.items.get(other.id.value)).toBe(other);
      expect(s.users.items.size).toBe(1);
    },
  );

  it('DEMO_RESET_UNSAFE when the demo acted on third-party data (nothing purged)', async () => {
    const s = setup();
    const first = await s.reset.execute(s.input);
    s.purger.foreign = { ...s.purger.foreign, outsidersInDemoSeasons: 1 };
    const error = await s.reset.execute(s.input).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictError);
    expect(error).toMatchObject({
      code: 'DEMO_RESET_UNSAFE',
      details: { outsidersInDemoSeasons: 1 },
    });
    expect(s.purger.purgedIds).toEqual([]);
    expect(s.users.items.has(first.userId)).toBe(true);
  });

  it('DEMO_RESET_UNSAFE when demo rows are inside third-party seasons', async () => {
    const s = setup();
    const first = await s.reset.execute(s.input);
    s.purger.foreign = { ...s.purger.foreign, demoRowsInOtherSeasons: 2 };
    await expect(s.reset.execute(s.input)).rejects.toMatchObject({
      code: 'DEMO_RESET_UNSAFE',
      details: { demoRowsInOtherSeasons: 2 },
    });
    expect(s.purger.purgedIds).toEqual([]);
    expect(s.users.items.has(first.userId)).toBe(true);
  });

  it('seeds the sandbox for the new account with a password that is not the public one', async () => {
    const s = setup();
    const out = await s.reset.execute(s.input);
    expect(out.sandbox).toEqual({ seasonId: 's', participants: 8, pendingSubmissions: 4 });
    expect(s.seeded).toHaveLength(1);
    expect(s.seeded[0]!.organizerId).toBe(out.userId);
    const demoHash = s.users.items.get(out.userId)!.passwordHash.value;
    expect(s.seeded[0]!.participantPasswordHash).not.toBe(demoHash);
  });

  it('purges every DEMO user, even when the e-mail changed', async () => {
    const s = setup();
    const first = await s.reset.execute(s.input);
    const second = await s.reset.execute({ ...s.input, email: 'outro@x.com' });
    expect(second.action).toBe('CREATED');
    expect(s.users.items.has(first.userId)).toBe(false);
  });

  it('invalid password => VALIDATION_ERROR before the transaction', async () => {
    const s = setup();
    await expect(s.reset.execute({ ...s.input, password: 'x' })).rejects.toMatchObject({
      category: 'VALIDATION',
    });
    expect(s.uow.calls).toBe(0);
  });
});

describe('DEMO invariants in admin use cases (R31, D4, D5)', () => {
  it('approve/deactivate/change-role on DEMO => CANNOT_MODIFY_DEMO (after USER_NOT_FOUND)', async () => {
    const s = setup();
    const admin = await s.add('Root', 'root@x.com', 'ADMIN');
    const demo = (await s.reset.execute(s.input)).userId;
    const gateway = {} as never;
    const approve = new ApproveUserUseCase(s.users, clock);
    const deactivate = new DeactivateUserUseCase(s.users, gateway, s.uow, {} as never, clock);
    const change = new ChangeUserRoleUseCase(s.users, gateway, s.uow);
    const actorId = admin.id.value;
    await expect(approve.execute({ actorId, userId: demo })).rejects.toMatchObject({
      code: 'CANNOT_MODIFY_DEMO',
      category: 'FORBIDDEN',
    });
    await expect(deactivate.execute({ actorId, userId: demo })).rejects.toMatchObject({
      code: 'CANNOT_MODIFY_DEMO',
    });
    await expect(
      change.execute({ actorId, userId: demo, role: 'PARTICIPANT' }),
    ).rejects.toMatchObject({ code: 'CANNOT_MODIFY_DEMO' });
    await expect(
      approve.execute({ actorId, userId: '8b1f3c2e-0000-4000-8000-000000000000' }),
    ).rejects.toMatchObject({ code: 'USER_NOT_FOUND' });
    await expect(change.execute({ actorId, userId: demo, role: 'DEMO' })).rejects.toMatchObject({
      code: 'INVALID_ROLE',
    });
  });

  it('list-users hides DEMO from items and counts, and rejects role=DEMO', async () => {
    const s = setup();
    const admin = await s.add('Root', 'root@x.com', 'ADMIN');
    await s.reset.execute(s.input);
    const list = new ListUsersUseCase(s.users);
    const out = await list.execute({ actorId: admin.id.value });
    expect(out.items.map((i) => i.role)).toEqual(['ADMIN']);
    expect(out.counts).toEqual({ pending: 0, active: 1, deactivated: 0 });
    await expect(list.execute({ actorId: admin.id.value, role: 'DEMO' })).rejects.toMatchObject({
      code: 'INVALID_ROLE',
    });
  });

  it('bootstrap-admin refuses a DEMO e-mail', async () => {
    const s = setup();
    await s.reset.execute(s.input);
    const bootstrap = new BootstrapAdminUseCase(s.users, new FakePasswordHasher(), clock);
    await expect(
      bootstrap.execute({ name: 'Admin', email: DEMO_EMAIL, password: 'Admin12345' }),
    ).rejects.toMatchObject({ code: 'ADMIN_BOOTSTRAP_CONFLICT' });
  });
});
