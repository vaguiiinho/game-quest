import { adjustXpSchema, approveSchema, avatarSchema, cardSchema, clanSchema, loginSchema, questSchema, recognitionTokenSchema, registerSchema, rejectSchema, seasonSchema, submitQuestSchema, toFieldErrors } from './index';

const day = 86400000;
const iso = (offsetMs: number) => new Date(Date.now() + offsetMs).toISOString();

describe('auth schemas', () => {
  it('validates login and register', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'nope', password: 'x' }).success).toBe(false);
    expect(registerSchema.safeParse({ name: 'Ana', email: 'a@b.co', password: 'abcdefg1' }).success).toBe(true);
    expect(registerSchema.safeParse({ name: 'Ana', email: 'a@b.co', password: 'abcdefgh' }).success).toBe(false);
    expect(registerSchema.safeParse({ name: 'A', email: 'a@b.co', password: 'abcdefg1' }).success).toBe(false);
  });
});

describe('approveSchema', () => {
  const base = { seasonId: 's', submissionId: 'x' };
  it('defaults bonus to 0 and does not require justification', () => {
    const r = approveSchema.parse({ ...base, bonusXp: '' });
    expect(r.bonusXp).toBe(0);
  });
  it('requires justification of at least 10 chars when bonus > 0', () => {
    const r = approveSchema.safeParse({ ...base, bonusXp: '10', bonusJustification: 'curta' });
    expect(r.success).toBe(false);
    if (!r.success) expect(toFieldErrors(r.error).bonusJustification).toBeDefined();
    expect(approveSchema.safeParse({ ...base, bonusXp: 10, bonusJustification: 'Trabalho excepcional' }).success).toBe(true);
  });
  it('rejects negative bonus', () => {
    expect(approveSchema.safeParse({ ...base, bonusXp: -1 }).success).toBe(false);
  });
});

describe('rejectSchema', () => {
  it('requires feedback >= 10', () => {
    expect(rejectSchema.safeParse({ seasonId: 's', submissionId: 'x', feedback: 'curto' }).success).toBe(false);
    expect(rejectSchema.safeParse({ seasonId: 's', submissionId: 'x', feedback: 'Faltou a evidência' }).success).toBe(true);
  });
});

describe('cardSchema', () => {
  const base = { seasonId: 's', memberId: 'm' };
  it('requires reason (>=10) for any card', () => {
    expect(cardSchema.safeParse({ ...base, type: 'YELLOW', reason: 'curto' }).success).toBe(false);
    expect(cardSchema.safeParse({ ...base, type: 'YELLOW', reason: 'Conduta inadequada' }).success).toBe(true);
  });
  it('red card needs a future date within 30 days', () => {
    const reason = 'Conduta inadequada';
    expect(cardSchema.safeParse({ ...base, type: 'RED', reason }).success).toBe(false);
    expect(cardSchema.safeParse({ ...base, type: 'RED', reason, suspendedUntil: iso(-day) }).success).toBe(false);
    expect(cardSchema.safeParse({ ...base, type: 'RED', reason, suspendedUntil: iso(31 * day) }).success).toBe(false);
    expect(cardSchema.safeParse({ ...base, type: 'RED', reason, suspendedUntil: iso(3 * day) }).success).toBe(true);
  });
});

describe('adjustXpSchema', () => {
  const base = { seasonId: 's', target: 'MEMBER', targetId: 'm', reason: 'Correção de lançamento' };
  it('accepts signed integers and coerces strings', () => {
    expect(adjustXpSchema.parse({ ...base, delta: '-50' }).delta).toBe(-50);
    expect(adjustXpSchema.parse({ ...base, delta: '+20' }).delta).toBe(20);
  });
  it('rejects zero, huge and non-integer deltas', () => {
    expect(adjustXpSchema.safeParse({ ...base, delta: 0 }).success).toBe(false);
    expect(adjustXpSchema.safeParse({ ...base, delta: 100001 }).success).toBe(false);
    expect(adjustXpSchema.safeParse({ ...base, delta: 1.5 }).success).toBe(false);
    expect(adjustXpSchema.safeParse({ ...base, delta: '' }).success).toBe(false);
  });
});

describe('other schemas', () => {
  it('recognition token needs reason 10-500', () => {
    expect(recognitionTokenSchema.safeParse({ seasonId: 's', targetMemberId: 'm', reason: 'x' }).success).toBe(false);
    expect(recognitionTokenSchema.safeParse({ seasonId: 's', targetMemberId: 'm', reason: 'Ajudou muito a turma' }).success).toBe(true);
  });
  it('submit limits text and evidence count', () => {
    expect(submitQuestSchema.safeParse({ questId: 'q', seasonId: 's', text: 'a'.repeat(5001), evidenceKeys: [] }).success).toBe(false);
    expect(submitQuestSchema.safeParse({ questId: 'q', seasonId: 's', text: '', evidenceKeys: ['k'] }).success).toBe(true);
  });
  it('season: end after start, percents 0-100, valid timezone', () => {
    const ok = { name: 'Temporada 1', startsAt: iso(0), endsAt: iso(day), latePenaltyPercent: '20', timezone: 'America/Sao_Paulo' };
    expect(seasonSchema.safeParse(ok).success).toBe(true);
    expect(seasonSchema.safeParse({ ...ok, endsAt: iso(-day) }).success).toBe(false);
    expect(seasonSchema.safeParse({ ...ok, latePenaltyPercent: '101' }).success).toBe(false);
    expect(seasonSchema.safeParse({ ...ok, timezone: 'Mars/Base' }).success).toBe(false);
    expect(seasonSchema.parse({ ...ok, maxBonusXp: '' }).maxBonusXp).toBeUndefined();
  });
  it('clan color must be #RRGGBB', () => {
    expect(clanSchema.safeParse({ seasonId: 's', name: 'Fênix', colorHex: '#ff0000' }).success).toBe(true);
    expect(clanSchema.safeParse({ seasonId: 's', name: 'Fênix', colorHex: 'red' }).success).toBe(false);
  });
  it('quest requires positive XP', () => {
    const q = { seasonId: 's', scope: 'INDIVIDUAL_GLOBAL', title: 'Missão', description: '', baseXp: '100', deadline: iso(day), allowLate: false, requiresEvidence: true };
    expect(questSchema.safeParse(q).success).toBe(true);
    expect(questSchema.safeParse({ ...q, baseXp: '0' }).success).toBe(false);
  });
  it('avatar limits 3 unique accessories', () => {
    const a = { body: 'body-01', hair: 'hair-01', hairColor: '#112233', outfit: 'outfit-novice', frame: 'frame-iron' };
    expect(avatarSchema.safeParse({ ...a, accessories: ['a', 'b', 'c'] }).success).toBe(true);
    expect(avatarSchema.safeParse({ ...a, accessories: ['a', 'b', 'c', 'd'] }).success).toBe(false);
    expect(avatarSchema.safeParse({ ...a, accessories: ['a', 'a'] }).success).toBe(false);
  });
});
