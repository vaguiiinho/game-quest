# ADR 0003 — Autenticação: JWT próprio, Bearer na API e cookie httpOnly no web/socket

- Status: aceito (2026-11-27)

## Decisão
- API emite JWT HS256 `{ sub, role }`, 8h (`JWT_SECRET`, `JWT_EXPIRES_IN`). Senhas com bcrypt cost 12.
- REST: a API aceita **somente** `Authorization: Bearer` (sem cookie) — elimina CSRF na API.
- Web: Server Action de login recebe o token e grava cookie `gq_token` (httpOnly, SameSite=Lax, Secure em produção, `Max-Age` = expiração). Módulos `server-only` (`web/lib/api`) leem o cookie e repassam como Bearer. O token nunca é exposto a JS do navegador.
- Socket.IO: handshake lê o cookie `gq_token` (mesma origem via Nginx; `/socket.io` → api). Token inválido/ausente ⇒ `disconnect`. Em dev sem Nginx: `NEXT_PUBLIC_SOCKET_URL` + CORS `credentials` restrito a `CORS_ORIGIN`.
- Gate de rotas no web: `web/proxy.ts` (Next 16 renomeou `middleware.ts` para `proxy.ts`) só redireciona; autorização real é sempre na API (guards + escopo por temporada).
- Sem refresh token e sem revogação na V1 (logout = apagar cookie). Rate limit no login (10/min/IP) com `@nestjs/throttler`, confiando em `X-Forwarded-For` do Nginx (`trust proxy`).

## Consequências
- Cookie e API precisam compartilhar origem pública (Nginx). Expiração do JWT força novo login.
