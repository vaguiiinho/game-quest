import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { WeekStart } from '../../seasons/domain/week-start.vo';
import { isFullyEngaged } from './clan-engagement-policy';
import { electWeeklyLeader } from './weekly-leader-election';
import { WeeklyLeaderLog } from './weekly-leader-log.entity';
import { XpBuckets } from './xp-buckets.vo';
import { XpCalculator, type XpCalculationInput } from './xp-calculator';
import { bucketsFor } from './xp-distribution';
import { XpLedgerEntry } from './xp-ledger-entry.entity';

const input = (over: Partial<XpCalculationInput> = {}): XpCalculationInput => ({
  baseXp: 100,
  isLate: false,
  latePenaltyPercent: 20,
  requestedBonus: 0,
  bonusCap: 50,
  justification: undefined,
  yellowPending: false,
  ...over,
});

describe('XpCalculator', () => {
  it.each([
    ['on time, no bonus', input(), { base: 100, bonus: 0, voided: false }],
    ['late: penalty only on base', input({ isLate: true }), { base: 80, bonus: 0, voided: false }],
    [
      'late rounds down',
      input({ isLate: true, baseXp: 33, latePenaltyPercent: 20 }),
      { base: 26, bonus: 0, voided: false },
    ],
    [
      'bonus at the cap is allowed and not penalized when late',
      input({ isLate: true, requestedBonus: 50, justification: 'Entrega excepcional' }),
      { base: 80, bonus: 50, voided: false },
    ],
    [
      'yellow card voids base and bonus',
      input({ yellowPending: true, requestedBonus: 10, justification: 'Entrega excepcional' }),
      { base: 0, bonus: 0, voided: true },
    ],
    [
      '100% penalty zeroes late base',
      input({ isLate: true, latePenaltyPercent: 100 }),
      { base: 0, bonus: 0, voided: false },
    ],
  ])('%s', (_name, params, expected) => {
    expect(XpCalculator.calculate(params)).toMatchObject(expected);
  });

  it('normalizes the justification and drops it without bonus', () => {
    expect(
      XpCalculator.calculate(input({ requestedBonus: 5, justification: '  Muito bom trabalho  ' }))
        .justification,
    ).toBe('Muito bom trabalho');
    expect(
      XpCalculator.calculate(input({ justification: 'ignorada ignorada' })).justification,
    ).toBeNull();
  });

  it('rejects a bonus above the cap and a bonus without a (long enough) justification', () => {
    expect(() =>
      XpCalculator.calculate(input({ requestedBonus: 51, justification: 'Entrega excepcional' })),
    ).toThrow(expect.objectContaining({ code: 'BONUS_EXCEEDS_CAP' }));
    for (const justification of [undefined, null, '', '   ', 'curta']) {
      expect(() => XpCalculator.calculate(input({ requestedBonus: 5, justification }))).toThrow(
        expect.objectContaining({ code: 'BONUS_JUSTIFICATION_REQUIRED' }),
      );
    }
    expect(() => XpCalculator.calculate(input({ requestedBonus: -1 }))).toThrow(
      expect.objectContaining({ code: 'INVALID_XP_AMOUNT' }),
    );
  });

  it('still validates the bonus when a yellow card will void the approval', () => {
    expect(() =>
      XpCalculator.calculate(input({ yellowPending: true, requestedBonus: 99 })),
    ).toThrow(expect.objectContaining({ code: 'BONUS_EXCEEDS_CAP' }));
  });
});

describe('xp distribution and buckets', () => {
  it('individual quests credit the 4 counters; clan quests only the clan', () => {
    expect(bucketsFor('INDIVIDUAL_GLOBAL').toArray()).toEqual([
      'SEASON',
      'WEEKLY',
      'CLAN',
      'HISTORICAL',
    ]);
    expect(bucketsFor('CLAN_COLLECTIVE').toArray()).toEqual(['CLAN']);
  });

  it('XpBuckets validates, orders canonically and compares by value', () => {
    expect(XpBuckets.create(['HISTORICAL', 'SEASON', 'SEASON']).toArray()).toEqual([
      'SEASON',
      'HISTORICAL',
    ]);
    expect(XpBuckets.create(['CLAN']).equals(XpBuckets.create(['CLAN']))).toBe(true);
    expect(XpBuckets.create(['CLAN']).has('SEASON')).toBe(false);
    expect(() => XpBuckets.create([])).toThrow(
      expect.objectContaining({ code: 'INVALID_XP_BUCKETS' }),
    );
    expect(() => XpBuckets.create(['NOPE'])).toThrow(
      expect.objectContaining({ code: 'INVALID_XP_BUCKETS' }),
    );
  });
});

describe('isFullyEngaged (R12)', () => {
  it('requires every eligible member to be completed; empty clan never qualifies', () => {
    expect(isFullyEngaged(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(isFullyEngaged(['a', 'b'], ['a'])).toBe(false);
    expect(isFullyEngaged(['a'], new Set(['a', 'z']))).toBe(true);
    expect(isFullyEngaged([], ['a'])).toBe(false);
  });
});

describe('electWeeklyLeader (R17)', () => {
  const d = (day: number) => new Date(`2026-03-0${day}T00:00:00Z`);
  const c = (memberId: string, weeklyXp: number, seasonXp: number, joinedDay: number) => ({
    memberId,
    weeklyXp,
    seasonXp,
    joinedAt: d(joinedDay),
  });

  it('elects the highest weeklyXp', () => {
    expect(electWeeklyLeader([c('a', 10, 0, 1), c('b', 30, 0, 2), c('c', 20, 0, 3)], 'a')).toEqual({
      memberId: 'b',
      weeklyXp: 30,
    });
  });

  it('breaks ties by seasonXp desc, then joinedAt asc, then id', () => {
    expect(electWeeklyLeader([c('a', 10, 5, 1), c('b', 10, 9, 2)], null).memberId).toBe('b');
    expect(electWeeklyLeader([c('a', 10, 9, 3), c('b', 10, 9, 2)], null).memberId).toBe('b');
    expect(electWeeklyLeader([c('b', 10, 9, 2), c('a', 10, 9, 2)], null).memberId).toBe('a');
  });

  it('keeps the current leader when everybody has 0 weekly XP, if still eligible', () => {
    expect(electWeeklyLeader([c('a', 0, 1, 1), c('b', 0, 9, 2)], 'a')).toEqual({
      memberId: 'a',
      weeklyXp: 0,
    });
    expect(electWeeklyLeader([c('b', 0, 9, 2)], 'a')).toEqual({ memberId: null, weeklyXp: 0 });
    expect(electWeeklyLeader([c('b', 0, 9, 2)], null)).toEqual({ memberId: null, weeklyXp: 0 });
  });

  it('leaves the clan without a leader when nobody is eligible', () => {
    expect(electWeeklyLeader([], 'a')).toEqual({ memberId: null, weeklyXp: 0 });
  });
});

describe('XpLedgerEntry', () => {
  const base = () => ({
    seasonId: UniqueEntityId.create(),
    type: 'MANUAL_ADJUSTMENT' as const,
    amount: -50,
    buckets: XpBuckets.create(['SEASON', 'CLAN']),
    applied: { season: -30, weekly: 0, clan: -50, historical: 0 },
    userId: null,
    memberId: null,
    clanId: UniqueEntityId.create(),
    actorId: UniqueEntityId.create(),
    reason: '  ajuste  ',
    referenceType: 'MANUAL_ADJUSTMENT' as const,
    createdAt: new Date('2026-03-10T00:00:00Z'),
  });

  it('defaults referenceId to its own id and exposes copies of applied values', () => {
    const entry = XpLedgerEntry.create(base());
    expect(entry.referenceId.equals(entry.id)).toBe(true);
    expect(entry.reason).toBe('ajuste');
    expect(entry.applied).toEqual({ season: -30, weekly: 0, clan: -50, historical: 0 });
    entry.applied.season = 999;
    expect(entry.applied.season).toBe(-30);
    expect(entry).toMatchObject({ amount: -50, type: 'MANUAL_ADJUSTMENT' });
    expect(entry.buckets.toArray()).toEqual(['SEASON', 'CLAN']);
  });

  it('keeps explicit ids and rejects an empty or oversized reason', () => {
    const id = UniqueEntityId.create();
    const referenceId = UniqueEntityId.create();
    const entry = XpLedgerEntry.create({ ...base(), id, referenceId });
    expect(entry.id.equals(id)).toBe(true);
    expect(entry.referenceId.equals(referenceId)).toBe(true);
    expect(() => XpLedgerEntry.create({ ...base(), reason: '   ' })).toThrow(
      expect.objectContaining({ code: 'INVALID_REASON' }),
    );
    expect(() => XpLedgerEntry.create({ ...base(), reason: 'x'.repeat(1001) })).toThrow(
      expect.objectContaining({ code: 'INVALID_REASON' }),
    );
  });

  it('restores all fields', () => {
    const created = XpLedgerEntry.create(base());
    const restored = XpLedgerEntry.restore(created.id, {
      seasonId: created.seasonId,
      type: created.type,
      amount: created.amount,
      buckets: created.buckets,
      applied: created.applied,
      userId: created.userId,
      memberId: created.memberId,
      clanId: created.clanId,
      actorId: created.actorId,
      reason: created.reason,
      referenceType: created.referenceType,
      referenceId: created.referenceId,
      createdAt: created.createdAt,
    });
    expect(restored.equals(created)).toBe(true);
    expect(restored.createdAt.toISOString()).toBe('2026-03-10T00:00:00.000Z');
    expect(restored.actorId.equals(created.actorId)).toBe(true);
  });
});

describe('WeeklyLeaderLog', () => {
  const ids = () => ({
    seasonId: UniqueEntityId.create(),
    clanId: UniqueEntityId.create(),
    weekStart: WeekStart.create(new Date('2026-03-09T03:00:00Z')),
    now: new Date('2026-03-09T03:00:01Z'),
  });

  it('AUTO logs carry the idempotency key and have an available token when there is a leader', () => {
    const base = ids();
    const memberId = UniqueEntityId.create();
    const log = WeeklyLeaderLog.createAuto({
      ...base,
      leader: { memberId, userId: UniqueEntityId.create() },
      weeklyXpAtElection: 40,
    });
    expect(log.rolloverKey).toBe(
      `${base.seasonId.value}:${base.clanId.value}:2026-03-09T03:00:00.000Z`,
    );
    expect(log).toMatchObject({ source: 'AUTO', weeklyXpAtElection: 40, tokenAvailable: true });
    expect(log.assignedById).toBeNull();
    expect(log.memberId?.equals(memberId)).toBe(true);
  });

  it('a clan without leader has no token; MANUAL logs have no key', () => {
    const base = ids();
    const none = WeeklyLeaderLog.createAuto({
      ...base,
      leader: { memberId: null, userId: null },
      weeklyXpAtElection: 0,
    });
    expect(none.tokenAvailable).toBe(false);
    const manual = WeeklyLeaderLog.createManual({
      ...base,
      leader: { memberId: UniqueEntityId.create(), userId: UniqueEntityId.create() },
      weeklyXpAtElection: 0,
      assignedById: UniqueEntityId.create(),
    });
    expect(manual).toMatchObject({ source: 'MANUAL', rolloverKey: null });
    expect(manual.assignedById).not.toBeNull();
    expect(manual.createdAt).toEqual(base.now);
    expect(manual.userId).not.toBeNull();
    expect(manual.seasonId.equals(base.seasonId)).toBe(true);
    expect(manual.clanId.equals(base.clanId)).toBe(true);
    expect(manual.weekStart.toISOString()).toBe('2026-03-09T03:00:00.000Z');
  });

  it('allows the token to be used exactly once', () => {
    const log = WeeklyLeaderLog.createManual({
      ...ids(),
      leader: { memberId: UniqueEntityId.create(), userId: UniqueEntityId.create() },
      weeklyXpAtElection: 0,
      assignedById: UniqueEntityId.create(),
    });
    const entryId = UniqueEntityId.create();
    log.useToken(entryId, new Date('2026-03-10T00:00:00Z'));
    expect(log.tokenAvailable).toBe(false);
    expect(log.tokenLedgerEntryId?.equals(entryId)).toBe(true);
    expect(log.tokenUsedAt).toEqual(new Date('2026-03-10T00:00:00Z'));
    expect(() => log.useToken(UniqueEntityId.create(), new Date())).toThrow(
      expect.objectContaining({ code: 'TOKEN_ALREADY_USED' }),
    );
  });
});
