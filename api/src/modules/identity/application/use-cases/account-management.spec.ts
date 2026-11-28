import { FixedClock } from '../../../../shared/testing';
import { buildGame, type Game } from '../../../../testing/game-fixture';
import { FakePasswordHasher } from '../../infrastructure/in-memory/fake-auth';
import { BootstrapAdminUseCase } from './bootstrap-admin.use-case';

async function world() {
  const g = await buildGame();
  const admin = await g.addUser('Root', 'ADMIN');
  return { g, admin, adminId: admin.id.value };
}

const status = (g: Game, userId: string) => g.users.items.get(userId)!.status.value;

describe('ApproveUserUseCase (R23)', () => {
  it('approves a pending user, records who/when, and rejects repeating', async () => {
    const { g, adminId } = await world();
    const pending = await g.addUser('Novo', 'PARTICIPANT', 'PENDING_APPROVAL');
    const out = await g.approveUser.execute({ actorId: adminId, userId: pending.id.value });
    expect(out).toEqual({ userId: pending.id.value, status: 'ACTIVE' });
    const stored = g.users.items.get(pending.id.value)!;
    expect(stored.statusChangedById?.value).toBe(adminId);
    expect(stored.statusChangedAt).toEqual(g.clock.now());
    await expect(
      g.approveUser.execute({ actorId: adminId, userId: pending.id.value }),
    ).rejects.toMatchObject({ code: 'INVALID_ACCOUNT_STATUS', category: 'CONFLICT' });
  });

  it('reactivates a deactivated user', async () => {
    const { g, adminId } = await world();
    await g.deactivateUser.execute({ actorId: adminId, userId: g.bia.user.id.value });
    await g.approveUser.execute({ actorId: adminId, userId: g.bia.user.id.value });
    expect(status(g, g.bia.user.id.value)).toBe('ACTIVE');
  });

  it('only admins; never self, never another admin; unknown user', async () => {
    const { g, adminId } = await world();
    const other = await g.addUser('Root2', 'ADMIN');
    const target = await g.addUser('Novo', 'PARTICIPANT', 'PENDING_APPROVAL');
    for (const actor of [g.organizer.id.value, g.ana.user.id.value]) {
      await expect(
        g.approveUser.execute({ actorId: actor, userId: target.id.value }),
      ).rejects.toMatchObject({ code: 'FORBIDDEN_ROLE' });
    }
    await expect(
      g.approveUser.execute({ actorId: adminId, userId: adminId }),
    ).rejects.toMatchObject({ code: 'CANNOT_CHANGE_OWN_ACCOUNT', category: 'FORBIDDEN' });
    await expect(
      g.approveUser.execute({ actorId: adminId, userId: other.id.value }),
    ).rejects.toMatchObject({ code: 'CANNOT_MODIFY_ADMIN' });
    await expect(
      g.approveUser.execute({ actorId: adminId, userId: g.newId() }),
    ).rejects.toMatchObject({ code: 'USER_NOT_FOUND' });
  });
});

describe('DeactivateUserUseCase (R23, D7, D8)', () => {
  it('clears weekly leadership, notifies after the commit and disconnects the account', async () => {
    const { g, adminId } = await world();
    await g.assignLeader.execute({
      actorId: g.organizer.id.value,
      seasonId: g.seasonId,
      clanId: g.fenix.id.value,
      memberId: g.ana.member.id.value,
    });
    g.notifier.events.length = 0;
    const uowCalls = g.uow.calls;

    const out = await g.deactivateUser.execute({ actorId: adminId, userId: g.ana.user.id.value });

    expect(out).toEqual({
      userId: g.ana.user.id.value,
      status: 'DEACTIVATED',
      leadershipsCleared: 1,
    });
    expect(g.uow.calls).toBe(uowCalls + 1);
    expect(g.members.items.get(g.ana.member.id.value)!.isWeeklyLeader).toBe(false);
    expect(g.notifier.events).toEqual([
      {
        name: 'leaderChanged',
        event: {
          seasonId: g.seasonId,
          clanId: g.fenix.id.value,
          userId: null,
          weekStart: '2026-03-09T03:00:00.000Z',
        },
      },
      { name: 'accountDeactivated', event: { userId: g.ana.user.id.value } },
    ]);
    // dados de temporada preservados
    expect(g.members.items.has(g.ana.member.id.value)).toBe(true);
  });

  it('a non-leader (or pending) user is deactivated without leadership events', async () => {
    const { g, adminId } = await world();
    const pending = await g.addUser('Novo', 'PARTICIPANT', 'PENDING_APPROVAL');
    const out = await g.deactivateUser.execute({ actorId: adminId, userId: pending.id.value });
    expect(out.leadershipsCleared).toBe(0);
    expect(g.notifier.names()).toEqual(['accountDeactivated']);
  });

  it('repeating fails with INVALID_ACCOUNT_STATUS and emits nothing', async () => {
    const { g, adminId } = await world();
    await g.deactivateUser.execute({ actorId: adminId, userId: g.bia.user.id.value });
    g.notifier.events.length = 0;
    await expect(
      g.deactivateUser.execute({ actorId: adminId, userId: g.bia.user.id.value }),
    ).rejects.toMatchObject({ code: 'INVALID_ACCOUNT_STATUS' });
    expect(g.notifier.events).toHaveLength(0);
  });

  it('blocks organizers that own open seasons; allows once the season is closed', async () => {
    const { g, adminId } = await world();
    await expect(
      g.deactivateUser.execute({ actorId: adminId, userId: g.organizer.id.value }),
    ).rejects.toMatchObject({ code: 'USER_OWNS_OPEN_SEASONS', category: 'CONFLICT' });
    expect(status(g, g.organizer.id.value)).toBe('ACTIVE');
    expect(g.notifier.events).toHaveLength(0);
    g.season.close(g.clock.now());
    await expect(
      g.deactivateUser.execute({ actorId: adminId, userId: g.organizer.id.value }),
    ).resolves.toMatchObject({ status: 'DEACTIVATED' });
  });

  it('only admins; never self, never another admin; unknown user', async () => {
    const { g, adminId } = await world();
    const other = await g.addUser('Root2', 'ADMIN');
    await expect(
      g.deactivateUser.execute({ actorId: g.organizer.id.value, userId: g.ana.user.id.value }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_ROLE' });
    await expect(
      g.deactivateUser.execute({ actorId: adminId, userId: adminId }),
    ).rejects.toMatchObject({ code: 'CANNOT_CHANGE_OWN_ACCOUNT' });
    await expect(
      g.deactivateUser.execute({ actorId: adminId, userId: other.id.value }),
    ).rejects.toMatchObject({ code: 'CANNOT_MODIFY_ADMIN' });
    await expect(
      g.deactivateUser.execute({ actorId: adminId, userId: g.newId() }),
    ).rejects.toMatchObject({ code: 'USER_NOT_FOUND' });
  });
});

describe('ChangeUserRoleUseCase (R24, D6, D7)', () => {
  it('promotes a participant without open memberships and demotes an organizer without seasons', async () => {
    const { g, adminId } = await world();
    const free = await g.addUser('Livre', 'PARTICIPANT');
    expect(
      await g.changeUserRole.execute({
        actorId: adminId,
        userId: free.id.value,
        role: 'ORGANIZER',
      }),
    ).toEqual({ userId: free.id.value, role: 'ORGANIZER' });
    expect(g.users.items.get(free.id.value)!.role).toBe('ORGANIZER');
    await g.changeUserRole.execute({
      actorId: adminId,
      userId: free.id.value,
      role: 'PARTICIPANT',
    });
    expect(g.users.items.get(free.id.value)!.role).toBe('PARTICIPANT');
  });

  it('USER_HAS_OPEN_MEMBERSHIPS when promoting a member of a DRAFT/ACTIVE season', async () => {
    const { g, adminId } = await world();
    await expect(
      g.changeUserRole.execute({
        actorId: adminId,
        userId: g.ana.user.id.value,
        role: 'ORGANIZER',
      }),
    ).rejects.toMatchObject({ code: 'USER_HAS_OPEN_MEMBERSHIPS', category: 'CONFLICT' });
    expect(g.users.items.get(g.ana.user.id.value)!.role).toBe('PARTICIPANT');
    g.season.close(g.clock.now());
    await expect(
      g.changeUserRole.execute({
        actorId: adminId,
        userId: g.ana.user.id.value,
        role: 'ORGANIZER',
      }),
    ).resolves.toMatchObject({ role: 'ORGANIZER' });
  });

  it('USER_OWNS_OPEN_SEASONS when demoting an organizer with open seasons', async () => {
    const { g, adminId } = await world();
    await expect(
      g.changeUserRole.execute({
        actorId: adminId,
        userId: g.organizer.id.value,
        role: 'PARTICIPANT',
      }),
    ).rejects.toMatchObject({ code: 'USER_OWNS_OPEN_SEASONS' });
    expect(g.users.items.get(g.organizer.id.value)!.role).toBe('ORGANIZER');
  });

  it('ROLE_UNCHANGED, INVALID_ROLE, self, admin target, forbidden actor, unknown user', async () => {
    const { g, adminId } = await world();
    const other = await g.addUser('Root2', 'ADMIN');
    const run = (userId: string, role: string, actorId = adminId) =>
      g.changeUserRole.execute({ actorId, userId, role });
    await expect(run(g.ana.user.id.value, 'PARTICIPANT')).rejects.toMatchObject({
      code: 'ROLE_UNCHANGED',
    });
    await expect(run(g.ana.user.id.value, 'ADMIN')).rejects.toMatchObject({
      code: 'INVALID_ROLE',
      category: 'VALIDATION',
    });
    await expect(run(adminId, 'ORGANIZER')).rejects.toMatchObject({
      code: 'CANNOT_CHANGE_OWN_ACCOUNT',
    });
    await expect(run(other.id.value, 'ORGANIZER')).rejects.toMatchObject({
      code: 'CANNOT_MODIFY_ADMIN',
    });
    await expect(run(g.ana.user.id.value, 'ORGANIZER', g.organizer.id.value)).rejects.toMatchObject(
      { code: 'FORBIDDEN_ROLE' },
    );
    await expect(run(g.newId(), 'ORGANIZER')).rejects.toMatchObject({ code: 'USER_NOT_FOUND' });
  });
});

describe('ListUsersUseCase', () => {
  it('lists newest first with counts, filters, search and keyset pagination', async () => {
    const { g, adminId } = await world();
    for (let i = 0; i < 5; i += 1) {
      g.clock.set(`2026-03-1${i}T12:00:00Z`);
      await g.addUser(`Pend${i}`, 'PARTICIPANT', 'PENDING_APPROVAL');
    }
    await g.deactivateUser.execute({ actorId: adminId, userId: g.bia.user.id.value });

    const pending = await g.listUsers.execute({ actorId: adminId, status: 'PENDING_APPROVAL' });
    expect(pending.items.map((u) => u.name)).toEqual(['Pend4', 'Pend3', 'Pend2', 'Pend1', 'Pend0']);
    expect(pending.nextCursor).toBeNull();
    expect(pending.counts).toEqual({ pending: 5, active: 5, deactivated: 1 });
    expect(pending.items[0]).toMatchObject({
      email: 'pend4@x.com',
      role: 'PARTICIPANT',
      status: 'PENDING_APPROVAL',
      statusChangedAt: null,
    });

    const first = await g.listUsers.execute({
      actorId: adminId,
      status: 'PENDING_APPROVAL',
      limit: 2,
    });
    expect(first.items.map((u) => u.name)).toEqual(['Pend4', 'Pend3']);
    expect(first.nextCursor).not.toBeNull();
    const second = await g.listUsers.execute({
      actorId: adminId,
      status: 'PENDING_APPROVAL',
      limit: 2,
      cursor: first.nextCursor!,
    });
    expect(second.items.map((u) => u.name)).toEqual(['Pend2', 'Pend1']);
    const third = await g.listUsers.execute({
      actorId: adminId,
      status: 'PENDING_APPROVAL',
      limit: 2,
      cursor: second.nextCursor!,
    });
    expect(third.items.map((u) => u.name)).toEqual(['Pend0']);
    expect(third.nextCursor).toBeNull();

    const orgs = await g.listUsers.execute({ actorId: adminId, role: 'ORGANIZER' });
    expect(orgs.items.map((u) => u.name)).toEqual(['Org']);
    const search = await g.listUsers.execute({ actorId: adminId, query: ' PEND3 ' });
    expect(search.items.map((u) => u.name)).toEqual(['Pend3']);
    const deactivated = await g.listUsers.execute({ actorId: adminId, status: 'DEACTIVATED' });
    expect(deactivated.items[0]).toMatchObject({ name: 'Bia' });
    expect(deactivated.items[0]!.statusChangedAt).not.toBeNull();
  });

  it('validates filters, limit and the actor', async () => {
    const { g, adminId } = await world();
    await expect(g.listUsers.execute({ actorId: g.ana.user.id.value })).rejects.toMatchObject({
      code: 'FORBIDDEN_ROLE',
    });
    await expect(g.listUsers.execute({ actorId: adminId, status: 'X' })).rejects.toMatchObject({
      category: 'VALIDATION',
    });
    await expect(g.listUsers.execute({ actorId: adminId, role: 'ROOT' })).rejects.toMatchObject({
      code: 'INVALID_ROLE',
    });
    await expect(g.listUsers.execute({ actorId: adminId, limit: 51 })).rejects.toMatchObject({
      category: 'VALIDATION',
    });
    await expect(g.listUsers.execute({ actorId: adminId, limit: 0 })).rejects.toMatchObject({
      category: 'VALIDATION',
    });
    await expect(
      g.listUsers.execute({ actorId: adminId, query: 'x'.repeat(81) }),
    ).rejects.toMatchObject({ category: 'VALIDATION' });
    await expect(
      g.listUsers.execute({ actorId: adminId, cursor: 'not-a-cursor' }),
    ).rejects.toMatchObject({ code: 'INVALID_CURSOR' });
  });
});

describe('BootstrapAdminUseCase (D4, CA-R1)', () => {
  const setup = async () => {
    const g = await buildGame();
    const useCase = new BootstrapAdminUseCase(g.users, new FakePasswordHasher(), new FixedClock());
    return { g, useCase };
  };

  it('creates an ACTIVE ADMIN when the e-mail does not exist (password required)', async () => {
    const { g, useCase } = await setup();
    await expect(useCase.execute({ name: 'Admin', email: 'admin@x.com' })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
    const out = await useCase.execute({
      name: 'Admin',
      email: 'admin@x.com',
      password: 'Admin12345',
    });
    expect(out.action).toBe('CREATED');
    const user = g.users.items.get(out.userId)!;
    expect(user.role).toBe('ADMIN');
    expect(user.isActive()).toBe(true);
  });

  it('promotes an existing ORGANIZER keeping id, password and seasons; then is UNCHANGED', async () => {
    const { g, useCase } = await setup();
    const before = g.users.items.get(g.organizer.id.value)!.passwordHash.value;
    const out = await useCase.execute({ name: 'Ignorado', email: 'org@x.com' });
    expect(out).toEqual({ userId: g.organizer.id.value, action: 'PROMOTED' });
    const user = g.users.items.get(g.organizer.id.value)!;
    expect(user.role).toBe('ADMIN');
    expect(user.passwordHash.value).toBe(before);
    expect(user.name.value).toBe('Org');
    expect(g.season.organizerId.equals(g.organizer.id)).toBe(true);
    expect(await useCase.execute({ name: 'x', email: 'org@x.com' })).toEqual({
      userId: g.organizer.id.value,
      action: 'UNCHANGED',
    });
  });

  it('reactivates an inactive ADMIN and reports UNCHANGED', async () => {
    const { g, useCase } = await setup();
    const admin = await g.addUser('Root', 'ADMIN', 'DEACTIVATED');
    const out = await useCase.execute({ name: 'Root', email: 'root@x.com' });
    expect(out.action).toBe('UNCHANGED');
    expect(g.users.items.get(admin.id.value)!.isActive()).toBe(true);
  });

  it('aborts without changing anything when the e-mail belongs to a participant', async () => {
    const { g, useCase } = await setup();
    await expect(useCase.execute({ name: 'x', email: 'ana@x.com' })).rejects.toMatchObject({
      code: 'ADMIN_BOOTSTRAP_CONFLICT',
      category: 'CONFLICT',
    });
    expect(g.users.items.get(g.ana.user.id.value)!.role).toBe('PARTICIPANT');
  });
});
