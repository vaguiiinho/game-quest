import { FixedClock } from '../../../../shared/testing';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { FakePasswordHasher, FakeTokenService } from '../../infrastructure/in-memory/fake-auth';
import { InMemoryUserRepository } from '../../infrastructure/in-memory/in-memory-user.repository';
import { AuthenticateUserUseCase } from './authenticate-user.use-case';
import { CreateOrganizerUseCase } from './create-organizer.use-case';
import { GetCurrentUserUseCase } from './get-current-user.use-case';
import { RegisterParticipantUseCase } from './register-participant.use-case';

function setup() {
  const users = new InMemoryUserRepository();
  const hasher = new FakePasswordHasher();
  const tokens = new FakeTokenService();
  const clock = new FixedClock();
  return {
    users,
    register: new RegisterParticipantUseCase(users, hasher, clock),
    createOrganizer: new CreateOrganizerUseCase(users, hasher, clock),
    authenticate: new AuthenticateUserUseCase(users, hasher, tokens),
    getCurrent: new GetCurrentUserUseCase(users),
  };
}

describe('RegisterParticipantUseCase', () => {
  it('creates a PARTICIPANT with normalized email', async () => {
    const { register, users } = setup();
    const out = await register.execute({ name: 'Ana', email: 'Ana@X.com', password: 'Senha1234' });
    expect(out).toMatchObject({
      name: 'Ana',
      email: 'ana@x.com',
      role: 'PARTICIPANT',
      status: 'PENDING_APPROVAL',
    });
    expect(users.items.get(out.userId)?.rank.value).toBe('NOVICE');
    expect(JSON.stringify(out)).not.toContain('Senha1234');
  });

  it('refuses the reserved demo domain (R38) and saves nothing', async () => {
    const { register, users } = setup();
    await expect(
      register.execute({
        name: 'Ana',
        email: 'ANA@Demo.GameQuest.invalid',
        password: 'Senha1234',
      }),
    ).rejects.toMatchObject({ code: 'EMAIL_DOMAIN_RESERVED', category: 'VALIDATION' });
    expect(users.items.size).toBe(0);
  });

  it('rejects duplicated e-mail with EMAIL_ALREADY_IN_USE', async () => {
    const { register } = setup();
    await register.execute({ name: 'Ana', email: 'ana@x.com', password: 'Senha1234' });
    await expect(
      register.execute({ name: 'Ana2', email: 'ANA@x.com', password: 'Senha1234' }),
    ).rejects.toMatchObject({
      code: 'EMAIL_ALREADY_IN_USE',
    });
  });

  it.each([
    [{ name: 'A', email: 'a@x.com', password: 'Senha1234' }],
    [{ name: 'Ana', email: 'bad', password: 'Senha1234' }],
    [{ name: 'Ana', email: 'a@x.com', password: 'weak' }],
  ])('validates input %j', async (input) => {
    await expect(setup().register.execute(input)).rejects.toMatchObject({ category: 'VALIDATION' });
  });
});

describe('CreateOrganizerUseCase', () => {
  it('creates an ORGANIZER and blocks duplicates', async () => {
    const { createOrganizer, users } = setup();
    const out = await createOrganizer.execute({
      name: 'Org',
      email: 'org@x.com',
      password: 'Senha1234',
    });
    expect(users.items.get(out.userId)?.role).toBe('ORGANIZER');
    expect(users.items.get(out.userId)?.isActive()).toBe(true);
    await expect(
      createOrganizer.execute({ name: 'Org', email: 'org@x.com', password: 'Senha1234' }),
    ).rejects.toMatchObject({
      code: 'EMAIL_ALREADY_IN_USE',
    });
  });
});

describe('AuthenticateUserUseCase', () => {
  const registerActive = async (s: ReturnType<typeof setup>) => {
    const { userId } = await s.register.execute({
      name: 'Ana',
      email: 'ana@x.com',
      password: 'Senha1234',
    });
    s.users.items.get(userId)!.ensureActive(new Date());
    return userId;
  };

  it('returns token, role and expiry for valid credentials', async () => {
    const s = setup();
    const { authenticate } = s;
    const userId = await registerActive(s);
    const out = await authenticate.execute({ email: 'ANA@x.com', password: 'Senha1234' });
    expect(out).toEqual({
      accessToken: `fake.${userId}.PARTICIPANT`,
      expiresIn: 28800,
      userId,
      role: 'PARTICIPANT',
    });
  });

  it.each([
    ['wrong password', { email: 'ana@x.com', password: 'Outra1234' }],
    ['unknown e-mail', { email: 'nobody@x.com', password: 'Senha1234' }],
    ['malformed e-mail', { email: 'nope', password: 'Senha1234' }],
    ['empty password', { email: 'ana@x.com', password: '' }],
  ])('fails generically on %s (even if the account is pending)', async (_label, input) => {
    const { register, authenticate } = setup();
    await register.execute({ name: 'Ana', email: 'ana@x.com', password: 'Senha1234' });
    await expect(authenticate.execute(input)).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
      category: 'UNAUTHORIZED',
      message: 'Invalid credentials',
    });
  });
});

describe('AuthenticateUserUseCase account status (D2)', () => {
  it('pending account with the right password => 403 ACCOUNT_PENDING_APPROVAL', async () => {
    const { register, authenticate } = setup();
    await register.execute({ name: 'Ana', email: 'ana@x.com', password: 'Senha1234' });
    await expect(
      authenticate.execute({ email: 'ana@x.com', password: 'Senha1234' }),
    ).rejects.toMatchObject({ code: 'ACCOUNT_PENDING_APPROVAL', category: 'FORBIDDEN' });
  });

  it('deactivated account with the right password => 403 ACCOUNT_DEACTIVATED', async () => {
    const { register, authenticate, users } = setup();
    const { userId } = await register.execute({
      name: 'Ana',
      email: 'ana@x.com',
      password: 'Senha1234',
    });
    users.items.get(userId)!.deactivate(UniqueEntityId.create(), new Date());
    await expect(
      authenticate.execute({ email: 'ana@x.com', password: 'Senha1234' }),
    ).rejects.toMatchObject({ code: 'ACCOUNT_DEACTIVATED', category: 'FORBIDDEN' });
  });
});

describe('GetCurrentUserUseCase', () => {
  it('returns profile with primitives only', async () => {
    const { register, getCurrent } = setup();
    const { userId } = await register.execute({
      name: 'Ana',
      email: 'ana@x.com',
      password: 'Senha1234',
    });
    const out = await getCurrent.execute({ userId });
    expect(out).toMatchObject({
      userId,
      role: 'PARTICIPANT',
      status: 'PENDING_APPROVAL',
      historicalXp: 0,
      rank: 'NOVICE',
      nextRankXp: 1000,
    });
    expect(JSON.parse(out.avatarConfigJson)).toHaveProperty('body');
    expect(JSON.stringify(out)).not.toMatch(/passwordHash/i);
  });

  it('fails with USER_NOT_FOUND', async () => {
    await expect(
      setup().getCurrent.execute({ userId: UniqueEntityId.create().value }),
    ).rejects.toMatchObject({
      code: 'USER_NOT_FOUND',
    });
  });
});

describe('InMemoryUserRepository', () => {
  it('finds many and lets the same user be saved again', async () => {
    const { register, users } = setup();
    const { userId } = await register.execute({
      name: 'Ana',
      email: 'ana@x.com',
      password: 'Senha1234',
    });
    const id = UniqueEntityId.restore(userId);
    const user = await users.findById(id);
    await users.save(user!);
    expect(await users.findManyByIds([id, UniqueEntityId.create()])).toHaveLength(1);
  });
});

describe('FakeTokenService', () => {
  it('rejects malformed tokens', () => {
    const t = new FakeTokenService();
    expect(t.verify('garbage')).toBeNull();
    expect(t.verify('fake.x.ROOT')).toBeNull();
    expect(t.verify('fake.x.ADMIN')).toEqual({ userId: 'x', role: 'ADMIN' });
  });
});
