import { Injectable } from '@nestjs/common';
import type {
  AccountAccess,
  AccountSnapshot,
} from '../../../shared/application/ports/account-access.port';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { PrismaTransactionHost } from '../../../shared/infrastructure/prisma/prisma-transaction-host';

/** SELECT por PK de `{role, status}` a cada request (ADR 0007). */
@Injectable()
export class PrismaAccountAccess implements AccountAccess {
  constructor(private readonly host: PrismaTransactionHost) {}

  async resolve(userId: string): Promise<AccountSnapshot | null> {
    if (!UniqueEntityId.isValid(userId)) return null;
    const row = await this.host.client.user.findUnique({
      where: { id: userId.toLowerCase() },
      select: { role: true, status: true },
    });
    return row ? { role: row.role, status: row.status } : null;
  }
}
