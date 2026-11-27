import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

/** Senha em texto puro (8-72 chars, >=1 letra e >=1 digito). Nunca persistida nem serializada. */
export class PlainPassword extends ValueObject<{ value: string }> {
  private constructor(value: string) {
    super({ value });
  }

  static create(raw: string): PlainPassword {
    const value = typeof raw === 'string' ? raw : '';
    // limite de 72 BYTES do bcrypt
    const bytes = Buffer.byteLength(value, 'utf8');
    if (value.length < 8 || bytes > 72 || !/\p{L}/u.test(value) || !/\d/.test(value)) {
      throw new ValidationError(
        'Password must have 8-72 characters with at least one letter and one digit',
        'INVALID_PASSWORD',
      );
    }
    return new PlainPassword(value);
  }

  get value(): string {
    return this.props.value;
  }

  toJSON(): string {
    return '[redacted]';
  }

  override toString(): string {
    return '[redacted]';
  }
}
