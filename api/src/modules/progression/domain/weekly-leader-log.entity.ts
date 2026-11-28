import { Entity } from '../../../shared/domain/entity';
import { ConflictError } from '../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import type { WeekStart } from '../../seasons/domain/week-start.vo';

export type LeaderSource = 'AUTO' | 'MANUAL';

type LogProps = {
  seasonId: UniqueEntityId;
  clanId: UniqueEntityId;
  memberId: UniqueEntityId | null;
  userId: UniqueEntityId | null;
  weekStart: WeekStart;
  weeklyXpAtElection: number;
  source: LeaderSource;
  rolloverKey: string | null;
  assignedById: UniqueEntityId | null;
  tokenUsedAt: Date | null;
  tokenLedgerEntryId: UniqueEntityId | null;
  createdAt: Date;
};

type Target = { memberId: UniqueEntityId | null; userId: UniqueEntityId | null };

/** Registro de lideranca semanal (R17/R18/R19). Cada log vigente concede 1 token de reconhecimento. */
export class WeeklyLeaderLog extends Entity<LogProps> {
  /** R17: eleicao automatica; `rolloverKey` torna a virada idempotente. */
  static createAuto(input: {
    seasonId: UniqueEntityId;
    clanId: UniqueEntityId;
    leader: Target;
    weekStart: WeekStart;
    weeklyXpAtElection: number;
    now: Date;
  }): WeeklyLeaderLog {
    return new WeeklyLeaderLog({
      seasonId: input.seasonId,
      clanId: input.clanId,
      memberId: input.leader.memberId,
      userId: input.leader.userId,
      weekStart: input.weekStart,
      weeklyXpAtElection: input.weeklyXpAtElection,
      source: 'AUTO',
      rolloverKey: `${input.seasonId.value}:${input.clanId.value}:${input.weekStart.toISOString()}`,
      assignedById: null,
      tokenUsedAt: null,
      tokenLedgerEntryId: null,
      createdAt: input.now,
    });
  }

  /** R18: designacao manual do organizador (sem chave de idempotencia). */
  static createManual(input: {
    seasonId: UniqueEntityId;
    clanId: UniqueEntityId;
    leader: { memberId: UniqueEntityId; userId: UniqueEntityId };
    weekStart: WeekStart;
    weeklyXpAtElection: number;
    assignedById: UniqueEntityId;
    now: Date;
  }): WeeklyLeaderLog {
    return new WeeklyLeaderLog({
      seasonId: input.seasonId,
      clanId: input.clanId,
      memberId: input.leader.memberId,
      userId: input.leader.userId,
      weekStart: input.weekStart,
      weeklyXpAtElection: input.weeklyXpAtElection,
      source: 'MANUAL',
      rolloverKey: null,
      assignedById: input.assignedById,
      tokenUsedAt: null,
      tokenLedgerEntryId: null,
      createdAt: input.now,
    });
  }

  static restore(id: UniqueEntityId, props: LogProps): WeeklyLeaderLog {
    return new WeeklyLeaderLog(props, id);
  }

  get seasonId(): UniqueEntityId {
    return this.props.seasonId;
  }
  get clanId(): UniqueEntityId {
    return this.props.clanId;
  }
  get memberId(): UniqueEntityId | null {
    return this.props.memberId;
  }
  get userId(): UniqueEntityId | null {
    return this.props.userId;
  }
  get weekStart(): WeekStart {
    return this.props.weekStart;
  }
  get weeklyXpAtElection(): number {
    return this.props.weeklyXpAtElection;
  }
  get source(): LeaderSource {
    return this.props.source;
  }
  get rolloverKey(): string | null {
    return this.props.rolloverKey;
  }
  get assignedById(): UniqueEntityId | null {
    return this.props.assignedById;
  }
  get tokenUsedAt(): Date | null {
    return this.props.tokenUsedAt;
  }
  get tokenLedgerEntryId(): UniqueEntityId | null {
    return this.props.tokenLedgerEntryId;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }

  get tokenAvailable(): boolean {
    return this.props.memberId !== null && this.props.tokenUsedAt === null;
  }

  /** R19: um token por log vigente. */
  useToken(ledgerEntryId: UniqueEntityId, now: Date): void {
    if (this.props.tokenUsedAt !== null) {
      throw new ConflictError('TOKEN_ALREADY_USED', 'The recognition token was already used');
    }
    this.props.tokenUsedAt = now;
    this.props.tokenLedgerEntryId = ledgerEntryId;
  }
}
