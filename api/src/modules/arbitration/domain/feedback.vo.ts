import { boundedText } from '../../../shared/domain/value-objects/bounded-text';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

/** Feedback de rejeicao: trim, 10-1000 chars. */
export class Feedback extends ValueObject<{ value: string }> {
  private constructor(value: string) {
    super({ value });
  }

  static create(raw: string): Feedback {
    return new Feedback(boundedText(raw, 10, 1000, 'INVALID_FEEDBACK', 'Feedback'));
  }

  get value(): string {
    return this.props.value;
  }
}
