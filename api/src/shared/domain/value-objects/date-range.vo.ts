import { ValidationError } from '../errors/domain-error';
import { ValueObject } from './value-object';

/** Intervalo com `start < end`. */
export class DateRange extends ValueObject<{ start: Date; end: Date }> {
  private constructor(start: Date, end: Date) {
    super({ start, end });
  }

  static create(start: Date, end: Date): DateRange {
    if (
      !(start instanceof Date) ||
      !(end instanceof Date) ||
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime())
    ) {
      throw new ValidationError('Invalid date range', 'INVALID_DATE_RANGE');
    }
    if (start.getTime() >= end.getTime()) {
      throw new ValidationError('Range start must be before end', 'INVALID_DATE_RANGE');
    }
    return new DateRange(new Date(start), new Date(end));
  }

  get start(): Date {
    return new Date(this.props.start);
  }

  get end(): Date {
    return new Date(this.props.end);
  }

  contains(instant: Date): boolean {
    return (
      instant.getTime() >= this.props.start.getTime() &&
      instant.getTime() <= this.props.end.getTime()
    );
  }
}
