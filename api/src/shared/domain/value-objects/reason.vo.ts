import { boundedText } from './bounded-text';
import { ValueObject } from './value-object';

/** Motivo (cartao, ajuste, token): trim, 10-500 chars. */
export class Reason extends ValueObject<{ value: string }> {
  private constructor(value: string) {
    super({ value });
  }

  static create(raw: string): Reason {
    return new Reason(boundedText(raw, 10, 500, 'INVALID_REASON', 'Reason'));
  }

  get value(): string {
    return this.props.value;
  }
}
