import { buildGame, type Game } from '../../../../testing/game-fixture';
import { SeasonMember } from '../../../seasons/domain/season-member.entity';

const DAY = 86_400_000;
const memberOf = (g: Game, p: { member: { id: { value: string } } }) =>
  g.members.items.get(p.member.id.value)!;
const ledgerFor = (g: Game, submissionId: string) =>
  g.ledger.items.filter((e) => e.referenceId.value === submissionId);

describe('ApproveSubmissionUseCase', () => {
  it('approves an individual quest crediting the 4 counters, ledger and realtime (CA3)', async () => {
    const g = await buildGame();
    const quest = await g.newQuest({ baseXp: 100 });
    const sub = await g.submit(g.ana, quest);

    const out = await g.approveAs(sub);

    expect(out).toMatchObject({
      status: 'APPROVED',
      baseXpAwarded: 100,
      bonusXpAwarded: 0,
      clanBonusAwarded: 0,
      promotedTo: null,
    });
    expect(memberOf(g, g.ana)).toMatchObject({ seasonXp: 100, weeklyXp: 100 });
    expect(g.clans.items.get(g.fenix.id.value)!.totalXp).toBe(100);
    expect(g.users.items.get(g.ana.user.id.value)!.historicalXp).toBe(100);
    const [entry] = ledgerFor(g, sub.id.value);
    expect(entry).toMatchObject({ type: 'SUBMISSION_APPROVED', amount: 100 });
    expect(entry!.applied).toEqual({ season: 100, weekly: 100, clan: 100, historical: 100 });
    expect(entry!.buckets.toArray()).toEqual(['SEASON', 'WEEKLY', 'CLAN', 'HISTORICAL']);
    expect(g.notifier.names()).toEqual(['xpAwarded', 'leaderboardUpdated']);
    expect(g.notifier.events[1]!.event).toEqual({
      seasonId: g.seasonId,
      clans: [{ clanId: g.fenix.id.value, totalXp: 100 }],
      members: [{ memberId: g.ana.member.id.value, seasonXp: 100 }],
    });
  });

  it('credits an excellence bonus with its own ledger entry carrying the justification (CA4)', async () => {
    const g = await buildGame();
    const sub = await g.submit(g.ana, await g.newQuest({ baseXp: 100 }));

    const out = await g.approveAs(sub, { bonusXp: 50, bonusJustification: 'Trabalho excepcional' });

    expect(out).toMatchObject({ baseXpAwarded: 100, bonusXpAwarded: 50 });
    const entries = ledgerFor(g, sub.id.value);
    expect(entries.map((e) => e.type)).toEqual([
      'SUBMISSION_APPROVED',
      'SUBMISSION_EXCELLENCE_BONUS',
    ]);
    expect(entries[1]).toMatchObject({ amount: 50, reason: 'Trabalho excepcional' });
    expect(memberOf(g, g.ana).seasonXp).toBe(150);
    expect(g.submissions.items.get(sub.id.value)).toMatchObject({
      bonusJustification: 'Trabalho excepcional',
      status: 'APPROVED',
    });
    expect(g.notifier.names().filter((n) => n === 'xpAwarded')).toHaveLength(2);
  });

  it('respects the quest-level cap override and min(percent, fixed) (R9)', async () => {
    const g = await buildGame({ maxBonusXp: 20 });
    const sub = await g.submit(g.ana, await g.newQuest({ baseXp: 100 }));
    await expect(
      g.approveAs(sub, { bonusXp: 21, bonusJustification: 'Trabalho excepcional' }),
    ).rejects.toMatchObject({ code: 'BONUS_EXCEEDS_CAP' });
    const sub2 = await g.submit(g.caio, await g.newQuest({ baseXp: 100, maxBonusPercent: 10 }));
    await expect(
      g.approveAs(sub2, { bonusXp: 11, bonusJustification: 'Trabalho excepcional' }),
    ).rejects.toMatchObject({ code: 'BONUS_EXCEEDS_CAP' });
    await expect(
      g.approveAs(sub2, { bonusXp: 10, bonusJustification: 'Trabalho excepcional' }),
    ).resolves.toMatchObject({ bonusXpAwarded: 10 });
  });

  it('fails on an invalid bonus without changing anything (CA4)', async () => {
    const g = await buildGame();
    const sub = await g.submit(g.ana, await g.newQuest({ baseXp: 100 }));
    await expect(
      g.approveAs(sub, { bonusXp: 51, bonusJustification: 'Trabalho excepcional' }),
    ).rejects.toMatchObject({ code: 'BONUS_EXCEEDS_CAP' });
    await expect(g.approveAs(sub, { bonusXp: 10 })).rejects.toMatchObject({
      code: 'BONUS_JUSTIFICATION_REQUIRED',
    });
    expect(g.submissions.items.get(sub.id.value)!.status).toBe('PENDING');
    expect(g.ledger.items).toHaveLength(0);
    expect(memberOf(g, g.ana).seasonXp).toBe(0);
    expect(g.notifier.events).toHaveLength(0);
  });

  it('applies the late penalty only to the base (CA8)', async () => {
    const g = await buildGame();
    const sub = await g.submit(g.ana, await g.newQuest({ baseXp: 100 }), { isLate: true });
    const out = await g.approveAs(sub, { bonusXp: 50, bonusJustification: 'Trabalho excepcional' });
    expect(out).toMatchObject({ baseXpAwarded: 80, bonusXpAwarded: 50 });
  });

  it('credits only Clan.totalXp for clan quests (R6)', async () => {
    const g = await buildGame();
    const quest = await g.newQuest({ scope: 'CLAN_COLLECTIVE', baseXp: 200 });
    const sub = await g.submit(g.ana, quest);
    const out = await g.approveAs(sub);
    expect(out.clanBonusAwarded).toBe(0);
    expect(g.clans.items.get(g.fenix.id.value)!.totalXp).toBe(200);
    expect(memberOf(g, g.ana)).toMatchObject({ seasonXp: 0, weeklyXp: 0 });
    expect(g.users.items.get(g.ana.user.id.value)!.historicalXp).toBe(0);
    const [entry] = ledgerFor(g, sub.id.value);
    expect(entry!.buckets.toArray()).toEqual(['CLAN']);
    expect(entry!.memberId).toBeNull();
    expect(g.notifier.events[0]!.event).toMatchObject({
      memberId: null,
      userId: null,
      amount: 200,
    });
  });

  it('promotes the rank when crossing a threshold and emits rank:promoted (CA3/CA12)', async () => {
    const g = await buildGame();
    const sub = await g.submit(g.ana, await g.newQuest({ baseXp: 1000 }));
    const out = await g.approveAs(sub);
    expect(out.promotedTo).toBe('EXPLORER');
    expect(g.users.items.get(g.ana.user.id.value)!.rank.value).toBe('EXPLORER');
    expect(g.notifier.names()).toEqual(['xpAwarded', 'leaderboardUpdated', 'rankPromoted']);
    expect(g.notifier.events[2]!.event).toEqual({
      seasonId: g.seasonId,
      userId: g.ana.user.id.value,
      from: 'NOVICE',
      to: 'EXPLORER',
      historicalXp: 1000,
    });
  });

  it('reports a single promotion from the first to the last rank when base and bonus both cross', async () => {
    const g = await buildGame({ maxBonusPercent: 100 });
    const sub = await g.submit(g.ana, await g.newQuest({ baseXp: 900 }));
    // 900 (NOVICE) + 150 de bonus => 1050 (EXPLORER): so o bonus promove
    const out = await g.approveAs(sub, {
      bonusXp: 150,
      bonusJustification: 'Trabalho excepcional',
    });
    expect(out.promotedTo).toBe('EXPLORER');
    expect(g.notifier.names().filter((n) => n === 'rankPromoted')).toHaveLength(1);
  });

  it('consumes a pending yellow card: VOIDED_BY_CARD, 0 XP, bonus annulled, CARD_VOID ledger (CA5)', async () => {
    const g = await buildGame();
    const quest = await g.newQuest({ baseXp: 100 });
    const first = await g.submit(g.ana, quest); // enviada ANTES do cartao
    const { cardId } = await g.issueYellow.execute({
      actorId: g.organizer.id.value,
      memberId: g.ana.member.id.value,
      reason: 'Comportamento inadequado',
    });
    g.notifier.events.length = 0;

    const out = await g.approveAs(first, {
      bonusXp: 20,
      bonusJustification: 'Trabalho excepcional',
    });

    expect(out).toMatchObject({ status: 'VOIDED_BY_CARD', baseXpAwarded: 0, bonusXpAwarded: 0 });
    expect(memberOf(g, g.ana)).toMatchObject({ seasonXp: 0, yellowCardPending: false });
    const entries = ledgerFor(g, first.id.value);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ type: 'CARD_VOID', amount: 0 });
    expect(entries[0]!.applied).toEqual({ season: 0, weekly: 0, clan: 0, historical: 0 });
    const card = g.cards.items.get(cardId)!;
    expect(card).toMatchObject({ status: 'CONSUMED' });
    expect(card.consumedBySubmissionId?.equals(first.id)).toBe(true);
    expect(g.notifier.events).toHaveLength(0); // nada mudou nos contadores

    // a aprovacao seguinte pontua normalmente
    const second = await g.submit(g.ana, await g.newQuest({ baseXp: 70 }));
    await expect(g.approveAs(second)).resolves.toMatchObject({
      status: 'APPROVED',
      baseXpAwarded: 70,
    });
    expect(memberOf(g, g.ana).seasonXp).toBe(70);
  });

  it('a yellow card is not consumed by clan quests nor by rejections (R10)', async () => {
    const g = await buildGame();
    await g.issueYellow.execute({
      actorId: g.organizer.id.value,
      memberId: g.ana.member.id.value,
      reason: 'Comportamento inadequado',
    });
    const clanSub = await g.submit(g.ana, await g.newQuest({ scope: 'CLAN_COLLECTIVE' }));
    await expect(g.approveAs(clanSub)).resolves.toMatchObject({ status: 'APPROVED' });
    const indiv = await g.submit(g.ana, await g.newQuest());
    await g.reject.execute({
      actorId: g.organizer.id.value,
      submissionId: indiv.id.value,
      feedback: 'Faltou a evidencia',
    });
    expect(memberOf(g, g.ana).yellowCardPending).toBe(true);
  });

  it('blocks approval while the author has an active red card and works after it ends (CA6)', async () => {
    const g = await buildGame();
    const sub = await g.submit(g.ana, await g.newQuest());
    const until = new Date(g.clock.now().getTime() + 2 * DAY);
    await g.issueRed.execute({
      actorId: g.organizer.id.value,
      memberId: g.ana.member.id.value,
      reason: 'Comportamento inadequado',
      suspendedUntil: until.toISOString(),
    });
    await expect(g.approveAs(sub)).rejects.toMatchObject({ code: 'MEMBER_SUSPENDED' });
    expect(g.submissions.items.get(sub.id.value)!.status).toBe('PENDING');

    g.clock.set(new Date(until.getTime() + 1));
    await expect(g.approveAs(sub)).resolves.toMatchObject({ status: 'APPROVED' });
  });

  it('rejects invalid evaluations (state, ownership, season status, unknown ids)', async () => {
    const g = await buildGame();
    const sub = await g.submit(g.ana, await g.newQuest());
    await expect(g.approveAs(sub, { actorId: g.ana.user.id.value })).rejects.toMatchObject({
      code: 'FORBIDDEN_SEASON_SCOPE',
    });
    await expect(
      g.approve.execute({ actorId: g.organizer.id.value, submissionId: g.newId() }),
    ).rejects.toMatchObject({ code: 'SUBMISSION_NOT_FOUND' });
    await expect(g.approveAs(sub, { feedback: 'x'.repeat(1001) })).rejects.toMatchObject({
      code: 'INVALID_FEEDBACK',
    });
    await g.approveAs(sub, { feedback: '  bom trabalho  ' });
    expect(g.submissions.items.get(sub.id.value)!.feedback).toBe('bom trabalho');
    await expect(g.approveAs(sub)).rejects.toMatchObject({ code: 'SUBMISSION_NOT_PENDING' });

    const other = await g.submit(g.caio, await g.newQuest());
    g.season.close(g.clock.now());
    await expect(g.approveAs(other)).rejects.toMatchObject({ code: 'SEASON_NOT_ACTIVE' }); // CA13
  });

  it('a double approval grants XP once (second attempt finds it not pending)', async () => {
    const g = await buildGame();
    const sub = await g.submit(g.ana, await g.newQuest({ baseXp: 100 }));
    const results = await Promise.allSettled([g.approveAs(sub), g.approveAs(sub)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(memberOf(g, g.ana).seasonXp).toBe(100);
  });

  describe('clan full engagement bonus (R12, CA10)', () => {
    it('awards once, only to Clan.totalXp, when the last eligible member completes on time', async () => {
      const g = await buildGame({ clanFullBonusXp: 100 });
      const quest = await g.newQuest({ baseXp: 50 });
      const a = await g.submit(g.ana, quest);
      const c = await g.submit(g.caio, quest);

      expect((await g.approveAs(a)).clanBonusAwarded).toBe(0);
      const last = await g.approveAs(c);

      expect(last.clanBonusAwarded).toBe(100);
      expect(g.clans.items.get(g.fenix.id.value)!.totalXp).toBe(50 + 50 + 100);
      expect(memberOf(g, g.ana).seasonXp).toBe(50); // so Clan.totalXp
      const bonus = g.ledger.items.filter((e) => e.type === 'CLAN_FULL_ENGAGEMENT_BONUS');
      expect(bonus).toHaveLength(1);
      expect(bonus[0]).toMatchObject({ amount: 100, referenceType: 'QUEST' });
      expect(bonus[0]!.referenceId.value).toBe(quest.id.value);
      expect(bonus[0]!.buckets.toArray()).toEqual(['CLAN']);
      expect(g.bonuses.items).toEqual([
        { questId: quest.id.value, clanId: g.fenix.id.value, ledgerEntryId: bonus[0]!.id.value },
      ]);
      // reavaliar nao duplica (idempotente por missao+cla)
      const again = await g.submit(g.caio, quest).catch(() => null);
      expect(again).toBeNull(); // submissao ativa unica
      expect(g.ledger.items.filter((e) => e.type === 'CLAN_FULL_ENGAGEMENT_BONUS')).toHaveLength(1);
    });

    it('a late member prevents the bonus', async () => {
      const g = await buildGame();
      const quest = await g.newQuest();
      await g.approveAs(await g.submit(g.ana, quest));
      const out = await g.approveAs(await g.submit(g.caio, quest, { isLate: true }));
      expect(out.clanBonusAwarded).toBe(0);
      expect(g.bonuses.items).toHaveLength(0);
    });

    it('VOIDED_BY_CARD counts as completed', async () => {
      const g = await buildGame();
      const quest = await g.newQuest();
      await g.issueYellow.execute({
        actorId: g.organizer.id.value,
        memberId: g.caio.member.id.value,
        reason: 'Comportamento inadequado',
      });
      await g.approveAs(await g.submit(g.ana, quest));
      const out = await g.approveAs(await g.submit(g.caio, quest)); // anulada pelo amarelo
      expect(out.status).toBe('VOIDED_BY_CARD');
      expect(out.clanBonusAwarded).toBe(100);
    });

    it('excludes members who joined after the deadline or were suspended at the deadline', async () => {
      const g = await buildGame();
      const deadline = new Date(g.clock.now().getTime() + 7 * DAY);
      const quest = await g.newQuest({ deadline });
      const late = await g.addPlayer('Edu', g.fenix, new Date(deadline.getTime() + 1000));
      void late;
      // caio suspenso no prazo: RED emitido agora (<= deadline) ate depois do prazo (> deadline)
      await g.issueRed.execute({
        actorId: g.organizer.id.value,
        memberId: g.caio.member.id.value,
        reason: 'Comportamento inadequado',
        suspendedUntil: new Date(deadline.getTime() + DAY).toISOString(),
      });
      const out = await g.approveAs(await g.submit(g.ana, quest));
      expect(out.clanBonusAwarded).toBe(100); // so Ana e elegivel
    });

    it('does not award to a clan without eligible members, with a zero bonus, or for clan quests', async () => {
      const g = await buildGame({ clanFullBonusXp: 0 });
      const quest = await g.newQuest();
      await g.approveAs(await g.submit(g.ana, quest));
      const out = await g.approveAs(await g.submit(g.caio, quest));
      expect(out.clanBonusAwarded).toBe(0);

      const g2 = await buildGame();
      const clanQuest = await g2.newQuest({ scope: 'CLAN_COLLECTIVE' });
      expect((await g2.approveAs(await g2.submit(g2.ana, clanQuest))).clanBonusAwarded).toBe(0);

      const g3 = await buildGame();
      // todos os membros do cla entraram depois do prazo => ninguem elegivel
      const q3 = await g3.newQuest({ deadline: new Date('2026-03-11T00:00:00Z') });
      for (const m of [g3.ana, g3.caio]) {
        const stored = g3.members.items.get(m.member.id.value)!;
        g3.members.items.set(
          stored.id.value,
          SeasonMember.restore(stored.id, {
            seasonId: stored.seasonId,
            userId: stored.userId,
            clanId: stored.clanId,
            seasonXp: 0,
            weeklyXp: 0,
            isWeeklyLeader: false,
            yellowCardPending: false,
            redCardUntil: null,
            joinedAt: new Date('2026-03-20T00:00:00Z'),
          }),
        );
      }
      const s3 = await g3.submit(g3.ana, q3);
      expect((await g3.approveAs(s3)).clanBonusAwarded).toBe(0);
    });
  });
});

describe('RejectSubmissionUseCase', () => {
  it('rejects with feedback, moves no XP and allows a new submission (R14)', async () => {
    const g = await buildGame();
    const quest = await g.newQuest();
    const sub = await g.submit(g.ana, quest);
    const out = await g.reject.execute({
      actorId: g.organizer.id.value,
      submissionId: sub.id.value,
      feedback: '  Faltou a evidencia  ',
    });
    expect(out).toEqual({ submissionId: sub.id.value, status: 'REJECTED' });
    const stored = g.submissions.items.get(sub.id.value)!;
    expect(stored).toMatchObject({
      feedback: 'Faltou a evidencia',
      status: 'REJECTED',
      activeKey: null,
    });
    expect(g.ledger.items).toHaveLength(0);
    await expect(g.submit(g.ana, quest)).resolves.toBeDefined(); // reenvio liberado
  });

  it('validates feedback, state, ownership and season status', async () => {
    const g = await buildGame();
    const sub = await g.submit(g.ana, await g.newQuest());
    const call = (over: object = {}) =>
      g.reject.execute({
        actorId: g.organizer.id.value,
        submissionId: sub.id.value,
        feedback: 'Faltou a evidencia',
        ...over,
      });
    await expect(call({ feedback: 'curto' })).rejects.toMatchObject({ code: 'INVALID_FEEDBACK' });
    await expect(call({ submissionId: g.newId() })).rejects.toMatchObject({
      code: 'SUBMISSION_NOT_FOUND',
    });
    await expect(call({ actorId: g.ana.user.id.value })).rejects.toMatchObject({
      code: 'FORBIDDEN_SEASON_SCOPE',
    });
    await call();
    await expect(call()).rejects.toMatchObject({ code: 'SUBMISSION_NOT_PENDING' });
    const other = await g.submit(g.caio, await g.newQuest());
    g.season.close(g.clock.now());
    await expect(call({ submissionId: other.id.value })).rejects.toMatchObject({
      code: 'SEASON_NOT_ACTIVE',
    });
  });

  it('is allowed for a suspended author', async () => {
    const g = await buildGame();
    const sub = await g.submit(g.ana, await g.newQuest());
    await g.issueRed.execute({
      actorId: g.organizer.id.value,
      memberId: g.ana.member.id.value,
      reason: 'Comportamento inadequado',
      suspendedUntil: new Date(g.clock.now().getTime() + DAY).toISOString(),
    });
    await expect(
      g.reject.execute({
        actorId: g.organizer.id.value,
        submissionId: sub.id.value,
        feedback: 'Faltou a evidencia',
      }),
    ).resolves.toMatchObject({ status: 'REJECTED' });
  });
});

describe('IssueYellowCardUseCase', () => {
  const issue = (g: Game, over: object = {}) =>
    g.issueYellow.execute({
      actorId: g.organizer.id.value,
      memberId: g.ana.member.id.value,
      reason: 'Comportamento inadequado',
      ...over,
    });

  it('issues a yellow card, sets the flag and emits card:issued with the reason', async () => {
    const g = await buildGame();
    const out = await issue(g);
    expect(out).toMatchObject({ type: 'YELLOW', issuedAt: g.clock.now().toISOString() });
    expect(memberOf(g, g.ana).yellowCardPending).toBe(true);
    expect(g.notifier.events).toEqual([
      {
        name: 'cardIssued',
        event: {
          seasonId: g.seasonId,
          cardId: out.cardId,
          memberId: g.ana.member.id.value,
          userId: g.ana.user.id.value,
          type: 'YELLOW',
          suspendedUntil: null,
          reason: 'Comportamento inadequado',
        },
      },
    ]);
  });

  it('refuses a second pending yellow and invalid requests', async () => {
    const g = await buildGame();
    await issue(g);
    await expect(issue(g)).rejects.toMatchObject({ code: 'YELLOW_CARD_ALREADY_PENDING' });
    await expect(issue(g, { reason: 'curto' })).rejects.toMatchObject({ code: 'INVALID_REASON' });
    await expect(issue(g, { memberId: g.newId() })).rejects.toMatchObject({
      code: 'MEMBER_NOT_FOUND',
    });
    await expect(
      issue(g, { seasonId: g.newId(), memberId: g.caio.member.id.value }),
    ).rejects.toMatchObject({
      code: 'MEMBER_NOT_FOUND',
    });
    await expect(
      issue(g, { actorId: g.ana.user.id.value, memberId: g.caio.member.id.value }),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN_SEASON_SCOPE',
    });
    g.season.close(g.clock.now());
    await expect(issue(g, { memberId: g.caio.member.id.value })).rejects.toMatchObject({
      code: 'SEASON_NOT_ACTIVE',
    });
  });

  it('after the yellow is consumed a new one can be issued', async () => {
    const g = await buildGame();
    await issue(g);
    await g.approveAs(await g.submit(g.ana, await g.newQuest()));
    await expect(issue(g)).resolves.toBeDefined();
  });
});

describe('IssueRedCardUseCase', () => {
  const issue = (g: Game, over: object = {}) =>
    g.issueRed.execute({
      actorId: g.organizer.id.value,
      memberId: g.ana.member.id.value,
      reason: 'Comportamento inadequado',
      suspendedUntil: new Date(g.clock.now().getTime() + 3 * DAY).toISOString(),
      ...over,
    });

  it('suspends the member, schedules the expiry and emits card:issued', async () => {
    const g = await buildGame();
    const until = new Date(g.clock.now().getTime() + 3 * DAY);
    const out = await issue(g);
    expect(out).toMatchObject({ type: 'RED', suspendedUntil: until.toISOString() });
    expect(memberOf(g, g.ana).redCardUntil).toEqual(until);
    expect(g.expiryScheduler.scheduled).toEqual([{ cardId: out.cardId, suspendedUntil: until }]);
    expect(g.notifier.events[0]).toMatchObject({
      name: 'cardIssued',
      event: {
        type: 'RED',
        suspendedUntil: until.toISOString(),
        reason: 'Comportamento inadequado',
      },
    });
    expect(g.notifier.events).toHaveLength(1);
  });

  it('removes the leadership and emits leader:changed with a null user', async () => {
    const g = await buildGame();
    await g.assignLeader.execute({
      actorId: g.organizer.id.value,
      seasonId: g.seasonId,
      clanId: g.fenix.id.value,
      memberId: g.ana.member.id.value,
    });
    g.notifier.events.length = 0;
    await issue(g);
    expect(memberOf(g, g.ana).isWeeklyLeader).toBe(false);
    expect(g.notifier.names()).toEqual(['cardIssued', 'leaderChanged']);
    expect(g.notifier.events[1]!.event).toMatchObject({
      clanId: g.fenix.id.value,
      userId: null,
      weekStart: '2026-03-09T03:00:00.000Z',
    });
  });

  it('keeps the greater suspension when a second red card is shorter (R11)', async () => {
    const g = await buildGame();
    const long = new Date(g.clock.now().getTime() + 10 * DAY);
    await issue(g, { suspendedUntil: long.toISOString() });
    await issue(g, { suspendedUntil: new Date(g.clock.now().getTime() + DAY).toISOString() });
    expect(memberOf(g, g.ana).redCardUntil).toEqual(long);
    expect(g.cards.items.size).toBe(2);
  });

  it('validates the suspension period, reason, scope and season', async () => {
    const g = await buildGame();
    const now = g.clock.now().getTime();
    for (const suspendedUntil of [
      new Date(now).toISOString(),
      new Date(now + 31 * DAY).toISOString(),
      'nope',
      '',
    ]) {
      await expect(issue(g, { suspendedUntil })).rejects.toMatchObject({
        code: 'INVALID_SUSPENSION_PERIOD',
      });
    }
    await expect(issue(g, { reason: 'curto' })).rejects.toMatchObject({ code: 'INVALID_REASON' });
    await expect(issue(g, { memberId: g.newId() })).rejects.toMatchObject({
      code: 'MEMBER_NOT_FOUND',
    });
    await expect(issue(g, { actorId: g.bia.user.id.value })).rejects.toMatchObject({
      code: 'FORBIDDEN_SEASON_SCOPE',
    });
    g.season.close(g.clock.now());
    await expect(issue(g)).rejects.toMatchObject({ code: 'SEASON_NOT_ACTIVE' });
  });
});

describe('ExpireRedCardUseCase', () => {
  const issueRed = (g: Game, days: number) =>
    g.issueRed.execute({
      actorId: g.organizer.id.value,
      memberId: g.ana.member.id.value,
      reason: 'Comportamento inadequado',
      suspendedUntil: new Date(g.clock.now().getTime() + days * DAY).toISOString(),
    });

  it('expires after the deadline and emits card:expired once (CA6)', async () => {
    const g = await buildGame();
    const { cardId } = await issueRed(g, 2);
    g.notifier.events.length = 0;

    expect(await g.expireRed.execute({ cardId })).toEqual({
      cardId,
      status: 'ACTIVE',
      expired: false,
    });
    expect(g.notifier.events).toHaveLength(0);

    g.clock.advance(2 * DAY);
    expect(await g.expireRed.execute({ cardId })).toEqual({
      cardId,
      status: 'EXPIRED',
      expired: true,
    });
    expect(g.notifier.events).toEqual([
      {
        name: 'cardExpired',
        event: {
          seasonId: g.seasonId,
          cardId,
          memberId: g.ana.member.id.value,
          userId: g.ana.user.id.value,
        },
      },
    ]);
    // idempotente
    expect(await g.expireRed.execute({ cardId })).toMatchObject({
      status: 'EXPIRED',
      expired: false,
    });
    expect(g.notifier.events).toHaveLength(1);
  });

  it('marks the card EXPIRED but does not emit while a later red card still suspends the member', async () => {
    const g = await buildGame();
    const first = await issueRed(g, 1);
    await issueRed(g, 5);
    g.notifier.events.length = 0;
    g.clock.advance(2 * DAY);
    expect(await g.expireRed.execute({ cardId: first.cardId })).toMatchObject({ expired: true });
    expect(g.notifier.events).toHaveLength(0);
    expect(memberOf(g, g.ana).isSuspended(g.clock.now())).toBe(true);
  });

  it('ignores unknown cards and yellow cards', async () => {
    const g = await buildGame();
    expect(await g.expireRed.execute({ cardId: g.newId() })).toMatchObject({
      status: 'NOT_FOUND',
      expired: false,
    });
    const yellow = await g.issueYellow.execute({
      actorId: g.organizer.id.value,
      memberId: g.ana.member.id.value,
      reason: 'Comportamento inadequado',
    });
    expect(await g.expireRed.execute({ cardId: yellow.cardId })).toMatchObject({
      status: 'ACTIVE',
      expired: false,
    });
  });
});

describe('ListMemberCardsUseCase', () => {
  it('organizer sees every card (optionally by member); participants only their own', async () => {
    const g = await buildGame();
    const y = await g.issueYellow.execute({
      actorId: g.organizer.id.value,
      memberId: g.ana.member.id.value,
      reason: 'Comportamento inadequado',
    });
    await g.issueRed.execute({
      actorId: g.organizer.id.value,
      memberId: g.bia.member.id.value,
      reason: 'Outro comportamento',
      suspendedUntil: new Date(g.clock.now().getTime() + DAY).toISOString(),
    });
    const base = { seasonId: g.seasonId };
    const all = await g.listCards.execute({ ...base, actorId: g.organizer.id.value });
    expect(all.items).toHaveLength(2);
    const byMember = await g.listCards.execute({
      ...base,
      actorId: g.organizer.id.value,
      memberId: g.ana.member.id.value,
    });
    expect(byMember.items).toEqual([
      expect.objectContaining({
        cardId: y.cardId,
        memberName: 'Ana',
        type: 'YELLOW',
        status: 'ACTIVE',
        suspendedUntil: null,
      }),
    ]);
    const own = await g.listCards.execute({ ...base, actorId: g.ana.user.id.value });
    expect(own.items.map((i) => i.memberId)).toEqual([g.ana.member.id.value]);
    await expect(
      g.listCards.execute({
        ...base,
        actorId: g.ana.user.id.value,
        memberId: g.bia.member.id.value,
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
    await expect(
      g.listCards.execute({ ...base, actorId: (await g.addUser('Zed')).id.value }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
  });

  it('shows a consumed yellow and lazily shows an elapsed red as EXPIRED', async () => {
    const g = await buildGame();
    await g.issueYellow.execute({
      actorId: g.organizer.id.value,
      memberId: g.ana.member.id.value,
      reason: 'Comportamento inadequado',
    });
    const sub = await g.submit(g.ana, await g.newQuest());
    const approvedAt = g.clock.now().toISOString();
    await g.approveAs(sub);
    await g.issueRed.execute({
      actorId: g.organizer.id.value,
      memberId: g.ana.member.id.value,
      reason: 'Outro comportamento',
      suspendedUntil: new Date(g.clock.now().getTime() + DAY).toISOString(),
    });
    g.clock.advance(2 * DAY);
    const { items } = await g.listCards.execute({
      seasonId: g.seasonId,
      actorId: g.organizer.id.value,
    });
    expect(items.map((i) => [i.type, i.status]).sort()).toEqual([
      ['RED', 'EXPIRED'],
      ['YELLOW', 'CONSUMED'],
    ]);
    expect(items.find((i) => i.type === 'YELLOW')).toMatchObject({
      consumedBySubmissionId: sub.id.value,
      consumedAt: approvedAt,
    });
  });
});

describe('ListPendingSubmissionsUseCase', () => {
  it('lists PENDING submissions FIFO with enrichment, scope filter and cursor paging', async () => {
    const g = await buildGame();
    const q = await g.newQuest({ title: 'Individual' });
    const cq = await g.newQuest({ title: 'Coletiva', scope: 'CLAN_COLLECTIVE' });
    const s1 = await g.submit(g.ana, q);
    g.clock.advance(1000);
    const s2 = await g.submit(g.bia, q, { isLate: true });
    g.clock.advance(1000);
    const s3 = await g.submit(g.caio, cq);
    await g.reject.execute({
      actorId: g.organizer.id.value,
      submissionId: s2.id.value,
      feedback: 'Faltou a evidencia',
    });
    g.clock.advance(1000);
    const s4 = await g.submit(g.davi, q);
    await g.issueRed.execute({
      actorId: g.organizer.id.value,
      memberId: g.davi.member.id.value,
      reason: 'Comportamento inadequado',
      suspendedUntil: new Date(g.clock.now().getTime() + DAY).toISOString(),
    });

    const list = await g.listPending.execute({
      actorId: g.organizer.id.value,
      seasonId: g.seasonId,
    });
    expect(list.items.map((i) => i.submissionId)).toEqual([s1.id.value, s3.id.value, s4.id.value]);
    expect(list.items[0]).toMatchObject({
      questTitle: 'Individual',
      authorName: 'Ana',
      clanName: 'Fênix',
      scope: 'INDIVIDUAL_GLOBAL',
      evidenceCount: 0,
      authorSuspended: false,
      isLate: false,
    });
    expect(list.items[2]).toMatchObject({ authorSuspended: true, authorName: 'Davi' });
    expect(list.nextCursor).toBeNull();

    const onlyClan = await g.listPending.execute({
      actorId: g.organizer.id.value,
      seasonId: g.seasonId,
      scope: 'CLAN_COLLECTIVE',
    });
    expect(onlyClan.items.map((i) => i.questTitle)).toEqual(['Coletiva']);
  });

  it('paginates with an opaque cursor and validates input and ownership', async () => {
    const g = await buildGame();
    const q = await g.newQuest();
    const ids: string[] = [];
    const players = [g.ana, g.caio, g.bia, g.davi];
    for (let i = 0; i < 22; i += 1) {
      g.clock.advance(1000);
      const quest = i < 4 ? q : await g.newQuest();
      ids.push((await g.submit(players[i % 4]!, quest)).id.value);
    }
    const base = { actorId: g.organizer.id.value, seasonId: g.seasonId };
    const page1 = await g.listPending.execute(base);
    expect(page1.items).toHaveLength(20);
    expect(page1.nextCursor).not.toBeNull();
    const page2 = await g.listPending.execute({ ...base, cursor: page1.nextCursor! });
    expect([...page1.items, ...page2.items].map((i) => i.submissionId)).toEqual(ids);
    expect(page2.nextCursor).toBeNull();

    await expect(g.listPending.execute({ ...base, cursor: 'garbage' })).rejects.toMatchObject({
      code: 'INVALID_CURSOR',
    });
    await expect(g.listPending.execute({ ...base, scope: 'X' })).rejects.toMatchObject({
      code: 'INVALID_QUEST_SCOPE',
    });
    await expect(
      g.listPending.execute({ ...base, actorId: g.ana.user.id.value }),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN_SEASON_SCOPE',
    });
  });
});
