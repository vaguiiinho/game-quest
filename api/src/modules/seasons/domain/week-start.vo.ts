import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

/**
 * Instante UTC da segunda 00:00 no fuso da temporada, JA calculado pela porta `WeekCalendar` (ADR 0002).
 * O dominio nao depende de lib de fuso.
 */
export class WeekStart extends ValueObject<{ value: Date }> {
  private constructor(value: Date) {
    super({ value });
  }

  static create(instant: Date): WeekStart {
    if (!(instant instanceof Date) || Number.isNaN(instant.getTime())) {
      throw new ValidationError('Invalid week start', 'INVALID_WEEK_START');
    }
    return new WeekStart(new Date(instant));
  }

  get value(): Date {
    return new Date(this.props.value);
  }

  toISOString(): string {
    return this.props.value.toISOString();
  }
}
