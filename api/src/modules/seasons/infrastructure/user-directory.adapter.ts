import { Inject, Injectable } from '@nestjs/common';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../../identity/application/ports/user.repository';
import { Email } from '../../identity/domain/email.vo';
import type { User } from '../../identity/domain/user.entity';
import type { UserDirectory, UserSummary } from '../application/ports/user-directory.port';

export function toUserSummary(user: User): UserSummary {
  return {
    id: user.id.value,
    name: user.name.value,
    email: user.email.value,
    role: user.role,
    status: user.status.value,
    rank: user.rank.value,
    avatarConfigJson: JSON.stringify(user.avatarConfig),
  };
}

/** Adapta o `UserRepository` (identity) para a porta `UserDirectory` (seasons). */
@Injectable()
export class IdentityUserDirectory implements UserDirectory {
  constructor(@Inject(USER_REPOSITORY) private readonly users: UserRepository) {}

  async findById(id: string): Promise<UserSummary | null> {
    if (!UniqueEntityId.isValid(id)) return null;
    const user = await this.users.findById(UniqueEntityId.restore(id));
    return user ? toUserSummary(user) : null;
  }

  async lockById(id: string): Promise<void> {
    await this.users.findByIdForUpdate(UniqueEntityId.restore(id));
  }

  async findByEmail(email: string): Promise<UserSummary | null> {
    let parsed: Email;
    try {
      parsed = Email.create(email);
    } catch {
      return null;
    }
    const user = await this.users.findByEmail(parsed);
    return user ? toUserSummary(user) : null;
  }

  async findManyByIds(ids: string[]): Promise<UserSummary[]> {
    const users = await this.users.findManyByIds(ids.map((id) => UniqueEntityId.restore(id)));
    return users.map(toUserSummary);
  }
}
