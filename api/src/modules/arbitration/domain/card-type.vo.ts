import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

export type CardTypeName = 'YELLOW' | 'RED';

export class CardType extends ValueObject<{ value: CardTypeName }> {
  private constructor(value: CardTypeName) {
    super({ value });
  }

  static create(raw: string): CardType {
    if (raw !== 'YELLOW' && raw !== 'RED') {
      throw new ValidationError('Card type must be YELLOW or RED', 'INVALID_CARD_TYPE');
    }
    return new CardType(raw);
  }

  get value(): CardTypeName {
    return this.props.value;
  }

  get isRed(): boolean {
    return this.props.value === 'RED';
  }

  get isYellow(): boolean {
    return this.props.value === 'YELLOW';
  }
}
