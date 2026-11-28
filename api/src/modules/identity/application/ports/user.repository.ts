import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { Email } from '../../domain/email.vo';
import type { AvatarConfigData, User } from '../../domain/user.entity';

export interface UserRepository {
  findById(id: UniqueEntityId): Promise<User | null>;
  findByEmail(email: Email): Promise<User | null>;
  findManyByIds(ids: UniqueEntityId[]): Promise<User[]>;
  existsByEmail(email: Email): Promise<boolean>;
  /** Upsert (update nao toca historicalXp/rank/avatarConfig). Viola unicidade de e-mail => ConflictError `EMAIL_ALREADY_IN_USE`. */
  save(user: User): Promise<void>;
  /**
   * Grava SOMENTE `avatarConfig`. `save` (ramo update) nunca escreve `historicalXp`/`rank`
   * (exclusivos do XpCounterRepository), evitando lost update com snapshots antigos.
   */
  updateAvatar(id: UniqueEntityId, config: AvatarConfigData): Promise<void>;
}

export const USER_REPOSITORY = Symbol('UserRepository');
