# ADR 0008 — Papel `ADMIN` e hierarquia de papéis globais

- Status: aceito (2026-11-28).
- Spec: `docs/specs/v1.1-game-feel-e-contas.md` (D4–D7, R1', R23–R26).

## Contexto
Na V1 só existiam `ORGANIZER` (criado pelo seed) e `PARTICIPANT` (auto-cadastro), e ninguém gerenciava contas. Produção tem um organizador semeado com temporadas e histórico, que precisa continuar funcionando.

## Decisão
- `UserRole = ADMIN | ORGANIZER | PARTICIPANT` (enum Postgres ganha `ADMIN`). `SeasonRole` (papel dentro de uma temporada) continua `ORGANIZER | PARTICIPANT`: o admin dono de uma temporada aparece nela como `ORGANIZER`.
- Hierarquia só no RBAC global: `roleSatisfies(actual, required)` em `shared/domain/roles.ts` (`ADMIN` satisfaz `ORGANIZER`; `PARTICIPANT` só satisfaz a si mesmo; nada satisfaz `ADMIN` além dele). O `RolesGuard` e as checagens de papel nos use cases (`canOrganize`) usam essas funções; nada compara `role === 'ORGANIZER'` diretamente.
- O escopo por temporada (R2, `season.organizerId`) **não muda**: o admin só gerencia as temporadas que ele criou. Override global e transferência de temporada ficam para depois.
- `ADMIN` só nasce pelo seed (`bootstrap-admin` + `SEED_ADMIN_EMAIL`). Se o e-mail já é `ORGANIZER`, o seed o promove (mesmo id, senha, temporadas). Se é `PARTICIPANT`, o seed aborta sem alterar nada. A API nunca atribui `ADMIN` (`AssignableRole = ORGANIZER | PARTICIPANT`, `INVALID_ROLE`).
- O admin aprova/desativa contas e troca `PARTICIPANT ↔ ORGANIZER`. Não altera a própria conta nem outro `ADMIN` (`CANNOT_CHANGE_OWN_ACCOUNT`, `CANNOT_MODIFY_ADMIN`). Bloqueios de consistência: `USER_OWNS_OPEN_SEASONS` e `USER_HAS_OPEN_MEMBERSHIPS` (R1: organizador/admin não é membro).

## Alternativas rejeitadas
- Admin com override em toda temporada: mexeria em ~30 use cases (`assertOrganizer`/`resolveActorScope`) e na semântica de R2 nesta release.
- Permissões granulares (RBAC por permissão): sem necessidade com 3 papéis.
- Criar admin pela API/UI: abre caminho para escalada de privilégio. O seed é o único ponto de entrada.

## Consequências
- Todo novo `@Roles('ORGANIZER')` vale automaticamente para `ADMIN`. `@Roles('PARTICIPANT')` continua exclusivo.
- Para gerenciar temporadas de outro organizador, o admin precisa da feature de transferência (follow-up). Até lá, desativar/rebaixar um organizador com temporada aberta fica bloqueado.
