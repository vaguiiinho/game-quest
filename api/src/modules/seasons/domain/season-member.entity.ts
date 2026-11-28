import { Entity } from '../../../shared/domain/entity';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';

type MemberProps = {
  seasonId: UniqueEntityId;
  userId: UniqueEntityId;
  clanId: UniqueEntityId;
  seasonXp: number;
  weeklyXp: number;
  isWeeklyLeader: boolean;
  yellowCardPending: boolean;
  redCardUntil: Date | null;
  joinedAt: Date;
};

/** Participante de uma temporada (R1/R3/R10/R11). */
export class SeasonMember extends Entity<MemberProps> {
  static create(input: {
    seasonId: UniqueEntityId;
    userId: UniqueEntityId;
    clanId: UniqueEntityId;
    now: Date;
  }): SeasonMember {
    return new SeasonMember({
      seasonId: input.seasonId,
      userId: input.userId,
      clanId: input.clanId,
      seasonXp: 0,
      weeklyXp: 0,
      isWeeklyLeader: false,
      yellowCardPending: false,
      redCardUntil: null,
      joinedAt: input.now,
    });
  }

  static restore(id: UniqueEntityId, props: MemberProps): SeasonMember {
    return new SeasonMember(props, id);
  }

  get seasonId(): UniqueEntityId {
    return this.props.seasonId;
  }
  get userId(): UniqueEntityId {
    return this.props.userId;
  }
  get clanId(): UniqueEntityId {
    return this.props.clanId;
  }
  get seasonXp(): number {
    return this.props.seasonXp;
  }
  get weeklyXp(): number {
    return this.props.weeklyXp;
  }
  get isWeeklyLeader(): boolean {
    return this.props.isWeeklyLeader;
  }
  get yellowCardPending(): boolean {
    return this.props.yellowCardPending;
  }
  get redCardUntil(): Date | null {
    return this.props.redCardUntil;
  }
  get joinedAt(): Date {
    return this.props.joinedAt;
  }

  /** Checagem lazy (R11): suspenso enquanto `redCardUntil > now`. */
  isSuspended(now: Date): boolean {
    return this.props.redCardUntil !== null && this.props.redCardUntil.getTime() > now.getTime();
  }

  canSubmit(now: Date): boolean {
    return !this.isSuspended(now);
  }

  /** Lider vigente e elegivel (sem vermelho ativo). */
  isEffectiveLeader(now: Date): boolean {
    return this.props.isWeeklyLeader && !this.isSuspended(now);
  }

  setLeader(isLeader: boolean): void {
    this.props.isWeeklyLeader = isLeader;
  }

  receiveYellowCard(): void {
    this.props.yellowCardPending = true;
  }

  consumeYellowCard(): void {
    this.props.yellowCardPending = false;
  }

  /** Mantem o maior prazo (R11). Suspensao tambem retira a lideranca. */
  applyRedCard(until: Date): void {
    const current = this.props.redCardUntil;
    if (current === null || until.getTime() > current.getTime()) this.props.redCardUntil = until;
    this.props.isWeeklyLeader = false;
  }

  resetWeekly(): void {
    this.props.weeklyXp = 0;
  }

  /**
   * Piso zero (R7). Calculo de dominio (usado por repositorios em memoria); a persistencia real
   * e via UPDATE atomico. Retorna o efeito efetivamente aplicado por contador.
   */
  applyXp(delta: { season: number; weekly: number }): { season: number; weekly: number } {
    const season = Math.max(this.props.seasonXp + delta.season, 0);
    const weekly = Math.max(this.props.weeklyXp + delta.weekly, 0);
    const applied = { season: season - this.props.seasonXp, weekly: weekly - this.props.weeklyXp };
    this.props.seasonXp = season;
    this.props.weeklyXp = weekly;
    return applied;
  }
}
