import { Entity } from '../../../shared/domain/entity';
import { ConflictError } from '../../../shared/domain/errors/domain-error';
import { Percentage } from '../../../shared/domain/value-objects/percentage.vo';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { XpAmount } from '../../../shared/domain/value-objects/xp-amount.vo';
import { Deadline } from './deadline.vo';
import { QuestDescription } from './quest-description.vo';
import { QuestScope } from './quest-scope.vo';
import { QuestTitle } from './quest-title.vo';

export type QuestStatus = 'DRAFT' | 'PUBLISHED';

type QuestProps = {
  seasonId: UniqueEntityId;
  scope: QuestScope;
  title: QuestTitle;
  description: QuestDescription;
  baseXp: XpAmount;
  deadline: Deadline;
  allowLate: boolean;
  requiresEvidence: boolean;
  maxBonusPercent: Percentage | null;
  maxBonusXp: XpAmount | null;
  status: QuestStatus;
  publishedAt: Date | null;
  createdAt: Date;
};

export type QuestChanges = Partial<{
  scope: QuestScope;
  title: QuestTitle;
  description: QuestDescription;
  baseXp: XpAmount;
  deadline: Deadline;
  allowLate: boolean;
  requiresEvidence: boolean;
  maxBonusPercent: Percentage | null;
  maxBonusXp: XpAmount | null;
}>;

function assertPositive(baseXp: XpAmount): void {
  if (baseXp.value <= 0)
    throw new ValidationError('baseXp must be greater than 0', 'INVALID_BASE_XP');
}

/** Missao: DRAFT -> PUBLISHED (R5). So e editavel em DRAFT. */
export class Quest extends Entity<QuestProps> {
  static create(input: {
    seasonId: UniqueEntityId;
    scope: QuestScope;
    title: QuestTitle;
    description: QuestDescription;
    baseXp: XpAmount;
    deadline: Deadline;
    allowLate: boolean;
    requiresEvidence: boolean;
    maxBonusPercent?: Percentage | null;
    maxBonusXp?: XpAmount | null;
    now: Date;
  }): Quest {
    assertPositive(input.baseXp);
    return new Quest({
      seasonId: input.seasonId,
      scope: input.scope,
      title: input.title,
      description: input.description,
      baseXp: input.baseXp,
      deadline: input.deadline,
      allowLate: input.allowLate,
      requiresEvidence: input.requiresEvidence,
      maxBonusPercent: input.maxBonusPercent ?? null,
      maxBonusXp: input.maxBonusXp ?? null,
      status: 'DRAFT',
      publishedAt: null,
      createdAt: input.now,
    });
  }

  static restore(id: UniqueEntityId, props: QuestProps): Quest {
    return new Quest(props, id);
  }

  get seasonId(): UniqueEntityId {
    return this.props.seasonId;
  }
  get scope(): QuestScope {
    return this.props.scope;
  }
  get title(): QuestTitle {
    return this.props.title;
  }
  get description(): QuestDescription {
    return this.props.description;
  }
  get baseXp(): XpAmount {
    return this.props.baseXp;
  }
  get deadline(): Deadline {
    return this.props.deadline;
  }
  get allowLate(): boolean {
    return this.props.allowLate;
  }
  get requiresEvidence(): boolean {
    return this.props.requiresEvidence;
  }
  get maxBonusPercent(): Percentage | null {
    return this.props.maxBonusPercent;
  }
  get maxBonusXp(): XpAmount | null {
    return this.props.maxBonusXp;
  }
  get status(): QuestStatus {
    return this.props.status;
  }
  get publishedAt(): Date | null {
    return this.props.publishedAt;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }

  get isPublished(): boolean {
    return this.props.status === 'PUBLISHED';
  }

  /** Edicao permitida apenas em DRAFT (R5). */
  update(changes: QuestChanges): void {
    this.assertDraft();
    if (changes.baseXp) assertPositive(changes.baseXp);
    this.props = {
      ...this.props,
      ...Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined)),
    };
  }

  publish(now: Date): void {
    this.assertDraft();
    if (this.props.deadline.isPast(now)) {
      throw new ValidationError('Deadline must be in the future to publish', 'DEADLINE_IN_PAST');
    }
    this.props.status = 'PUBLISHED';
    this.props.publishedAt = now;
  }

  /** Tardia = enviada depois do prazo. */
  isLate(at: Date): boolean {
    return this.props.deadline.isExceededBy(at);
  }

  /** Teto do bonus de superacao (R9): min(floor(baseXp * pct / 100), maxBonusXp ?? infinito). */
  bonusCap(seasonRules: { maxBonusPercent: number; maxBonusXp: number | null }): number {
    const percent = this.props.maxBonusPercent?.value ?? seasonRules.maxBonusPercent;
    const absolute = this.props.maxBonusXp?.value ?? seasonRules.maxBonusXp;
    const byPercent = Math.floor((this.props.baseXp.value * percent) / 100);
    return absolute === null ? byPercent : Math.min(byPercent, absolute);
  }

  private assertDraft(): void {
    if (this.props.status !== 'DRAFT') {
      throw new ConflictError('QUEST_NOT_DRAFT', 'Only DRAFT quests can be changed or published');
    }
  }
}
