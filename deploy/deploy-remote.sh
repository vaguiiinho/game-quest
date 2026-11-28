#!/usr/bin/env bash
# Executado NA VPS pelo workflow de CD (via ssh). Requer as variaveis:
#   DEPLOY_PATH, IMAGE_TAG, DOCKERHUB_NAMESPACE
# Pre-requisitos (uma vez, manual — ver docs/adr/0006-ci-cd-e-versionamento.md):
#   - $DEPLOY_PATH/.env criado a partir de deploy/.example.env
#   - rede docker externa `projects-deploy-proxy` do Nginx compartilhado
#   - server block (deploy/nginx/templates-ssl) e certificado instalados no Nginx compartilhado
set -euo pipefail

: "${DEPLOY_PATH:?}" "${IMAGE_TAG:?}" "${DOCKERHUB_NAMESPACE:?}"
cd "$DEPLOY_PATH"
trap 'echo "ERRO: deploy-remote.sh falhou na linha $LINENO (exit $?)." >&2' ERR

if [[ ! -f .env ]]; then
  echo "ERRO: $DEPLOY_PATH/.env nao existe. Crie-o com: cp .example.env .env (e troque as senhas)." >&2
  exit 1
fi
if grep -Eq '^[^#]*=.*TROQUE' .env; then
  echo "ERRO: $DEPLOY_PATH/.env ainda tem valores TROQUE-*. Defina as senhas antes do deploy." >&2
  exit 1
fi

# Chave ausente => string vazia (sem abortar pelo pipefail).
env_get() { { grep -E "^$1=" .env || true; } | tail -n1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }
NGINX_CONTAINER="$(env_get NGINX_CONTAINER)"
NGINX_CONTAINER="${NGINX_CONTAINER:-projects-nginx}"

# Bloco gerenciado pelo CD: mantem `docker compose` manual (logs/ps/restart) na mesma versao.
sed -i '/^IMAGE_TAG=/d;/^DOCKERHUB_NAMESPACE=/d' .env
printf 'IMAGE_TAG=%s\nDOCKERHUB_NAMESPACE=%s\n' "$IMAGE_TAG" "$DOCKERHUB_NAMESPACE" >> .env

previous="$(cat .deployed-version 2>/dev/null || echo none)"
echo "Deploy $previous -> $IMAGE_TAG"

docker compose pull
docker compose up -d --remove-orphans

# Healthcheck direto na api (roda `prisma migrate deploy` no boot).
healthy=false
for _ in $(seq 1 30); do
  if docker compose exec -T api node -e \
    "fetch('http://localhost:3001/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" \
    >/dev/null 2>&1; then
    healthy=true
    break
  fi
  sleep 4
done
if [[ "$healthy" != true ]]; then
  echo "ERRO: /api/health nao respondeu apos o deploy de $IMAGE_TAG" >&2
  docker compose ps
  docker compose logs --tail=80 api
  exit 1
fi

# Containers recriados podem mudar de IP: recarrega o Nginx compartilhado para re-resolver
# os upstreams game-quest-*. So recarrega se a config atual for valida (nao derruba outros sites).
if docker exec "$NGINX_CONTAINER" nginx -t >/dev/null 2>&1; then
  docker exec "$NGINX_CONTAINER" nginx -s reload
  echo "Nginx ($NGINX_CONTAINER) recarregado."
else
  echo "AVISO: nginx -t falhou (ou container $NGINX_CONTAINER ausente); Nginx NAO recarregado." >&2
fi

echo "$IMAGE_TAG" > .deployed-version
docker image prune -f >/dev/null
docker compose ps
echo "OK: $IMAGE_TAG no ar"
