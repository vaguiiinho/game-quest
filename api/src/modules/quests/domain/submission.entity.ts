import { Entity } from '../../../shared/domain/entity';
import { ConflictError } from '../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import type { QuestScopeName } from './quest-scope.vo';

export type SubmissionStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'VOIDED_BY_CARD';

type SubmissionProps = {
  questId: UniqueEntityId;
  seasonId: UniqueEntityId;
  scope: QuestScopeName;
  memberId: UniqueEntityId | null;
  clanId: UniqueEntityId;
  submittedByUserId: UniqueEntityId;
  text: string | null;
  evidenceKeys: string[];
  isLate: boolean;
  status: SubmissionStatus;
  baseXpAwarded: number;
  bonusXpAwarded: number;
  bonusJustification: string | null;
  feedback: string | null;
  evaluatedById: UniqueEntityId | null;
  evaluatedAt: Date | null;
  submittedAt: Date;
};

/** Entrega de missao (R13/R14). Avaliacao so a partir de PENDING. */
export class Submission extends Entity<SubmissionProps> {
  static create(input: {
    questId: UniqueEntityId;
    seasonId: UniqueEntityId;
    scope: QuestScopeName;
    /** Obrigatorio para INDIVIDUAL_GLOBAL. */
    memberId: UniqueEntityId | null;
    clanId: UniqueEntityId;
    submittedByUserId: UniqueEntityId;
    text: string | null;
    evidenceKeys: string[];
    isLate: boolean;
    now: Date;
  }): Submission {
    return new Submission({
      questId: input.questId,
      seasonId: input.seasonId,
      scope: input.scope,
      memberId: input.scope === 'INDIVIDUAL_GLOBAL' ? input.memberId : null,
      clanId: input.clanId,
      submittedByUserId: input.submittedByUserId,
      text: input.text,
      evidenceKeys: [...input.evidenceKeys],
      isLate: input.isLate,
      status: 'PENDING',
      baseXpAwarded: 0,
      bonusXpAwarded: 0,
      bonusJustification: null,
      feedback: null,
      evaluatedById: null,
      evaluatedAt: null,
      submittedAt: input.now,
    });
  }

  static restore(id: UniqueEntityId, props: SubmissionProps): Submission {
    return new Submission(props, id);
  }

  get questId(): UniqueEntityId {
    return this.props.questId;
  }
  get seasonId(): UniqueEntityId {
    return this.props.seasonId;
  }
  get scope(): QuestScopeName {
    return this.props.scope;
  }
  get memberId(): UniqueEntityId | null {
    return this.props.memberId;
  }
  get clanId(): UniqueEntityId {
    return this.props.clanId;
  }
  get submittedByUserId(): UniqueEntityId {
    return this.props.submittedByUserId;
  }
  get text(): string | null {
    return this.props.text;
  }
  get evidenceKeys(): string[] {
    return [...this.props.evidenceKeys];
  }
  get isLate(): boolean {
    return this.props.isLate;
  }
  get status(): SubmissionStatus {
    return this.props.status;
  }
  get baseXpAwarded(): number {
    return this.props.baseXpAwarded;
  }
  get bonusXpAwarded(): number {
    return this.props.bonusXpAwarded;
  }
  get bonusJustification(): string | null {
    return this.props.bonusJustification;
  }
  get feedback(): string | null {
    return this.props.feedback;
  }
  get evaluatedById(): UniqueEntityId | null {
    return this.props.evaluatedById;
  }
  get evaluatedAt(): Date | null {
    return this.props.evaluatedAt;
  }
  get submittedAt(): Date {
    return this.props.submittedAt;
  }

  /** R14: chave de unicidade da submissao ativa; `null` quando REJECTED. */
  get activeKey(): string | null {
    if (this.props.status === 'REJECTED') return null;
    return this.props.scope === 'INDIVIDUAL_GLOBAL'
      ? `quest:${this.props.questId.value}:member:${(this.props.memberId as UniqueEntityId).value}`
      : `quest:${this.props.questId.value}:clan:${this.props.clanId.value}`;
  }

  approve(input: {
    base: number;
    bonus: number;
    justification: string | null;
    feedback?: string | null;
    evaluatorId: UniqueEntityId;
    now: Date;
  }): void {
    this.assertPending();
    this.props.status = 'APPROVED';
    this.props.baseXpAwarded = input.base;
    this.props.bonusXpAwarded = input.bonus;
    this.props.bonusJustification = input.justification;
    this.props.feedback = input.feedback ?? null;
    this.finish(input.evaluatorId, input.now);
  }

  voidByCard(evaluatorId: UniqueEntityId, now: Date): void {
    this.assertPending();
    this.props.status = 'VOIDED_BY_CARD';
    this.props.baseXpAwarded = 0;
    this.props.bonusXpAwarded = 0;
    this.finish(evaluatorId, now);
  }

  reject(feedback: string, evaluatorId: UniqueEntityId, now: Date): void {
    this.assertPending();
    this.props.status = 'REJECTED';
    this.props.feedback = feedback;
    this.finish(evaluatorId, now);
  }

  private finish(evaluatorId: UniqueEntityId, now: Date): void {
    this.props.evaluatedById = evaluatorId;
    this.props.evaluatedAt = now;
  }

  private assertPending(): void {
    if (this.props.status !== 'PENDING') {
      throw new ConflictError(
        'SUBMISSION_NOT_PENDING',
        'Only PENDING submissions can be evaluated',
      );
    }
  }
}
