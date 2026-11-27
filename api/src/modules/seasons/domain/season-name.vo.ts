import { boundedText } from '../../../shared/domain/value-objects/bounded-text';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

/** Nome de temporada: trim, 3-80. */
export class SeasonName extends ValueObject<{ value: string }> {
  private constructor(value: string) {
    super({ value });
  }

  static create(raw: string): SeasonName {
    return new SeasonName(boundedText(raw, 3, 80, 'INVALID_SEASON_NAME', 'Season name'));
  }

  get value(): string {
    return this.props.value;
  }
}
