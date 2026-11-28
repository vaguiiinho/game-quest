import { NotFoundError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { UserRepository } from '../../../identity/application/ports/user.repository';
import { PlayerRank } from '../../../identity/domain/player-rank.vo';
import { AVATAR_CATALOG } from '../../domain/avatar-catalog';

export type GetAvatarCatalogInput = { actorId: string };
export type GetAvatarCatalogOutput = {
  items: { itemId: string; slot: string; label: string; requiredRank: string; unlocked: boolean }[];
};

export class GetAvatarCatalogUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(input: GetAvatarCatalogInput): Promise<GetAvatarCatalogOutput> {
    const user = await this.users.findById(UniqueEntityId.restore(input.actorId));
    if (!user) throw new NotFoundError('USER_NOT_FOUND', 'User not found');
    return {
      items: AVATAR_CATALOG.map((item) => ({
        itemId: item.id,
        slot: item.slot,
        label: item.label,
        requiredRank: item.requiredRank,
        unlocked: !PlayerRank.create(item.requiredRank).isHigherThan(user.rank),
      })),
    };
  }
}
