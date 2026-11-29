import type { KeysetCursor } from '../../../../shared/application/cursor';
import type { AccountStatusName, UserRole } from '../../../../shared/domain/roles';
import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { Email } from '../../domain/email.vo';
import type { AvatarConfigData, User } from '../../domain/user.entity';

export type UserListQuery = {
  status?: AccountStatusName;
  role?: UserRole;
  /** Substring de nome/e-mail (case-insensitive). */
  query?: string;
  after?: KeysetCursor;
  /** Quantos itens retornar (o use case pede limit+1 para detectar a proxima pagina). */
  limit: number;
};

export type AccountStatusCounts = { pending: number; active: number; deactivated: number };

export interface UserRepository {
  findById(id: UniqueEntityId): Promise<User | null>;
  /**
   * Le o usuario travando a linha (`SELECT ... FOR UPDATE`) dentro da transacao corrente (A7).
   * Fora de transacao equivale a `findById`.
   */
  findByIdForUpdate(id: UniqueEntityId): Promise<User | null>;
  findByEmail(email: Email): Promise<User | null>;
  /** Le por e-mail travando a linha (`FOR UPDATE`) dentro da transacao corrente (V1.4, reset). */
  findByEmailForUpdate(email: Email): Promise<User | null>;
  findManyByIds(ids: UniqueEntityId[]): Promise<User[]>;
  existsByEmail(email: Email): Promise<boolean>;
  /** Nunca inclui contas `DEMO` (D5), nem nos itens nem em `countByStatus`. Ordem `createdAt desc, id desc` (keyset). */
  list(query: UserListQuery): Promise<User[]>;
  countByStatus(): Promise<AccountStatusCounts>;
  /** Upsert (update grava nome/e-mail/hash/papel/status mas nao toca historicalXp/rank/avatarConfig). Viola unicidade de e-mail => ConflictError `EMAIL_ALREADY_IN_USE`. */
  save(user: User): Promise<void>;
  /**
   * Grava SOMENTE `avatarConfig`. `save` (ramo update) nunca escreve `historicalXp`/`rank`
   * (exclusivos do XpCounterRepository), evitando lost update com snapshots antigos.
   */
  updateAvatar(id: UniqueEntityId, config: AvatarConfigData): Promise<void>;
}

export const USER_REPOSITORY = Symbol('UserRepository');
