import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

export type QuestScopeName = 'INDIVIDUAL_GLOBAL' | 'CLAN_COLLECTIVE';

export class QuestScope extends ValueObject<{ value: QuestScopeName }> {
  private constructor(value: QuestScopeName) {
    super({ value });
  }

  static create(raw: string): QuestScope {
    if (raw !== 'INDIVIDUAL_GLOBAL' && raw !== 'CLAN_COLLECTIVE') {
      throw new ValidationError(`Unknown quest scope "${String(raw)}"`, 'INVALID_QUEST_SCOPE');
    }
    return new QuestScope(raw);
  }

  get value(): QuestScopeName {
    return this.props.value;
  }

  get isClan(): boolean {
    return this.props.value === 'CLAN_COLLECTIVE';
  }
}
