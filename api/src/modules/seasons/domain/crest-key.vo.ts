import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

const CREST = /^seasons\/([0-9a-f-]{36})\/crests\/[0-9a-f-]{36}\.(jpg|png|webp)$/i;

/** Chave S3 do brasao: `seasons/{seasonId}/crests/{uuid}.(jpg|png|webp)`. */
export class CrestKey extends ValueObject<{ value: string }> {
  private constructor(value: string) {
    super({ value });
  }

  static create(raw: string, seasonId: string): CrestKey {
    const match = typeof raw === 'string' ? CREST.exec(raw) : null;
    if (!match || match[1]?.toLowerCase() !== seasonId.toLowerCase()) {
      throw new ValidationError('Invalid crest key for this season', 'INVALID_CREST_KEY');
    }
    return new CrestKey(raw);
  }

  /** Reidratacao: sem checar a temporada. */
  static restore(raw: string): CrestKey {
    return new CrestKey(raw);
  }

  get value(): string {
    return this.props.value;
  }
}
