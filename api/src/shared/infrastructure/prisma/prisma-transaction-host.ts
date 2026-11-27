import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from './prisma.service';

export type PrismaDbClient = Prisma.TransactionClient;

/**
 * Guarda o client transacional corrente em AsyncLocalStorage (ADR 0001).
 * Repositorios Prisma SEMPRE acessam o banco via `host.client`: dentro de
 * `UnitOfWork.run` recebem o `tx`; fora dele, o PrismaService (autocommit).
 */
@Injectable()
export class PrismaTransactionHost {
  private readonly storage = new AsyncLocalStorage<PrismaDbClient>();

  constructor(private readonly prisma: PrismaService) {}

  get client(): PrismaDbClient {
    return this.storage.getStore() ?? this.prisma;
  }

  get isInTransaction(): boolean {
    return this.storage.getStore() !== undefined;
  }

  runWith<T>(tx: PrismaDbClient, work: () => Promise<T>): Promise<T> {
    return this.storage.run(tx, work);
  }
}
