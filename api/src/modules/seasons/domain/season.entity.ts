import { Entity } from '../../../shared/domain/entity';
import { ConflictError } from '../../../shared/domain/errors/domain-error';
import { DateRange } from '../../../shared/domain/value-objects/date-range.vo';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { SeasonName } from './season-name.vo';
import { SeasonRules } from './season-rules.vo';

export type SeasonStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED';
export type ClanSummary = { clanId: string; memberCount: number; hasLeader: boolean };

type SeasonProps = {
  organizerId: UniqueEntityId;
  name: SeasonName;
  period: DateRange;
  rules: SeasonRules;
  status: SeasonStatus;
  activatedAt: Date | null;
  closedAt: Date | null;
  createdAt: Date;
};

/** Agregado Season (R3, R4). Ciclo: DRAFT -> ACTIVE -> CLOSED (terminal). */
export class Season extends Entity<SeasonProps> {
  static create(input: {
    organizerId: UniqueEntityId;
    name: SeasonName;
    period: DateRange;
    rules: SeasonRules;
    now: Date;
  }): Season {
    return new Season({
      organizerId: input.organizerId,
      name: input.name,
      period: input.period,
      rules: input.rules,
      status: 'DRAFT',
      activatedAt: null,
      closedAt: null,
      createdAt: input.now,
    });
  }

  static restore(id: UniqueEntityId, props: SeasonProps): Season {
    return new Season(props, id);
  }

  get organizerId(): UniqueEntityId {
    return this.props.organizerId;
  }
  get name(): SeasonName {
    return this.props.name;
  }
  get period(): DateRange {
    return this.props.period;
  }
  get rules(): SeasonRules {
    return this.props.rules;
  }
  get status(): SeasonStatus {
    return this.props.status;
  }
  get activatedAt(): Date | null {
    return this.props.activatedAt;
  }
  get closedAt(): Date | null {
    return this.props.closedAt;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }

  isOrganizedBy(userId: UniqueEntityId): boolean {
    return this.props.organizerId.equals(userId);
  }

  assertNotClosed(): void {
    if (this.props.status === 'CLOSED')
      throw new ConflictError('SEASON_CLOSED', 'Season is closed');
  }

  assertActive(): void {
    if (this.props.status !== 'ACTIVE')
      throw new ConflictError('SEASON_NOT_ACTIVE', 'Season is not active');
  }

  rename(name: SeasonName): void {
    this.assertNotClosed();
    this.props.name = name;
  }

  reschedule(period: DateRange): void {
    this.assertNotClosed();
    this.props.period = period;
  }

  updateRules(rules: SeasonRules): void {
    this.assertNotClosed();
    this.props.rules = rules;
  }

  /** R3/R18': >= 2 cla, cada um com >= 1 membro e lider semanal vigente. */
  activate(clans: readonly ClanSummary[], now: Date): void {
    if (this.props.status !== 'DRAFT') {
      throw new ConflictError(
        'INVALID_SEASON_STATUS',
        `Cannot activate a ${this.props.status} season`,
      );
    }
    if (clans.length < 2) {
      throw new ConflictError(
        'SEASON_REQUIRES_TWO_CLANS',
        'A season needs at least 2 clans to be activated',
      );
    }
    const empty = clans.filter((c) => c.memberCount < 1);
    if (empty.length > 0) {
      throw new ConflictError('CLAN_WITHOUT_MEMBERS', 'Every clan needs at least 1 member', {
        clanIds: empty.map((c) => c.clanId),
      });
    }
    const leaderless = clans.filter((c) => !c.hasLeader);
    if (leaderless.length > 0) {
      throw new ConflictError('CLAN_WITHOUT_LEADER', 'Every clan needs a leader to be activated', {
        clanIds: leaderless.map((c) => c.clanId),
      });
    }
    this.props.status = 'ACTIVE';
    this.props.activatedAt = now;
  }

  close(now: Date): void {
    if (this.props.status !== 'ACTIVE') {
      throw new ConflictError(
        'INVALID_SEASON_STATUS',
        `Cannot close a ${this.props.status} season`,
      );
    }
    this.props.status = 'CLOSED';
    this.props.closedAt = now;
  }
}
