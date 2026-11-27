import { boundedText } from '../../../shared/domain/value-objects/bounded-text';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

/** Texto da entrega (opcional): trim, <= 5000. `create(undefined)` => `null`. */
export class SubmissionText extends ValueObject<{ value: string }> {
  private constructor(value: string) {
    super({ value });
  }

  static create(raw: string | undefined | null): SubmissionText | null {
    if (raw === undefined || raw === null) return null;
    const text = boundedText(raw, 0, 5000, 'INVALID_SUBMISSION_TEXT', 'Submission text');
    return text.length === 0 ? null : new SubmissionText(text);
  }

  get value(): string {
    return this.props.value;
  }
}
