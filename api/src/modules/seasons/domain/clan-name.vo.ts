import { boundedText } from '../../../shared/domain/value-objects/bounded-text';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

/** Nome de cla: trim, 2-40. Unicidade por temporada e checada no use case. */
export class ClanName extends ValueObject<{ value: string }> {
  private constructor(value: string) {
    super({ value });
  }

  static create(raw: string): ClanName {
    return new ClanName(boundedText(raw, 2, 40, 'INVALID_CLAN_NAME', 'Clan name'));
  }

  get value(): string {
    return this.props.value;
  }

  /** Chave de comparacao case-insensitive para unicidade. */
  get key(): string {
    return this.props.value.toLocaleLowerCase('pt-BR');
  }
}
