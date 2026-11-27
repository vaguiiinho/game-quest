import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const PATTERN = new RegExp(
  `^seasons/(${UUID})/submissions/(${UUID})/(${UUID})\\.(jpg|png|webp|pdf)$`,
  'i',
);

/** Chave S3: `seasons/{seasonId}/submissions/{userId}/{uuid}.(jpg|png|webp|pdf)`. */
export class EvidenceKey extends ValueObject<{ value: string; seasonId: string; userId: string }> {
  private constructor(value: string, seasonId: string, userId: string) {
    super({ value, seasonId, userId });
  }

  static create(raw: string): EvidenceKey {
    const match = typeof raw === 'string' ? PATTERN.exec(raw) : null;
    if (!match) throw new ValidationError('Invalid evidence key', 'INVALID_EVIDENCE_KEY');
    return new EvidenceKey(
      raw,
      (match[1] as string).toLowerCase(),
      (match[2] as string).toLowerCase(),
    );
  }

  /** Alem do formato, exige temporada e autor (segundo uuid) esperados. */
  static createFor(raw: string, seasonId: string, authorUserId: string): EvidenceKey {
    const key = EvidenceKey.create(raw);
    if (key.seasonId !== seasonId.toLowerCase() || key.userId !== authorUserId.toLowerCase()) {
      throw new ValidationError(
        'Evidence key does not belong to this season/author',
        'INVALID_EVIDENCE_KEY',
      );
    }
    return key;
  }

  get value(): string {
    return this.props.value;
  }
  get seasonId(): string {
    return this.props.seasonId;
  }
  get userId(): string {
    return this.props.userId;
  }
}
