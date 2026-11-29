import { ForbiddenError, ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';
import { PlayerRank } from '../../identity/domain/player-rank.vo';
import { ColorHex } from '../../seasons/domain/color-hex.vo';
import { findCatalogItem } from './avatar-catalog';

export type AvatarColorTarget = 'hairColor' | 'eyeColor' | 'clothColor';

export const CLAN_CLOTH_COLOR = 'clan';

/**
 * Cor de avatar (R29): `#RRGGBB` livre (normalizado em caixa alta), `'clan'` (so no tecido)
 * ou id raro do catalogo no slot do alvo, sujeito a patente.
 */
export class AvatarColor extends ValueObject<{ value: string }> {
  private constructor(value: string) {
    super({ value });
  }

  /** `INVALID_COLOR` (422), `ITEM_NOT_FOUND` (422) ou `ITEM_LOCKED` (403). */
  static create(raw: unknown, target: AvatarColorTarget, rank: PlayerRank): AvatarColor {
    if (typeof raw === 'string' && raw.startsWith('#')) {
      return new AvatarColor(ColorHex.create(raw).value);
    }
    if (raw === CLAN_CLOTH_COLOR) {
      if (target !== 'clothColor') {
        throw new ValidationError(`"clan" is only valid for clothColor`, 'INVALID_COLOR');
      }
      return new AvatarColor(CLAN_CLOTH_COLOR);
    }
    // Reconcilia R29(c) com AC-2/AC-3: o que nem parece id de catalogo ('red') e cor invalida.
    if (typeof raw !== 'string' || !/^[a-z]+-[a-z0-9-]+$/.test(raw)) {
      throw new ValidationError(
        'Color must be #RRGGBB, "clan" or a catalog color id',
        'INVALID_COLOR',
      );
    }
    const found = findCatalogItem(raw);
    if (!found || found.slot !== target) {
      throw new ValidationError(`Unknown ${target} "${String(raw)}"`, 'ITEM_NOT_FOUND');
    }
    if (PlayerRank.create(found.requiredRank).isHigherThan(rank)) {
      throw new ForbiddenError(
        'ITEM_LOCKED',
        `Item "${found.id}" requires rank ${found.requiredRank}`,
      );
    }
    return new AvatarColor(found.id);
  }

  get value(): string {
    return this.props.value;
  }

  isRare(): boolean {
    return !this.props.value.startsWith('#') && this.props.value !== CLAN_CLOTH_COLOR;
  }
}
