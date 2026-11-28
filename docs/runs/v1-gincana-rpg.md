# Run — V1 Gincana Educacional RPG

- **Data:** 2026-11-27
- **Fluxo:** Completo (`/feature`) — origem: `plan.md`
- **Specs:** `docs/specs/v1-gincana-rpg.md`, `docs/specs/v1-ui-design.md` · **ADRs:** `docs/adr/0001`–`0006`
- **Modelos:** primários conforme frontmatter dos agentes; sem fallback.

## Agentes acionados
| Etapa | Agente | Resultado |
|---|---|---|
| Spec | planner | 21 regras (R1–R21), ~40 use cases, contratos REST/Socket, 14 CAs |
| Arquitetura + scaffold | architect | ADRs 0001–0005, schema Prisma + migration (CHECKs, trigger de imutabilidade do ledger), monorepo, Docker/Nginx |
| Design | ui-designer | tokens, rotas, `<RpgAvatar />` em 7 camadas SVG, a11y/motion |
| Backend A | backend-dev | identity, seasons, quests, upload presigned, seed |
| Frontend | frontend-dev | 16 rotas Next.js (HUD, avatar, juiz, organizador, encerramento) |
| Backend B | backend-dev | arbitration, progression (XpAwarder único), avatars, BullMQ, Socket.IO; alinhamento de contrato com o web |
| CI/CD | orquestrador | `.github/workflows/ci-cd.yml`, `deploy/` (compose prod, nginx, scripts), ADR 0006 |
| QA | tester | matriz CA→teste completa; +17 testes de Server Actions |
| Revisão | reviewer | 2 🔴 → corrigidos em rodada única (ver abaixo) |

## Decisões/divergências aceitas
- Dúvidas da spec decididas pelo orquestrador: token de reconhecimento = 25 XP (season + histórico); `VOIDED_BY_CARD` conta para bônus 100%; sem revogação de cartão; líder da 1ª semana designado manualmente.
- MinIO via imagens Chainguard (`cgr.dev/chainguard/minio*:latest`) — oficiais indisponíveis.
- Seed em `api/src/seed.ts` (`npm run seed -w api`), não `prisma/seed.ts`.
- IDs de job BullMQ `season-{id}`/`card-{id}` (BullMQ rejeita `:`).
- `MEMBER_SUSPENDED` na aprovação só para missão individual; `assign-weekly-leader` permitido em DRAFT/ACTIVE.
- Web sem shadcn (Tailwind + componentes próprios); sem upload de brasão.
- Cookie `Secure` controlado por `COOKIE_SECURE` (fallback NODE_ENV).
- Versionamento: tags git `vX.Y.Z`, início `v1.0.0`, patch por push na main (`[minor]`/`[major]` no commit).

## Bloqueadores da revisão (corrigidos)
1. Rate limit de login global (IP do container web) → repasse de `X-Forwarded-For`, `trust proxy` para redes privadas, tracker ip+email, throttle em register.
2. Update de avatar sobrescrevia `historicalXp`/`rank` (lost update) → persistência de avatar isolada; contadores só via `XpCounterRepository`. Incluído: troca de líder não sobrescreve mais flags de cartão.

## Follow-ups (🟡/🟢)
- Corrida aprovar × encerrar temporada: `FOR UPDATE` em `seasons`.
- Aprovação de missão de clã com líder suspenso: confirmar regra com produto.
- MinIO: usuário de serviço com policy restrita ao bucket/prefixo em vez de root.
- Socket.IO: checar `Origin` no handshake; expulsar da room membro removido.
- Server Actions: validar IDs como UUID (evitar path traversal na URL da API).
- `EvidenceKey`: normalizar para minúsculas.
- `api/Dockerfile` runtime sem devDependencies; token Docker Hub somente leitura na VPS.
- Cobertura do web (~46%): organizer/auth/Toast/Modal; e2e de browser (Playwright) para CA1/CA3.
- ~~TLS na VPS~~ feito (ver "Deploy em produção").
- Confirmar renovação automática do certificado (expira 2027-02-26).

## Estado final dos testes
| Comando | Status |
|---|---|
| `npm run lint` | PASS |
| `npm run typecheck` | PASS |
| `npm run test:cov` | PASS — api 329/329 (domain/application ≥ 90% por arquivo; global ~75%), web 102/102 (~46%) |
| `npm run test:e2e -w @game-quest/api` | PASS — 49 passed, 8 skipped (real-infra, opt-in) |
| `E2E_REAL_INFRA=1 … test:e2e real-infra` (Postgres 17 + Redis 8 descartáveis) | PASS — 8/8 |
| `npm run build` (nest + next) | PASS |

Baseline: repo sem código (commit `2f159cc`) — sem falhas pré-existentes.

## Deploy em produção (2026-11-28)
Primeiro deploy em `https://gamequest.kangaroo-tech.net`, atrás do Nginx compartilhado da VPS (`projects-nginx`, rede `projects-deploy-proxy`).

- v1.0.0 → v1.0.6: falhas de deploy por `.env` ausente/desatualizado, rate limit de SSH (resolvido com multiplexação no CI) e tentativas de publicar templates no Nginx com caminhos incorretos.
- Decisão: config do Nginx e certificado ficam **manuais** (uma vez); o CD só faz `compose up`, healthcheck da api e `nginx -t && nginx -s reload` (v1.0.7).
- Config ativa: `/root/projects/infra/nginx/templates-ssl/game-quest.conf.template` (referência em `deploy/nginx/templates-ssl/`). Certificado Let's Encrypt via certbot da infra (webroot).
- Smoke: HTTP→HTTPS 301, `/api/health` 200, `/socket.io` polling 200, upload assinado de 5 MB ao MinIO via `/gamequest-uploads/` OK.
- Pendente: seed do organizer (`docker compose exec api node dist/seed.js`) e teste ponta a ponta pelo navegador.
