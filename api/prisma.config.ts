import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// DATABASE_URL vem do .env (ver /.env.example). O fallback permite `prisma generate`/`validate`
// em CI sem banco; comandos que conectam (migrate/seed) exigem a variavel real.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'ts-node prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? 'postgresql://gamequest:gamequest@localhost:5432/gamequest',
  },
});
