import { Entity } from '../../../shared/domain/entity';
import { ConflictError } from '../../../shared/domain/errors/domain-error';
import type { Reason } from '../../../shared/domain/value-objects/reason.vo';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { CardType } from './card-type.vo';
import type { SuspensionPeriod } from './suspension-period.vo';

export type CardStatus = 'ACTIVE' | 'CONSUMED' | 'EXPIRED';

type CardProps = {
  seasonId: UniqueEntityId;
  memberId: UniqueEntityId;
  type: CardType;
  reason: string;
  suspendedUntil: Date | null;
  status: CardStatus;
  issuedById: UniqueEntityId;
  issuedAt: Date;
  consumedAt: Date | null;
  consumedBySubmissionId: UniqueEntityId | null;
  expiredAt: Date | null;
};

/** Cartao (R10/R11). YELLOW: sem prazo, consumido na proxima aprovacao; RED: prazo obrigatorio. */
export class Card extends Entity<CardProps> {
  static issueYellow(input: {
    seasonId: UniqueEntityId;
    memberId: UniqueEntityId;
    reason: Reason;
    issuedById: UniqueEntityId;
    now: Date;
  }): Card {
    return new Card({
      seasonId: input.seasonId,
      memberId: input.memberId,
      type: CardType.create('YELLOW'),
      reason: input.reason.value,
      suspendedUntil: null,
      status: 'ACTIVE',
      issuedById: input.issuedById,
      issuedAt: input.now,
      consumedAt: null,
      consumedBySubmissionId: null,
      expiredAt: null,
    });
  }

  static issueRed(input: {
    seasonId: UniqueEntityId;
    memberId: UniqueEntityId;
    reason: Reason;
    period: SuspensionPeriod;
    issuedById: UniqueEntityId;
    now: Date;
  }): Card {
    return new Card({
      seasonId: input.seasonId,
      memberId: input.memberId,
      type: CardType.create('RED'),
      reason: input.reason.value,
      suspendedUntil: input.period.until,
      status: 'ACTIVE',
      issuedById: input.issuedById,
      issuedAt: input.now,
      consumedAt: null,
      consumedBySubmissionId: null,
      expiredAt: null,
    });
  }

  static restore(id: UniqueEntityId, props: CardProps): Card {
    return new Card(props, id);
  }

  get seasonId(): UniqueEntityId {
    return this.props.seasonId;
  }
  get memberId(): UniqueEntityId {
    return this.props.memberId;
  }
  get type(): CardType {
    return this.props.type;
  }
  get reason(): string {
    return this.props.reason;
  }
  get suspendedUntil(): Date | null {
    return this.props.suspendedUntil;
  }
  get status(): CardStatus {
    return this.props.status;
  }
  get issuedById(): UniqueEntityId {
    return this.props.issuedById;
  }
  get issuedAt(): Date {
    return this.props.issuedAt;
  }
  get consumedAt(): Date | null {
    return this.props.consumedAt;
  }
  get consumedBySubmissionId(): UniqueEntityId | null {
    return this.props.consumedBySubmissionId;
  }
  get expiredAt(): Date | null {
    return this.props.expiredAt;
  }

  /** Status exibido: um RED ACTIVE ja vencido e tratado como EXPIRED (checagem lazy, R11). */
  effectiveStatus(now: Date): CardStatus {
    return this.canExpire(now) ? 'EXPIRED' : this.props.status;
  }

  /** `true` se e RED ACTIVE com prazo vencido. */
  canExpire(now: Date): boolean {
    return (
      this.props.type.isRed &&
      this.props.status === 'ACTIVE' &&
      this.props.suspendedUntil !== null &&
      this.props.suspendedUntil.getTime() <= now.getTime()
    );
  }

  /** R10: so YELLOW ACTIVE e consumivel. */
  consume(submissionId: UniqueEntityId, now: Date): void {
    if (!this.props.type.isYellow || this.props.status !== 'ACTIVE') {
      throw new ConflictError('CARD_NOT_CONSUMABLE', 'Only an active yellow card can be consumed');
    }
    this.props.status = 'CONSUMED';
    this.props.consumedAt = now;
    this.props.consumedBySubmissionId = submissionId;
  }

  /** R11: so RED com prazo vencido. */
  expire(now: Date): void {
    if (!this.canExpire(now)) {
      throw new ConflictError('CARD_NOT_EXPIRABLE', 'Only an elapsed active red card can expire');
    }
    this.props.status = 'EXPIRED';
    this.props.expiredAt = now;
  }
}
