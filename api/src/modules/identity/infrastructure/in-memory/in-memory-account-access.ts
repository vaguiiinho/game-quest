import type {
  AccountAccess,
  AccountSnapshot,
} from '../../../../shared/application/ports/account-access.port';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { UserRepository } from '../../application/ports/user.repository';

/** `AccountAccess` sobre um `UserRepository` (testes unitarios/e2e em memoria). */
export class RepositoryAccountAccess implements AccountAccess {
  constructor(private readonly users: UserRepository) {}

  async resolve(userId: string): Promise<AccountSnapshot | null> {
    if (!UniqueEntityId.isValid(userId)) return null;
    const user = await this.users.findById(UniqueEntityId.restore(userId));
    return user ? { role: user.role, status: user.status.value } : null;
  }
}
