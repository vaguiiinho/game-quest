import 'dotenv/config';
import { ResetDemoAccountUseCase } from './modules/identity/application/use-cases/reset-demo-account.use-case';
import { BcryptPasswordHasher } from './modules/identity/infrastructure/bcrypt-password-hasher';
import { PrismaDemoAccountPurger } from './modules/identity/infrastructure/prisma-demo-account-purger';
import { PrismaUserRepository } from './modules/identity/infrastructure/prisma-user.repository';
import { resolveDemoSeedConfig } from './seed-config';
import { PrismaService } from './shared/infrastructure/prisma/prisma.service';
import { PrismaTransactionHost } from './shared/infrastructure/prisma/prisma-transaction-host';
import { PrismaUnitOfWork } from './shared/infrastructure/prisma/prisma-unit-of-work';
import { SystemClock } from './shared/infrastructure/time/system-clock';

/**
 * Apaga e recria a conta demo (V1.4, ADR 0009) em uma transacao. So atua em `role = DEMO`.
 * Credenciais: SEED_DEMO_EMAIL / SEED_DEMO_PASSWORD (obrigatorias em producao). Nunca loga a senha.
 */
export async function resetDemo(env: Record<string, string | undefined>): Promise<void> {
  const config = resolveDemoSeedConfig(env); // falha antes de tocar o banco
  const prisma = new PrismaService();
  try {
    const host = new PrismaTransactionHost(prisma);
    const result = await new ResetDemoAccountUseCase(
      new PrismaUserRepository(host),
      new PrismaDemoAccountPurger(host),
      new BcryptPasswordHasher(),
      new PrismaUnitOfWork(prisma, host),
      new SystemClock(),
    ).execute(config);
    console.log(`demo ${result.action} ${result.userId}`, JSON.stringify(result.purged));
    if (Object.values(result.purged).some((n) => n > 0)) {
      console.warn(
        'WARNING: demo purge removed related rows; aggregate counters were not recalculated.',
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  resetDemo(process.env).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
