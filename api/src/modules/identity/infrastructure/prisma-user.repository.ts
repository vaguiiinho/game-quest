import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import type { User as UserModel } from '../../../generated/prisma/client';
import { ConflictError } from '../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { PrismaTransactionHost } from '../../../shared/infrastructure/prisma/prisma-transaction-host';
import type {
  AccountStatusCounts,
  UserListQuery,
  UserRepository,
} from '../application/ports/user.repository';
import { AccountStatus } from '../domain/account-status.vo';
import { Email } from '../domain/email.vo';
import { PasswordHash } from '../domain/password-hash.vo';
import { PersonName } from '../domain/person-name.vo';
import { PlayerRank } from '../domain/player-rank.vo';
import { type AvatarConfigData, normalizeAvatarConfig, User } from '../domain/user.entity';

export function toUserDomain(row: UserModel): User {
  return User.restore(UniqueEntityId.restore(row.id), {
    name: PersonName.create(row.name),
    email: Email.create(row.email),
    passwordHash: PasswordHash.restore(row.passwordHash),
    role: row.role,
    historicalXp: row.historicalXp,
    rank: PlayerRank.create(row.rank),
    avatarConfig: normalizeAvatarConfig(row.avatarConfig as unknown as Partial<AvatarConfigData>),
    createdAt: row.createdAt,
    status: AccountStatus.create(row.status),
    statusChangedAt: row.statusChangedAt,
    statusChangedById: row.statusChangedById ? UniqueEntityId.restore(row.statusChangedById) : null,
  });
}

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly host: PrismaTransactionHost) {}

  async findById(id: UniqueEntityId): Promise<User | null> {
    const row = await this.host.client.user.findUnique({ where: { id: id.value } });
    return row ? toUserDomain(row) : null;
  }

  async findByIdForUpdate(id: UniqueEntityId): Promise<User | null> {
    await this.host.client.$queryRaw`SELECT id FROM users WHERE id = ${id.value}::uuid FOR UPDATE`;
    return this.findById(id);
  }

  async findByEmailForUpdate(email: Email): Promise<User | null> {
    await this.host.client.$queryRaw`SELECT id FROM users WHERE email = ${email.value} FOR UPDATE`;
    return this.findByEmail(email);
  }

  async findByEmail(email: Email): Promise<User | null> {
    const row = await this.host.client.user.findUnique({ where: { email: email.value } });
    return row ? toUserDomain(row) : null;
  }

  async findManyByIds(ids: UniqueEntityId[]): Promise<User[]> {
    const rows = await this.host.client.user.findMany({
      where: { id: { in: ids.map((i) => i.value) } },
    });
    return rows.map(toUserDomain);
  }

  async existsByEmail(email: Email): Promise<boolean> {
    return (await this.host.client.user.count({ where: { email: email.value } })) > 0;
  }

  async list(query: UserListQuery): Promise<User[]> {
    const text = query.query?.trim();
    const and: Prisma.UserWhereInput[] = [];
    if (text) {
      and.push({
        OR: [
          { name: { contains: text, mode: 'insensitive' } },
          { email: { contains: text.toLowerCase() } },
        ],
      });
    }
    if (query.after) {
      and.push({
        OR: [
          { createdAt: { lt: query.after.at } },
          { createdAt: query.after.at, id: { lt: query.after.id } },
        ],
      });
    }
    const rows = await this.host.client.user.findMany({
      where: {
        ...(query.status ? { status: query.status } : {}),
        role: query.role ? query.role : { not: 'DEMO' },
        ...(and.length > 0 ? { AND: and } : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit,
    });
    return rows.map(toUserDomain);
  }

  async countByStatus(): Promise<AccountStatusCounts> {
    const groups = await this.host.client.user.groupBy({
      by: ['status'],
      where: { role: { not: 'DEMO' } },
      _count: { _all: true },
    });
    const count = (status: string): number =>
      groups.find((g) => g.status === status)?._count._all ?? 0;
    return {
      pending: count('PENDING_APPROVAL'),
      active: count('ACTIVE'),
      deactivated: count('DEACTIVATED'),
    };
  }

  async save(user: User): Promise<void> {
    const data = {
      name: user.name.value,
      email: user.email.value,
      passwordHash: user.passwordHash.value,
      role: user.role,
      status: user.status.value,
      statusChangedAt: user.statusChangedAt,
      statusChangedById: user.statusChangedById?.value ?? null,
    };
    try {
      await this.host.client.user.upsert({
        where: { id: user.id.value },
        create: {
          id: user.id.value,
          ...data,
          historicalXp: user.historicalXp,
          rank: user.rank.value,
          avatarConfig: user.avatarConfig,
          createdAt: user.createdAt,
        },
        update: data,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictError('EMAIL_ALREADY_IN_USE', 'E-mail already in use');
      }
      throw error;
    }
  }

  async updateAvatar(id: UniqueEntityId, config: AvatarConfigData): Promise<void> {
    await this.host.client.user.update({
      where: { id: id.value },
      data: { avatarConfig: config },
    });
  }
}
