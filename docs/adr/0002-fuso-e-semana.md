# ADR 0002 — Fuso horário e cálculo de semana

- Status: aceito (2026-11-27)

## Contexto
Virada semanal (R17), token semanal (R19) e `WeeklyLeaderLog.weekStart` dependem de "segunda 00:00 no fuso da temporada" (default `America/Sao_Paulo`). O domínio deve ser puro e testável.

## Decisão
- Todos os instantes são persistidos em UTC (`timestamptz`) e trafegam como ISO 8601 nos Outputs.
- Porta `WeekCalendar` (`weekStartOf(instant, tz)`, `isValidTimeZone(tz)`) em `shared/application/ports`; implementação `DateFnsWeekCalendar` (`date-fns` + `@date-fns/tz`) na infraestrutura.
- O domínio recebe `weekStart` (Date) pronto; o VO `WeekStart` apenas encapsula o valor já calculado. Validação de IANA no VO `SeasonRules` pode usar `Intl` (built-in, sem dependência).
- "Agora" vem sempre da porta `Clock` (`SystemClock` em produção, `FixedClock` em testes).
- Job `weekly-rollover`: repeatable BullMQ `0 0 * * 1` com `tz = season.timezone`; o use case recalcula `weekStart = weekStartOf(clock.now(), tz)` e é idempotente via `WeeklyLeaderLog.rolloverKey`.

## Consequências
- Alterar `timezone` de temporada ACTIVE exige re-registrar o repeatable job (fazer no `update-season`).
- Semana 1: sem líder até designação manual (R18) ou primeira virada.
