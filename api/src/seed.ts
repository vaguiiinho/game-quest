import 'dotenv/config';
import { CreateOrganizerUseCase } from './modules/identity/application/use-cases/create-organizer.use-case';
import { RegisterParticipantUseCase } from './modules/identity/application/use-cases/register-participant.use-case';
import { BcryptPasswordHasher } from './modules/identity/infrastructure/bcrypt-password-hasher';
import { PrismaUserRepository } from './modules/identity/infrastructure/prisma-user.repository';
import { PrismaService } from './shared/infrastructure/prisma/prisma.service';
import { PrismaTransactionHost } from './shared/infrastructure/prisma/prisma-transaction-host';
import { SystemClock } from './shared/infrastructure/time/system-clock';

/**
 * Seed idempotente: 1 organizador (R1: so via seed/CLI) + participantes de demonstracao (nao em producao).
 * Credenciais: SEED_ORGANIZER_EMAIL / SEED_ORGANIZER_PASSWORD (ver .env.example).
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
    const organizerEmail = process.env.SEED_ORGANIZER_EMAIL ?? 'organizer@gamequest.local';
    const organizerPassword = process.env.SEED_ORGANIZER_PASSWORD;
    if (!organizerPassword) throw new Error('SEED_ORGANIZER_PASSWORD is required');
    await ensure(`organizer ${organizerEmail}`, () =>
      new CreateOrganizerUseCase(users, hasher, clock).execute({
        name: 'Organizador',
        email: organizerEmail,
        password: organizerPassword,
      }),
    );

    if (process.env.NODE_ENV !== 'production') {
      const demoPassword = process.env.SEED_PARTICIPANT_PASSWORD ?? 'Participant123';
      for (const [name, email] of [
        ['Ana Demo', 'ana@gamequest.local'],
        ['Bruno Demo', 'bruno@gamequest.local'],
      ] as const) {
        await ensure(`participant ${email}`, () =>
          new RegisterParticipantUseCase(users, hasher, clock).execute({
            name,
            email,
            password: demoPassword,
          }),
        );
      }
    }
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
