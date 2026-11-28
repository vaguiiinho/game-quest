#!/usr/bin/env bash
# Executado NA VPS pelo workflow de CD (via ssh). Requer as variaveis:
#   DEPLOY_PATH, IMAGE_TAG, DOCKERHUB_NAMESPACE
# Pre-requisitos:
#   - $DEPLOY_PATH/.env criado a partir de deploy/.example.env
#   - rede docker externa `projects-deploy-proxy` do Nginx compartilhado
#   - $DEPLOY_PATH/nginx/gamequest.conf.template (enviado pelo CD)
set -euo pipefail

: "${DEPLOY_PATH:?}" "${IMAGE_TAG:?}" "${DOCKERHUB_NAMESPACE:?}"
cd "$DEPLOY_PATH"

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
trap 'echo "ERRO: deploy-remote.sh falhou na linha $LINENO (exit $?)." >&2' ERR

PROXY_NETWORK=projects-deploy-proxy
HOST="$(env_get GAME_QUEST_HOST)"
BUCKET="$(env_get S3_BUCKET)"
TEMPLATE_DIR="$(env_get NGINX_TEMPLATE_DIR)"
TEMPLATE_DIR="${TEMPLATE_DIR:-/root/projects/infra/nginx/template}"
NGINX_CONTAINER="$(env_get NGINX_CONTAINER)"
for key in GAME_QUEST_HOST S3_BUCKET; do
  if [[ -z "$(env_get "$key")" ]]; then
    echo "ERRO: $key ausente no .env (compare com $DEPLOY_PATH/.example.env)." >&2
    exit 1
  fi
done

if ! docker network inspect "$PROXY_NETWORK" >/dev/null 2>&1; then
  echo "ERRO: rede docker '$PROXY_NETWORK' nao existe (Nginx compartilhado nao esta no ar?)." >&2
  exit 1
fi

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

# --- Nginx compartilhado: publica o server block e recarrega com validacao ---
target="$TEMPLATE_DIR/gamequest.conf.template"
rendered="$(mktemp)"
sed -e "s|\${GAME_QUEST_HOST}|$HOST|g" -e "s|\${GAME_QUEST_S3_BUCKET}|$BUCKET|g" \
  nginx/gamequest.conf.template > "$rendered"

if [[ -z "$NGINX_CONTAINER" ]]; then
  NGINX_CONTAINER="$(docker ps --filter "network=$PROXY_NETWORK" --format '{{.Names}} {{.Image}}' \
    | awk '$2 ~ /nginx/ {print $1; exit}')"
fi

if ! mkdir -p "$TEMPLATE_DIR" 2>/dev/null || [[ ! -w "$TEMPLATE_DIR" ]]; then
  echo "ERRO: sem permissao de escrita em $TEMPLATE_DIR (usuario $(id -un))." >&2
  exit 1
fi

if cmp -s "$rendered" "$target"; then
  echo "Nginx: server block sem alteracoes."
  rm -f "$rendered"
else
  backup=""
  [[ -f "$target" ]] && backup="$(mktemp)" && cp "$target" "$backup"
  install -m 644 "$rendered" "$target"
  rm -f "$rendered"

  if [[ -z "$NGINX_CONTAINER" ]]; then
    echo "AVISO: container do Nginx nao encontrado; template copiado para $target, recarregue o Nginx manualmente." >&2
  else
    # Imagem oficial: regenera conf.d a partir de /etc/nginx/templates e recarrega se a config for valida.
    reload='if [ -x /docker-entrypoint.d/20-envsubst-on-templates.sh ]; then /docker-entrypoint.d/20-envsubst-on-templates.sh >/dev/null; fi; nginx -t && nginx -s reload'
    if docker exec "$NGINX_CONTAINER" sh -c "$reload"; then
      echo "Nginx ($NGINX_CONTAINER) recarregado com o server block de $HOST."
    else
      echo "ERRO: config do Nginx invalida; restaurando o server block anterior." >&2
      if [[ -n "$backup" ]]; then cp "$backup" "$target"; else rm -f "$target"; fi
      docker exec "$NGINX_CONTAINER" sh -c "$reload" || true
      exit 1
    fi
  fi
  [[ -n "$backup" ]] && rm -f "$backup"
fi

echo "$IMAGE_TAG" > .deployed-version
docker image prune -f >/dev/null
docker compose ps

# Verificacao publica (informativa: depende de DNS/TLS fora do controle do deploy).
if curl -fsS --max-time 10 "https://$HOST/api/health" >/dev/null 2>&1 \
  || curl -fsS --max-time 10 "http://$HOST/api/health" >/dev/null 2>&1; then
  echo "OK: $IMAGE_TAG no ar em $HOST"
else
  echo "AVISO: $IMAGE_TAG rodando, mas $HOST/api/health nao respondeu de fora (DNS/TLS/Nginx?)." >&2
fi
