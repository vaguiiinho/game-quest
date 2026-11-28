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
| `deploy` | após `docker` | copia `deploy/docker-compose.prod.yml` → `$VPS_PATH/docker-compose.yml`, `deploy/.example.env` e `deploy/deploy-remote.sh`; faz `docker login`, `pull`, `up -d`, healthcheck em `/api/health`, e recarrega o Nginx compartilhado (`nginx -t` + reload) para re-resolver os upstreams |

**Versionamento** (tags git são a fonte da verdade; `package.json` não é alterado):
- Sem tag anterior → `v1.0.0`.
- Padrão: incrementa **patch** a cada push na `main`.
- `[minor]` em alguma mensagem de commit desde a última tag → incrementa **minor**.
- `[major]` ou `BREAKING CHANGE` → incrementa **major**.
- `concurrency` serializa `release` e `deploy`; tags criadas com `GITHUB_TOKEN` não disparam novos workflows (sem loop).

**Secrets do repositório:** `DOCKER_HUB_USERNAME`, `DOCKER_HUB_ACCESS_TOKEN`, `VPS_HOST`, `VPS_PORT`, `VPS_USER`, `VPS_PATH`, `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`. O job `deploy` usa o environment `production` (permite adicionar aprovação manual em Settings → Environments).

## Pré-requisitos na VPS (uma vez)
1. Docker Engine + plugin Compose v2; `curl`; usuário `VPS_USER` no grupo `docker`.
2. Nginx compartilhado no ar, ligado à rede docker externa `projects-deploy-proxy` e com `/etc/nginx/includes/proxy.conf`. O compose do game-quest não sobe Nginx próprio: `api`, `web` e `minio` entram nessa rede com os aliases `game-quest-*`.
3. Nginx e certificado (manual, uma vez): copiar `deploy/nginx/templates/game-quest.conf.template` (só HTTP, com `/.well-known/acme-challenge/`) renderizado para `/root/projects/infra/nginx/templates-ssl/` (montado em `/etc/nginx/templates` do `projects-nginx`), recarregar, emitir o certificado com o certbot da infra (`--webroot -w /var/www/certbot -d <dominio>`) e então trocar pelo `deploy/nginx/templates-ssl/game-quest.conf.template` e recarregar.
4. `cd $VPS_PATH && cp .example.env .env && chmod 600 .env` e trocar os valores `TROQUE-*` (o deploy recusa enquanto existirem). `IMAGE_TAG` e `DOCKERHUB_NAMESPACE` são gravados automaticamente pelo deploy.
5. Seed do organizador inicial (uma vez, após o primeiro deploy):
   `docker compose exec api node dist/seed.js` (com `SEED_ORGANIZER_EMAIL`/`SEED_ORGANIZER_PASSWORD` no `.env`).

## Rollback
Na VPS: `sed -i 's/^IMAGE_TAG=.*/IMAGE_TAG=vX.Y.Z/' .env && docker compose up -d`. Migrations Prisma são forward-only; rollback de schema exige migration corretiva.

## Consequências
- Nenhum serviço publica portas no host. Uploads/downloads presigned passam pelo Nginx em `/<S3_BUCKET>/` (Host preservado para a assinatura SigV4). Console MinIO fechado.
- TLS fica a cargo do Nginx compartilhado (o template já serve `/.well-known/acme-challenge/`). Sem HTTPS, usar `http://` nas URLs do `.env` e `COOKIE_SECURE=false`.

## Seed do admin (workflow manual)
`.github/workflows/seed-admin.yml` (`workflow_dispatch`, environment `production`) reutiliza as credenciais SSH do deploy e roda `node dist/seed.js` no container `game-quest-api`. Secrets: `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` (enviados pelo stdin, fora da linha de comando). Idempotente: cria o ADMIN ou promove o organizer com esse e-mail; recusa participante.
