import { ValidationError } from '../errors/domain-error';
import { ValueObject } from './value-object';

/** Quantidade de XP: inteiro >= 0. */
export class XpAmount extends ValueObject<{ value: number }> {
  private constructor(value: number) {
    super({ value });
  }

  static create(value: number): XpAmount {
    if (!Number.isInteger(value) || value < 0) {
      throw new ValidationError('XP amount must be an integer >= 0', 'INVALID_XP_AMOUNT');
    }
    return new XpAmount(value);
  }

  get value(): number {
    return this.props.value;
  }
}
