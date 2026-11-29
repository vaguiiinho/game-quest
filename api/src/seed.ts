import 'dotenv/config';
import { BootstrapAdminUseCase } from './modules/identity/application/use-cases/bootstrap-admin.use-case';
import { resolveAdminSeedConfig } from './seed-config';
import { resetDemo } from './reset-demo';
import { Email } from './modules/identity/domain/email.vo';
import { RegisterParticipantUseCase } from './modules/identity/application/use-cases/register-participant.use-case';
import { BcryptPasswordHasher } from './modules/identity/infrastructure/bcrypt-password-hasher';
import { PrismaUserRepository } from './modules/identity/infrastructure/prisma-user.repository';
import { PrismaService } from './shared/infrastructure/prisma/prisma.service';
import { PrismaTransactionHost } from './shared/infrastructure/prisma/prisma-transaction-host';
import { SystemClock } from './shared/infrastructure/time/system-clock';

/**
 * Seed idempotente: 1 ADMIN (V1.1, D4: so via seed) + participantes de demonstracao ACTIVE (nao em producao).
 * Credenciais: SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD (fallback depreciado: SEED_ORGANIZER_*).
 * Se o e-mail ja e um ORGANIZER, ele e promovido a ADMIN (mesmo id, senha e temporadas).
 */
async function main(): Promise<void> {
  const prisma = new PrismaService();
  const users = new PrismaUserRepository(new PrismaTransactionHost(prisma));
  const hasher = new BcryptPasswordHasher();
  const clock = new SystemClock();

  const created: string[] = [];
  const ensure = async (label: string, run: () => Promise<unknown>): Promise<void> => {
    try {
      await run();
      created.push(label);
    } catch (error) {
      if ((error as { code?: string }).code !== 'EMAIL_ALREADY_IN_USE') throw error;
    }
  };

  try {
    const adminSeed = resolveAdminSeedConfig(process.env);
    if (adminSeed.deprecated) {
      console.warn(
        'DEPRECATED: SEED_ORGANIZER_* sera removido; use SEED_ADMIN_EMAIL/SEED_ADMIN_PASSWORD.',
      );
    }
    const admin = await new BootstrapAdminUseCase(users, hasher, clock).execute({
      name: 'Administrador',
      email: adminSeed.email,
      password: adminSeed.password,
    });
    if (admin.action === 'CREATED') created.push(`admin ${adminSeed.email}`);
    if (admin.action === 'PROMOTED') console.log(`admin promoted: ${adminSeed.email}`);

    if (process.env.NODE_ENV !== 'production') {
      const demoPassword = process.env.SEED_PARTICIPANT_PASSWORD ?? 'Participant123';
      for (const [name, email] of [
        ['Ana Demo', 'ana@gamequest.local'],
        ['Bruno Demo', 'bruno@gamequest.local'],
      ] as const) {
        await ensure(`participant ${email}`, async () => {
          await new RegisterParticipantUseCase(users, hasher, clock).execute({
            name,
            email,
            password: demoPassword,
          });
          // A6: os participantes de demonstracao entram ACTIVE (register cria PENDING_APPROVAL)
          const demo = await users.findByEmail(Email.create(email));
          if (demo?.ensureActive(clock.now())) await users.save(demo);
        });
      }
    }
    if (process.env.NODE_ENV !== 'production') await resetDemo(process.env);
    console.log(
      created.length
        ? `Seed created: ${created.join(', ')}`
        : 'Seed: nothing to create (already seeded)',
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
