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
      },
      user.rank,
    );
    user.changeAvatar(config.value);
    await this.users.save(user);
    return { avatarConfigJson: JSON.stringify(user.avatarConfig) };
  }
}
