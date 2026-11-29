import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { AccountStatus } from './account-status.vo';
import { AssignableRole } from './assignable-role.vo';
import { Email } from './email.vo';
import { PasswordHash } from './password-hash.vo';
import { PersonName } from './person-name.vo';
import { PlainPassword } from './plain-password.vo';
import { PlayerRank } from './player-rank.vo';
import { normalizeAvatarConfig, User } from './user.entity';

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
  const make = (
    role: 'PARTICIPANT' | 'ORGANIZER' | 'ADMIN' = 'PARTICIPANT',
    status = AccountStatus.pending(),
  ): User =>
    User.create({
      name: PersonName.create('Ana'),
      email: Email.create('ana@x.com'),
      passwordHash: PasswordHash.create(VALID_HASH),
      role,
      status,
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
      status: AccountStatus.active(),
      statusChangedAt: null,
      statusChangedById: null,
    });
    expect(restored.id.equals(id)).toBe(true);
    expect(restored.rank.value).toBe('EXPLORER');
    expect(restored.equals(user)).toBe(false);
  });

  describe('account status (R23)', () => {
    const actor = UniqueEntityId.create();
    const now = new Date('2026-02-01T00:00:00Z');

    it('starts with the given status and no status change', () => {
      const user = make();
      expect(user.status.value).toBe('PENDING_APPROVAL');
      expect(user.isActive()).toBe(false);
      expect(user.statusChangedAt).toBeNull();
      expect(user.statusChangedById).toBeNull();
    });

    it('approve: PENDING => ACTIVE recording actor and time; repeating fails', () => {
      const user = make();
      user.approve(actor, now);
      expect(user.isActive()).toBe(true);
      expect(user.statusChangedAt).toEqual(now);
      expect(user.statusChangedById?.equals(actor)).toBe(true);
      expect(() => user.approve(actor, now)).toThrow(
        expect.objectContaining({ code: 'INVALID_ACCOUNT_STATUS' }),
      );
    });

    it('deactivate from PENDING or ACTIVE; repeating fails; reactivation works', () => {
      const pending = make();
      pending.deactivate(actor, now);
      expect(pending.status.value).toBe('DEACTIVATED');
      expect(() => pending.deactivate(actor, now)).toThrow(
        expect.objectContaining({ code: 'INVALID_ACCOUNT_STATUS' }),
      );
      pending.approve(actor, now);
      expect(pending.status.value).toBe('ACTIVE');
      pending.deactivate(actor, now);
      expect(pending.status.value).toBe('DEACTIVATED');
    });

    it('ensureActive is idempotent and reports whether it changed', () => {
      const user = make();
      expect(user.ensureActive(now)).toBe(true);
      expect(user.ensureActive(now)).toBe(false);
      expect(user.statusChangedById).toBeNull();
    });
  });

  describe('roles (R24, D4, D6)', () => {
    it('changeRole swaps PARTICIPANT <-> ORGANIZER', () => {
      const user = make();
      user.changeRole(AssignableRole.create('ORGANIZER'));
      expect(user.role).toBe('ORGANIZER');
      user.changeRole(AssignableRole.create('PARTICIPANT'));
      expect(user.role).toBe('PARTICIPANT');
    });

    it('changeRole to the same role => ROLE_UNCHANGED', () => {
      expect(() => make().changeRole(AssignableRole.create('PARTICIPANT'))).toThrow(
        expect.objectContaining({ code: 'ROLE_UNCHANGED' }),
      );
    });

    it('changeRole on an ADMIN => CANNOT_MODIFY_ADMIN', () => {
      expect(() => make('ADMIN').changeRole(AssignableRole.create('ORGANIZER'))).toThrow(
        expect.objectContaining({ code: 'CANNOT_MODIFY_ADMIN' }),
      );
    });

    it('promoteToAdmin only from ORGANIZER', () => {
      const organizer = make('ORGANIZER');
      organizer.promoteToAdmin();
      expect(organizer.role).toBe('ADMIN');
      expect(() => organizer.promoteToAdmin()).toThrow(
        expect.objectContaining({ code: 'ROLE_UNCHANGED' }),
      );
      expect(() => make().promoteToAdmin()).toThrow(
        expect.objectContaining({ code: 'ROLE_UNCHANGED' }),
      );
    });
  });
});

describe('AccountStatus', () => {
  it('creates, compares and exposes isActive', () => {
    expect(AccountStatus.create('ACTIVE').equals(AccountStatus.active())).toBe(true);
    expect(AccountStatus.create('ACTIVE').equals(AccountStatus.pending())).toBe(false);
    expect(AccountStatus.pending().value).toBe('PENDING_APPROVAL');
    expect(AccountStatus.deactivated().isActive()).toBe(false);
    expect(AccountStatus.active().isActive()).toBe(true);
    expect(() => AccountStatus.create('BANNED')).toThrow(
      expect.objectContaining({ code: 'INVALID_ACCOUNT_STATUS_VALUE' }),
    );
  });

  it.each([
    ['PENDING_APPROVAL', 'ACTIVE', true],
    ['PENDING_APPROVAL', 'DEACTIVATED', true],
    ['PENDING_APPROVAL', 'PENDING_APPROVAL', false],
    ['ACTIVE', 'DEACTIVATED', true],
    ['ACTIVE', 'ACTIVE', false],
    ['ACTIVE', 'PENDING_APPROVAL', false],
    ['DEACTIVATED', 'ACTIVE', true],
    ['DEACTIVATED', 'DEACTIVATED', false],
    ['DEACTIVATED', 'PENDING_APPROVAL', false],
  ])('%s -> %s = %s', (from, to, expected) => {
    expect(AccountStatus.create(from).canTransitionTo(AccountStatus.create(to))).toBe(expected);
  });
});

describe('AssignableRole', () => {
  it('accepts ORGANIZER and PARTICIPANT, rejects ADMIN and unknown', () => {
    expect(AssignableRole.create('ORGANIZER').value).toBe('ORGANIZER');
    expect(AssignableRole.create('PARTICIPANT').equals(AssignableRole.create('PARTICIPANT'))).toBe(
      true,
    );
    for (const bad of ['ADMIN', 'ROOT', '']) {
      expect(() => AssignableRole.create(bad)).toThrow(
        expect.objectContaining({ code: 'INVALID_ROLE' }),
      );
    }
  });
});

describe('normalizeAvatarConfig (D11, R28)', () => {
  it('completes a V1 config (6 fields) with the V1.1 defaults', () => {
    const v1 = {
      body: 'body-02',
      hair: 'hair-03',
      hairColor: '#112233',
      outfit: 'outfit-novice',
      accessories: ['acc-bracelet'],
      frame: 'frame-iron',
    };
    expect(normalizeAvatarConfig(v1)).toEqual({
      ...v1,
      face: 'face-01',
      marking: null,
      headwear: null,
      cape: null,
      eyeColor: '#5B3A1A',
      clothColor: 'clan',
    });
    expect(normalizeAvatarConfig({}).body).toBe('body-01');
    expect(normalizeAvatarConfig({ face: 'face-03', cape: 'cape-royal' })).toMatchObject({
      face: 'face-03',
      cape: 'cape-royal',
    });
  });
});
