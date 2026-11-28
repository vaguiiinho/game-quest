import { ForbiddenError, NotFoundError } from '../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import type { User } from '../domain/user.entity';
import type { UserRepository } from './ports/user.repository';

/** Somente `ADMIN` (conta ativa) pode usar os use cases de gestao de contas. */
export async function assertAdmin(users: UserRepository, actorId: string): Promise<User> {
  const actor = await users.findById(UniqueEntityId.restore(actorId));
  if (actor?.role !== 'ADMIN') {
    throw new ForbiddenError('FORBIDDEN_ROLE', 'Only admins can manage accounts');
  }
  return actor;
}

/** Regras comuns (D6): o admin nao altera a propria conta nem outra conta ADMIN. */
export function assertNotSelf(actorId: string, userId: string): void {
  if (actorId.toLowerCase() === userId.toLowerCase()) {
    throw new ForbiddenError('CANNOT_CHANGE_OWN_ACCOUNT', 'Admins cannot change their own account');
  }
}

export function assertTargetNotAdmin(target: User): void {
  if (target.role === 'ADMIN') {
    throw new ForbiddenError('CANNOT_MODIFY_ADMIN', 'Admin accounts cannot be modified');
  }
}

export function userNotFound(): NotFoundError {
  return new NotFoundError('USER_NOT_FOUND', 'User not found');
}
