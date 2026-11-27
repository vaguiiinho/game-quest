import { FixedClock, PassthroughUnitOfWork, RecordingRealtimeNotifier } from './index';

describe('shared test doubles', () => {
  it('FixedClock returns copies and can be moved', () => {
    const clock = new FixedClock('2026-01-05T00:00:00.000Z');
    const a = clock.now();
    a.setFullYear(1999);
    expect(clock.now().toISOString()).toBe('2026-01-05T00:00:00.000Z');
    clock.advance(60_000);
    expect(clock.now().toISOString()).toBe('2026-01-05T00:01:00.000Z');
    clock.set('2026-02-01T00:00:00.000Z');
    expect(clock.now().toISOString()).toBe('2026-02-01T00:00:00.000Z');
    expect(new FixedClock().now()).toBeInstanceOf(Date);
  });

  it('PassthroughUnitOfWork runs work and counts calls', async () => {
    const uow = new PassthroughUnitOfWork();
    await expect(uow.run(() => Promise.resolve(42))).resolves.toBe(42);
    expect(uow.calls).toBe(1);
  });

  it('RecordingRealtimeNotifier records events in order', async () => {
    const n = new RecordingRealtimeNotifier();
    await n.leaderboardUpdated({ seasonId: 's', clans: [], members: [] });
    await n.xpAwarded({
      seasonId: 's',
      type: 'SUBMISSION_APPROVED',
      amount: 1,
      memberId: null,
      userId: null,
      clanId: 'c',
      referenceId: 'r',
    });
    await n.rankPromoted({
      seasonId: 's',
      userId: 'u',
      from: 'NOVICE',
      to: 'EXPLORER',
      historicalXp: 1000,
    });
    await n.cardIssued({
      seasonId: 's',
      cardId: 'k',
      memberId: 'm',
      userId: 'u',
      type: 'YELLOW',
      suspendedUntil: null,
      reason: 'r',
    });
    await n.cardExpired({ seasonId: 's', cardId: 'k', memberId: 'm', userId: 'u' });
    await n.leaderChanged({
      seasonId: 's',
      clanId: 'c',
      userId: null,
      weekStart: '2026-01-05T03:00:00.000Z',
    });
    expect(n.names()).toEqual([
      'leaderboardUpdated',
      'xpAwarded',
      'rankPromoted',
      'cardIssued',
      'cardExpired',
      'leaderChanged',
    ]);
  });
});
