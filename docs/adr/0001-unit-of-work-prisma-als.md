# ADR 0001 — UnitOfWork sobre Prisma `$transaction` + AsyncLocalStorage

- Status: aceito (2026-11-27)

## Contexto
Use cases que movem XP (aprovar, ajustar, token, rollover) tocam várias tabelas (submission, member, clan, user, ledger, card) e precisam ser atômicos (R16, CA7). A camada de aplicação não pode conhecer Prisma.

## Decisão
- Porta `UnitOfWork { run<T>(work: () => Promise<T>): Promise<T> }` em `api/src/shared/application/ports/unit-of-work.port.ts` (token `UNIT_OF_WORK`).
- Implementação `PrismaUnitOfWork` usa `$transaction` interativa (`maxWait 5s`, `timeout 15s`, READ COMMITTED) e publica o `tx` em `PrismaTransactionHost` (AsyncLocalStorage).
- Repositórios Prisma **sempre** usam `host.client` (tx dentro do `run`, client raiz fora). Nenhum repositório recebe `tx` por parâmetro.
- `run` aninhado reutiliza a transação externa (sem savepoints). `XpAwarder` pode chamar `run` sem saber se já está numa transação.
- Concorrência: `SELECT ... FOR UPDATE` (SQL raw via `host.client.$queryRaw`) em submission/member/clan + `UPDATE ... GREATEST(x + $1, 0)` para contadores.
- Efeitos externos (RealtimeNotifier, agendamento BullMQ) **depois** de `run` resolver. Falha neles é logada e não reverte. Exceção: o agendamento do job de expiração pode ocorrer após o commit sem risco, pois a suspensão é checada de forma lazy (R11).

## Consequências
- Testes unitários usam `PassthroughUnitOfWork` (`src/shared/testing`). Integração usa Postgres real.
- Transações longas bloqueiam linhas: use cases não fazem I/O externo (S3 HEAD, etc.) dentro do `run`.
