import { ValidationError } from '../errors/domain-error';
import { ValueObject } from './value-object';

export const XP_DELTA_MAX = 100_000;

/** Variacao de XP: inteiro diferente de zero com |v| <= 100000. */
export class XpDelta extends ValueObject<{ value: number }> {
  private constructor(value: number) {
    super({ value });
  }

  static create(value: number): XpDelta {
    if (!Number.isInteger(value) || value === 0 || Math.abs(value) > XP_DELTA_MAX) {
      throw new ValidationError(
        `XP delta must be a non-zero integer with absolute value <= ${XP_DELTA_MAX}`,
        'INVALID_XP_DELTA',
      );
    }
    return new XpDelta(value);
  }

  get value(): number {
    return this.props.value;
  }

  get isNegative(): boolean {
    return this.props.value < 0;
  }
}
