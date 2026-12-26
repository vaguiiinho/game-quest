import type { PrismaService } from './prisma.service';
import { PrismaTransactionHost } from './prisma-transaction-host';
import { PrismaUnitOfWork, TRANSACTION_OPTIONS } from './prisma-unit-of-work';

describe('PrismaUnitOfWork + PrismaTransactionHost', () => {
  const tx = { tag: 'tx' };
  let transactionCalls: unknown[];
  let prisma: PrismaService;
  let host: PrismaTransactionHost;
  let uow: PrismaUnitOfWork;

  beforeEach(() => {
    transactionCalls = [];
    const fake = {
      tag: 'root',
      $transaction: (fn: (client: unknown) => Promise<unknown>, options: unknown) => {
        transactionCalls.push(options);
        return fn(tx);
      },
    };
    prisma = fake as unknown as PrismaService;
    host = new PrismaTransactionHost(prisma);
    uow = new PrismaUnitOfWork(prisma, host);
  });

  it('uses the root client outside a unit of work', () => {
    expect(host.isInTransaction).toBe(false);
    expect(host.client).toBe(prisma);
  });

  it('exposes the transactional client inside run() and restores afterwards', async () => {
    const seen = await uow.run(async () => {
      await Promise.resolve();
      return { client: host.client, inTx: host.isInTransaction };
    });
    expect(seen).toEqual({ client: tx, inTx: true });
    expect(transactionCalls).toEqual([TRANSACTION_OPTIONS]);
    expect(host.client).toBe(prisma);
  });

  it('accepts longer transaction options for offline routines', async () => {
    const options = { maxWait: 1, timeout: 60_000 };
    await new PrismaUnitOfWork(prisma, host, options).run(() => Promise.resolve());
    expect(transactionCalls).toEqual([options]);
  });

  it('reuses the outer transaction on nested run()', async () => {
    const inner = await uow.run(() => uow.run(() => Promise.resolve(host.client)));
    expect(inner).toBe(tx);
    expect(transactionCalls).toHaveLength(1);
  });

  it('propagates errors (rollback is delegated to $transaction)', async () => {
    await expect(uow.run(() => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    expect(host.isInTransaction).toBe(false);
  });

  it('isolates concurrent units of work', async () => {
    const [a, b] = await Promise.all([
      uow.run(async () => {
        await new Promise((r) => setTimeout(r, 5));
        return host.client;
      }),
      Promise.resolve(host.client),
    ]);
    expect(a).toBe(tx);
    expect(b).toBe(prisma);
  });
});
