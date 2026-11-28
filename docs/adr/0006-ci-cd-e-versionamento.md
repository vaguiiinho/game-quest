# ADR 0006 — CI/CD com GitHub Actions, versionamento semântico automático e deploy em VPS

- **Status:** aceito
- **Data:** 2026-11-27

## Contexto
Cada push na `main` deve gerar uma versão nova, publicar as imagens no Docker Hub e atualizar a VPS, sem passos manuais.

## Decisão
Workflow único `.github/workflows/ci-cd.yml`:

| Job | Quando | O que faz |
|---|---|---|
| `ci` | PR e push na `main` | `npm ci`, prisma generate/validate, lint, typecheck, `test:cov`, e2e da api, build |
| `release` | push na `main` com `ci` verde | `deploy/next-version.sh` calcula a versão, cria tag anotada `vX.Y.Z` e GitHub Release com notas geradas |
| `docker` | após `release` | build/push de `<DOCKER_HUB_USERNAME>/game-quest-{api,web}` com tags `vX.Y.Z` e `latest` (cache GHA) |
| `deploy` | após `docker` | copia `deploy/docker-compose.prod.yml` → `$VPS_PATH/docker-compose.yml`, `deploy/nginx/nginx.conf` → `$VPS_PATH/nginx/` e `deploy/deploy-remote.sh`; faz `docker login`, `pull`, `up -d`, healthcheck em `/api/health` |

**Versionamento** (tags git são a fonte da verdade; `package.json` não é alterado):
- Sem tag anterior → `v1.0.0`.
- Padrão: incrementa **patch** a cada push na `main`.
- `[minor]` em alguma mensagem de commit desde a última tag → incrementa **minor**.
- `[major]` ou `BREAKING CHANGE` → incrementa **major**.
- `concurrency` serializa `release` e `deploy`; tags criadas com `GITHUB_TOKEN` não disparam novos workflows (sem loop).

**Secrets do repositório:** `DOCKER_HUB_USERNAME`, `DOCKER_HUB_ACCESS_TOKEN`, `VPS_HOST`, `VPS_PORT`, `VPS_USER`, `VPS_PATH`, `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`. O job `deploy` usa o environment `production` (permite adicionar aprovação manual em Settings → Environments).

## Pré-requisitos na VPS (uma vez)
1. Docker Engine + plugin Compose v2; `curl`; usuário `VPS_USER` no grupo `docker`.
2. Criar `$VPS_PATH/.env` com os segredos de produção (o deploy falha com mensagem clara se faltar). Mínimo:
   ```env
   POSTGRES_PASSWORD=<forte>
   JWT_SECRET=<openssl rand -base64 48>
   CORS_ORIGIN=https://seu-dominio
   S3_ACCESS_KEY=<usuario-minio>
   S3_SECRET_KEY=<senha-minio-forte>
   S3_PUBLIC_ENDPOINT=https://seu-dominio:9000   # alcançável pelo navegador
   MINIO_CORS_ORIGIN=https://seu-dominio
   COOKIE_SECURE=true                           # false apenas se servir sem HTTPS
   HTTP_PORT=80
   ```
   `IMAGE_TAG` e `DOCKERHUB_NAMESPACE` são gravados automaticamente pelo deploy.
3. Seed do organizador inicial (uma vez, após o primeiro deploy):
   `docker compose exec api node dist/seed.js` (com `SEED_ORGANIZER_EMAIL`/`SEED_ORGANIZER_PASSWORD` no `.env`).

## Rollback
Na VPS: `sed -i 's/^IMAGE_TAG=.*/IMAGE_TAG=vX.Y.Z/' .env && docker compose up -d`. Migrations Prisma são forward-only; rollback de schema exige migration corretiva.

## Consequências
- Postgres/Redis não expõem portas em produção; MinIO expõe só a porta S3 (presigned upload). Console MinIO fechado.
- TLS não é tratado pelo compose: terminar HTTPS no proxy da VPS (ex.: Caddy/Traefik/Certbot à frente do `nginx`) ou ajustar `nginx.conf`.
