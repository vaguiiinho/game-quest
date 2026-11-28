import { Percentage } from '../../../shared/domain/value-objects/percentage.vo';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { XpAmount } from '../../../shared/domain/value-objects/xp-amount.vo';
import { Deadline } from './deadline.vo';
import { EvidenceKey } from './evidence-key.vo';
import { EvidenceUpload, MAX_EVIDENCE_BYTES } from './evidence-upload.vo';
import { QuestDescription } from './quest-description.vo';
import { QuestScope } from './quest-scope.vo';
import { QuestTitle } from './quest-title.vo';
import { Quest } from './quest.entity';
import { SubmissionText } from './submission-text.vo';
import { Submission } from './submission.entity';
import { evaluateEligibility, type EligibilityInput } from './submission-policy';

const now = new Date('2026-03-10T12:00:00Z');
const future = new Date('2026-03-20T12:00:00Z');

describe('quest VOs', () => {
  it('QuestTitle / QuestDescription', () => {
    expect(QuestTitle.create('  Missão 1 ').value).toBe('Missão 1');
    expect(() => QuestTitle.create('ab')).toThrow(
      expect.objectContaining({ code: 'INVALID_QUEST_TITLE' }),
    );
    expect(QuestDescription.create('').value).toBe('');
    expect(() => QuestDescription.create('x'.repeat(5001))).toThrow(
      expect.objectContaining({ code: 'INVALID_QUEST_DESCRIPTION' }),
    );
  });

  it('SubmissionText is optional and bounded', () => {
    expect(SubmissionText.create(undefined)).toBeNull();
    expect(SubmissionText.create(null)).toBeNull();
    expect(SubmissionText.create('   ')).toBeNull();
    expect(SubmissionText.create(' oi ')?.value).toBe('oi');
    expect(() => SubmissionText.create('x'.repeat(5001))).toThrow(
      expect.objectContaining({ code: 'INVALID_SUBMISSION_TEXT' }),
    );
  });

  it('QuestScope', () => {
    expect(QuestScope.create('CLAN_COLLECTIVE').isClan).toBe(true);
    expect(QuestScope.create('INDIVIDUAL_GLOBAL').isClan).toBe(false);
    expect(() => QuestScope.create('X')).toThrow(
      expect.objectContaining({ code: 'INVALID_QUEST_SCOPE' }),
    );
  });

  it('Deadline requires a future instant on create but not on restore', () => {
    expect(Deadline.create(future, now).value.getTime()).toBe(future.getTime());
    expect(() => Deadline.create(now, now)).toThrow(
      expect.objectContaining({ code: 'DEADLINE_IN_PAST' }),
    );
    expect(() => Deadline.create(new Date('x'), now)).toThrow(
      expect.objectContaining({ code: 'INVALID_DATE' }),
    );
    const old = Deadline.restore(new Date('2020-01-01T00:00:00Z'));
    expect(old.isPast(now)).toBe(true);
    expect(Deadline.restore(future).isPast(now)).toBe(false);
    expect(old.isExceededBy(now)).toBe(true);
    expect(Deadline.restore(future).isExceededBy(future)).toBe(false);
  });

  it('EvidenceUpload validates type and size (10 MB)', () => {
    expect(EvidenceUpload.create('image/jpeg', 100).extension).toBe('jpg');
    expect(EvidenceUpload.create('application/pdf', MAX_EVIDENCE_BYTES).extension).toBe('pdf');
    expect(EvidenceUpload.create('image/png', 1).contentType).toBe('image/png');
    expect(EvidenceUpload.create('image/webp', 5).size).toBe(5);
    expect(() => EvidenceUpload.create('text/html', 10)).toThrow(
      expect.objectContaining({ code: 'INVALID_EVIDENCE_TYPE' }),
    );
    expect(() => EvidenceUpload.create(undefined as unknown as string, 10)).toThrow(
      expect.objectContaining({ code: 'INVALID_EVIDENCE_TYPE' }),
    );
    for (const size of [0, -1, MAX_EVIDENCE_BYTES + 1, 1.5]) {
      expect(() => EvidenceUpload.create('image/png', size)).toThrow(
        expect.objectContaining({ code: 'EVIDENCE_TOO_LARGE' }),
      );
    }
  });

  it('EvidenceKey checks format, season and author', () => {
    const season = UniqueEntityId.create().value;
    const user = UniqueEntityId.create().value;
    const raw = `seasons/${season}/submissions/${user}/${UniqueEntityId.create().value}.png`;
    const key = EvidenceKey.createFor(raw, season, user);
    expect(key).toMatchObject({ value: raw, seasonId: season, userId: user });
    expect(() => EvidenceKey.createFor(raw, UniqueEntityId.create().value, user)).toThrow(
      expect.objectContaining({ code: 'INVALID_EVIDENCE_KEY' }),
    );
    expect(() => EvidenceKey.createFor(raw, season, UniqueEntityId.create().value)).toThrow(
      expect.objectContaining({ code: 'INVALID_EVIDENCE_KEY' }),
    );
    for (const bad of [
      '',
      'x',
      `seasons/${season}/submissions/${user}/abc.png`,
      raw.replace('.png', '.gif'),
      `../${raw}`,
      5 as unknown as string,
    ]) {
      expect(() => EvidenceKey.create(bad)).toThrow(
        expect.objectContaining({ code: 'INVALID_EVIDENCE_KEY' }),
      );
    }
  });
});

function makeQuest(over: Partial<Parameters<typeof Quest.create>[0]> = {}): Quest {
  return Quest.create({
    seasonId: UniqueEntityId.create(),
    scope: QuestScope.create('INDIVIDUAL_GLOBAL'),
    title: QuestTitle.create('Missão 1'),
    description: QuestDescription.create('desc'),
    baseXp: XpAmount.create(100),
    deadline: Deadline.create(future, now),
    allowLate: false,
    requiresEvidence: true,
    now,
    ...over,
  });
}

describe('Quest', () => {
  it('is created as DRAFT with exposed fields', () => {
    const q = makeQuest({
      maxBonusPercent: Percentage.create(30),
      maxBonusXp: XpAmount.create(10),
    });
    expect(q).toMatchObject({
      status: 'DRAFT',
      isPublished: false,
      publishedAt: null,
      allowLate: false,
      requiresEvidence: true,
    });
    expect(q.title.value).toBe('Missão 1');
    expect(q.description.value).toBe('desc');
    expect(q.scope.value).toBe('INDIVIDUAL_GLOBAL');
    expect(q.baseXp.value).toBe(100);
    expect(q.deadline.value.getTime()).toBe(future.getTime());
    expect(q.maxBonusPercent?.value).toBe(30);
    expect(q.maxBonusXp?.value).toBe(10);
    expect(q.createdAt).toBe(now);
    expect(q.seasonId).toBeInstanceOf(UniqueEntityId);
  });

  it('requires baseXp > 0', () => {
    expect(() => makeQuest({ baseXp: XpAmount.create(0) })).toThrow(
      expect.objectContaining({ code: 'INVALID_BASE_XP' }),
    );
  });

  it('updates only in DRAFT and ignores undefined fields', () => {
    const q = makeQuest();
    q.update({
      title: QuestTitle.create('Novo título'),
      allowLate: true,
      baseXp: undefined,
      maxBonusPercent: Percentage.create(10),
    });
    expect(q.title.value).toBe('Novo título');
    expect(q.allowLate).toBe(true);
    expect(q.baseXp.value).toBe(100);
    q.update({ maxBonusPercent: null });
    expect(q.maxBonusPercent).toBeNull();
    expect(() => q.update({ baseXp: XpAmount.create(0) })).toThrow(
      expect.objectContaining({ code: 'INVALID_BASE_XP' }),
    );
    q.publish(now);
    expect(() => q.update({ allowLate: false })).toThrow(
      expect.objectContaining({ code: 'QUEST_NOT_DRAFT' }),
    );
  });

  it('publishes once and only with a future deadline (R5)', () => {
    const q = makeQuest();
    expect(() => q.publish(new Date('2026-04-01T00:00:00Z'))).toThrow(
      expect.objectContaining({ code: 'DEADLINE_IN_PAST' }),
    );
    q.publish(now);
    expect(q.status).toBe('PUBLISHED');
    expect(q.isPublished).toBe(true);
    expect(q.publishedAt).toBe(now);
    expect(() => q.publish(now)).toThrow(expect.objectContaining({ code: 'QUEST_NOT_DRAFT' }));
  });

  it('isLate compares to deadline', () => {
    const q = makeQuest();
    expect(q.isLate(future)).toBe(false);
    expect(q.isLate(new Date(future.getTime() + 1))).toBe(true);
  });

  it.each([
    [{}, { maxBonusPercent: 50, maxBonusXp: null }, 50],
    [{}, { maxBonusPercent: 50, maxBonusXp: 20 }, 20],
    [{ pct: 10 }, { maxBonusPercent: 50, maxBonusXp: null }, 10],
    [{ pct: 10, abs: 5 }, { maxBonusPercent: 50, maxBonusXp: 20 }, 5],
    [{ pct: 0 }, { maxBonusPercent: 50, maxBonusXp: null }, 0],
    [{ abs: 80 }, { maxBonusPercent: 50, maxBonusXp: 20 }, 50],
  ])('bonusCap %j with season %j = %i (R9)', (quest, rules, expected) => {
    const q = makeQuest({
      maxBonusPercent: 'pct' in quest ? Percentage.create(quest.pct) : null,
      maxBonusXp: 'abs' in quest ? XpAmount.create(quest.abs) : null,
    });
    expect(q.bonusCap(rules)).toBe(expected);
  });

  it('bonusCap floors fractional percentages', () => {
    expect(
      makeQuest({ baseXp: XpAmount.create(15) }).bonusCap({
        maxBonusPercent: 50,
        maxBonusXp: null,
      }),
    ).toBe(7);
  });
});

describe('Submission', () => {
  const make = (scope: 'INDIVIDUAL_GLOBAL' | 'CLAN_COLLECTIVE' = 'INDIVIDUAL_GLOBAL'): Submission =>
    Submission.create({
      questId: UniqueEntityId.create(),
      seasonId: UniqueEntityId.create(),
      scope,
      memberId: UniqueEntityId.create(),
      clanId: UniqueEntityId.create(),
      submittedByUserId: UniqueEntityId.create(),
      text: 'oi',
      evidenceKeys: ['a'],
      isLate: false,
      now,
    });

  it('builds activeKey by scope and clears it on rejection (R14)', () => {
    const ind = make();
    expect(ind.activeKey).toBe(`quest:${ind.questId.value}:member:${ind.memberId?.value}`);
    const clan = make('CLAN_COLLECTIVE');
    expect(clan.memberId).toBeNull();
    expect(clan.activeKey).toBe(`quest:${clan.questId.value}:clan:${clan.clanId.value}`);
    ind.reject('precisa melhorar', UniqueEntityId.create(), now);
    expect(ind.activeKey).toBeNull();
  });

  it('starts PENDING and exposes defensive copies', () => {
    const s = make();
    expect(s).toMatchObject({
      status: 'PENDING',
      baseXpAwarded: 0,
      bonusXpAwarded: 0,
      feedback: null,
      evaluatedAt: null,
      evaluatedById: null,
      bonusJustification: null,
      text: 'oi',
      isLate: false,
    });
    s.evidenceKeys.push('hack');
    expect(s.evidenceKeys).toEqual(['a']);
    expect(s.submittedAt).toBe(now);
    expect(s.seasonId).toBeInstanceOf(UniqueEntityId);
    expect(s.submittedByUserId).toBeInstanceOf(UniqueEntityId);
    expect(s.scope).toBe('INDIVIDUAL_GLOBAL');
  });

  it('approves, voids or rejects only from PENDING', () => {
    const evaluator = UniqueEntityId.create();
    const approved = make();
    approved.approve({
      base: 80,
      bonus: 10,
      justification: 'excelente trabalho',
      feedback: 'parabéns',
      evaluatorId: evaluator,
      now,
    });
    expect(approved).toMatchObject({
      status: 'APPROVED',
      baseXpAwarded: 80,
      bonusXpAwarded: 10,
      bonusJustification: 'excelente trabalho',
      feedback: 'parabéns',
    });
    expect(approved.evaluatedById?.equals(evaluator)).toBe(true);
    expect(approved.evaluatedAt).toBe(now);
    expect(() =>
      approved.approve({ base: 1, bonus: 0, justification: null, evaluatorId: evaluator, now }),
    ).toThrow(expect.objectContaining({ code: 'SUBMISSION_NOT_PENDING' }));
    expect(() => approved.reject('x'.repeat(10), evaluator, now)).toThrow(
      expect.objectContaining({ code: 'SUBMISSION_NOT_PENDING' }),
    );

    const voided = make();
    voided.voidByCard(evaluator, now);
    expect(voided).toMatchObject({ status: 'VOIDED_BY_CARD', baseXpAwarded: 0, bonusXpAwarded: 0 });
    expect(voided.activeKey).not.toBeNull();
    expect(() => voided.voidByCard(evaluator, now)).toThrow();

    const noFeedback = make();
    noFeedback.approve({ base: 1, bonus: 0, justification: null, evaluatorId: evaluator, now });
    expect(noFeedback.feedback).toBeNull();
  });

  it('restores with id and status', () => {
    const s = make();
    const id = UniqueEntityId.create();
    const restored = Submission.restore(id, {
      questId: s.questId,
      seasonId: s.seasonId,
      scope: s.scope,
      memberId: s.memberId,
      clanId: s.clanId,
      submittedByUserId: s.submittedByUserId,
      text: null,
      evidenceKeys: [],
      isLate: true,
      status: 'APPROVED',
      baseXpAwarded: 5,
      bonusXpAwarded: 1,
      bonusJustification: null,
      feedback: null,
      evaluatedById: null,
      evaluatedAt: null,
      submittedAt: now,
    });
    expect(restored.id.equals(id)).toBe(true);
    expect(restored).toMatchObject({ status: 'APPROVED', isLate: true, baseXpAwarded: 5 });
  });
});

describe('evaluateEligibility (R8/R11/R13/R14)', () => {
  const base: EligibilityInput = {
    seasonActive: true,
    scope: 'INDIVIDUAL_GLOBAL' as const,
    allowLate: false,
    deadline: future,
    now,
    memberSuspended: false,
    memberIsWeeklyLeader: false,
    clanHasLeader: true,
    hasActiveSubmission: false,
  };
  const late = new Date(future.getTime() + 1000);

  it.each([
    ['ok', {}, { canSubmit: true, blockReason: null, isLate: false }],
    [
      'season inactive wins over everything',
      { seasonActive: false, memberSuspended: true },
      { canSubmit: false, blockReason: 'SEASON_NOT_ACTIVE', isLate: false },
    ],
    [
      'suspended',
      { memberSuspended: true, hasActiveSubmission: true },
      { canSubmit: false, blockReason: 'MEMBER_SUSPENDED', isLate: false },
    ],
    [
      'clan quest needs leader',
      { scope: 'CLAN_COLLECTIVE' },
      { canSubmit: false, blockReason: 'NOT_WEEKLY_LEADER', isLate: false },
    ],
    [
      'clan without leader (R13p) wins over NOT_WEEKLY_LEADER',
      { scope: 'CLAN_COLLECTIVE', clanHasLeader: false },
      { canSubmit: false, blockReason: 'CLAN_WITHOUT_LEADER', isLate: false },
    ],
    [
      'suspended wins over clan without leader',
      { scope: 'CLAN_COLLECTIVE', clanHasLeader: false, memberSuspended: true },
      { canSubmit: false, blockReason: 'MEMBER_SUSPENDED', isLate: false },
    ],
    [
      'individual quest ignores clanHasLeader',
      { clanHasLeader: false },
      { canSubmit: true, blockReason: null, isLate: false },
    ],
    [
      'clan quest by leader',
      { scope: 'CLAN_COLLECTIVE', memberIsWeeklyLeader: true },
      { canSubmit: true, blockReason: null, isLate: false },
    ],
    [
      'late not allowed',
      { now: late },
      { canSubmit: false, blockReason: 'DEADLINE_PASSED', isLate: true },
    ],
    [
      'late allowed',
      { now: late, allowLate: true },
      { canSubmit: true, blockReason: null, isLate: true },
    ],
    [
      'already submitted',
      { hasActiveSubmission: true },
      { canSubmit: false, blockReason: 'ALREADY_SUBMITTED', isLate: false },
    ],
    [
      'exactly at deadline is on time',
      { now: future },
      { canSubmit: true, blockReason: null, isLate: false },
    ],
  ] as [string, Partial<EligibilityInput>, unknown][])('%s', (_label, patch, expected) => {
    expect(evaluateEligibility({ ...base, ...patch })).toEqual(expected);
  });
});
