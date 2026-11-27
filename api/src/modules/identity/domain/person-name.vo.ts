import { boundedText } from '../../../shared/domain/value-objects/bounded-text';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

/** Nome de pessoa: trim, 2-80 chars. */
export class PersonName extends ValueObject<{ value: string }> {
  private constructor(value: string) {
    super({ value });
  }

  static create(raw: string): PersonName {
    return new PersonName(boundedText(raw, 2, 80, 'INVALID_NAME', 'Name'));
  }

  get value(): string {
    return this.props.value;
  }
}
