#!/usr/bin/env bash
# Executado NA VPS pelo workflow de CD (via ssh). Requer as variaveis:
#   DEPLOY_PATH, IMAGE_TAG, DOCKERHUB_NAMESPACE
# Pre-requisito: $DEPLOY_PATH/.env criado manualmente com os segredos de producao
# (ver docs/adr/0006-ci-cd-e-versionamento.md).
set -euo pipefail

: "${DEPLOY_PATH:?}" "${IMAGE_TAG:?}" "${DOCKERHUB_NAMESPACE:?}"
cd "$DEPLOY_PATH"

if [[ ! -f .env ]]; then
  echo "ERRO: $DEPLOY_PATH/.env nao existe. Crie-o a partir do .env.example antes do primeiro deploy." >&2
  exit 1
fi

# Bloco gerenciado pelo CD: mantem `docker compose` manual (logs/ps/restart) na mesma versao.
sed -i '/^IMAGE_TAG=/d;/^DOCKERHUB_NAMESPACE=/d' .env
printf 'IMAGE_TAG=%s\nDOCKERHUB_NAMESPACE=%s\n' "$IMAGE_TAG" "$DOCKERHUB_NAMESPACE" >> .env

previous="$(cat .deployed-version 2>/dev/null || echo none)"
echo "Deploy $previous -> $IMAGE_TAG"

docker compose pull
docker compose up -d --remove-orphans

# Healthcheck via nginx (a api roda `prisma migrate deploy` no boot).
port="$(grep -E '^HTTP_PORT=' .env | tail -n1 | cut -d= -f2)"
port="${port:-80}"
for i in $(seq 1 30); do
  if curl -fsS "http://localhost:${port}/api/health" >/dev/null 2>&1; then
    echo "$IMAGE_TAG" > .deployed-version
    docker image prune -f >/dev/null
    docker compose ps
    echo "OK: $IMAGE_TAG no ar"
    exit 0
  fi
  sleep 4
done

echo "ERRO: /api/health nao respondeu apos o deploy de $IMAGE_TAG" >&2
docker compose ps
docker compose logs --tail=80 api
exit 1
