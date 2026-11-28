import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

export type AssignableRoleName = 'ORGANIZER' | 'PARTICIPANT';

/** Papeis que o admin pode atribuir (D6): `ADMIN` so via seed. */
export class AssignableRole extends ValueObject<{ value: AssignableRoleName }> {
  private constructor(value: AssignableRoleName) {
    super({ value });
  }

  static create(raw: string): AssignableRole {
    if (raw !== 'ORGANIZER' && raw !== 'PARTICIPANT') {
      throw new ValidationError(`Role "${String(raw)}" cannot be assigned`, 'INVALID_ROLE');
    }
    return new AssignableRole(raw);
  }

  get value(): AssignableRoleName {
    return this.props.value;
  }
}
