import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

export const MAX_SUSPENSION_DAYS = 30;
const DAY_MS = 24 * 3600 * 1000;

/** R11: fim da suspensao no futuro e em ate 30 dias. */
export class SuspensionPeriod extends ValueObject<{ until: Date }> {
  private constructor(until: Date) {
    super({ until });
  }

  static create(until: Date, now: Date): SuspensionPeriod {
    if (!(until instanceof Date) || Number.isNaN(until.getTime())) {
      throw new ValidationError('Invalid suspension end', 'INVALID_SUSPENSION_PERIOD');
    }
    if (
      until.getTime() <= now.getTime() ||
      until.getTime() > now.getTime() + MAX_SUSPENSION_DAYS * DAY_MS
    ) {
      throw new ValidationError(
        `Suspension must end in the future and within ${MAX_SUSPENSION_DAYS} days`,
        'INVALID_SUSPENSION_PERIOD',
      );
    }
    return new SuspensionPeriod(new Date(until));
  }

  get until(): Date {
    return new Date(this.props.until);
  }
}
