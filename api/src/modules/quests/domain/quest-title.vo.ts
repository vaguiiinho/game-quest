import { boundedText } from '../../../shared/domain/value-objects/bounded-text';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

/** Titulo de missao: trim, 3-120. */
export class QuestTitle extends ValueObject<{ value: string }> {
  private constructor(value: string) {
    super({ value });
  }

  static create(raw: string): QuestTitle {
    return new QuestTitle(boundedText(raw, 3, 120, 'INVALID_QUEST_TITLE', 'Quest title'));
  }

  get value(): string {
    return this.props.value;
  }
}
