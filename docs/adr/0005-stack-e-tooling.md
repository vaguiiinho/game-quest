# ADR 0005 — Versões de stack e tooling (baseline nov/2026)

- Status: aceito (2026-11-27)

## Decisão
- Node 24 (`.nvmrc`), npm workspaces `api/` + `web/`; scripts raiz delegam com `--workspaces --if-present`.
- **TypeScript ~6.0** fixado: TS 7 (nativo) ainda não é suportado por `typescript-eslint` (<6.1) nem `ts-jest` (<7).
- **NestJS 12** (pacotes ESM). A api compila como CommonJS (`module: nodenext`, sem `"type": "module"`, igual ao starter oficial) e carrega Nest via `require(esm)` do Node ≥22. Jest 30 + ts-jest roda com `--experimental-vm-modules` (já embutido nos scripts). Imports relativos sem extensão; o client Prisma gerado usa `.js` e é mapeado no Jest.
- **Prisma 7.10** (não o 8 RC marcado como `latest` no npm): generator `prisma-client` com `output = src/generated/prisma` (gitignored, `postinstall` gera), `prisma.config.ts` com a URL, driver adapter `@prisma/adapter-pg`. Importar de `src/generated/prisma/client`, nunca de `@prisma/client`, e somente em `infrastructure/`.
- **ESLint 10** flat config. Na api, `no-restricted-imports` impede `@nestjs/*`, `@prisma/*`, `generated/`, `infrastructure/` e `presentation/` em `domain/` e `application/`.
- **Next.js 16** App Router + React 19 + Tailwind 4 (CSS-first, `@tailwindcss/postcss`), `output: 'standalone'`. `middleware.ts` virou `proxy.ts`. `next lint` não existe mais: usar `eslint .`. Vitest 5 + Testing Library + jsdom.
- Cobertura: Jest aplica 90% de linhas **por arquivo** em `src/**/domain/**`; o threshold de `application/**` está comentado em `api/jest.config.ts` e deve ser reativado no primeiro use case (Jest falha com glob vazio).
- MinIO: imagens oficiais `minio/minio`/`minio/mc` não são mais publicadas; compose usa `cgr.dev/chainguard/minio` e `minio-client` (`:latest`, distroless). Bucket criado por `minio-init` via `MC_HOST_local`.
- npm 11 bloqueia install scripts por padrão: `allowScripts` na raiz libera `prisma`/`@prisma/engines`.

## Consequências
- Upgrade para TS 7 / Prisma 8 é decisão futura (novo ADR).
