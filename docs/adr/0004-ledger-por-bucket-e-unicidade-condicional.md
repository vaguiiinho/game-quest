# ADR 0004 — Ledger com efeito por bucket e unicidade condicional por colunas-chave

- Status: aceito (2026-11-27)

## Contexto
1. R7 aplica clamp por contador: um ajuste de -50 pode aplicar -30 em `seasonXp`, -10 em `weeklyXp`, -50 em `totalXp` e 0 em `historicalXp`. Um único `amount` não representa isso, e CA7 (soma do ledger = contador) ficaria impossível.
2. Regras "1 submissão ativa por (missão, membro|clã)" (R14) e "rollover idempotente por (temporada, clã, semana)" (R17) são índices únicos parciais, não suportados pelo schema Prisma.

## Decisão
- `XpLedgerEntry` guarda `amount` (nominal solicitado) + `appliedSeason`, `appliedWeekly`, `appliedClan`, `appliedHistorical` (efeito real). Invariante CA7: `Σ appliedX` = contador X (para `weeklyXp`, somando apenas entradas desde o último `weekStart`, pois a virada zera sem ledger — o reset é auditado pelo `WeeklyLeaderLog`).
- O repositório lê o valor anterior sob `FOR UPDATE` (ou via subquery no `UPDATE ... RETURNING`), aplica `GREATEST(x + delta, 0)` e o `XpAwarder` grava `applied = novo - anterior` no ledger na mesma transação.
- Unicidade condicional por coluna-chave nula: `Submission.activeKey` (`quest:{q}:member:{m}` / `quest:{q}:clan:{c}`; `NULL` ao rejeitar) e `WeeklyLeaderLog.rolloverKey` (`{season}:{clan}:{weekStartISO}` para AUTO; `NULL` para MANUAL). Postgres permite múltiplos `NULL` em `UNIQUE`. Violação (`P2002`) é traduzida pelo repositório para `ALREADY_SUBMITTED` / no-op.
- Restrições não expressáveis no Prisma ficam no SQL da migration inicial: `CHECK` de piso zero, período, percentuais, `baseXp > 0`, cartão RED⇔`suspended_until`, buckets não vazios, e trigger que bloqueia `UPDATE/DELETE` em `xp_ledger_entries` (R16).
- Membro↔clã da mesma temporada garantido por FK composta `season_members(clan_id, season_id) → clans(id, season_id)`.

## Consequências
- Novas migrations geradas por `prisma migrate dev` não apagam CHECKs/trigger (Prisma não os conhece), mas edições manuais de SQL devem ser revisadas.
- Testes de integração podem limpar tabelas com `TRUNCATE` (trigger é por linha).
