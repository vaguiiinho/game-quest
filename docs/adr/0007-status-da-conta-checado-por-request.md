# ADR 0007 — Status da conta checado a cada request (sem `tokenVersion`)

- Status: aceito (2026-11-28). Complementa a ADR 0003 (que não tinha revogação).
- Spec: `docs/specs/v1.1-game-feel-e-contas.md` (D1–D3, D15, R22).

## Contexto
A V1.1 introduz aprovação de cadastro e desativação de conta, que precisa cortar o acesso na hora (JWT de 8h). Também introduz troca de papel pelo admin, que precisa valer sem novo login. Duas opções: (a) `tokenVersion` no usuário + claim no JWT, comparado a cada request; (b) consultar `{role, status}` do usuário por PK a cada request.

## Decisão
- `users.status` (`PENDING_APPROVAL | ACTIVE | DEACTIVATED`). Só `ACTIVE` autentica e usa a API.
- Porta `AccountAccess.resolve(userId) → {role, status} | null` em `shared/application/ports/`, implementada em `identity/infrastructure/` com um SELECT por PK (fora do UoW, sem lock).
- `JwtAuthGuard` (HTTP) e o middleware do handshake do Socket.IO: verificam a assinatura do JWT e depois chamam `AccountAccess`. Usuário ausente ou não `ACTIVE` ⇒ 401 `ACCOUNT_INACTIVE` (socket: `connect_error UNAUTHORIZED`). `request.user.role` passa a vir do banco; o claim `role` do JWT vira apenas dica de UX.
- O verificador de token aceita qualquer `UserRole` válido no claim (inclusive `ADMIN`); a autorização usa o papel do banco.
- Login de conta não ativa: recusado **depois** de a senha conferir, com 403 `ACCOUNT_PENDING_APPROVAL` / `ACCOUNT_DEACTIVATED`.
- Desativação: além da checagem por request, o use case emite `account:deactivated` em `user:{id}` e desconecta os sockets da room (sockets já conectados não passam de novo pelo handshake).
- Web: o roteamento por papel usa `getMe()` em layouts server, não o claim do cookie (`proxy.ts` só checa autenticação).
- Migração: a coluna nasce com default `ACTIVE` (usuários existentes) e só depois o default vira `PENDING_APPROVAL` (migration editada à mão; nunca regerar).

## Alternativas rejeitadas
- `tokenVersion`: também exige leitura no banco por request para ser imediato, e só resolve revogação (não aplica troca de papel). Mais um campo e mais um claim sem ganho.
- Revogar só na expiração do JWT: deixa um usuário desativado com até 8h de acesso.

## Consequências
- +1 SELECT por PK em toda request autenticada e em todo handshake. Base pequena; se virar gargalo, cache em memória por `userId` com TTL curto (≤ 30s) sem mudar o contrato.
- Promoção/rebaixamento vale no request seguinte. Sockets já conectados mantêm as rooms de temporada até reconectar; aceitável porque rebaixar dono de temporada aberta é bloqueado (`USER_OWNS_OPEN_SEASONS`).
- Testes de presentation precisam de um fake de `AccountAccess`.
