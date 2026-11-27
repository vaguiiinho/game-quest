import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

/** Prazo da missao. `create` exige data futura (criacao/publicacao); `restore` reidrata sem checar. */
export class Deadline extends ValueObject<{ value: Date }> {
  private constructor(value: Date) {
    super({ value });
  }

  static create(instant: Date, now: Date): Deadline {
    if (!(instant instanceof Date) || Number.isNaN(instant.getTime())) {
      throw new ValidationError('Invalid deadline', 'INVALID_DATE');
    }
    if (instant.getTime() <= now.getTime()) {
      throw new ValidationError('Deadline must be in the future', 'DEADLINE_IN_PAST');
    }
    return new Deadline(new Date(instant));
  }

  static restore(instant: Date): Deadline {
    return new Deadline(new Date(instant));
  }

  get value(): Date {
    return new Date(this.props.value);
  }

  isPast(now: Date): boolean {
    return this.props.value.getTime() <= now.getTime();
  }

  /** `true` quando `at` ultrapassa o prazo. */
  isExceededBy(at: Date): boolean {
    return at.getTime() > this.props.value.getTime();
  }
}
