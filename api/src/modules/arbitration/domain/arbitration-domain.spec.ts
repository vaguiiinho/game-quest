import { Reason } from '../../../shared/domain/value-objects/reason.vo';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { CardType } from './card-type.vo';
import { Card } from './card.entity';
import { Feedback } from './feedback.vo';
import { SuspensionPeriod } from './suspension-period.vo';

const now = new Date('2026-03-10T12:00:00Z');
const day = 86_400_000;

describe('CardType', () => {
  it('accepts YELLOW and RED only', () => {
    expect(CardType.create('RED').isRed).toBe(true);
    expect(CardType.create('YELLOW').isYellow).toBe(true);
    expect(CardType.create('RED').equals(CardType.create('RED'))).toBe(true);
    expect(() => CardType.create('BLUE')).toThrow(
      expect.objectContaining({ code: 'INVALID_CARD_TYPE' }),
    );
  });
});

describe('SuspensionPeriod', () => {
  it('requires a future end within 30 days', () => {
    expect(SuspensionPeriod.create(new Date(now.getTime() + day), now).until.getTime()).toBe(
      now.getTime() + day,
    );
    expect(() => SuspensionPeriod.create(now, now)).toThrow(
      expect.objectContaining({ code: 'INVALID_SUSPENSION_PERIOD' }),
    );
    expect(() => SuspensionPeriod.create(new Date(now.getTime() - 1), now)).toThrow(
      expect.objectContaining({ code: 'INVALID_SUSPENSION_PERIOD' }),
    );
    expect(() => SuspensionPeriod.create(new Date(now.getTime() + 30 * day + 1), now)).toThrow(
      expect.objectContaining({ code: 'INVALID_SUSPENSION_PERIOD' }),
    );
    expect(() => SuspensionPeriod.create(new Date(now.getTime() + 30 * day), now)).not.toThrow();
    expect(() => SuspensionPeriod.create(new Date('nope'), now)).toThrow(
      expect.objectContaining({ code: 'INVALID_SUSPENSION_PERIOD' }),
    );
  });
});

describe('Feedback', () => {
  it('trims and enforces 10-1000 characters', () => {
    expect(Feedback.create('  precisa de mais evidencias  ').value).toBe(
      'precisa de mais evidencias',
    );
    expect(() => Feedback.create('curto')).toThrow(
      expect.objectContaining({ code: 'INVALID_FEEDBACK' }),
    );
    expect(() => Feedback.create('x'.repeat(1001))).toThrow(
      expect.objectContaining({ code: 'INVALID_FEEDBACK' }),
    );
  });
});

describe('Card', () => {
  const common = () => ({
    seasonId: UniqueEntityId.create(),
    memberId: UniqueEntityId.create(),
    reason: Reason.create('Comportamento inadequado'),
    issuedById: UniqueEntityId.create(),
    now,
  });

  it('issues a yellow card without suspension and consumes it exactly once', () => {
    const card = Card.issueYellow(common());
    expect(card).toMatchObject({
      status: 'ACTIVE',
      suspendedUntil: null,
      reason: 'Comportamento inadequado',
    });
    expect(card.type.isYellow).toBe(true);
    const submissionId = UniqueEntityId.create();
    card.consume(submissionId, now);
    expect(card.status).toBe('CONSUMED');
    expect(card.consumedAt).toEqual(now);
    expect(card.consumedBySubmissionId?.equals(submissionId)).toBe(true);
    expect(() => card.consume(submissionId, now)).toThrow(
      expect.objectContaining({ code: 'CARD_NOT_CONSUMABLE' }),
    );
    expect(card.canExpire(now)).toBe(false);
    expect(() => card.expire(now)).toThrow(expect.objectContaining({ code: 'CARD_NOT_EXPIRABLE' }));
  });

  it('issues a red card that cannot be consumed and expires only after its end', () => {
    const until = new Date(now.getTime() + 2 * day);
    const card = Card.issueRed({ ...common(), period: SuspensionPeriod.create(until, now) });
    expect(card.type.isRed).toBe(true);
    expect(card.suspendedUntil).toEqual(until);
    expect(() => card.consume(UniqueEntityId.create(), now)).toThrow(
      expect.objectContaining({ code: 'CARD_NOT_CONSUMABLE' }),
    );
    expect(card.canExpire(now)).toBe(false);
    expect(card.effectiveStatus(now)).toBe('ACTIVE');
    expect(() => card.expire(now)).toThrow(expect.objectContaining({ code: 'CARD_NOT_EXPIRABLE' }));
    expect(card.effectiveStatus(until)).toBe('EXPIRED'); // lazy
    card.expire(until);
    expect(card.status).toBe('EXPIRED');
    expect(card.expiredAt).toEqual(until);
    expect(card.canExpire(until)).toBe(false);
    expect(card.effectiveStatus(until)).toBe('EXPIRED');
  });

  it('restores persisted state', () => {
    const issued = Card.issueYellow(common());
    const restored = Card.restore(issued.id, {
      seasonId: issued.seasonId,
      memberId: issued.memberId,
      type: issued.type,
      reason: issued.reason,
      suspendedUntil: issued.suspendedUntil,
      status: issued.status,
      issuedById: issued.issuedById,
      issuedAt: issued.issuedAt,
      consumedAt: issued.consumedAt,
      consumedBySubmissionId: issued.consumedBySubmissionId,
      expiredAt: issued.expiredAt,
    });
    expect(restored.equals(issued)).toBe(true);
  });
});
