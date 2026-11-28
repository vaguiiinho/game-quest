import { NotFoundError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { UserRepository } from '../ports/user.repository';

export type GetCurrentUserInput = { userId: string };
export type GetCurrentUserOutput = {
  userId: string;
  name: string;
  email: string;
  role: string;
  status: string;
  historicalXp: number;
  rank: string;
  nextRankXp: number | null;
  avatarConfigJson: string;
};

export class GetCurrentUserUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(input: GetCurrentUserInput): Promise<GetCurrentUserOutput> {
    const user = await this.users.findById(UniqueEntityId.restore(input.userId));
    if (!user) throw new NotFoundError('USER_NOT_FOUND', 'User not found');
    return {
      userId: user.id.value,
      name: user.name.value,
      email: user.email.value,
      role: user.role,
      status: user.status.value,
      historicalXp: user.historicalXp,
      rank: user.rank.value,
      nextRankXp: user.rank.nextThreshold(),
      avatarConfigJson: JSON.stringify(user.avatarConfig),
    };
  }
}
