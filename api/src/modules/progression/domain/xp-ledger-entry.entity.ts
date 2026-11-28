import { Entity } from '../../../shared/domain/entity';
import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { XpBuckets } from './xp-buckets.vo';

export type XpEntryType =
  | 'SUBMISSION_APPROVED'
  | 'SUBMISSION_EXCELLENCE_BONUS'
  | 'CLAN_FULL_ENGAGEMENT_BONUS'
  | 'CARD_VOID'
  | 'RECOGNITION_TOKEN'
  | 'MANUAL_ADJUSTMENT';

export type LedgerReferenceType =
  'SUBMISSION' | 'QUEST' | 'WEEKLY_LEADER_LOG' | 'MANUAL_ADJUSTMENT';

/** Efeito real por contador, apos o piso zero (R7 / ADR 0004). */
export type AppliedXp = { season: number; weekly: number; clan: number; historical: number };

type LedgerProps = {
  seasonId: UniqueEntityId;
  type: XpEntryType;
  amount: number;
  buckets: XpBuckets;
  applied: AppliedXp;
  userId: UniqueEntityId | null;
  memberId: UniqueEntityId | null;
  clanId: UniqueEntityId | null;
  actorId: UniqueEntityId;
  reason: string;
  referenceType: LedgerReferenceType;
  referenceId: UniqueEntityId;
  createdAt: Date;
};

export type XpLedgerEntryInput = Omit<LedgerProps, 'reason' | 'referenceId'> & {
  id?: UniqueEntityId;
  reason: string;
  /** Default: o proprio id da entrada (ajuste manual, R16). */
  referenceId?: UniqueEntityId;
};

/** Entrada imutavel do ledger (R16): so existe `create`/`restore`, nenhum comportamento de mutacao. */
export class XpLedgerEntry extends Entity<LedgerProps> {
  static create(input: XpLedgerEntryInput): XpLedgerEntry {
    const reason = input.reason.trim();
    if (reason.length === 0 || reason.length > 1000) {
      throw new ValidationError('Ledger reason must have 1-1000 characters', 'INVALID_REASON');
    }
    const id = input.id ?? UniqueEntityId.create();
    return new XpLedgerEntry(
      { ...input, reason, referenceId: input.referenceId ?? id, applied: { ...input.applied } },
      id,
    );
  }

  static restore(id: UniqueEntityId, props: LedgerProps): XpLedgerEntry {
    return new XpLedgerEntry(props, id);
  }

  get seasonId(): UniqueEntityId {
    return this.props.seasonId;
  }
  get type(): XpEntryType {
    return this.props.type;
  }
  get amount(): number {
    return this.props.amount;
  }
  get buckets(): XpBuckets {
    return this.props.buckets;
  }
  get applied(): AppliedXp {
    return { ...this.props.applied };
  }
  get userId(): UniqueEntityId | null {
    return this.props.userId;
  }
  get memberId(): UniqueEntityId | null {
    return this.props.memberId;
  }
  get clanId(): UniqueEntityId | null {
    return this.props.clanId;
  }
  get actorId(): UniqueEntityId {
    return this.props.actorId;
  }
  get reason(): string {
    return this.props.reason;
  }
  get referenceType(): LedgerReferenceType {
    return this.props.referenceType;
  }
  get referenceId(): UniqueEntityId {
    return this.props.referenceId;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
}
