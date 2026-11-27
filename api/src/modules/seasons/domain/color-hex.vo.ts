import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

/** Cor `#RRGGBB`, normalizada em maiusculas. */
export class ColorHex extends ValueObject<{ value: string }> {
  private constructor(value: string) {
    super({ value });
  }

  static create(raw: string): ColorHex {
    if (typeof raw !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(raw)) {
      throw new ValidationError('Color must match #RRGGBB', 'INVALID_COLOR');
    }
    return new ColorHex(raw.toUpperCase());
  }

  get value(): string {
    return this.props.value;
  }
}
