import 'dotenv/config';
import { createPrismaResetDemo } from './modules/demo/infrastructure/create-prisma-reset-demo';
import { resolveDemoSeedConfig } from './seed-config';
import { PrismaService } from './shared/infrastructure/prisma/prisma.service';

/**
 * Apaga e recria o sandbox demo (ADR 0010) em uma transacao: conta, participantes ficticios e
 * temporada de exemplo. So atua em dados `DEMO`. Nao precisa de Redis nem S3.
 * Credenciais: SEED_DEMO_EMAIL / SEED_DEMO_PASSWORD (obrigatorias em producao). Nunca loga a senha.
 */
export async function resetDemo(env: Record<string, string | undefined>): Promise<void> {
  const config = resolveDemoSeedConfig(env); // falha antes de tocar o banco
  const prisma = new PrismaService();
  try {
    const result = await createPrismaResetDemo(prisma).execute(config);
    console.log(
      `demo ${result.action} ${result.userId}`,
      JSON.stringify({ purged: result.purged, sandbox: result.sandbox }),
    );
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
