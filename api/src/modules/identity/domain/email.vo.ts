import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** E-mail normalizado (trim + lowercase), <= 254 chars. */
export class Email extends ValueObject<{ value: string }> {
  private constructor(value: string) {
    super({ value });
  }

  static create(raw: string): Email {
    const value = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
    if (value.length === 0 || value.length > 254 || !EMAIL_REGEX.test(value)) {
      throw new ValidationError('Invalid e-mail address', 'INVALID_EMAIL');
    }
    return new Email(value);
  }

  get value(): string {
    return this.props.value;
  }
}
