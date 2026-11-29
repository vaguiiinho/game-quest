import { NotFoundError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { UserRepository } from '../../../identity/application/ports/user.repository';
import { AvatarConfig } from '../../domain/avatar-config.vo';

export type UpdateAvatarInput = {
  actorId: string;
  body: string;
  hair: string;
  hairColor: string;
  outfit: string;
  accessories: string[];
  frame: string;
  /** Ausentes = default (R28). */
  face?: string;
  marking?: string | null;
  headwear?: string | null;
  cape?: string | null;
  eyeColor?: string;
  clothColor?: string;
};
export type UpdateAvatarOutput = { avatarConfigJson: string };

export class UpdateAvatarUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(input: UpdateAvatarInput): Promise<UpdateAvatarOutput> {
    const user = await this.users.findById(UniqueEntityId.restore(input.actorId));
    if (!user) throw new NotFoundError('USER_NOT_FOUND', 'User not found');
    const config = AvatarConfig.create(
      {
        body: input.body,
        hair: input.hair,
        hairColor: input.hairColor,
        outfit: input.outfit,
        accessories: input.accessories,
        frame: input.frame,
        face: input.face,
        marking: input.marking,
        headwear: input.headwear,
        cape: input.cape,
        eyeColor: input.eyeColor,
        clothColor: input.clothColor,
      },
      user.rank,
    );
    await this.users.updateAvatar(user.id, config.value);
    return { avatarConfigJson: JSON.stringify(config.value) };
  }
}
