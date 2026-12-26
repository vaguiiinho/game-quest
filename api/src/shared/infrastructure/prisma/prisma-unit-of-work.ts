import { Injectable, Optional } from '@nestjs/common';
import type { UnitOfWork } from '../../application/ports/unit-of-work.port';
import { PrismaService } from './prisma.service';
import { PrismaTransactionHost } from './prisma-transaction-host';

export const TRANSACTION_OPTIONS = { maxWait: 5_000, timeout: 15_000 } as const;

export type TransactionOptions = { maxWait: number; timeout: number };

/**
 * UnitOfWork sobre `$transaction` interativa (ADR 0001).
 * - Isolamento default do Postgres (READ COMMITTED) + `SELECT ... FOR UPDATE` nos repositorios
 *   para linhas disputadas (submission, member, clan).
 * - Chamadas aninhadas reutilizam a transacao corrente (sem savepoints).
 */
@Injectable()
export class PrismaUnitOfWork implements UnitOfWork {
  constructor(
    private readonly prisma: PrismaService,
    private readonly host: PrismaTransactionHost,
    /** So para rotinas fora do Nest que precisam de mais tempo (reset do demo). */
    @Optional() private readonly options: TransactionOptions = TRANSACTION_OPTIONS,
  ) {}

  run<T>(work: () => Promise<T>): Promise<T> {
    if (this.host.isInTransaction) return work();
    return this.prisma.$transaction((tx) => this.host.runWith(tx, work), this.options);
  }
}
