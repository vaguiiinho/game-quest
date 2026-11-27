# Build a partir da raiz do monorepo: docker build -f api/Dockerfile .
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY api/package.json api/
COPY web/package.json web/
RUN npm ci --workspace @game-quest/api --include-workspace-root --ignore-scripts

FROM deps AS build
COPY api api
RUN npm run prisma:generate -w @game-quest/api && npm run build -w @game-quest/api

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
# Inclui devDependencies (prisma CLI para `migrate deploy`). Otimizar na fase de hardening.
COPY --from=build /app /app
WORKDIR /app/api
EXPOSE 3001
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
