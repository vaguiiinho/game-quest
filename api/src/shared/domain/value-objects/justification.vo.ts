import { boundedText } from './bounded-text';
import { ValueObject } from './value-object';

/** Justificativa do bonus de superacao: trim, 10-1000 chars. */
export class Justification extends ValueObject<{ value: string }> {
  private constructor(value: string) {
    super({ value });
  }

  static create(raw: string): Justification {
    return new Justification(boundedText(raw, 10, 1000, 'INVALID_JUSTIFICATION', 'Justification'));
  }

  get value(): string {
    return this.props.value;
  }
}
