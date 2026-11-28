#!/usr/bin/env bash
# Executado NA VPS pelo workflow de CD (via ssh). Requer as variaveis:
#   DEPLOY_PATH, IMAGE_TAG, DOCKERHUB_NAMESPACE
# Pre-requisitos:
#   - $DEPLOY_PATH/.env criado a partir de deploy/.example.env
#   - rede docker externa `projects-deploy-proxy` do Nginx compartilhado
#   - $DEPLOY_PATH/nginx/{templates,templates-ssl}/gamequest.conf.template (enviados pelo CD)
#   - diretorios PATH_TEMPLATE e PATH_TEMPLATE_SSL existentes no Nginx compartilhado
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
# Diretorios de templates do Nginx compartilhado. Ordem: variavel de ambiente (secrets
# PATH_TEMPLATE / PATH_TEMPLATE_SSL passados pelo CD) -> .env -> $NGINX_INFRA_DIR/templates{,-ssl}.
NGINX_INFRA_DIR="$(env_get NGINX_INFRA_DIR)"
NGINX_INFRA_DIR="${NGINX_INFRA_DIR:-/root/infra/nginx}"
PATH_TEMPLATE="${PATH_TEMPLATE:-$(env_get PATH_TEMPLATE)}"
PATH_TEMPLATE="${PATH_TEMPLATE:-$NGINX_INFRA_DIR/templates}"
PATH_TEMPLATE_SSL="${PATH_TEMPLATE_SSL:-$(env_get PATH_TEMPLATE_SSL)}"
PATH_TEMPLATE_SSL="${PATH_TEMPLATE_SSL:-$NGINX_INFRA_DIR/templates-ssl}"
NGINX_CONTAINER="$(env_get NGINX_CONTAINER)"
# Comando executado DENTRO do container do Nginx para aplicar os templates.
# Padrao (imagem oficial): regenera conf.d a partir de /etc/nginx/templates, valida e recarrega.
NGINX_RELOAD_CMD="$(env_get NGINX_RELOAD_CMD)"
NGINX_RELOAD_CMD="${NGINX_RELOAD_CMD:-if [ -x /docker-entrypoint.d/20-envsubst-on-templates.sh ]; then /docker-entrypoint.d/20-envsubst-on-templates.sh >/dev/null; fi; nginx -t && nginx -s reload}"
# Unico arquivo que este deploy escreve no Nginx compartilhado (nunca toca em outros projetos).
NGINX_FILE=gamequest.conf.template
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

# --- Nginx compartilhado: publica os server blocks e recarrega com validacao ---
# templates/      -> HTTP (bootstrap/ACME)    templates-ssl/ -> HTTPS
# Escreve SOMENTE <diretorio>/$NGINX_FILE; demais arquivos dos diretorios ficam intactos.
declare -A backup=()
declare -A target_dir=([templates]="${PATH_TEMPLATE%/}" [templates-ssl]="${PATH_TEMPLATE_SSL%/}")

render() {
  sed -e "s|\${GAME_QUEST_HOST}|$HOST|g" -e "s|\${GAME_QUEST_S3_BUCKET}|$BUCKET|g" "nginx/$1/$NGINX_FILE"
}

# publish <dir>: retorna 0 se o arquivo mudou, 1 se ja estava igual.
publish() {
  local dir="${target_dir[$1]}" dst="${target_dir[$1]}/$NGINX_FILE" tmp
  if [[ ! -d "$dir" || ! -w "$dir" ]]; then
    echo "ERRO: $dir nao existe ou sem permissao de escrita (usuario $(id -un))." >&2
    exit 1
  fi
  tmp="$(mktemp)"
  render "$1" > "$tmp"
  if cmp -s "$tmp" "$dst"; then rm -f "$tmp"; return 1; fi
  backup[$1]=""
  if [[ -f "$dst" ]]; then backup[$1]="$(mktemp)"; cp "$dst" "${backup[$1]}"; fi
  install -m 644 "$tmp" "$dst"
  rm -f "$tmp"
  echo "Nginx: atualizado $dst"
}

restore() {
  local dst="${target_dir[$1]}/$NGINX_FILE"
  if [[ -n "${backup[$1]:-}" ]]; then
    cp "${backup[$1]}" "$dst"
  else
    rm -f "$dst"
    # O envsubst da imagem oficial nao apaga a saida de um template removido: remove o
    # conf gerado do game-quest para nao deixar config invalida para o proximo restart.
    [[ -n "$NGINX_CONTAINER" ]] && docker exec "$NGINX_CONTAINER" sh -c \
      'rm -f "${NGINX_ENVSUBST_OUTPUT_DIR:-/etc/nginx/conf.d}/'"${NGINX_FILE%.template}"'"' || true
  fi
  echo "Nginx: restaurado $dst" >&2
}

nginx_reload() { docker exec "$NGINX_CONTAINER" sh -c "$NGINX_RELOAD_CMD"; }

if [[ -z "$NGINX_CONTAINER" ]]; then
  NGINX_CONTAINER="$(docker ps --filter "network=$PROXY_NETWORK" --format '{{.Names}} {{.Image}}' \
    | awk '$2 ~ /nginx/ {print $1; exit}')"
fi

# Sem certificado o bloco 443 reprova o nginx -t: nao publica o template HTTPS ate ele existir.
publish_dirs=(templates templates-ssl)
if [[ -n "$NGINX_CONTAINER" ]] && ! docker exec "$NGINX_CONTAINER" test -f "/etc/letsencrypt/live/$HOST/fullchain.pem"; then
  publish_dirs=(templates)
  echo "AVISO: certificado /etc/letsencrypt/live/$HOST/ ausente no $NGINX_CONTAINER; template HTTPS nao publicado." >&2
fi

changed=()
for d in "${publish_dirs[@]}"; do
  if publish "$d"; then changed+=("$d"); fi
done

if [[ ${#changed[@]} -eq 0 ]]; then
  echo "Nginx: server blocks sem alteracoes."
elif [[ -z "$NGINX_CONTAINER" ]]; then
  echo "AVISO: container do Nginx nao encontrado; templates copiados, recarregue o Nginx manualmente." >&2
elif nginx_reload; then
  echo "Nginx ($NGINX_CONTAINER) recarregado: ${changed[*]}."
else
  # Causa mais comum: certificado de $HOST ainda nao emitido. Mantem o HTTP no ar.
  if [[ -v "backup[templates-ssl]" ]]; then
    restore templates-ssl
    if nginx_reload; then
      echo "AVISO: template HTTPS rejeitado pelo nginx -t (certificado de $HOST existe?). Servindo apenas HTTP." >&2
    else
      [[ -v "backup[templates]" ]] && restore templates
      nginx_reload || true
      echo "ERRO: config do Nginx invalida; templates do game-quest restaurados." >&2
      exit 1
    fi
  else
    restore templates
    nginx_reload || true
    echo "ERRO: config do Nginx invalida; template HTTP do game-quest restaurado." >&2
    exit 1
  fi
fi
for f in "${backup[@]}"; do [[ -n "$f" ]] && rm -f "$f"; done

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
