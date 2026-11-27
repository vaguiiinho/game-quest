import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

const BCRYPT = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

/** Hash bcrypt ja calculado (cost 12 na criacao; `restore` aceita qualquer cost valido). */
export class PasswordHash extends ValueObject<{ value: string }> {
  private constructor(value: string) {
    super({ value });
  }

  static create(hash: string): PasswordHash {
    if (typeof hash !== 'string' || !BCRYPT.test(hash)) {
      throw new ValidationError('Invalid bcrypt hash', 'INVALID_PASSWORD_HASH');
    }
    return new PasswordHash(hash);
  }

  static restore(hash: string): PasswordHash {
    return PasswordHash.create(hash);
  }

  get value(): string {
    return this.props.value;
  }
}
