import { ExpireRedCardUseCase } from '../src/modules/arbitration/application/use-cases/expire-red-card.use-case';
import { RolloverWeekUseCase } from '../src/modules/progression/application/use-cases/rollover-week.use-case';
import { UniqueEntityId } from '../src/shared/domain/value-objects/unique-entity-id.vo';
import { createTestApp, type TestApp } from './support/create-test-app';
import { DAY, setupGame, type GameSetup, type Who } from './support/game-setup';

describe('arbitration + progression + avatars (e2e, CA1-CA13)', () => {
  let t: TestApp;
  let g: GameSetup;
  const newId = (): string => UniqueEntityId.create().value;
  const submissionIds = {} as Record<'clan' | 'anaQ1' | 'caioQ1', string>;
  const questIds = {} as Record<'q1' | 'clan' | 'q3' | 'q4', string>;
  const eventNames = () => t.notifier.names();

  beforeAll(async () => {
    t = await createTestApp();
    g = await setupGame(t);
    questIds.q1 = await g.newQuest({ baseXp: 100, title: 'Q1 individual' });
    questIds.clan = await g.newQuest({ scope: 'CLAN_COLLECTIVE', baseXp: 200, title: 'Q2 cla' });
    questIds.q3 = await g.newQuest({ baseXp: 50, title: 'Missão três' });
    questIds.q4 = await g.newQuest({ baseXp: 40, title: 'Missão quatro' });
  });
  afterAll(async () => {
    await t.app.close();
  });

  it('CA2: only the weekly leader submits clan quests; a second active submission is 409', async () => {
    const submitClan = (who: Who) =>
      g
        .http()
        .post(`/api/quests/${questIds.clan}/submissions`)
        .set(...g.auth(who))
        .send({ evidenceKeys: [] });
    // setupGame ja designou Ana (Fenix) e Bia (Dragao) antes de ativar (R18')
    expect((await submitClan('caio').expect(403)).body.code).toBe('NOT_WEEKLY_LEADER');

    // organizer designates the 1st-week leader; participants cannot
    await g
      .http()
      .post(`/api/seasons/${g.seasonId}/clans/${g.fenix}/leader`)
      .set(...g.auth('ana'))
      .send({ memberId: g.memberIds.ana })
      .expect(403);
    await g
      .assignLeader(g.fenix, 'ana')
      .expect(200, { clanId: g.fenix, leaderUserId: g.userIds.ana });
    expect(eventNames()).toContain('leaderChanged');
    await g.assignLeader(g.dragao, 'caio').expect(422); // Caio nao e do Dragao
    await g.assignLeader(newId(), 'ana').expect(404);

    submissionIds.clan = (await submitClan('ana').expect(201)).body.submissionId as string;
    expect((await submitClan('ana').expect(409)).body.code).toBe('ALREADY_SUBMITTED');
    expect((await submitClan('caio').expect(403)).body.code).toBe('NOT_WEEKLY_LEADER');
  });

  it('pending queue: organizer only, FIFO with enrichment', async () => {
    t.clock.advance(1000);
    submissionIds.anaQ1 = await g.submit('ana', questIds.q1);
    t.clock.advance(1000);
    submissionIds.caioQ1 = await g.submit('caio', questIds.q1);

    const list = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/submissions/pending`)
      .set(...g.auth('org'))
      .expect(200);
    expect(list.body.items.map((i: { submissionId: string }) => i.submissionId)).toEqual([
      submissionIds.clan,
      submissionIds.anaQ1,
      submissionIds.caioQ1,
    ]);
    expect(list.body.items[1]).toMatchObject({
      questTitle: 'Q1 individual',
      authorName: 'Ana',
      clanName: 'Fênix',
      authorSuspended: false,
      evidenceCount: 0,
    });
    expect(list.body.nextCursor).toBeNull();
    const clanOnly = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/submissions/pending?scope=CLAN_COLLECTIVE`)
      .set(...g.auth('org'))
      .expect(200);
    expect(clanOnly.body.items).toHaveLength(1);
    await g
      .http()
      .get(`/api/seasons/${g.seasonId}/submissions/pending`)
      .set(...g.auth('ana'))
      .expect(403);
    await g
      .http()
      .get(`/api/seasons/${g.seasonId}/submissions/pending?scope=X`)
      .set(...g.auth('org'))
      .expect(400);
    await g.http().get(`/api/seasons/${g.seasonId}/submissions/pending`).expect(401);
  });

  it('CA3: approving a clan quest credits only Clan.totalXp', async () => {
    const res = await g.approve(submissionIds.clan).expect(200);
    expect(res.body).toMatchObject({
      status: 'APPROVED',
      baseXpAwarded: 200,
      clanBonusAwarded: 0,
      promotedTo: null,
    });
    const board = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/leaderboard`)
      .set(...g.auth('bia'))
      .expect(200);
    expect(board.body.clans[0]).toMatchObject({ name: 'Fênix', totalXp: 200, position: 1 });
    expect(board.body.members.every((m: { seasonXp: number }) => m.seasonXp === 0)).toBe(true);
    expect(eventNames()).toEqual(expect.arrayContaining(['xpAwarded', 'leaderboardUpdated']));
  });

  it('CA4: bonus above the cap or without justification is 422; a valid bonus lands in the ledger with its justification', async () => {
    const over = await g
      .approve(submissionIds.anaQ1, { bonusXp: 51, bonusJustification: 'Trabalho excepcional' })
      .expect(422);
    expect(over.body.code).toBe('BONUS_EXCEEDS_CAP');
    const noJustification = await g.approve(submissionIds.anaQ1, { bonusXp: 10 }).expect(422);
    expect(noJustification.body.code).toBe('BONUS_JUSTIFICATION_REQUIRED');
    await g.approve(submissionIds.anaQ1, { bonusXp: -1 }).expect(400);
    await g.approve(submissionIds.anaQ1, { bonusXp: 5, extra: 'x' }).expect(400);

    t.notifier.events.length = 0;
    const ok = await g
      .approve(submissionIds.anaQ1, { bonusXp: 50, bonusJustification: 'Trabalho excepcional' })
      .expect(200);
    expect(ok.body).toMatchObject({ status: 'APPROVED', baseXpAwarded: 100, bonusXpAwarded: 50 });
    expect(eventNames()).toEqual(['xpAwarded', 'xpAwarded', 'leaderboardUpdated']);

    const ledger = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/ledger?memberId=${g.memberIds.ana}`)
      .set(...g.auth('org'))
      .expect(200);
    const bonus = ledger.body.items.find(
      (i: { type: string }) => i.type === 'SUBMISSION_EXCELLENCE_BONUS',
    );
    expect(bonus).toMatchObject({
      amount: 50,
      reason: 'Trabalho excepcional',
      referenceType: 'SUBMISSION',
      referenceId: submissionIds.anaQ1,
      actorName: 'Org',
    });
    expect(bonus.buckets).toEqual(['SEASON', 'WEEKLY', 'CLAN', 'HISTORICAL']);

    const submission = await g
      .http()
      .get(`/api/submissions/${submissionIds.anaQ1}`)
      .set(...g.auth('ana'))
      .expect(200);
    expect(submission.body).toMatchObject({
      status: 'APPROVED',
      bonusXpAwarded: 50,
      bonusJustification: 'Trabalho excepcional',
      authorMemberId: g.memberIds.ana,
    });
    // missao de cla: o autor e o lider que enviou, sem depender do nome (homonimos)
    const clanSubmission = await g
      .http()
      .get(`/api/submissions/${submissionIds.clan}`)
      .set(...g.auth('org'))
      .expect(200);
    expect(clanSubmission.body).toMatchObject({
      scope: 'CLAN_COLLECTIVE',
      authorMemberId: g.memberIds.ana,
    });
  });

  it('CA10: the last eligible clan member completing on time triggers the engagement bonus once', async () => {
    const res = await g.approve(submissionIds.caioQ1).expect(200);
    expect(res.body).toMatchObject({ baseXpAwarded: 100, clanBonusAwarded: 100 });
    const ledger = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/ledger?clanId=${g.fenix}`)
      .set(...g.auth('org'))
      .expect(200);
    expect(
      ledger.body.items.filter((i: { type: string }) => i.type === 'CLAN_FULL_ENGAGEMENT_BONUS'),
    ).toHaveLength(1);
    await g.approve(submissionIds.caioQ1).expect(409); // SUBMISSION_NOT_PENDING
    const board = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/leaderboard`)
      .set(...g.auth('ana'))
      .expect(200);
    expect(board.body.clans.find((c: { name: string }) => c.name === 'Fênix').totalXp).toBe(
      200 + 150 + 100 + 100,
    );
  });

  it('CA5: a pending yellow card voids the next individual approval (0 XP, CARD_VOID) and is consumed', async () => {
    const card = await g
      .http()
      .post(`/api/seasons/${g.seasonId}/cards`)
      .set(...g.auth('org'))
      .send({ memberId: g.memberIds.bia, type: 'YELLOW', reason: 'Comportamento inadequado' })
      .expect(201);
    expect(card.body).toMatchObject({ type: 'YELLOW' });
    await g
      .http()
      .post(`/api/seasons/${g.seasonId}/cards`)
      .set(...g.auth('org'))
      .send({ memberId: g.memberIds.bia, type: 'YELLOW', reason: 'Comportamento inadequado' })
      .expect(409);
    const before = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/me/progress`)
      .set(...g.auth('bia'))
      .expect(200);
    expect(before.body.yellowCardPending).toBe(true);

    const q3 = await g.submit('bia', questIds.q3);
    const voided = await g
      .approve(q3, { bonusXp: 5, bonusJustification: 'Trabalho excepcional' })
      .expect(200);
    expect(voided.body).toMatchObject({
      status: 'VOIDED_BY_CARD',
      baseXpAwarded: 0,
      bonusXpAwarded: 0,
    });
    const progress = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/me/progress`)
      .set(...g.auth('bia'))
      .expect(200);
    expect(progress.body).toMatchObject({ seasonXp: 0, yellowCardPending: false });
    const ledger = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/ledger?memberId=${g.memberIds.bia}`)
      .set(...g.auth('bia'))
      .expect(200);
    expect(ledger.body.items).toEqual([
      expect.objectContaining({ type: 'CARD_VOID', amount: 0, referenceId: q3 }),
    ]);
    const cards = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/cards?memberId=${g.memberIds.bia}`)
      .set(...g.auth('bia'))
      .expect(200);
    expect(cards.body.items[0]).toMatchObject({
      type: 'YELLOW',
      status: 'CONSUMED',
      consumedBySubmissionId: q3,
    });

    const q4 = await g.submit('bia', questIds.q4);
    expect((await g.approve(q4).expect(200)).body).toMatchObject({
      status: 'APPROVED',
      baseXpAwarded: 40,
    });
  });

  it('CA6: a red card blocks submission and approval until it expires (lazy), then job emits card:expired', async () => {
    const q3 = await g.submit('davi', questIds.q3); // pendente antes do vermelho
    const until = g.iso(2);
    t.notifier.events.length = 0;
    const red = await g
      .http()
      .post(`/api/seasons/${g.seasonId}/cards`)
      .set(...g.auth('org'))
      .send({
        memberId: g.memberIds.davi,
        type: 'RED',
        reason: 'Comportamento inadequado',
        suspendedUntil: until,
      })
      .expect(201);
    expect(red.body).toMatchObject({ type: 'RED', suspendedUntil: until });
    expect(eventNames()).toEqual(['cardIssued']);

    const blockedSubmit = await g
      .http()
      .post(`/api/quests/${questIds.q4}/submissions`)
      .set(...g.auth('davi'))
      .send({ evidenceKeys: [] })
      .expect(403);
    expect(blockedSubmit.body.code).toBe('MEMBER_SUSPENDED');
    expect((await g.approve(q3).expect(403)).body.code).toBe('MEMBER_SUSPENDED');
    const quest = await g
      .http()
      .get(`/api/quests/${questIds.q4}`)
      .set(...g.auth('davi'))
      .expect(200);
    expect(quest.body).toMatchObject({ canSubmit: false, blockReason: 'MEMBER_SUSPENDED' });
    const progress = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/me/progress`)
      .set(...g.auth('davi'))
      .expect(200);
    expect(progress.body.redCardUntil).toBe(until);

    // rejeicao e permitida durante a suspensao
    await g
      .http()
      .post(`/api/submissions/${q3}/reject`)
      .set(...g.auth('org'))
      .send({ feedback: 'Faltou a evidencia' })
      .expect(200);

    t.clock.advance(3 * DAY); // passa o suspendedUntil, sem acao manual
    const again = await g.submit('davi', questIds.q3); // reenvio apos REJECTED
    expect((await g.approve(again).expect(200)).body).toMatchObject({
      status: 'APPROVED',
      baseXpAwarded: 50,
    });

    t.notifier.events.length = 0;
    const out = await t.app
      .get(ExpireRedCardUseCase)
      .execute({ cardId: red.body.cardId as string });
    expect(out).toMatchObject({ status: 'EXPIRED', expired: true });
    expect(t.notifier.events).toEqual([
      {
        name: 'cardExpired',
        event: {
          seasonId: g.seasonId,
          cardId: red.body.cardId,
          memberId: g.memberIds.davi,
          userId: g.userIds.davi,
        },
      },
    ]);
    const cards = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/cards`)
      .set(...g.auth('org'))
      .expect(200);
    expect(cards.body.items.find((c: { type: string }) => c.type === 'RED')).toMatchObject({
      status: 'EXPIRED',
    });
  });

  it('card validation: period, reason, ids, roles', async () => {
    const issue = (who: Who, body: object) =>
      g
        .http()
        .post(`/api/seasons/${g.seasonId}/cards`)
        .set(...g.auth(who))
        .send(body);
    const base = { memberId: g.memberIds.caio, type: 'RED', reason: 'Comportamento inadequado' };
    expect((await issue('org', { ...base, suspendedUntil: g.iso(-1) }).expect(422)).body.code).toBe(
      'INVALID_SUSPENSION_PERIOD',
    );
    expect((await issue('org', { ...base, suspendedUntil: g.iso(31) }).expect(422)).body.code).toBe(
      'INVALID_SUSPENSION_PERIOD',
    );
    expect((await issue('org', base).expect(422)).body.code).toBe('INVALID_SUSPENSION_PERIOD');
    expect(
      (await issue('org', { ...base, suspendedUntil: g.iso(1), reason: 'curto' }).expect(422)).body
        .code,
    ).toBe('INVALID_REASON');
    await issue('org', { ...base, memberId: 'x', suspendedUntil: g.iso(1) }).expect(400);
    await issue('org', { ...base, type: 'BLUE' }).expect(400);
    await issue('org', { ...base, memberId: newId(), suspendedUntil: g.iso(1) }).expect(404);
    await issue('ana', { ...base, suspendedUntil: g.iso(1) }).expect(403);
    await g
      .http()
      .get(`/api/seasons/${g.seasonId}/cards?memberId=${g.memberIds.bia}`)
      .set(...g.auth('ana'))
      .expect(403);
    await g
      .http()
      .get(`/api/seasons/${g.seasonId}/cards`)
      .set(...g.auth('zed'))
      .expect(403);
  });

  it('CA3/CA12: crossing 1000 historical XP promotes the rank (event) and unlocks avatar items', async () => {
    t.notifier.events.length = 0;
    const adj = await g
      .http()
      .post(`/api/seasons/${g.seasonId}/xp-adjustments`)
      .set(...g.auth('org'))
      .send({
        target: 'MEMBER',
        targetId: g.memberIds.ana,
        delta: 1000,
        reason: 'Bonus por participacao',
      })
      .expect(201);
    expect(adj.body).toMatchObject({ appliedAmount: 1000 });
    expect(eventNames()).toEqual(['xpAwarded', 'leaderboardUpdated', 'rankPromoted']);
    expect(t.notifier.events[2]!.event).toMatchObject({
      userId: g.userIds.ana,
      from: 'NOVICE',
      to: 'EXPLORER',
    });
    const me = await g
      .http()
      .get('/api/me')
      .set(...g.auth('ana'))
      .expect(200);
    expect(me.body).toMatchObject({ rank: 'EXPLORER', historicalXp: 1000 + 100 + 50 + 0 });

    const avatar = {
      body: 'body-02',
      hair: 'hair-03',
      hairColor: '#112233',
      outfit: 'outfit-explorer',
      accessories: ['acc-compass'],
      frame: 'frame-bronze',
    };
    const put = (who: Who, body: object) =>
      g
        .http()
        .put('/api/me/avatar')
        .set(...g.auth(who))
        .send(body);
    const saved = await put('ana', avatar).expect(200);
    // CA-V1: a resposta e normalizada com os slots da V1.1
    expect(JSON.parse(saved.body.avatarConfigJson)).toEqual({
      ...avatar,
      face: 'face-01',
      marking: null,
      headwear: null,
      cape: null,
      eyeColor: '#5B3A1A',
      clothColor: 'clan',
    });
    expect(
      (
        await g
          .http()
          .get('/api/me')
          .set(...g.auth('ana'))
          .expect(200)
      ).body.avatarConfigJson,
    ).toBe(saved.body.avatarConfigJson);
    expect((await put('caio', avatar).expect(403)).body.code).toBe('ITEM_LOCKED');
    expect((await put('ana', { ...avatar, body: 'nope' }).expect(422)).body.code).toBe(
      'ITEM_NOT_FOUND',
    );
    await put('ana', { ...avatar, hairColor: 'red' }).expect(422);
    expect((await put('ana', { ...avatar, hairColor: '#12345' }).expect(422)).body.code).toBe(
      'INVALID_COLOR',
    );
    expect((await put('ana', { ...avatar, eyeColor: 'clan' }).expect(422)).body.code).toBe(
      'INVALID_COLOR',
    );
    expect((await put('ana', { ...avatar, hairColor: 'hc-gold' }).expect(403)).body.code).toBe(
      'ITEM_LOCKED',
    );
    expect((await put('ana', { ...avatar, eyeColor: 'hc-gold' }).expect(422)).body.code).toBe(
      'ITEM_NOT_FOUND',
    );
    const withColors = await put('ana', {
      ...avatar,
      hairColor: '#aabbcc',
      eyeColor: 'ec-amber',
      clothColor: 'clan',
    }).expect(200);
    expect(JSON.parse(withColors.body.avatarConfigJson)).toMatchObject({
      hairColor: '#AABBCC',
      eyeColor: 'ec-amber',
      clothColor: 'clan',
    });
    await put('ana', { body: 'body-01' }).expect(400);
    await g.http().put('/api/me/avatar').send(avatar).expect(401);

    const catalog = await g
      .http()
      .get('/api/avatars/catalog')
      .set(...g.auth('ana'))
      .expect(200);
    const item = (id: string) =>
      (catalog.body.items as { itemId: string; unlocked: boolean }[]).find((i) => i.itemId === id)!;
    expect(item('outfit-explorer')).toMatchObject({
      slot: 'outfit',
      requiredRank: 'EXPLORER',
      unlocked: true,
    });
    expect(item('outfit-strategist').unlocked).toBe(false);
    expect(catalog.body.items).toHaveLength(95);
    expect(item('ec-amber')).toMatchObject({ slot: 'eyeColor', unlocked: true });
    expect(item('hc-gold').unlocked).toBe(false);
    expect(item('cc-arcane')).toMatchObject({ slot: 'clothColor', unlocked: false });
    const caioCatalog = await g
      .http()
      .get('/api/avatars/catalog')
      .set(...g.auth('caio'))
      .expect(200);
    expect(
      caioCatalog.body.items.find((i: { itemId: string }) => i.itemId === 'outfit-explorer')
        .unlocked,
    ).toBe(false);
    await g.http().get('/api/avatars/catalog').expect(401);
  });

  it('CA9: negative adjustments floor at zero, report the applied value and keep historicalXp', async () => {
    const before = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/me/progress`)
      .set(...g.auth('bia'))
      .expect(200);
    const adj = await g
      .http()
      .post(`/api/seasons/${g.seasonId}/xp-adjustments`)
      .set(...g.auth('org'))
      .send({
        target: 'MEMBER',
        targetId: g.memberIds.bia,
        delta: -99_999,
        reason: 'Penalidade por infracao',
      })
      .expect(201);
    expect(adj.body.appliedAmount).toBe(-before.body.seasonXp);
    const after = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/me/progress`)
      .set(...g.auth('bia'))
      .expect(200);
    expect(after.body).toMatchObject({
      seasonXp: 0,
      weeklyXp: 0,
      historicalXp: before.body.historicalXp,
    });
    const clan = await g
      .http()
      .post(`/api/seasons/${g.seasonId}/xp-adjustments`)
      .set(...g.auth('org'))
      .send({ target: 'CLAN', targetId: g.dragao, delta: -99_999, reason: 'Penalidade coletiva' })
      .expect(201);
    expect(clan.body.appliedAmount).toBeLessThanOrEqual(0);
    const check = (body: object, status: number) =>
      g
        .http()
        .post(`/api/seasons/${g.seasonId}/xp-adjustments`)
        .set(...g.auth('org'))
        .send(body)
        .expect(status);
    const base = {
      target: 'MEMBER',
      targetId: g.memberIds.bia,
      delta: 5,
      reason: 'Bonus por participacao',
    };
    expect((await check({ ...base, delta: 0 }, 422)).body.code).toBe('INVALID_XP_DELTA');
    expect((await check({ ...base, reason: 'curto' }, 422)).body.code).toBe('INVALID_REASON');
    await check({ ...base, target: 'USER' }, 400);
    await check({ ...base, delta: 1.5 }, 400);
    await check({ ...base, targetId: newId() }, 404);
    await g
      .http()
      .post(`/api/seasons/${g.seasonId}/xp-adjustments`)
      .set(...g.auth('ana'))
      .send(base)
      .expect(403);
  });

  it('R19: the leader grants one recognition token per leadership to a clan colleague', async () => {
    const token = (who: Who, body: object) =>
      g
        .http()
        .post(`/api/seasons/${g.seasonId}/recognition-tokens`)
        .set(...g.auth(who))
        .send(body);
    const grant = { targetMemberId: g.memberIds.caio, reason: 'Ajudou muito o time' };
    const before = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/me/progress`)
      .set(...g.auth('ana'))
      .expect(200);
    expect(before.body).toMatchObject({ isWeeklyLeader: true, tokenAvailable: true });
    expect(
      (
        await token('caio', {
          targetMemberId: g.memberIds.ana,
          reason: 'Ajudou muito o time',
        }).expect(403)
      ).body.code,
    ).toBe('NOT_WEEKLY_LEADER');
    expect(
      (await token('ana', { ...grant, targetMemberId: g.memberIds.ana }).expect(422)).body.code,
    ).toBe('CANNOT_TARGET_SELF');
    expect(
      (await token('ana', { ...grant, targetMemberId: g.memberIds.bia }).expect(422)).body.code,
    ).toBe('TARGET_NOT_IN_CLAN');
    await token('org', grant).expect(403);
    const ok = await token('ana', grant).expect(201);
    expect(ok.body).toMatchObject({ amount: 25 });
    expect((await token('ana', grant).expect(409)).body.code).toBe('TOKEN_ALREADY_USED');
    expect(
      (
        await g
          .http()
          .get(`/api/seasons/${g.seasonId}/me/progress`)
          .set(...g.auth('ana'))
          .expect(200)
      ).body.tokenAvailable,
    ).toBe(false);
    const entry = t.ledger.items.find((e) => e.type === 'RECOGNITION_TOKEN')!;
    expect(entry.buckets.toArray()).toEqual(['SEASON', 'HISTORICAL']);
    expect(entry.id.value).toBe(ok.body.entryId);
  });

  it('CA11: weekly rollover elects by weekly XP, resets it, emits leader:changed and is idempotent', async () => {
    await g
      .http()
      .post(`/api/seasons/${g.seasonId}/xp-adjustments`)
      .set(...g.auth('org'))
      .send({
        target: 'MEMBER',
        targetId: g.memberIds.caio,
        delta: 2000,
        reason: 'Bonus por participacao',
      })
      .expect(201);
    t.clock.set('2026-03-16T10:00:00Z'); // segunda
    t.notifier.events.length = 0;
    const rollover = t.app.get(RolloverWeekUseCase);
    const out = await rollover.execute({ seasonId: g.seasonId });
    expect(out.weekStart).toBe('2026-03-16T03:00:00.000Z');
    expect(out.leaders.find((l) => l.clanId === g.fenix)).toEqual({
      clanId: g.fenix,
      userId: g.userIds.caio,
      changed: true,
    });
    expect(eventNames().filter((n) => n === 'leaderChanged').length).toBeGreaterThanOrEqual(1);
    const board = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/leaderboard`)
      .set(...g.auth('ana'))
      .expect(200);
    const flags = Object.fromEntries(
      board.body.members.map((m: { name: string; isWeeklyLeader: boolean }) => [
        m.name,
        m.isWeeklyLeader,
      ]),
    );
    expect(flags).toMatchObject({ Caio: true, Ana: false });
    const progress = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/me/progress`)
      .set(...g.auth('caio'))
      .expect(200);
    expect(progress.body).toMatchObject({
      weeklyXp: 0,
      isWeeklyLeader: true,
      tokenAvailable: true,
    });
    expect(t.logs.items.filter((l) => l.source === 'AUTO')).toHaveLength(2);

    t.notifier.events.length = 0;
    expect((await rollover.execute({ seasonId: g.seasonId })).leaders).toEqual([]);
    expect(t.notifier.events).toHaveLength(0);
  });

  it('CA7: for every counter, the sum of ledger applied* equals the counter value', async () => {
    const sum = (
      pick: (e: (typeof t.ledger.items)[number]) => number,
      match: (e: (typeof t.ledger.items)[number]) => boolean,
    ) => t.ledger.items.filter(match).reduce((acc, e) => acc + pick(e), 0);
    for (const who of ['ana', 'caio', 'bia', 'davi'] as const) {
      const member = t.members.items.get(g.memberIds[who])!;
      expect(
        sum(
          (e) => e.applied.season,
          (e) => e.memberId?.value === member.id.value,
        ),
      ).toBe(member.seasonXp);
      const user = t.users.items.get(g.userIds[who])!;
      expect(
        sum(
          (e) => e.applied.historical,
          (e) => e.userId?.value === user.id.value,
        ),
      ).toBe(user.historicalXp);
    }
    for (const clanId of [g.fenix, g.dragao]) {
      expect(
        sum(
          (e) => e.applied.clan,
          (e) => e.clanId?.value === clanId,
        ),
      ).toBe(t.clans.items.get(clanId)!.totalXp);
    }
    // weeklyXp: o ledger inteiro soma o que foi creditado desde a virada (zerada sem ledger)
    expect(t.ledger.items.length).toBeGreaterThan(10);
    // nao existe rota de update/delete do ledger
    for (const method of ['put', 'patch', 'delete'] as const) {
      const server = g.http();
      await server[method](`/api/seasons/${g.seasonId}/ledger`)
        .set(...g.auth('org'))
        .expect(404);
    }
    await g
      .http()
      .delete(`/api/ledger/${newId()}`)
      .set(...g.auth('org'))
      .expect(404);
  });

  it('ledger endpoint: pagination, participant scope and errors', async () => {
    for (let i = 0; i < 8; i += 1) {
      t.clock.advance(1000);
      await g
        .http()
        .post(`/api/seasons/${g.seasonId}/xp-adjustments`)
        .set(...g.auth('org'))
        .send({ target: 'CLAN', targetId: g.dragao, delta: 1, reason: 'Ajuste de paginacao' })
        .expect(201);
    }
    const page1 = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/ledger`)
      .set(...g.auth('org'))
      .expect(200);
    expect(page1.body.items).toHaveLength(20);
    expect(page1.body.nextCursor).toEqual(expect.any(String));
    const page2 = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/ledger?cursor=${page1.body.nextCursor}`)
      .set(...g.auth('org'))
      .expect(200);
    expect(page2.body.items.length).toBeGreaterThan(0);
    const mine = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/ledger`)
      .set(...g.auth('bia'))
      .expect(200);
    expect(mine.body.items.every((i: { clanId: string }) => i.clanId === g.dragao)).toBe(true);
    await g
      .http()
      .get(`/api/seasons/${g.seasonId}/ledger?clanId=${g.fenix}`)
      .set(...g.auth('bia'))
      .expect(403);
    await g
      .http()
      .get(`/api/seasons/${g.seasonId}/ledger`)
      .set(...g.auth('zed'))
      .expect(403);
    await g
      .http()
      .get(`/api/seasons/${newId()}/ledger`)
      .set(...g.auth('org'))
      .expect(404);
    await g
      .http()
      .get(`/api/seasons/${g.seasonId}/ledger?cursor=bad`)
      .set(...g.auth('org'))
      .expect(422);
    await g
      .http()
      .get(`/api/seasons/${g.seasonId}/ledger?memberId=bad`)
      .set(...g.auth('org'))
      .expect(400);
  });

  it('progress/leaderboard authorization', async () => {
    await g
      .http()
      .get(`/api/seasons/${g.seasonId}/me/progress`)
      .set(...g.auth('org'))
      .expect(403); // PART only
    await g
      .http()
      .get(`/api/seasons/${g.seasonId}/me/progress`)
      .set(...g.auth('zed'))
      .expect(403);
    await g
      .http()
      .get(`/api/seasons/${g.seasonId}/leaderboard`)
      .set(...g.auth('zed'))
      .expect(403);
    await g.http().get(`/api/seasons/${g.seasonId}/leaderboard`).expect(401);
    const org = await g
      .http()
      .get(`/api/seasons/${g.seasonId}/leaderboard`)
      .set(...g.auth('org'))
      .expect(200);
    expect(org.body.members).toHaveLength(4);
    await g
      .http()
      .post(`/api/submissions/${newId()}/approve`)
      .set(...g.auth('ana'))
      .send({})
      .expect(403);
    await g
      .http()
      .post(`/api/submissions/${newId()}/approve`)
      .set(...g.auth('org'))
      .send({})
      .expect(404);
    await g
      .http()
      .post('/api/submissions/bad/approve')
      .set(...g.auth('org'))
      .send({})
      .expect(400);
    await g
      .http()
      .post(`/api/submissions/${newId()}/reject`)
      .set(...g.auth('org'))
      .send({ feedback: 'curto' })
      .expect(422);
  });

  it('CA13: after closing the season, evaluations fail with SEASON_NOT_ACTIVE', async () => {
    const pending = await g.submit('caio', questIds.q4);
    await g
      .http()
      .post(`/api/seasons/${g.seasonId}/close`)
      .set(...g.auth('org'))
      .expect(200);
    expect((await g.approve(pending).expect(409)).body.code).toBe('SEASON_NOT_ACTIVE');
    const reject = await g
      .http()
      .post(`/api/submissions/${pending}/reject`)
      .set(...g.auth('org'))
      .send({ feedback: 'Faltou a evidencia' })
      .expect(409);
    expect(reject.body.code).toBe('SEASON_NOT_ACTIVE');
    await g
      .http()
      .post(`/api/seasons/${g.seasonId}/cards`)
      .set(...g.auth('org'))
      .send({ memberId: g.memberIds.ana, type: 'YELLOW', reason: 'Comportamento inadequado' })
      .expect(409);
    await g
      .http()
      .post(`/api/seasons/${g.seasonId}/xp-adjustments`)
      .set(...g.auth('org'))
      .send({ target: 'CLAN', targetId: g.fenix, delta: 5, reason: 'Bonus por participacao' })
      .expect(409);
  });
});
