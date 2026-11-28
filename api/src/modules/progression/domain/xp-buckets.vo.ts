import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

export type XpBucketName = 'SEASON' | 'WEEKLY' | 'CLAN' | 'HISTORICAL';

const ORDER: readonly XpBucketName[] = ['SEASON', 'WEEKLY', 'CLAN', 'HISTORICAL'];

/** Subconjunto nao vazio dos 4 contadores de XP (R6/R16), em ordem canonica e sem repeticao. */
export class XpBuckets extends ValueObject<{ values: XpBucketName[] }> {
  private constructor(values: XpBucketName[]) {
    super({ values });
  }

  static create(values: readonly string[]): XpBuckets {
    const unknown = values.filter((v) => !ORDER.includes(v as XpBucketName));
    if (unknown.length > 0 || values.length === 0) {
      throw new ValidationError(
        'XP buckets must be a non-empty subset of SEASON, WEEKLY, CLAN, HISTORICAL',
        'INVALID_XP_BUCKETS',
      );
    }
    return new XpBuckets(ORDER.filter((b) => values.includes(b)));
  }

  has(bucket: XpBucketName): boolean {
    return this.props.values.includes(bucket);
  }

  toArray(): XpBucketName[] {
    return [...this.props.values];
  }
}
