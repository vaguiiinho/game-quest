import { ValidationError } from '../errors/domain-error';
import { ValueObject } from './value-object';

/** Percentual inteiro entre 0 e 100. */
export class Percentage extends ValueObject<{ value: number }> {
  private constructor(value: number) {
    super({ value });
  }

  static create(value: number): Percentage {
    if (!Number.isInteger(value) || value < 0 || value > 100) {
      throw new ValidationError(
        'Percentage must be an integer between 0 and 100',
        'INVALID_PERCENTAGE',
      );
    }
    return new Percentage(value);
  }

  get value(): number {
    return this.props.value;
  }

  /** floor(amount * value / 100) */
  of(amount: number): number {
    return Math.floor((amount * this.props.value) / 100);
  }
}
