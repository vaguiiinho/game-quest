# ADR 0009 — Usuário demo isolado (papel `DEMO`, deny-by-default e reset diário)

- Status: aceito (2026-11-29). Alterado pela ADR 0010 (2026-12-26): allowlist, hierarquia do papel e ledger no reset.
- Spec: `docs/specs/v1.4-usuario-demo.md` (D1–D10, R29–R32). Complementa as ADRs 0007 e 0008.

## Contexto
Queremos uma conta compartilhada para demonstrar o app. Ela não pode ver nem alterar dados de outros usuários, não pode ganhar privilégios e precisa voltar ao estado limpo todo dia. O RBAC atual é allow-by-default para qualquer usuário autenticado: rotas sem `@Roles` (ex.: `GET /seasons`, `GET /quests/:id`) dependem só do escopo de temporada.

## Decisão
- Novo papel global `DEMO` (enum Postgres ganha o valor; migração só aditiva). Ele fica fora da hierarquia da ADR 0008: só satisfaz a si mesmo, `canOrganize = false` e `AssignableRole` não o inclui.
- **Deny-by-default**: o `RolesGuard` global recusa `DEMO` com 403 `DEMO_ACCOUNT_RESTRICTED` em toda rota autenticada sem `@AllowDemo()`. Allowlist: `GET /me`, `GET /avatars/catalog`, `PUT /me/avatar`. O handshake do Socket.IO recusa `DEMO`. Um teste e2e de inventário de rotas trava a allowlist e prova o 403 em todas as outras.
- Invariantes fora do guard: `enroll-member` recusa `DEMO` (`USER_IS_DEMO`), o admin não altera a conta (`CANNOT_MODIFY_DEMO`, também em `User.changeRole`), o `bootstrap-admin` não a promove e ela não aparece em `/admin/users`.
- A conta nasce `ACTIVE` com `historicalXp` no limiar de LEGEND, o que libera todos os itens do avatar.
- Reset por `ResetDemoAccountUseCase` (script `dist/reset-demo.js`, workflow diário + manual via SSH/`docker exec`). Ele apaga as linhas do demo e o próprio usuário e recria a conta **com id novo**, tudo em uma transação. Só atua em `role = DEMO` (e-mail de outro papel ⇒ aborta). Também aborta (`DEMO_RESET_UNSAFE`) se o demo for ator sobre dados de terceiros ou tiver qualquer linha de ledger.

## Alternativas rejeitadas
- `PARTICIPANT` com flag `isDemo`: cada use case de participante precisaria checar a flag (allow-by-default), e o risco de esquecer uma rota é alto.
- Temporada sandbox para o demo jogar: exige isolar ranking, socket e arbitragem. Vale como follow-up se a demo precisar mostrar o HUD.
- Reset mantendo o id (só zerar campos): os JWTs antigos continuariam válidos por até 8h após o reset.
- Cron na VPS (crontab/container agendado): fica fora do versionamento e da trilha de auditoria. O GitHub Actions reaproveita o padrão e os segredos do `seed-admin.yml`.

## Consequências
- Toda rota nova precisa de decisão explícita para o demo (`@AllowDemo`). Sem ela, a rota fica bloqueada, e o teste de inventário falha se a allowlist mudar sem atualização.
- O verificador de JWT (API) e o `isUserRole` (web) precisam conhecer `DEMO`, sob pena de 401 geral ou loop de login.
- **Ledger permanece append-only (ADR 0004, R16)**: o reset nunca apaga `xp_ledger_entries` (o trigger do banco também impede). Pelas invariantes acima o demo não gera lançamentos; se existir algum, o reset é `DEMO_RESET_UNSAFE` e nada é alterado.
- O reset encerra a sessão ativa do demo (401 `ACCOUNT_INACTIVE` → login).

## Adendo (2026-11-29): credenciais públicas na tela de login
As credenciais da conta demo são exibidas na tela de login (`web/features/auth/DemoAccess.tsx`), junto com o aviso da exclusão diária às 03:00 (Brasília). A conta é isolada (allowlist de 3 rotas) e recriada todo dia, então expor a senha é aceitável. Ao trocar os secrets `SEED_DEMO_EMAIL`/`SEED_DEMO_PASSWORD` do environment `production`, atualize `DEMO_ACCOUNT` no mesmo commit e rode o workflow "Reset demo".
