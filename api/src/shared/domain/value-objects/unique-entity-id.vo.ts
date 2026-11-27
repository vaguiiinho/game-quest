import { randomUUID } from 'node:crypto';
import { ValidationError } from '../errors/domain-error';
import { ValueObject } from './value-object';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * ID compartilhado por todas as entidades (UUID v4). Nao crie IDs por modulo.
 * - `create()` gera um novo UUID v4.
 * - `restore(value)` / `create(value)` validam o formato (lanca `INVALID_ID`).
 */
export class UniqueEntityId extends ValueObject<{ value: string }> {
  private constructor(value: string) {
    super({ value });
  }

  static create(value?: string): UniqueEntityId {
    if (value === undefined) return new UniqueEntityId(randomUUID());
    return UniqueEntityId.restore(value);
  }

  static restore(value: string): UniqueEntityId {
    if (!UUID_V4.test(value)) {
      throw new ValidationError(`Invalid UUID v4: "${value}"`, 'INVALID_ID');
    }
    return new UniqueEntityId(value.toLowerCase());
  }

  static isValid(value: unknown): value is string {
    return typeof value === 'string' && UUID_V4.test(value);
  }

  get value(): string {
    return this.props.value;
  }

  override toString(): string {
    return this.props.value;
  }

  toJSON(): string {
    return this.props.value;
  }
}
