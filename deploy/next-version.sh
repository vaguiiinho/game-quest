#!/usr/bin/env bash
# Calcula a proxima versao semver a partir das tags git `vX.Y.Z`.
# - Sem tag anterior: v1.0.0
# - Padrao: incrementa PATCH a cada push na main
# - Commit desde a ultima tag contendo "[major]" ou "BREAKING CHANGE": incrementa MAJOR
# - Commit desde a ultima tag contendo "[minor]": incrementa MINOR
# Uso: deploy/next-version.sh   (imprime a versao, ex.: v1.0.3)
set -euo pipefail

INITIAL_VERSION="${INITIAL_VERSION:-v1.0.0}"

latest="$(git tag --list 'v[0-9]*.[0-9]*.[0-9]*' --sort=-v:refname | head -n1)"

if [[ -z "$latest" ]]; then
  echo "$INITIAL_VERSION"
  exit 0
fi

if [[ ! "$latest" =~ ^v([0-9]+)\.([0-9]+)\.([0-9]+)$ ]]; then
  echo "tag invalida: $latest" >&2
  exit 1
fi
major="${BASH_REMATCH[1]}"
minor="${BASH_REMATCH[2]}"
patch="${BASH_REMATCH[3]}"

messages="$(git log "${latest}..HEAD" --format='%B')"

if grep -qE '\[major\]|BREAKING CHANGE' <<<"$messages"; then
  echo "v$((major + 1)).0.0"
elif grep -qF '[minor]' <<<"$messages"; then
  echo "v${major}.$((minor + 1)).0"
else
  echo "v${major}.${minor}.$((patch + 1))"
fi
