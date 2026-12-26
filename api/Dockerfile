# Build a partir da raiz do monorepo: docker build -f api/Dockerfile .
FROM node:24-alpine AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY api/package.json api/
COPY web/package.json web/

FROM manifests AS build
RUN npm ci --workspace @game-quest/api --include-workspace-root --ignore-scripts
COPY api api
RUN npm run prisma:generate -w @game-quest/api && npm run build -w @game-quest/api

# So dependencias de producao. A CLI do Prisma e uma delas: aplica as migrations no boot.
FROM manifests AS prod-deps
RUN npm ci --omit=dev --workspace @game-quest/api --include-workspace-root --ignore-scripts
# Baixa agora o schema engine usado por `migrate deploy`, para o boot nao depender da rede.
RUN node node_modules/@prisma/engines/dist/scripts/postinstall.js

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /app /app
WORKDIR /app/api
COPY api/prisma prisma
COPY api/prisma.config.ts ./
COPY --from=build /app/api/dist dist
EXPOSE 3001
# `exec`: o Node recebe o SIGTERM do Docker e encerra filas e conexoes antes de sair.
CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/main.js"]
