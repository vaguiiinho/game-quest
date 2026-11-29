import { ConflictError, NotFoundError } from '../../../../shared/domain/errors/domain-error';
import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type {
  AccountStatusCounts,
  UserListQuery,
  UserRepository,
} from '../../application/ports/user.repository';
import type { Email } from '../../domain/email.vo';
import { type AvatarConfigData, User } from '../../domain/user.entity';

export class InMemoryUserRepository implements UserRepository {
  readonly items = new Map<string, User>();

  findById(id: UniqueEntityId): Promise<User | null> {
    return Promise.resolve(this.items.get(id.value) ?? null);
  }

  findByIdForUpdate(id: UniqueEntityId): Promise<User | null> {
    return this.findById(id);
  }

  findByEmailForUpdate(email: Email): Promise<User | null> {
    return this.findByEmail(email);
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

  list(query: UserListQuery): Promise<User[]> {
    const needle = query.query?.trim().toLowerCase();
    const { after } = query;
    const rows = [...this.items.values()]
      .filter((u) => !query.status || u.status.value === query.status)
      .filter((u) => (query.role ? u.role === query.role : u.role !== 'DEMO'))
      .filter(
        (u) =>
          !needle || u.name.value.toLowerCase().includes(needle) || u.email.value.includes(needle),
      )
      .sort(
        (a, b) =>
          b.createdAt.getTime() - a.createdAt.getTime() || b.id.value.localeCompare(a.id.value),
      )
      .filter(
        (u) =>
          !after ||
          u.createdAt.getTime() < after.at.getTime() ||
          (u.createdAt.getTime() === after.at.getTime() && u.id.value < after.id),
      );
    return Promise.resolve(rows.slice(0, query.limit));
  }

  countByStatus(): Promise<AccountStatusCounts> {
    const all = [...this.items.values()].filter((u) => u.role !== 'DEMO');
    const count = (s: string): number => all.filter((u) => u.status.value === s).length;
    return Promise.resolve({
      pending: count('PENDING_APPROVAL'),
      active: count('ACTIVE'),
      deactivated: count('DEACTIVATED'),
    });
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
          status: user.status,
          statusChangedAt: user.statusChangedAt,
          statusChangedById: user.statusChangedById,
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
