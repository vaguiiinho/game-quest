import { buildGame, type Game, type Player } from '../../../../testing/game-fixture';
import { CrestKey } from '../../../seasons/domain/crest-key.vo';
import { SeasonMember } from '../../../seasons/domain/season-member.entity';
import { XpAwarder } from '../xp-awarder';

const DAY = 86_400_000;
const WEEK_1 = '2026-03-09T03:00:00.000Z'; // segunda 00:00 America/Sao_Paulo (UTC-3)
const WEEK_2 = '2026-03-16T03:00:00.000Z';
const memberOf = (g: Game, p: Player) => g.members.items.get(p.member.id.value)!;
const clanXp = (g: Game, clan: { id: { value: string } }) =>
  g.clans.items.get(clan.id.value)!.totalXp;

/** CA7: soma dos `applied*` do ledger == contador (weeklyXp: sem virada no cenario). */
function expectLedgerMatchesCounters(g: Game): void {
  const sum = (
    pick: (e: (typeof g.ledger.items)[number]) => number,
    filter: (e: (typeof g.ledger.items)[number]) => boolean,
  ) => g.ledger.items.filter(filter).reduce((acc, e) => acc + pick(e), 0);
  for (const p of [g.ana, g.caio, g.bia, g.davi]) {
    const mine = (e: (typeof g.ledger.items)[number]) => e.memberId?.value === p.member.id.value;
    expect(sum((e) => e.applied.season, mine)).toBe(memberOf(g, p).seasonXp);
    expect(sum((e) => e.applied.weekly, mine)).toBe(memberOf(g, p).weeklyXp);
    expect(
      sum(
        (e) => e.applied.historical,
        (e) => e.userId?.value === p.user.id.value,
      ),
    ).toBe(g.users.items.get(p.user.id.value)!.historicalXp);
  }
  for (const clan of [g.fenix, g.dragao]) {
    expect(
      sum(
        (e) => e.applied.clan,
        (e) => e.clanId?.value === clan.id.value,
      ),
    ).toBe(clanXp(g, clan));
  }
}

const assign = (g: Game, player: Player, clan = g.fenix) =>
  g.assignLeader.execute({
    actorId: g.organizer.id.value,
    seasonId: g.seasonId,
    clanId: clan.id.value,
    memberId: player.member.id.value,
  });

describe('XpAwarder', () => {
  it('requires the identifiers of the requested buckets and integer amounts', async () => {
    const g = await buildGame();
    const base = {
      seasonId: g.seasonId,
      type: 'MANUAL_ADJUSTMENT' as const,
      amount: 10,
      clanId: g.fenix.id.value,
      actorId: g.organizer.id.value,
      reason: 'ajuste manual',
      referenceType: 'MANUAL_ADJUSTMENT' as const,
      now: g.clock.now(),
    };
    await expect(g.awarder.award({ ...base, buckets: ['SEASON'] })).rejects.toMatchObject({
      code: 'INVALID_AWARD',
    });
    await expect(g.awarder.award({ ...base, buckets: ['HISTORICAL'] })).rejects.toMatchObject({
      code: 'INVALID_AWARD',
    });
    await expect(g.awarder.award({ ...base, buckets: [] })).rejects.toMatchObject({
      code: 'INVALID_XP_BUCKETS',
    });
    await expect(
      g.awarder.award({ ...base, buckets: ['CLAN'], amount: 1.5 }),
    ).rejects.toMatchObject({
      code: 'INVALID_XP_AMOUNT',
    });
    expect(g.ledger.items).toHaveLength(0);
  });

  it('writes entries with amount 0 without touching counters and runs inside the unit of work', async () => {
    const g = await buildGame();
    const result = await g.awarder.award({
      seasonId: g.seasonId,
      type: 'CARD_VOID',
      amount: 0,
      buckets: ['SEASON', 'WEEKLY', 'CLAN', 'HISTORICAL'],
      memberId: g.ana.member.id.value,
      userId: g.ana.user.id.value,
      clanId: g.fenix.id.value,
      actorId: g.organizer.id.value,
      reason: 'anulada',
      referenceType: 'SUBMISSION',
      referenceId: g.newId(),
      now: g.clock.now(),
    });
    expect(result).toMatchObject({
      applied: { season: 0, weekly: 0, clan: 0, historical: 0 },
      balances: { memberSeasonXp: null, clanTotalXp: null },
      promotion: null,
    });
    expect(g.uow.calls).toBeGreaterThan(0);
    expect(new XpAwarder(g.counters, g.ledger, g.uow)).toBeInstanceOf(XpAwarder);
  });
});

describe('AdjustXpUseCase (R20, CA9)', () => {
  const adjust = (g: Game, over: object = {}) =>
    g.adjustXp.execute({
      actorId: g.organizer.id.value,
      seasonId: g.seasonId,
      target: 'MEMBER',
      targetId: g.ana.member.id.value,
      delta: 40,
      reason: 'Bonus por participacao',
      ...over,
    });

  it('credits a member (4 counters) with the ledger referencing its own id', async () => {
    const g = await buildGame();
    const out = await adjust(g);
    expect(out.appliedAmount).toBe(40);
    expect(memberOf(g, g.ana)).toMatchObject({ seasonXp: 40, weeklyXp: 40 });
    expect(clanXp(g, g.fenix)).toBe(40);
    expect(g.users.items.get(g.ana.user.id.value)!.historicalXp).toBe(40);
    const [entry] = g.ledger.items;
    expect(entry).toMatchObject({
      type: 'MANUAL_ADJUSTMENT',
      amount: 40,
      reason: 'Bonus por participacao',
    });
    expect(entry!.id.value).toBe(out.entryId);
    expect(entry!.referenceId.value).toBe(out.entryId);
    expect(entry!.referenceType).toBe('MANUAL_ADJUSTMENT');
    expect(g.notifier.names()).toEqual(['xpAwarded', 'leaderboardUpdated']);
  });

  it('floors counters at zero, records the applied value and never lowers historicalXp (CA9)', async () => {
    const g = await buildGame();
    await adjust(g, { delta: 30 });
    await g.adjustXp.execute({
      actorId: g.organizer.id.value,
      seasonId: g.seasonId,
      target: 'MEMBER',
      targetId: g.caio.member.id.value,
      delta: 100,
      reason: 'Bonus por participacao',
    }); // cla Fenix = 130
    const out = await adjust(g, { delta: -50 });
    expect(out.appliedAmount).toBe(-30);
    expect(memberOf(g, g.ana)).toMatchObject({ seasonXp: 0, weeklyXp: 0 });
    expect(clanXp(g, g.fenix)).toBe(80);
    expect(g.users.items.get(g.ana.user.id.value)!.historicalXp).toBe(30);
    const last = g.ledger.items[g.ledger.items.length - 1]!;
    expect(last).toMatchObject({ amount: -50 });
    expect(last.applied).toEqual({ season: -30, weekly: -30, clan: -50, historical: 0 });
    expect(last.buckets.toArray()).toEqual(['SEASON', 'WEEKLY', 'CLAN']);
    expectLedgerMatchesCounters(g);
  });

  it('adjusts a clan (CLAN bucket only), clamped at zero', async () => {
    const g = await buildGame();
    const out = await adjust(g, { target: 'CLAN', targetId: g.dragao.id.value, delta: 25 });
    expect(out.appliedAmount).toBe(25);
    expect(clanXp(g, g.dragao)).toBe(25);
    const neg = await adjust(g, { target: 'CLAN', targetId: g.dragao.id.value, delta: -90 });
    expect(neg.appliedAmount).toBe(-25);
    expect(clanXp(g, g.dragao)).toBe(0);
    expect(g.ledger.items[0]!.memberId).toBeNull();
    expectLedgerMatchesCounters(g);
  });

  it('validates input, ownership, targets and season status', async () => {
    const g = await buildGame();
    await expect(adjust(g, { delta: 0 })).rejects.toMatchObject({ code: 'INVALID_XP_DELTA' });
    await expect(adjust(g, { delta: 100_001 })).rejects.toMatchObject({ code: 'INVALID_XP_DELTA' });
    await expect(adjust(g, { reason: 'curto' })).rejects.toMatchObject({ code: 'INVALID_REASON' });
    await expect(adjust(g, { target: 'USER' })).rejects.toMatchObject({
      code: 'INVALID_ADJUSTMENT_TARGET',
    });
    await expect(adjust(g, { actorId: g.ana.user.id.value })).rejects.toMatchObject({
      code: 'FORBIDDEN_SEASON_SCOPE',
    });
    await expect(adjust(g, { targetId: g.newId() })).rejects.toMatchObject({
      code: 'MEMBER_NOT_FOUND',
    });
    await expect(adjust(g, { target: 'CLAN', targetId: g.newId() })).rejects.toMatchObject({
      code: 'CLAN_NOT_FOUND',
    });
    await expect(adjust(g, { seasonId: g.newId() })).rejects.toMatchObject({
      code: 'SEASON_NOT_FOUND',
    });
    g.season.close(g.clock.now());
    await expect(adjust(g)).rejects.toMatchObject({ code: 'SEASON_NOT_ACTIVE' });
    expect(g.ledger.items).toHaveLength(0);
  });
});

describe('ledger invariant (CA7) after a full scenario', () => {
  it('sum of applied* equals each counter', async () => {
    const g = await buildGame({ maxBonusPercent: 100 });
    const q = await g.newQuest({ baseXp: 300 });
    await g.approveAs(await g.submit(g.ana, q), {
      bonusXp: 100,
      bonusJustification: 'Trabalho excepcional',
    });
    await g.approveAs(await g.submit(g.caio, q), {});
    await g.approveAs(await g.submit(g.bia, q, { isLate: true }));
    await g.approveAs(
      await g.submit(g.ana, await g.newQuest({ scope: 'CLAN_COLLECTIVE', baseXp: 80 })),
    );
    await g.adjustXp.execute({
      actorId: g.organizer.id.value,
      seasonId: g.seasonId,
      target: 'MEMBER',
      targetId: g.davi.member.id.value,
      delta: 20,
      reason: 'Bonus por participacao',
    });
    await g.adjustXp.execute({
      actorId: g.organizer.id.value,
      seasonId: g.seasonId,
      target: 'CLAN',
      targetId: g.dragao.id.value,
      delta: -9999,
      reason: 'Penalidade coletiva',
    });
    await assign(g, g.ana);
    await g.grantToken.execute({
      actorId: g.ana.user.id.value,
      seasonId: g.seasonId,
      targetMemberId: g.caio.member.id.value,
      reason: 'Ajudou muito o time',
    });
    expectLedgerMatchesCounters(g);
    expect(g.ledger.items.length).toBeGreaterThan(6);
  });
});

describe('AssignWeeklyLeaderUseCase (R18)', () => {
  it('designates the leader, replaces the previous one and logs MANUAL with a fresh token', async () => {
    const g = await buildGame();
    const out = await assign(g, g.ana);
    expect(out).toEqual({ clanId: g.fenix.id.value, leaderUserId: g.ana.user.id.value });
    expect(memberOf(g, g.ana).isWeeklyLeader).toBe(true);
    expect(g.logs.items[0]).toMatchObject({
      source: 'MANUAL',
      rolloverKey: null,
      tokenAvailable: true,
    });
    expect(g.logs.items[0]!.weekStart.toISOString()).toBe(WEEK_1);
    expect(g.logs.items[0]!.assignedById?.value).toBe(g.organizer.id.value);
    expect(g.notifier.events).toEqual([
      {
        name: 'leaderChanged',
        event: {
          seasonId: g.seasonId,
          clanId: g.fenix.id.value,
          userId: g.ana.user.id.value,
          weekStart: WEEK_1,
        },
      },
    ]);

    await assign(g, g.caio);
    expect(memberOf(g, g.ana).isWeeklyLeader).toBe(false);
    expect(memberOf(g, g.caio).isWeeklyLeader).toBe(true);
    expect(g.logs.items).toHaveLength(2);
    // a outra turma nao e afetada
    await assign(g, g.bia, g.dragao);
    expect(memberOf(g, g.caio).isWeeklyLeader).toBe(true);
  });

  it('refuses a member whose account is not active (D8, A2)', async () => {
    const g = await buildGame();
    const pending = await g.addPlayer('Pendente', g.fenix);
    const user = g.users.items.get(pending.user.id.value)!;
    user.deactivate(g.organizer.id, g.clock.now());
    await expect(assign(g, pending)).rejects.toMatchObject({
      code: 'USER_NOT_ACTIVE',
      category: 'VALIDATION',
    });
    expect(memberOf(g, pending).isWeeklyLeader).toBe(false);
    expect(g.logs.items).toHaveLength(0);
    user.approve(g.organizer.id, g.clock.now());
    await expect(assign(g, pending)).resolves.toMatchObject({
      leaderUserId: pending.user.id.value,
    });
  });

  it('validates scope, membership, suspension and season status', async () => {
    const g = await buildGame();
    const base = {
      actorId: g.organizer.id.value,
      seasonId: g.seasonId,
      clanId: g.fenix.id.value,
      memberId: g.ana.member.id.value,
    };
    await expect(
      g.assignLeader.execute({ ...base, actorId: g.ana.user.id.value }),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN_SEASON_SCOPE',
    });
    await expect(g.assignLeader.execute({ ...base, clanId: g.newId() })).rejects.toMatchObject({
      code: 'CLAN_NOT_FOUND',
    });
    await expect(
      g.assignLeader.execute({ ...base, memberId: g.bia.member.id.value }),
    ).rejects.toMatchObject({
      code: 'TARGET_NOT_IN_CLAN',
    });
    await expect(g.assignLeader.execute({ ...base, memberId: g.newId() })).rejects.toMatchObject({
      code: 'TARGET_NOT_IN_CLAN',
    });
    await g.issueRed.execute({
      actorId: g.organizer.id.value,
      memberId: g.ana.member.id.value,
      reason: 'Comportamento inadequado',
      suspendedUntil: new Date(g.clock.now().getTime() + DAY).toISOString(),
    });
    await expect(g.assignLeader.execute(base)).rejects.toMatchObject({ code: 'MEMBER_SUSPENDED' });
    g.season.close(g.clock.now());
    await expect(
      g.assignLeader.execute({ ...base, memberId: g.caio.member.id.value }),
    ).rejects.toMatchObject({
      code: 'SEASON_CLOSED',
    });
  });
});

describe('GrantRecognitionTokenUseCase (R19)', () => {
  const grant = (g: Game, actor: Player, target: Player, over: object = {}) =>
    g.grantToken.execute({
      actorId: actor.user.id.value,
      seasonId: g.seasonId,
      targetMemberId: target.member.id.value,
      reason: 'Ajudou muito o time',
      ...over,
    });

  it('credits the configured XP to season and historical only, once per leadership log', async () => {
    const g = await buildGame({ recognitionTokenXp: 40 });
    await assign(g, g.ana);
    g.notifier.events.length = 0;

    const out = await grant(g, g.ana, g.caio);

    expect(out.amount).toBe(40);
    expect(memberOf(g, g.caio)).toMatchObject({ seasonXp: 40, weeklyXp: 0 });
    expect(clanXp(g, g.fenix)).toBe(0);
    expect(g.users.items.get(g.caio.user.id.value)!.historicalXp).toBe(40);
    const [entry] = g.ledger.items;
    expect(entry).toMatchObject({
      type: 'RECOGNITION_TOKEN',
      reason: 'Ajudou muito o time',
      actorId: g.ana.user.id,
    });
    expect(entry!.buckets.toArray()).toEqual(['SEASON', 'HISTORICAL']);
    expect(entry!.referenceType).toBe('WEEKLY_LEADER_LOG');
    expect(entry!.referenceId.value).toBe(g.logs.items[0]!.id.value);
    expect(g.logs.items[0]).toMatchObject({ tokenAvailable: false });
    expect(g.logs.items[0]!.tokenLedgerEntryId?.value).toBe(out.entryId);
    expect(g.notifier.names()).toEqual(['xpAwarded', 'leaderboardUpdated']);

    await expect(grant(g, g.ana, g.caio)).rejects.toMatchObject({ code: 'TOKEN_ALREADY_USED' });
    // nova semana => novo log => novo token
    g.clock.set('2026-03-16T10:00:00Z');
    await g.rollover.execute({ seasonId: g.seasonId });
    expectLedgerMatchesCounters(g);
  });

  it('only the current leader may grant, to someone else in the clan who is not suspended', async () => {
    const g = await buildGame();
    await expect(grant(g, g.ana, g.caio)).rejects.toMatchObject({ code: 'NOT_WEEKLY_LEADER' });
    await assign(g, g.ana);
    await expect(grant(g, g.caio, g.ana)).rejects.toMatchObject({ code: 'NOT_WEEKLY_LEADER' });
    await expect(grant(g, g.ana, g.ana)).rejects.toMatchObject({ code: 'CANNOT_TARGET_SELF' });
    await expect(grant(g, g.ana, g.bia)).rejects.toMatchObject({ code: 'TARGET_NOT_IN_CLAN' });
    await expect(grant(g, g.ana, g.caio, { targetMemberId: g.newId() })).rejects.toMatchObject({
      code: 'MEMBER_NOT_FOUND',
    });
    await expect(grant(g, g.ana, g.caio, { reason: 'curto' })).rejects.toMatchObject({
      code: 'INVALID_REASON',
    });
    await expect(grant(g, g.ana, g.caio, { actorId: g.organizer.id.value })).rejects.toMatchObject({
      code: 'NOT_A_MEMBER',
    });
    await g.issueRed.execute({
      actorId: g.organizer.id.value,
      memberId: g.caio.member.id.value,
      reason: 'Comportamento inadequado',
      suspendedUntil: new Date(g.clock.now().getTime() + DAY).toISOString(),
    });
    await expect(grant(g, g.ana, g.caio)).rejects.toMatchObject({ code: 'MEMBER_SUSPENDED' });
    expect(g.ledger.items).toHaveLength(0);
  });

  it('a suspended leader loses the leadership and cannot grant; season must be active', async () => {
    const g = await buildGame();
    await assign(g, g.ana);
    await g.issueRed.execute({
      actorId: g.organizer.id.value,
      memberId: g.ana.member.id.value,
      reason: 'Comportamento inadequado',
      suspendedUntil: new Date(g.clock.now().getTime() + DAY).toISOString(),
    });
    await expect(grant(g, g.ana, g.caio)).rejects.toMatchObject({ code: 'MEMBER_SUSPENDED' });
    g.clock.advance(2 * DAY);
    await expect(grant(g, g.ana, g.caio)).rejects.toMatchObject({ code: 'NOT_WEEKLY_LEADER' });
    g.season.close(g.clock.now());
    await expect(grant(g, g.ana, g.caio)).rejects.toMatchObject({ code: 'SEASON_NOT_ACTIVE' });
  });
});

describe('RolloverWeekUseCase (R17, CA11)', () => {
  const give = (g: Game, p: Player, delta: number) =>
    g.adjustXp.execute({
      actorId: g.organizer.id.value,
      seasonId: g.seasonId,
      target: 'MEMBER',
      targetId: p.member.id.value,
      delta,
      reason: 'Bonus por participacao',
    });

  it('elects the highest weekly XP, logs AUTO, resets weekly XP and emits leader:changed', async () => {
    const g = await buildGame();
    await give(g, g.ana, 10);
    await give(g, g.caio, 50);
    await give(g, g.bia, 5);
    g.notifier.events.length = 0;

    const out = await g.rollover.execute({ seasonId: g.seasonId });

    expect(out.weekStart).toBe(WEEK_1);
    expect(out.leaders).toEqual(
      expect.arrayContaining([
        { clanId: g.fenix.id.value, userId: g.caio.user.id.value, changed: true },
        { clanId: g.dragao.id.value, userId: g.bia.user.id.value, changed: true },
      ]),
    );
    expect(memberOf(g, g.caio).isWeeklyLeader).toBe(true);
    expect(memberOf(g, g.ana).isWeeklyLeader).toBe(false);
    for (const p of [g.ana, g.caio, g.bia, g.davi]) expect(memberOf(g, p).weeklyXp).toBe(0);
    expect(memberOf(g, g.caio).seasonXp).toBe(50); // so zera o semanal
    expect(g.logs.items).toHaveLength(2);
    const fenixLog = g.logs.items.find((l) => l.clanId.equals(g.fenix.id))!;
    expect(fenixLog).toMatchObject({ source: 'AUTO', weeklyXpAtElection: 50 });
    expect(fenixLog.rolloverKey).toBe(`${g.seasonId}:${g.fenix.id.value}:${WEEK_1}`);
    expect(g.notifier.names()).toEqual(['leaderChanged', 'leaderChanged']);
    expect(g.notifier.events[0]!.event).toMatchObject({ seasonId: g.seasonId, weekStart: WEEK_1 });
  });

  it('is a no-op when re-run in the same week and elects again on the next week', async () => {
    const g = await buildGame();
    await give(g, g.ana, 10);
    await g.rollover.execute({ seasonId: g.seasonId });
    await give(g, g.caio, 5);
    g.notifier.events.length = 0;

    const again = await g.rollover.execute({ seasonId: g.seasonId });
    expect(again.leaders).toEqual([]);
    expect(g.logs.items).toHaveLength(2);
    expect(memberOf(g, g.caio).weeklyXp).toBe(5); // nao zerou de novo
    expect(g.notifier.events).toHaveLength(0);

    g.clock.set('2026-03-16T10:00:00Z');
    const next = await g.rollover.execute({ seasonId: g.seasonId });
    expect(next.weekStart).toBe(WEEK_2);
    expect(memberOf(g, g.caio).isWeeklyLeader).toBe(true);
    expect(next.leaders.find((l) => l.clanId === g.fenix.id.value)).toMatchObject({
      changed: true,
    });
    expect(g.logs.items).toHaveLength(4);
  });

  it('keeps the current leader when nobody scored, drops a suspended one and breaks ties', async () => {
    const g = await buildGame();
    await assign(g, g.ana);
    await assign(g, g.davi, g.dragao);
    g.notifier.events.length = 0;
    const out = await g.rollover.execute({ seasonId: g.seasonId });
    expect(out.leaders.every((l) => !l.changed)).toBe(true);
    expect(memberOf(g, g.ana).isWeeklyLeader).toBe(true);
    expect(g.notifier.events).toHaveLength(0);
    expect(g.logs.items.filter((l) => l.source === 'AUTO')).toHaveLength(2);

    // proxima semana: Ana suspensa (perde lideranca) e ninguem pontuou => cla sem lider
    await g.issueRed.execute({
      actorId: g.organizer.id.value,
      memberId: g.ana.member.id.value,
      reason: 'Comportamento inadequado',
      suspendedUntil: new Date('2026-03-30T00:00:00Z').toISOString(),
    });
    // Caio e Ana empatados em 0 weekly; Caio elegivel, mas maior weekly e 0 => sem lider atual => null
    g.clock.set('2026-03-16T10:00:00Z');
    g.notifier.events.length = 0;
    const next = await g.rollover.execute({ seasonId: g.seasonId });
    expect(next.leaders.find((l) => l.clanId === g.fenix.id.value)).toEqual({
      clanId: g.fenix.id.value,
      userId: null,
      changed: false,
    });
    expect(g.logs.items.filter((l) => l.memberId === null)).toHaveLength(1);

    // desempate por seasonXp
    g.clock.set('2026-03-23T10:00:00Z');
    await give(g, g.caio, 10);
    await give(g, g.bia, 7);
    await give(g, g.davi, 7);
    await give(g, g.davi, 1);
    const tie = await g.rollover.execute({ seasonId: g.seasonId });
    expect(tie.leaders.find((l) => l.clanId === g.dragao.id.value)?.userId).toBe(
      g.davi.user.id.value,
    );
    expect(tie.leaders.find((l) => l.clanId === g.fenix.id.value)?.userId).toBe(
      g.caio.user.id.value,
    );
  });

  it("only ACTIVE accounts are eligible in the weekly rollover (R17')", async () => {
    const g = await buildGame();
    await give(g, g.ana, 50);
    await give(g, g.caio, 10);
    g.users.items.get(g.ana.user.id.value)!.deactivate(g.organizer.id, g.clock.now());
    const out = await g.rollover.execute({ seasonId: g.seasonId });
    expect(out.leaders.find((l) => l.clanId === g.fenix.id.value)?.userId).toBe(
      g.caio.user.id.value,
    );
    expect(memberOf(g, g.ana).isWeeklyLeader).toBe(false);
    expect(memberOf(g, g.caio).isWeeklyLeader).toBe(true);
  });

  it('does nothing for non-active seasons and fails for unknown ones', async () => {
    const g = await buildGame();
    g.season.close(g.clock.now());
    expect((await g.rollover.execute({ seasonId: g.seasonId })).leaders).toEqual([]);
    expect(g.logs.items).toHaveLength(0);
    await expect(g.rollover.execute({ seasonId: g.newId() })).rejects.toMatchObject({
      code: 'SEASON_NOT_FOUND',
    });
  });

  it('accepts an explicit instant (worker) and uses the season time zone', async () => {
    const g = await buildGame({ timezone: 'UTC' });
    const out = await g.rollover.execute({ seasonId: g.seasonId, now: '2026-03-12T05:00:00Z' });
    expect(out.weekStart).toBe('2026-03-09T00:00:00.000Z');
  });
});

describe('GetLeaderboardUseCase', () => {
  it('ranks clans (xp desc, name asc) and members (seasonXp desc, joinedAt asc) with positions', async () => {
    const g = await buildGame();
    const q = await g.newQuest({ baseXp: 100 });
    await g.approveAs(await g.submit(g.bia, q));
    await g.approveAs(await g.submit(g.caio, await g.newQuest({ baseXp: 30 })));
    await assign(g, g.caio);

    const board = await g.leaderboard.execute({
      actorId: g.ana.user.id.value,
      seasonId: g.seasonId,
    });

    expect(board.clans).toEqual([
      expect.objectContaining({ name: 'Dragão', totalXp: 100, position: 1, colorHex: '#00FF00' }),
      expect.objectContaining({ name: 'Fênix', totalXp: 30, position: 2 }),
    ]);
    expect(board.members.map((m) => [m.name, m.seasonXp, m.position])).toEqual([
      ['Bia', 100, 1],
      ['Caio', 30, 2],
      ['Ana', 0, 3],
      ['Davi', 0, 4],
    ]);
    expect(board.members[1]).toMatchObject({
      isWeeklyLeader: true,
      rank: 'NOVICE',
      clanId: g.fenix.id.value,
    });
    expect(board.clans.map((c) => [c.memberCount, c.crestUrl])).toEqual([
      [2, null],
      [2, null],
    ]);
    const crest = `seasons/${g.seasonId}/crests/${g.newId()}.png`;
    g.fenix.changeCrest(CrestKey.create(crest, g.seasonId));
    const withCrest = await g.leaderboard.execute({
      actorId: g.ana.user.id.value,
      seasonId: g.seasonId,
    });
    expect(withCrest.clans.find((c) => c.name === 'Fênix')?.crestUrl).toBe(
      `https://storage.test/get/${crest}?expires=600`,
    );
    const asOrganizer = await g.leaderboard.execute({
      actorId: g.organizer.id.value,
      seasonId: g.seasonId,
    });
    expect(asOrganizer.clans).toHaveLength(2);
  });

  it('limits members to 50 and enforces season scope', async () => {
    const g = await buildGame();
    for (let i = 0; i < 52; i += 1) await g.addPlayer(`Extra${i}`, g.fenix);
    const board = await g.leaderboard.execute({
      actorId: g.ana.user.id.value,
      seasonId: g.seasonId,
    });
    expect(board.members).toHaveLength(50);
    const outsider = await g.addUser('Zed');
    await expect(
      g.leaderboard.execute({ actorId: outsider.id.value, seasonId: g.seasonId }),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN_SEASON_SCOPE',
    });
    await expect(
      g.leaderboard.execute({ actorId: g.ana.user.id.value, seasonId: g.newId() }),
    ).rejects.toMatchObject({
      code: 'SEASON_NOT_FOUND',
    });
  });
});

describe('GetPlayerProgressUseCase', () => {
  it('reports counters, rank progress, leader/token state and clan color', async () => {
    const g = await buildGame();
    await g.approveAs(await g.submit(g.ana, await g.newQuest({ baseXp: 1500 })));
    await assign(g, g.ana);

    const p = await g.progress.execute({ actorId: g.ana.user.id.value, seasonId: g.seasonId });

    expect(p).toEqual({
      memberId: g.ana.member.id.value,
      seasonXp: 1500,
      weeklyXp: 1500,
      historicalXp: 1500,
      rank: 'EXPLORER',
      nextRank: 'STRATEGIST',
      nextRankXp: 3000,
      progressPercent: 25,
      isWeeklyLeader: true,
      tokenAvailable: true,
      yellowCardPending: false,
      redCardUntil: null,
      clanId: g.fenix.id.value,
      clanColorHex: '#FF0000',
    });
    await g.grantToken.execute({
      actorId: g.ana.user.id.value,
      seasonId: g.seasonId,
      targetMemberId: g.caio.member.id.value,
      reason: 'Ajudou muito o time',
    });
    expect(
      (await g.progress.execute({ actorId: g.ana.user.id.value, seasonId: g.seasonId }))
        .tokenAvailable,
    ).toBe(false);
  });

  it('shows card state, hides an elapsed red card and has no token for non-leaders', async () => {
    const g = await buildGame();
    await g.issueYellow.execute({
      actorId: g.organizer.id.value,
      memberId: g.caio.member.id.value,
      reason: 'Comportamento inadequado',
    });
    const until = new Date(g.clock.now().getTime() + DAY);
    await g.issueRed.execute({
      actorId: g.organizer.id.value,
      memberId: g.bia.member.id.value,
      reason: 'Comportamento inadequado',
      suspendedUntil: until.toISOString(),
    });
    const caio = await g.progress.execute({ actorId: g.caio.user.id.value, seasonId: g.seasonId });
    expect(caio).toMatchObject({
      yellowCardPending: true,
      tokenAvailable: false,
      progressPercent: 0,
      nextRank: 'EXPLORER',
    });
    const bia = await g.progress.execute({ actorId: g.bia.user.id.value, seasonId: g.seasonId });
    expect(bia.redCardUntil).toBe(until.toISOString());
    g.clock.advance(2 * DAY);
    expect(
      (await g.progress.execute({ actorId: g.bia.user.id.value, seasonId: g.seasonId }))
        .redCardUntil,
    ).toBeNull();
  });

  it('is max rank aware and rejects non-members', async () => {
    const g = await buildGame();
    await g.adjustXp.execute({
      actorId: g.organizer.id.value,
      seasonId: g.seasonId,
      target: 'MEMBER',
      targetId: g.davi.member.id.value,
      delta: 20000,
      reason: 'Bonus por participacao',
    });
    expect(
      await g.progress.execute({ actorId: g.davi.user.id.value, seasonId: g.seasonId }),
    ).toMatchObject({
      rank: 'LEGEND',
      nextRank: null,
      nextRankXp: null,
      progressPercent: 100,
    });
    await expect(
      g.progress.execute({ actorId: g.organizer.id.value, seasonId: g.seasonId }),
    ).rejects.toMatchObject({
      code: 'NOT_A_MEMBER',
    });
    await expect(
      g.progress.execute({ actorId: g.ana.user.id.value, seasonId: g.newId() }),
    ).rejects.toMatchObject({
      code: 'SEASON_NOT_FOUND',
    });
  });
});

describe('GetXpLedgerUseCase', () => {
  const seed = async (g: Game, n: number) => {
    for (let i = 0; i < n; i += 1) {
      g.clock.advance(1000);
      await g.adjustXp.execute({
        actorId: g.organizer.id.value,
        seasonId: g.seasonId,
        target: 'MEMBER',
        targetId: (i % 2 === 0 ? g.ana : g.bia).member.id.value,
        delta: i + 1,
        reason: 'Bonus por participacao',
      });
    }
  };

  it('paginates newest first with actor names for the organizer, filtering by member or clan', async () => {
    const g = await buildGame();
    await seed(g, 25);
    const base = { actorId: g.organizer.id.value, seasonId: g.seasonId };
    const p1 = await g.getLedger.execute(base);
    expect(p1.items).toHaveLength(20);
    expect(p1.items[0]).toMatchObject({
      amount: 25,
      actorName: 'Org',
      type: 'MANUAL_ADJUSTMENT',
      memberId: g.ana.member.id.value,
    });
    expect(p1.items[0]!.appliedAmounts).toEqual({
      season: 25,
      weekly: 25,
      clan: 25,
      historical: 25,
    });
    const p2 = await g.getLedger.execute({ ...base, cursor: p1.nextCursor! });
    expect(p2.items).toHaveLength(5);
    expect(p2.nextCursor).toBeNull();
    expect(new Set([...p1.items, ...p2.items].map((i) => i.entryId)).size).toBe(25);

    const byMember = await g.getLedger.execute({ ...base, memberId: g.bia.member.id.value });
    expect(byMember.items.every((i) => i.memberId === g.bia.member.id.value)).toBe(true);
    expect(byMember.items).toHaveLength(12);
    const byClan = await g.getLedger.execute({ ...base, clanId: g.fenix.id.value });
    expect(byClan.items.every((i) => i.clanId === g.fenix.id.value)).toBe(true);
    await expect(g.getLedger.execute({ ...base, cursor: '%%%' })).rejects.toMatchObject({
      code: 'INVALID_CURSOR',
    });
  });

  it('participants only see their own clan', async () => {
    const g = await buildGame();
    await seed(g, 4);
    const base = { seasonId: g.seasonId, actorId: g.ana.user.id.value };
    const mine = await g.getLedger.execute(base);
    expect(mine.items.map((i) => i.clanId)).toEqual([g.fenix.id.value, g.fenix.id.value]);
    expect((await g.getLedger.execute({ ...base, clanId: g.fenix.id.value })).items).toHaveLength(
      2,
    );
    expect(
      (await g.getLedger.execute({ ...base, memberId: g.caio.member.id.value })).items,
    ).toHaveLength(0);
    await expect(g.getLedger.execute({ ...base, clanId: g.dragao.id.value })).rejects.toMatchObject(
      {
        code: 'FORBIDDEN_SEASON_SCOPE',
      },
    );
    await expect(
      g.getLedger.execute({ ...base, memberId: g.bia.member.id.value }),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN_SEASON_SCOPE',
    });
    await expect(g.getLedger.execute({ ...base, memberId: g.newId() })).rejects.toMatchObject({
      code: 'FORBIDDEN_SEASON_SCOPE',
    });
  });
});

describe('leader changes do not overwrite concurrent card state (lost update)', () => {
  const staleCopy = (m: SeasonMember): SeasonMember =>
    SeasonMember.restore(m.id, {
      seasonId: m.seasonId,
      userId: m.userId,
      clanId: m.clanId,
      seasonXp: m.seasonXp,
      weeklyXp: m.weeklyXp,
      isWeeklyLeader: m.isWeeklyLeader,
      yellowCardPending: false,
      redCardUntil: null,
      joinedAt: m.joinedAt,
    });

  it('rollover only flips is_weekly_leader', async () => {
    const g = await buildGame();
    await assign(g, g.ana);
    await g.adjustXp.execute({
      actorId: g.organizer.id.value,
      seasonId: g.seasonId,
      target: 'MEMBER',
      targetId: g.caio.member.id.value,
      delta: 20,
      reason: 'Bonus por participacao',
    });
    memberOf(g, g.ana).receiveYellowCard(); // emitido apos o snapshot do rollover
    memberOf(g, g.caio).receiveYellowCard();
    const real = g.members.findBySeason.bind(g.members);
    jest
      .spyOn(g.members, 'findBySeason')
      .mockImplementation(async (id) => (await real(id)).map(staleCopy));
    const saveSpy = jest.spyOn(g.members, 'save');
    await g.rollover.execute({ seasonId: g.seasonId });
    expect(saveSpy).not.toHaveBeenCalled();
    expect(memberOf(g, g.caio).isWeeklyLeader).toBe(true);
    expect(memberOf(g, g.ana).isWeeklyLeader).toBe(false);
    expect(memberOf(g, g.caio).yellowCardPending).toBe(true);
    expect(memberOf(g, g.ana).yellowCardPending).toBe(true);
  });

  it('manual assignment only flips is_weekly_leader', async () => {
    const g = await buildGame();
    await assign(g, g.ana);
    memberOf(g, g.ana).receiveYellowCard();
    memberOf(g, g.caio).receiveYellowCard();
    const real = g.members.findBySeason.bind(g.members);
    jest
      .spyOn(g.members, 'findBySeason')
      .mockImplementation(async (id) => (await real(id)).map(staleCopy));
    await assign(g, g.caio);
    expect(memberOf(g, g.caio).isWeeklyLeader).toBe(true);
    expect(memberOf(g, g.ana).isWeeklyLeader).toBe(false);
    expect(memberOf(g, g.ana).yellowCardPending).toBe(true);
    expect(memberOf(g, g.caio).yellowCardPending).toBe(true);
  });
});
