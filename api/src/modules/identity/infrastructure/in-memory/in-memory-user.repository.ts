import { ConflictError, NotFoundError } from '../../../../shared/domain/errors/domain-error';
import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { UserRepository } from '../../application/ports/user.repository';
import type { Email } from '../../domain/email.vo';
import { type AvatarConfigData, User } from '../../domain/user.entity';

export class InMemoryUserRepository implements UserRepository {
  readonly items = new Map<string, User>();

  findById(id: UniqueEntityId): Promise<User | null> {
    return Promise.resolve(this.items.get(id.value) ?? null);
  }

  findByEmail(email: Email): Promise<User | null> {
    return Promise.resolve([...this.items.values()].find((u) => u.email.equals(email)) ?? null);
  }

  findManyByIds(ids: UniqueEntityId[]): Promise<User[]> {
    return Promise.resolve(ids.flatMap((id) => this.items.get(id.value) ?? []));
  }

  async existsByEmail(email: Email): Promise<boolean> {
    return (await this.findByEmail(email)) !== null;
  }

  async save(user: User): Promise<void> {
    const clash = await this.findByEmail(user.email);
    if (clash && !clash.id.equals(user.id)) {
      throw new ConflictError('EMAIL_ALREADY_IN_USE', 'E-mail already in use');
    }
    const stored = this.items.get(user.id.value);
    if (stored && stored !== user) {
      // espelha o Prisma: update preserva historicalXp/rank/avatarConfig persistidos
      this.items.set(
        user.id.value,
        User.restore(user.id, {
          name: user.name,
          email: user.email,
          passwordHash: user.passwordHash,
          role: user.role,
          historicalXp: stored.historicalXp,
          rank: stored.rank,
          avatarConfig: stored.avatarConfig,
          createdAt: stored.createdAt,
        }),
      );
      return;
    }
    this.items.set(user.id.value, user);
  }

  async updateAvatar(id: UniqueEntityId, config: AvatarConfigData): Promise<void> {
    const stored = this.items.get(id.value);
    if (!stored) throw new NotFoundError('USER_NOT_FOUND', 'User not found');
    stored.changeAvatar(config);
    await Promise.resolve();
  }
}
