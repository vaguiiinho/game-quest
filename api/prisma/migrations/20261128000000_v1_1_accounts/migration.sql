-- V1.1 - contas e papeis (spec docs/specs/v1.1-game-feel-e-contas.md §5.2; ADRs 0007 e 0008).
--
-- EDITADA A MAO. NAO REGERAR. O SQL que o Prisma gera sozinho adiciona a coluna "status" com
-- DEFAULT 'PENDING_APPROVAL', o que deixaria TODOS os usuarios de producao pendentes (sem login).
-- Aqui a coluna nasce com DEFAULT 'ACTIVE' (preenche as linhas existentes) e so depois o default
-- passa a 'PENDING_APPROVAL' (vale apenas para inserts novos). O estado final e identico ao
-- schema.prisma, entao `prisma migrate diff` nao acusa drift.
--
-- Seguranca em producao (Postgres 17):
-- - ADD VALUE em enum roda dentro da transacao da migration (PG >= 12) porque o valor 'ADMIN'
--   nao e usado nesta mesma migration.
-- - ADD COLUMN ... NOT NULL DEFAULT <constante> e so metadado (PG >= 11): sem rewrite da tabela.
-- - Forward-only: rollback = codigo antigo ignora as colunas novas; se preciso, restaurar pg_dump.

-- 1. Novo papel global (ADR 0008). BEFORE mantem a mesma ordem declarada no schema.prisma.
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'ADMIN' BEFORE 'ORGANIZER';

-- 2. Status da conta (ADR 0007).
CREATE TYPE "UserStatus" AS ENUM ('PENDING_APPROVAL', 'ACTIVE', 'DEACTIVATED');

-- 3. Usuarios existentes ficam ACTIVE (continuam logando).
ALTER TABLE "users" ADD COLUMN "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE';

-- 4. A partir daqui, inserts sem status explicito entram como PENDING_APPROVAL.
ALTER TABLE "users" ALTER COLUMN "status" SET DEFAULT 'PENDING_APPROVAL';

-- 5. Auditoria da ultima transicao de status.
ALTER TABLE "users" ADD COLUMN "status_changed_at" TIMESTAMPTZ(3),
ADD COLUMN "status_changed_by_id" UUID;

CREATE INDEX "users_status_created_at_idx" ON "users"("status", "created_at");

ALTER TABLE "users" ADD CONSTRAINT "users_status_changed_by_id_fkey" FOREIGN KEY ("status_changed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
