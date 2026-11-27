import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { Email } from './email.vo';
import { PasswordHash } from './password-hash.vo';
import { PersonName } from './person-name.vo';
import { PlainPassword } from './plain-password.vo';
import { PlayerRank } from './player-rank.vo';
import { User } from './user.entity';

const VALID_HASH = `$2b$12$${'a'.repeat(53)}`;

describe('Email', () => {
  it('normalizes and compares', () => {
    expect(Email.create('  Foo@Bar.COM ').value).toBe('foo@bar.com');
    expect(Email.create('a@b.co').equals(Email.create('A@B.co'))).toBe(true);
  });
  it.each([
    '',
    'x',
    'a@b',
    'a b@c.com',
    `${'a'.repeat(250)}@b.com`,
    undefined as unknown as string,
  ])('rejects %s', (v) => {
    expect(() => Email.create(v)).toThrow(expect.objectContaining({ code: 'INVALID_EMAIL' }));
  });
});

describe('PlainPassword', () => {
  it('accepts valid passwords and never leaks', () => {
    const p = PlainPassword.create('Senha1234');
    expect(p.value).toBe('Senha1234');
    expect(JSON.stringify({ p })).toBe('{"p":"[redacted]"}');
    expect(`${p.toString()}`).toBe('[redacted]');
  });
  it.each(['short1', 'onlyletters', '12345678', 'a1'.repeat(37), undefined as unknown as string])(
    'rejects %s',
    (v) => {
      expect(() => PlainPassword.create(v)).toThrow(
        expect.objectContaining({ code: 'INVALID_PASSWORD' }),
      );
    },
  );
});

describe('PasswordHash', () => {
  it('accepts bcrypt hashes only', () => {
    expect(PasswordHash.create(VALID_HASH).value).toBe(VALID_HASH);
    expect(PasswordHash.restore(VALID_HASH).equals(PasswordHash.create(VALID_HASH))).toBe(true);
    expect(() => PasswordHash.create('plain')).toThrow(
      expect.objectContaining({ code: 'INVALID_PASSWORD_HASH' }),
    );
  });
});

describe('PersonName', () => {
  it('trims and bounds', () => {
    expect(PersonName.create('  Ana  ').value).toBe('Ana');
    expect(() => PersonName.create('A')).toThrow();
    expect(() => PersonName.create('x'.repeat(81))).toThrow();
  });
});

describe('PlayerRank', () => {
  it.each([
    [0, 'NOVICE'],
    [999, 'NOVICE'],
    [1000, 'EXPLORER'],
    [3000, 'STRATEGIST'],
    [6500, 'CHAMPION'],
    [12000, 'LEGEND'],
    [99999, 'LEGEND'],
  ])('fromHistoricalXp(%i) = %s', (xp, rank) => {
    expect(PlayerRank.fromHistoricalXp(xp).value).toBe(rank);
  });
  it('exposes next threshold and ordering', () => {
    expect(PlayerRank.create('NOVICE').nextThreshold()).toBe(1000);
    expect(PlayerRank.create('LEGEND').nextThreshold()).toBeNull();
    expect(PlayerRank.create('CHAMPION').isHigherThan(PlayerRank.create('EXPLORER'))).toBe(true);
    expect(() => PlayerRank.create('KING')).toThrow(
      expect.objectContaining({ code: 'INVALID_RANK' }),
    );
  });
});

describe('User', () => {
  const make = (): User =>
    User.create({
      name: PersonName.create('Ana'),
      email: Email.create('ana@x.com'),
      passwordHash: PasswordHash.create(VALID_HASH),
      role: 'PARTICIPANT',
      now: new Date('2026-01-01T00:00:00Z'),
    });

  it('creates with NOVICE rank, zero xp and default avatar', () => {
    const user = make();
    expect(user.rank.value).toBe('NOVICE');
    expect(user.historicalXp).toBe(0);
    expect(user.avatarConfig.accessories).toEqual([]);
    expect(user.role).toBe('PARTICIPANT');
    expect(user.name.value).toBe('Ana');
    expect(user.email.value).toBe('ana@x.com');
    expect(user.passwordHash.value).toBe(VALID_HASH);
    expect(user.createdAt.toISOString()).toBe('2026-01-01T00:00:00.000Z');
  });

  it('promotes when crossing a threshold and never demotes', () => {
    const user = make();
    expect(user.addHistoricalXp(999)).toMatchObject({ promoted: false });
    const result = user.addHistoricalXp(1);
    expect(result.promoted).toBe(true);
    expect(result.from.value).toBe('NOVICE');
    expect(result.to.value).toBe('EXPLORER');
    expect(user.addHistoricalXp(0).promoted).toBe(false);
    expect(user.rank.value).toBe('EXPLORER');
  });

  it('rejects negative increments', () => {
    expect(() => make().addHistoricalXp(-1)).toThrow(
      expect.objectContaining({ code: 'INVALID_XP_AMOUNT' }),
    );
  });

  it('restores with the given id', () => {
    const user = make();
    const id = UniqueEntityId.create();
    const restored = User.restore(id, {
      name: user.name,
      email: user.email,
      passwordHash: user.passwordHash,
      role: 'ORGANIZER',
      historicalXp: 1500,
      rank: PlayerRank.fromHistoricalXp(1500),
      avatarConfig: user.avatarConfig,
      createdAt: user.createdAt,
    });
    expect(restored.id.equals(id)).toBe(true);
    expect(restored.rank.value).toBe('EXPLORER');
    expect(restored.equals(user)).toBe(false);
  });
});
