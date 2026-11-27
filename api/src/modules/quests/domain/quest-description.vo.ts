import { boundedText } from '../../../shared/domain/value-objects/bounded-text';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

/** Descricao de missao: trim, 0-5000 (pode ser vazia). */
export class QuestDescription extends ValueObject<{ value: string }> {
  private constructor(value: string) {
    super({ value });
  }

  static create(raw: string): QuestDescription {
    return new QuestDescription(
      boundedText(raw, 0, 5000, 'INVALID_QUEST_DESCRIPTION', 'Quest description'),
    );
  }

  get value(): string {
    return this.props.value;
  }
}
