import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import type { User as UserModel } from '../../../generated/prisma/client';
import { ConflictError } from '../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { PrismaTransactionHost } from '../../../shared/infrastructure/prisma/prisma-transaction-host';
import type { UserRepository } from '../application/ports/user.repository';
import { Email } from '../domain/email.vo';
import { PasswordHash } from '../domain/password-hash.vo';
import { PersonName } from '../domain/person-name.vo';
import { PlayerRank } from '../domain/player-rank.vo';
import { type AvatarConfigData, User } from '../domain/user.entity';

export function toUserDomain(row: UserModel): User {
  return User.restore(UniqueEntityId.restore(row.id), {
    name: PersonName.create(row.name),
    email: Email.create(row.email),
    passwordHash: PasswordHash.restore(row.passwordHash),
    role: row.role,
    historicalXp: row.historicalXp,
    rank: PlayerRank.create(row.rank),
    avatarConfig: row.avatarConfig as unknown as AvatarConfigData,
    createdAt: row.createdAt,
  });
}

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly host: PrismaTransactionHost) {}

  async findById(id: UniqueEntityId): Promise<User | null> {
    const row = await this.host.client.user.findUnique({ where: { id: id.value } });
    return row ? toUserDomain(row) : null;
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

  async save(user: User): Promise<void> {
    const data = {
      name: user.name.value,
      email: user.email.value,
      passwordHash: user.passwordHash.value,
      role: user.role,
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
