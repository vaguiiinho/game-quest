import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { buildQuestsFixture } from '../../testing/quests-fixture';

const newId = (): string => UniqueEntityId.create().value;

describe('CreateQuestUseCase', () => {
  it('creates a DRAFT quest of each scope with optional bonus overrides', async () => {
    const f = buildQuestsFixture();
    const out = await f.createQuest.execute({
      actorId: f.organizerId,
      seasonId: f.season.id,
      scope: 'CLAN_COLLECTIVE',
      title: 'Coletiva',
      description: '',
      baseXp: 50,
      deadline: '2026-03-20T00:00:00Z',
      allowLate: true,
      requiresEvidence: true,
      maxBonusPercent: 30,
      maxBonusXp: 10,
    });
    expect(out.status).toBe('DRAFT');
    const q = f.quests.items.get(out.questId)!;
    expect(q).toMatchObject({ allowLate: true, requiresEvidence: true });
    expect(q.maxBonusPercent?.value).toBe(30);
    expect(q.scope.isClan).toBe(true);
  });

  it('validates input and authorization', async () => {
    const f = buildQuestsFixture();
    const base = {
      actorId: f.organizerId,
      seasonId: f.season.id,
      scope: 'INDIVIDUAL_GLOBAL',
      title: 'Missão',
      description: 'd',
      baseXp: 10,
      deadline: '2026-03-20T00:00:00Z',
      allowLate: false,
      requiresEvidence: false,
    };
    const call = (over: object) => f.createQuest.execute({ ...base, ...over });
    await expect(call({ deadline: '2026-03-01T00:00:00Z' })).rejects.toMatchObject({
      code: 'DEADLINE_IN_PAST',
    });
    await expect(call({ deadline: 'nope' })).rejects.toMatchObject({ code: 'INVALID_DATE' });
    await expect(call({ baseXp: 0 })).rejects.toMatchObject({ code: 'INVALID_BASE_XP' });
    await expect(call({ scope: 'GLOBAL' })).rejects.toMatchObject({ code: 'INVALID_QUEST_SCOPE' });
    await expect(call({ title: 'a' })).rejects.toMatchObject({ code: 'INVALID_QUEST_TITLE' });
    await expect(call({ maxBonusPercent: 101 })).rejects.toMatchObject({
      code: 'INVALID_PERCENTAGE',
    });
    await expect(call({ seasonId: newId() })).rejects.toMatchObject({ code: 'SEASON_NOT_FOUND' });
    await expect(call({ actorId: f.ana.userId })).rejects.toMatchObject({
      code: 'FORBIDDEN_SEASON_SCOPE',
    });
    f.season.status = 'CLOSED';
    await expect(call({})).rejects.toMatchObject({ code: 'SEASON_CLOSED' });
  });
});

describe('UpdateQuestUseCase', () => {
  it('updates fields of a DRAFT quest and clears overrides with null', async () => {
    const f = buildQuestsFixture();
    const questId = await f.newQuest({ maxBonusPercent: 10, maxBonusXp: 5 }, false);
    await f.updateQuest.execute({
      actorId: f.organizerId,
      questId,
      scope: 'CLAN_COLLECTIVE',
      title: 'Outro título',
      description: 'nova',
      baseXp: 200,
      deadline: '2026-03-30T00:00:00Z',
      allowLate: true,
      requiresEvidence: true,
      maxBonusPercent: null,
      maxBonusXp: null,
    });
    const q = f.quests.items.get(questId)!;
    expect(q).toMatchObject({
      allowLate: true,
      requiresEvidence: true,
      maxBonusPercent: null,
      maxBonusXp: null,
    });
    expect([q.title.value, q.baseXp.value, q.scope.value]).toEqual([
      'Outro título',
      200,
      'CLAN_COLLECTIVE',
    ]);
    await f.updateQuest.execute({
      actorId: f.organizerId,
      questId,
      maxBonusPercent: 40,
      maxBonusXp: 8,
    });
    expect(q.maxBonusPercent?.value).toBe(40);
    expect(q.maxBonusXp?.value).toBe(8);
  });

  it('fails when not DRAFT, unknown, not owner, closed season or past deadline', async () => {
    const f = buildQuestsFixture();
    const published = await f.newQuest();
    await expect(
      f.updateQuest.execute({ actorId: f.organizerId, questId: published, title: 'Novo título' }),
    ).rejects.toMatchObject({ code: 'QUEST_NOT_DRAFT' });
    const draft = await f.newQuest({}, false);
    await expect(
      f.updateQuest.execute({ actorId: f.organizerId, questId: newId() }),
    ).rejects.toMatchObject({ code: 'QUEST_NOT_FOUND' });
    await expect(
      f.updateQuest.execute({ actorId: f.ana.userId, questId: draft }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
    await expect(
      f.updateQuest.execute({
        actorId: f.organizerId,
        questId: draft,
        deadline: '2026-01-01T00:00:00Z',
      }),
    ).rejects.toMatchObject({ code: 'DEADLINE_IN_PAST' });
    f.season.status = 'CLOSED';
    await expect(
      f.updateQuest.execute({ actorId: f.organizerId, questId: draft }),
    ).rejects.toMatchObject({ code: 'SEASON_CLOSED' });
  });
});

describe('PublishQuestUseCase (R5)', () => {
  it('publishes in ACTIVE or DRAFT seasons', async () => {
    const f = buildQuestsFixture();
    f.season.status = 'DRAFT';
    const questId = await f.newQuest({}, false);
    const out = await f.publishQuest.execute({ actorId: f.organizerId, questId });
    expect(out.publishedAt).toBe('2026-03-10T12:00:00.000Z');
    await expect(f.publishQuest.execute({ actorId: f.organizerId, questId })).rejects.toMatchObject(
      { code: 'QUEST_NOT_DRAFT' },
    );
  });

  it('fails with a stale deadline, closed season, unknown quest or foreign actor', async () => {
    const f = buildQuestsFixture();
    const questId = await f.newQuest({}, false);
    await expect(f.publishQuest.execute({ actorId: f.ana.userId, questId })).rejects.toMatchObject({
      code: 'FORBIDDEN_SEASON_SCOPE',
    });
    await expect(
      f.publishQuest.execute({ actorId: f.organizerId, questId: newId() }),
    ).rejects.toMatchObject({ code: 'QUEST_NOT_FOUND' });
    f.clock.set('2026-04-01T00:00:00Z');
    await expect(f.publishQuest.execute({ actorId: f.organizerId, questId })).rejects.toMatchObject(
      { code: 'DEADLINE_IN_PAST' },
    );
    f.season.status = 'CLOSED';
    await expect(f.publishQuest.execute({ actorId: f.organizerId, questId })).rejects.toMatchObject(
      { code: 'SEASON_CLOSED' },
    );
  });
});

describe('ListQuestsUseCase', () => {
  it('organizer sees drafts; participant sees only published with own/clan submission status', async () => {
    const f = buildQuestsFixture();
    const individual = await f.newQuest({ title: 'Individual' });
    const clan = await f.newQuest({
      title: 'Do clã',
      scope: 'CLAN_COLLECTIVE',
      deadline: '2026-03-18T12:00:00Z',
    });
    await f.newQuest({ title: 'Rascunho' }, false);

    const org = await f.listQuests.execute({ actorId: f.organizerId, seasonId: f.season.id });
    expect(org.items.map((i) => i.title)).toEqual(['Individual', 'Rascunho', 'Do clã']);
    expect(org.items.every((i) => i.mySubmissionStatus === null)).toBe(true);

    const sub = await f.submitIndividual.execute({
      actorId: f.ana.userId,
      questId: individual,
      evidenceKeys: [],
    });
    const clanSub = await f.submitClan.execute({
      actorId: f.ana.userId,
      questId: clan,
      evidenceKeys: [],
    });

    const asAna = await f.listQuests.execute({ actorId: f.ana.userId, seasonId: f.season.id });
    expect(asAna.items.map((i) => i.title)).toEqual(['Individual', 'Do clã']);
    expect(asAna.items[0]).toMatchObject({
      mySubmissionStatus: 'PENDING',
      mySubmissionId: sub.submissionId,
      deadline: '2026-03-17T12:00:00.000Z',
    });

    // colega de cla ve a entrega coletiva, mas nao a individual da Ana
    const asCaio = await f.listQuests.execute({ actorId: f.caio.userId, seasonId: f.season.id });
    expect(asCaio.items.map((i) => i.mySubmissionStatus)).toEqual([null, 'PENDING']);
    expect(asCaio.items[1]?.mySubmissionId).toBe(clanSub.submissionId);
    // outro cla nao ve nada
    const asBia = await f.listQuests.execute({ actorId: f.bia.userId, seasonId: f.season.id });
    expect(asBia.items.map((i) => i.mySubmissionStatus)).toEqual([null, null]);

    const filtered = await f.listQuests.execute({
      actorId: f.ana.userId,
      seasonId: f.season.id,
      scope: 'CLAN_COLLECTIVE',
    });
    expect(filtered.items.map((i) => i.title)).toEqual(['Do clã']);
  });

  it('enforces scope and validates filter', async () => {
    const f = buildQuestsFixture();
    await expect(
      f.listQuests.execute({ actorId: newId(), seasonId: f.season.id }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
    await expect(
      f.listQuests.execute({ actorId: f.organizerId, seasonId: newId() }),
    ).rejects.toMatchObject({ code: 'SEASON_NOT_FOUND' });
    await expect(
      f.listQuests.execute({ actorId: f.organizerId, seasonId: f.season.id, scope: 'X' }),
    ).rejects.toMatchObject({ code: 'INVALID_QUEST_SCOPE' });
  });
});

describe('GetQuestUseCase', () => {
  it('organizer sees drafts and cannot submit', async () => {
    const f = buildQuestsFixture();
    const questId = await f.newQuest({}, false);
    const out = await f.getQuest.execute({ actorId: f.organizerId, questId });
    expect(out).toMatchObject({
      questId,
      status: 'DRAFT',
      canSubmit: false,
      blockReason: null,
      baseXp: 100,
      publishedAt: null,
      maxBonusPercent: null,
    });
  });

  it('participant: hides drafts, reports canSubmit and the block reasons', async () => {
    const f = buildQuestsFixture();
    const draft = await f.newQuest({}, false);
    await expect(
      f.getQuest.execute({ actorId: f.ana.userId, questId: draft }),
    ).rejects.toMatchObject({ code: 'QUEST_NOT_FOUND' });

    const individual = await f.newQuest();
    expect(await f.getQuest.execute({ actorId: f.ana.userId, questId: individual })).toMatchObject({
      canSubmit: true,
      blockReason: null,
    });

    const clan = await f.newQuest({ scope: 'CLAN_COLLECTIVE' });
    expect(await f.getQuest.execute({ actorId: f.caio.userId, questId: clan })).toMatchObject({
      canSubmit: false,
      blockReason: 'NOT_WEEKLY_LEADER',
    });
    expect(await f.getQuest.execute({ actorId: f.ana.userId, questId: clan })).toMatchObject({
      canSubmit: true,
    });

    await f.submitIndividual.execute({
      actorId: f.ana.userId,
      questId: individual,
      evidenceKeys: [],
    });
    expect(await f.getQuest.execute({ actorId: f.ana.userId, questId: individual })).toMatchObject({
      canSubmit: false,
      blockReason: 'ALREADY_SUBMITTED',
    });
    await f.submitClan.execute({ actorId: f.ana.userId, questId: clan, evidenceKeys: [] });
    expect(await f.getQuest.execute({ actorId: f.ana.userId, questId: clan })).toMatchObject({
      blockReason: 'ALREADY_SUBMITTED',
    });

    f.clock.set('2026-03-18T00:00:00Z');
    expect(await f.getQuest.execute({ actorId: f.bia.userId, questId: individual })).toMatchObject({
      blockReason: 'DEADLINE_PASSED',
    });
    f.clock.set('2026-03-11T00:00:00Z');
    f.lookup.members.find((m) => m.userId === f.bia.userId)!.redCardUntil = new Date(
      '2026-03-12T00:00:00Z',
    );
    expect(await f.getQuest.execute({ actorId: f.bia.userId, questId: individual })).toMatchObject({
      blockReason: 'MEMBER_SUSPENDED',
    });
    f.season.status = 'CLOSED';
    expect(await f.getQuest.execute({ actorId: f.bia.userId, questId: individual })).toMatchObject({
      blockReason: 'SEASON_NOT_ACTIVE',
    });
  });

  it('404/403', async () => {
    const f = buildQuestsFixture();
    const questId = await f.newQuest();
    await expect(
      f.getQuest.execute({ actorId: f.organizerId, questId: newId() }),
    ).rejects.toMatchObject({ code: 'QUEST_NOT_FOUND' });
    await expect(f.getQuest.execute({ actorId: newId(), questId })).rejects.toMatchObject({
      code: 'FORBIDDEN_SEASON_SCOPE',
    });
  });
});

describe('RequestEvidenceUploadUseCase', () => {
  it('returns a presigned PUT (5 min) with a key scoped to season and author', async () => {
    const f = buildQuestsFixture();
    const questId = await f.newQuest();
    const out = await f.requestUpload.execute({
      actorId: f.ana.userId,
      questId,
      contentType: 'image/png',
      size: 2048,
    });
    expect(out.objectKey).toMatch(
      new RegExp(`^seasons/${f.season.id}/submissions/${f.ana.userId}/[0-9a-f-]{36}\\.png$`),
    );
    expect(out.uploadUrl).toContain(out.objectKey);
    expect(out.expiresAt).toBe('2026-03-10T12:05:00.000Z');
    expect(f.storage.presigned[0]).toMatchObject({
      contentType: 'image/png',
      size: 2048,
      expiresInSeconds: 300,
    });
  });

  it('rejects bad type/size, organizers, outsiders and unpublished quests', async () => {
    const f = buildQuestsFixture();
    const questId = await f.newQuest();
    const base = { actorId: f.ana.userId, questId, contentType: 'image/png', size: 10 };
    await expect(
      f.requestUpload.execute({ ...base, contentType: 'text/html' }),
    ).rejects.toMatchObject({ code: 'INVALID_EVIDENCE_TYPE' });
    await expect(
      f.requestUpload.execute({ ...base, size: 11 * 1024 * 1024 }),
    ).rejects.toMatchObject({ code: 'EVIDENCE_TOO_LARGE' });
    await expect(
      f.requestUpload.execute({ ...base, actorId: f.organizerId }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_ROLE' });
    await expect(f.requestUpload.execute({ ...base, actorId: newId() })).rejects.toMatchObject({
      code: 'FORBIDDEN_SEASON_SCOPE',
    });
    const draft = await f.newQuest({}, false);
    await expect(f.requestUpload.execute({ ...base, questId: draft })).rejects.toMatchObject({
      code: 'QUEST_NOT_FOUND',
    });
  });
});

describe('SubmitIndividualQuestUseCase', () => {
  it('creates a PENDING submission with text and verified evidence', async () => {
    const f = buildQuestsFixture();
    const questId = await f.newQuest({ requiresEvidence: true });
    const key = f.uploadFor(f.caio.userId);
    const out = await f.submitIndividual.execute({
      actorId: f.caio.userId,
      questId,
      text: ' feito ',
      evidenceKeys: [key, key],
    });
    expect(out).toMatchObject({ status: 'PENDING', isLate: false });
    const saved = f.submissions.items.get(out.submissionId)!;
    expect(saved).toMatchObject({ text: 'feito', scope: 'INDIVIDUAL_GLOBAL' });
    expect(saved.evidenceKeys).toEqual([key]);
    expect(saved.memberId?.value).toBe(f.caio.id);
    expect(saved.clanId.value).toBe(f.clanA);
  });

  it('marks late submissions when allowLate (R8) and blocks otherwise', async () => {
    const f = buildQuestsFixture();
    const tolerant = await f.newQuest({ allowLate: true });
    const strict = await f.newQuest({ allowLate: false });
    f.clock.set('2026-03-18T00:00:00Z');
    expect(
      await f.submitIndividual.execute({
        actorId: f.ana.userId,
        questId: tolerant,
        evidenceKeys: [],
      }),
    ).toMatchObject({ isLate: true });
    await expect(
      f.submitIndividual.execute({ actorId: f.ana.userId, questId: strict, evidenceKeys: [] }),
    ).rejects.toMatchObject({
      code: 'SUBMISSION_DEADLINE_PASSED',
      category: 'CONFLICT',
    });
  });

  it('blocks suspended members until the red card expires (R11)', async () => {
    const f = buildQuestsFixture();
    const questId = await f.newQuest();
    f.lookup.members.find((m) => m.userId === f.caio.userId)!.redCardUntil = new Date(
      '2026-03-12T00:00:00Z',
    );
    await expect(
      f.submitIndividual.execute({ actorId: f.caio.userId, questId, evidenceKeys: [] }),
    ).rejects.toMatchObject({
      code: 'MEMBER_SUSPENDED',
      category: 'FORBIDDEN',
    });
    f.clock.set('2026-03-12T00:00:00Z');
    await expect(
      f.submitIndividual.execute({ actorId: f.caio.userId, questId, evidenceKeys: [] }),
    ).resolves.toMatchObject({ status: 'PENDING' });
  });

  it('allows one active submission, but re-submission after REJECTED (R14)', async () => {
    const f = buildQuestsFixture();
    const questId = await f.newQuest();
    const first = await f.submitIndividual.execute({
      actorId: f.ana.userId,
      questId,
      evidenceKeys: [],
    });
    await expect(
      f.submitIndividual.execute({ actorId: f.ana.userId, questId, evidenceKeys: [] }),
    ).rejects.toMatchObject({ code: 'ALREADY_SUBMITTED' });
    f.submissions.items
      .get(first.submissionId)!
      .reject('precisa melhorar a entrega', UniqueEntityId.create(), f.clock.now());
    f.clock.advance(1000);
    const second = await f.submitIndividual.execute({
      actorId: f.ana.userId,
      questId,
      evidenceKeys: [],
    });
    expect(second.submissionId).not.toBe(first.submissionId);
  });

  it('validates evidence rules', async () => {
    const f = buildQuestsFixture();
    const questId = await f.newQuest({ requiresEvidence: true });
    const input = { actorId: f.ana.userId, questId };
    await expect(f.submitIndividual.execute({ ...input, evidenceKeys: [] })).rejects.toMatchObject({
      code: 'EVIDENCE_REQUIRED',
    });
    await expect(
      f.submitIndividual.execute({ ...input, evidenceKeys: ['bad-key'] }),
    ).rejects.toMatchObject({ code: 'INVALID_EVIDENCE_KEY' });
    await expect(
      f.submitIndividual.execute({ ...input, evidenceKeys: [f.uploadFor(f.bia.userId)] }),
    ).rejects.toMatchObject({ code: 'INVALID_EVIDENCE_KEY' });
    await expect(
      f.submitIndividual.execute({ ...input, evidenceKeys: [f.uploadFor(f.ana.userId, newId())] }),
    ).rejects.toMatchObject({ code: 'INVALID_EVIDENCE_KEY' });
    const missing = `seasons/${f.season.id}/submissions/${f.ana.userId}/${newId()}.pdf`;
    await expect(
      f.submitIndividual.execute({ ...input, evidenceKeys: [missing] }),
    ).rejects.toMatchObject({ code: 'EVIDENCE_NOT_UPLOADED' });
    const many = Array.from({ length: 11 }, () => f.uploadFor(f.ana.userId));
    await expect(
      f.submitIndividual.execute({ ...input, evidenceKeys: many }),
    ).rejects.toMatchObject({ code: 'TOO_MANY_EVIDENCES' });
    await expect(
      f.submitIndividual.execute({ ...input, text: 'x'.repeat(5001), evidenceKeys: [] }),
    ).rejects.toMatchObject({ code: 'INVALID_SUBMISSION_TEXT' });
    expect(f.submissions.items.size).toBe(0);
  });

  it('validates quest/season/actor state', async () => {
    const f = buildQuestsFixture();
    const clanQuest = await f.newQuest({ scope: 'CLAN_COLLECTIVE' });
    const draft = await f.newQuest({}, false);
    const questId = await f.newQuest();
    await expect(
      f.submitIndividual.execute({ actorId: f.ana.userId, questId: newId(), evidenceKeys: [] }),
    ).rejects.toMatchObject({ code: 'QUEST_NOT_FOUND' });
    await expect(
      f.submitIndividual.execute({ actorId: f.ana.userId, questId: draft, evidenceKeys: [] }),
    ).rejects.toMatchObject({ code: 'QUEST_NOT_PUBLISHED' });
    await expect(
      f.submitIndividual.execute({ actorId: f.ana.userId, questId: clanQuest, evidenceKeys: [] }),
    ).rejects.toMatchObject({ code: 'WRONG_QUEST_SCOPE' });
    await expect(
      f.submitIndividual.execute({ actorId: f.organizerId, questId, evidenceKeys: [] }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_ROLE' });
    await expect(
      f.submitIndividual.execute({ actorId: newId(), questId, evidenceKeys: [] }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
    f.season.status = 'DRAFT';
    await expect(
      f.submitIndividual.execute({ actorId: f.ana.userId, questId, evidenceKeys: [] }),
    ).rejects.toMatchObject({ code: 'SEASON_NOT_ACTIVE' });
    f.season.status = 'CLOSED';
    await expect(
      f.submitIndividual.execute({ actorId: f.ana.userId, questId, evidenceKeys: [] }),
    ).rejects.toMatchObject({ code: 'SEASON_NOT_ACTIVE' });
  });
});

describe('SubmitClanQuestUseCase (R13)', () => {
  it('only the weekly leader submits; clan has one active submission', async () => {
    const f = buildQuestsFixture();
    const questId = await f.newQuest({ scope: 'CLAN_COLLECTIVE' });
    await expect(
      f.submitClan.execute({ actorId: f.caio.userId, questId, evidenceKeys: [] }),
    ).rejects.toMatchObject({
      code: 'NOT_WEEKLY_LEADER',
      category: 'FORBIDDEN',
    });
    const out = await f.submitClan.execute({ actorId: f.ana.userId, questId, evidenceKeys: [] });
    expect(out.status).toBe('PENDING');
    const saved = f.submissions.items.get(out.submissionId)!;
    expect(saved.memberId).toBeNull();
    expect(saved.clanId.value).toBe(f.clanA);
    expect(saved.submittedByUserId.value).toBe(f.ana.userId);
    await expect(
      f.submitClan.execute({ actorId: f.ana.userId, questId, evidenceKeys: [] }),
    ).rejects.toMatchObject({ code: 'ALREADY_SUBMITTED' });
    // outro cla ainda pode (lider proprio)
    f.lookup.members.find((m) => m.userId === f.bia.userId)!.isWeeklyLeader = true;
    await expect(
      f.submitClan.execute({ actorId: f.bia.userId, questId, evidenceKeys: [] }),
    ).resolves.toMatchObject({ status: 'PENDING' });
  });

  it('clan without a leader => 403 CLAN_WITHOUT_LEADER (R13p); with a leader the rest is NOT_WEEKLY_LEADER', async () => {
    const f = buildQuestsFixture();
    const questId = await f.newQuest({ scope: 'CLAN_COLLECTIVE' });
    await expect(
      f.submitClan.execute({ actorId: f.bia.userId, questId, evidenceKeys: [] }),
    ).rejects.toMatchObject({ code: 'CLAN_WITHOUT_LEADER', category: 'FORBIDDEN' });
    expect(await f.getQuest.execute({ actorId: f.bia.userId, questId })).toMatchObject({
      canSubmit: false,
      blockReason: 'CLAN_WITHOUT_LEADER',
    });
    await expect(
      f.submitClan.execute({ actorId: f.caio.userId, questId, evidenceKeys: [] }),
    ).rejects.toMatchObject({ code: 'NOT_WEEKLY_LEADER' });
  });

  it('a suspended leader is blocked, and individual quests are rejected', async () => {
    const f = buildQuestsFixture();
    const questId = await f.newQuest({ scope: 'CLAN_COLLECTIVE' });
    const individual = await f.newQuest();
    f.lookup.members.find((m) => m.userId === f.ana.userId)!.redCardUntil = new Date(
      '2026-04-01T00:00:00Z',
    );
    await expect(
      f.submitClan.execute({ actorId: f.ana.userId, questId, evidenceKeys: [] }),
    ).rejects.toMatchObject({ code: 'MEMBER_SUSPENDED' });
    await expect(
      f.submitClan.execute({ actorId: f.ana.userId, questId: individual, evidenceKeys: [] }),
    ).rejects.toMatchObject({ code: 'WRONG_QUEST_SCOPE' });
  });
});

describe('GetSubmissionUseCase', () => {
  it('returns details with presigned evidence urls for the author, clanmates (collective) and the organizer', async () => {
    const f = buildQuestsFixture();
    const questId = await f.newQuest({
      scope: 'CLAN_COLLECTIVE',
      title: 'Coletiva X',
      requiresEvidence: true,
    });
    const key = f.uploadFor(f.ana.userId);
    const { submissionId } = await f.submitClan.execute({
      actorId: f.ana.userId,
      questId,
      text: 'ok',
      evidenceKeys: [key],
    });

    const asCaio = await f.getSubmission.execute({ actorId: f.caio.userId, submissionId });
    expect(asCaio).toMatchObject({
      submissionId,
      questId,
      questTitle: 'Coletiva X',
      scope: 'CLAN_COLLECTIVE',
      status: 'PENDING',
      isLate: false,
      text: 'ok',
      authorName: 'Ana',
      clanName: 'Fênix',
      evaluatedAt: null,
      feedback: null,
      bonusXpAwarded: 0,
      submittedAt: '2026-03-10T12:00:00.000Z',
    });
    expect(asCaio.evidenceUrls).toEqual([expect.stringContaining(key)]);
    expect(
      (await f.getSubmission.execute({ actorId: f.organizerId, submissionId })).submissionId,
    ).toBe(submissionId);
    expect(
      (await f.getSubmission.execute({ actorId: f.ana.userId, submissionId })).submissionId,
    ).toBe(submissionId);
    await expect(
      f.getSubmission.execute({ actorId: f.bia.userId, submissionId }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
  });

  it('hides individual submissions from clanmates; 404 and non-members', async () => {
    const f = buildQuestsFixture();
    const questId = await f.newQuest();
    const { submissionId } = await f.submitIndividual.execute({
      actorId: f.ana.userId,
      questId,
      evidenceKeys: [],
    });
    await expect(
      f.getSubmission.execute({ actorId: f.caio.userId, submissionId }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
    await expect(f.getSubmission.execute({ actorId: newId(), submissionId })).rejects.toMatchObject(
      { code: 'FORBIDDEN_SEASON_SCOPE' },
    );
    await expect(
      f.getSubmission.execute({ actorId: f.ana.userId, submissionId: newId() }),
    ).rejects.toMatchObject({ code: 'SUBMISSION_NOT_FOUND' });
    const out = await f.getSubmission.execute({ actorId: f.ana.userId, submissionId });
    expect(out).toMatchObject({ scope: 'INDIVIDUAL_GLOBAL', text: null, evidenceUrls: [] });
  });
});
