import { ForbiddenError, ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';
import { PlayerRank } from '../../identity/domain/player-rank.vo';
import { type AvatarConfigData, DEFAULT_AVATAR_CONFIG } from '../../identity/domain/user.entity';
import { AvatarColor } from './avatar-color.vo';
import { type AvatarSlot, findCatalogItem } from './avatar-catalog';

export const MAX_ACCESSORIES = 3;

/** Entrada: os slots da V1.1 sao opcionais; ausente = default (R28). */
export type AvatarConfigInput = Omit<
  AvatarConfigData,
  'face' | 'marking' | 'headwear' | 'cape' | 'eyeColor' | 'clothColor'
> & {
  eyeColor?: string;
  clothColor?: string;
  face?: string;
  marking?: string | null;
  headwear?: string | null;
  cape?: string | null;
};

function item(id: unknown, slot: AvatarSlot) {
  const found = typeof id === 'string' ? findCatalogItem(id) : undefined;
  if (!found || found.slot !== slot) {
    throw new ValidationError(`Unknown ${slot} item "${String(id)}"`, 'ITEM_NOT_FOUND');
  }
  return found;
}

/** Configuracao de avatar validada contra o catalogo (existencia, slot e patente). */
export class AvatarConfig extends ValueObject<{ value: AvatarConfigData }> {
  private constructor(value: AvatarConfigData) {
    super({ value });
  }

  /** `ITEM_NOT_FOUND` (422) para ids/slots invalidos; `ITEM_LOCKED` (403) se `requiredRank > rank`. */
  static create(input: AvatarConfigInput, rank: PlayerRank): AvatarConfig {
    const accessories = input.accessories ?? [];
    if (accessories.length > MAX_ACCESSORIES || new Set(accessories).size !== accessories.length) {
      throw new ValidationError(
        `At most ${MAX_ACCESSORIES} distinct accessories are allowed`,
        'INVALID_ACCESSORIES',
      );
    }
    // Cores primeiro: INVALID_COLOR (422) / ITEM_NOT_FOUND / ITEM_LOCKED (R29).
    const hairColor = AvatarColor.create(input.hairColor, 'hairColor', rank).value;
    const eyeColor = AvatarColor.create(
      input.eyeColor ?? DEFAULT_AVATAR_CONFIG.eyeColor,
      'eyeColor',
      rank,
    ).value;
    const clothColor = AvatarColor.create(
      input.clothColor ?? DEFAULT_AVATAR_CONFIG.clothColor,
      'clothColor',
      rank,
    ).value;
    const face = input.face ?? DEFAULT_AVATAR_CONFIG.face;
    const optional = (id: string | null | undefined, slot: AvatarSlot) =>
      id === null || id === undefined ? [] : [item(id, slot)];
    const items = [
      item(input.body, 'body'),
      item(input.hair, 'hair'),
      item(face, 'face'),
      ...optional(input.marking, 'marking'),
      ...optional(input.headwear, 'headwear'),
      ...optional(input.cape, 'cape'),
      item(input.outfit, 'outfit'),
      item(input.frame, 'frame'),
      ...accessories.map((id) => item(id, 'accessory')),
    ];
    for (const entry of items) {
      if (PlayerRank.create(entry.requiredRank).isHigherThan(rank)) {
        throw new ForbiddenError(
          'ITEM_LOCKED',
          `Item "${entry.id}" requires rank ${entry.requiredRank}`,
        );
      }
    }
    return new AvatarConfig({
      body: input.body,
      hair: input.hair,
      hairColor,
      outfit: input.outfit,
      accessories: [...accessories],
      frame: input.frame,
      face,
      marking: input.marking ?? null,
      headwear: input.headwear ?? null,
      cape: input.cape ?? null,
      eyeColor,
      clothColor,
    });
  }

  get value(): AvatarConfigData {
    return { ...this.props.value, accessories: [...this.props.value.accessories] };
  }
}
