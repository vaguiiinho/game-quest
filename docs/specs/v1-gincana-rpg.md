# Spec V1 — Gincana Educacional RPG

> Fonte: `plan.md`. Fluxo completo. Modelo: primário (sem fallback).
> Decisões fixadas pelo orquestrador (não reabrir): monorepo npm workspaces `api/` + `web/`; JWT próprio (email+senha, bcrypt); S3/MinIO com presigned URL; BullMQ (virada semanal + expiração de vermelho, com checagem lazy `redCardUntil > now`); `PLATFORM_ADMIN` fora da V1; token de reconhecimento = 25 XP configurável (`seasonXp` + `historicalXp`); `VOIDED_BY_CARD` conta como concluída no bônus 100%; sem revogação de cartão na V1; líder da 1ª semana designado manualmente pelo organizer.
> Revisão do Architect (2026-11-27): contratos ajustados in-place; decisões duradouras em `docs/adr/0001..0005`. Scaffold executável já criado (ver ADR 0005 para versões).

## 1. Objetivo

Plataforma web de gincana por temporadas: organizador cria temporada, clãs e missões, avalia entregas, concede bônus e aplica cartões; participantes enviam entregas, acompanham placar ao vivo e evoluem patente/avatar. Todo movimento de XP é auditável em ledger imutável.

## 2. Estrutura do monorepo

```
/package.json                 # workspaces ["api","web"]; scripts test|typecheck|lint|test:cov -> npm run <x> --workspaces --if-present
/docker-compose.yml           # nginx, web, api, postgres, redis (--appendonly yes, volume), minio (+ bucket init)
/deploy/nginx/templates{,-ssl}/game-quest.conf.template # server block (manual) do Nginx compartilhado: / -> web ; /api, /socket.io -> api ; /gamequest-uploads/ -> minio
/api                          # NestJS + Prisma
  prisma.config.ts, prisma/schema.prisma, prisma/migrations/ (init já gerada, com CHECKs/trigger), prisma/seed.ts
  src/generated/prisma/        # client Prisma 7 gerado (gitignored) — importar só em infrastructure/
  src/shared/domain/{entity.ts,value-objects,errors}/
  src/shared/application/ports/ (unit-of-work, clock, week-calendar, realtime-notifier).port.ts
  src/shared/infrastructure/{prisma,time}/ (PrismaService, PrismaTransactionHost (ALS), PrismaUnitOfWork, SystemClock, DateFnsWeekCalendar)
  src/shared/presentation/ (domain-error.filter.ts, health.controller.ts, guards/decorators)
  src/shared/testing/ (FixedClock, PassthroughUnitOfWork, RecordingRealtimeNotifier)
  src/modules/{identity,seasons,quests,arbitration,progression,avatars,realtime}/{domain,application/use-cases,infrastructure,presentation}/
/web                          # Next.js App Router + Tailwind + shadcn/ui + Framer Motion + canvas-confetti
  app/, proxy.ts (Next 16; ex-middleware), features/ (client leaves), lib/api/*.ts (server-only), lib/actions/*.ts (Server Actions)
```

Convenções transversais:
- `UnitOfWork.run(fn)` (porta em `shared/application`) → impl Prisma `$transaction` interativa; repositórios usam sempre `PrismaTransactionHost.client` (AsyncLocalStorage); `run` aninhado reutiliza a transação. Todo use case que mexe em XP roda dentro de 1 transação, sem I/O externo dentro dela (ADR 0001).
- `Clock` (porta) para testabilidade de prazos/cartões/semana; `WeekCalendar` (porta) calcula `weekStart` no fuso da temporada na infraestrutura (ADR 0002).
- `RealtimeNotifier` (porta em `shared/application/ports`, pois é usada por arbitration/progression/seasons) chamada **após o commit**; implementação no módulo `realtime` = gateway Socket.IO (consumidor real; sem event bus em memória).
- Erros de domínio herdam `DomainError { code, category }`; o `DomainErrorFilter` (presentation) mapeia **pela subclasse**: `ValidationError`→422, `NotFoundError`→404, `ForbiddenError`→403 (inclui `FORBIDDEN_*`, `NOT_WEEKLY_LEADER`, `MEMBER_SUSPENDED`), `ConflictError`→409, `UnauthorizedError`→401 (`INVALID_CREDENTIALS`).
- Outputs: datas sempre ISO 8601 (string), IDs string UUID v4; nunca `Date`/VO/entidade.

## 3. Regras de negócio (consolidadas)

| # | Regra |
|---|---|
| R1 | `ORGANIZER` não é membro de temporada: sem XP, sem ranking, nunca líder. Conta organizer criada via seed/CLI; `/auth/register` cria só `PARTICIPANT`. |
| R2 | Escopo por temporada: organizer só gerencia temporadas onde `season.organizerId = userId`; participant só acessa temporadas onde é `SeasonMember`. |
| R3 | Participante pertence a exatamente 1 clã por temporada. Temporada exige ≥2 clãs, cada um com ≥1 membro, para ser ativada. |
| R4 | Ciclo da temporada: `DRAFT → ACTIVE → CLOSED`. Submissões, avaliações, cartões e virada semanal só em `ACTIVE`. `CLOSED` é terminal e gera snapshot de resultados. |
| R5 | Missão: `DRAFT → PUBLISHED`. Só editável em `DRAFT`. Publicar exige temporada `ACTIVE` ou `DRAFT` e `deadline > now`. |
| R6 | 4 contadores: `SeasonMember.seasonXp`, `SeasonMember.weeklyXp`, `Clan.totalXp`, `User.historicalXp`. Missão `INDIVIDUAL_GLOBAL` aprovada credita os 4. Missão `CLAN_COLLECTIVE` aprovada credita **apenas** `Clan.totalXp`. |
| R7 | Piso zero: `seasonXp`, `weeklyXp`, `totalXp` nunca < 0 (clamp `GREATEST(x + delta, 0)`). `historicalXp` nunca diminui (deltas negativos não o afetam). |
| R8 | Atraso: submissão após `deadline` só se `quest.allowLate`; senão `SUBMISSION_DEADLINE_PASSED`. Se tardia, `isLate=true` e `baseAwarded = floor(baseXp * (100 - season.latePenaltyPercent) / 100)`. Penalidade não incide sobre o bônus de superação. |
| R9 | Bônus de superação (`SUBMISSION_EXCELLENCE_BONUS`): opcional na aprovação; se `> 0`, justificativa obrigatória. Teto = `min(floor(baseXp * maxBonusPercent / 100), maxBonusXp ?? ∞)`, onde `maxBonusPercent = quest.maxBonusPercent ?? season.maxBonusPercent` (default 50) e `maxBonusXp = quest.maxBonusXp ?? season.maxBonusXp` (opcional). Segue a mesma distribuição da missão (R6). |
| R10 | Cartão amarelo: motivo obrigatório; seta `SeasonMember.yellowCardPending=true`; não pode emitir se já houver amarelo pendente (`YELLOW_CARD_ALREADY_PENDING`). Consumido na **próxima aprovação de submissão individual** do membro (qualquer submissão `PENDING` aprovada após `card.issuedAt`, inclusive se enviada antes do cartão): status `VOIDED_BY_CARD`, `xpAwarded=0`, bônus também anulado, ledger `CARD_VOID` com `amount=0` e `referenceId=submissionId`; `card.consumedAt/consumedBySubmissionId` gravados; flag volta a `false`. Rejeição não consome. Missão de clã não consome. |
| R11 | Cartão vermelho: motivo + `suspendedUntil` (`> now`, ≤ 30 dias) obrigatórios; seta `SeasonMember.redCardUntil`. Enquanto `redCardUntil > now`: não submete (`MEMBER_SUSPENDED`), não pode ser aprovado (aprovação bloqueada com `MEMBER_SUSPENDED`; rejeição permitida), não recebe token de reconhecimento, não é elegível a líder, não conta como membro elegível no bônus de engajamento. Novo vermelho não altera o card anterior; `member.redCardUntil = max(atual, novo)`. Expira sozinho (checagem lazy) + job BullMQ no `suspendedUntil` marca o card `EXPIRED`; emite `card:expired` só se `member.redCardUntil ≤ now` (membro realmente liberado). Sem revogação manual na V1. |
| R12 | Bônus de engajamento total: para missão `INDIVIDUAL_GLOBAL`, membros elegíveis do clã = membros com `joinedAt ≤ deadline` e sem card RED com `issuedAt ≤ deadline < suspendedUntil` (consulta à tabela `Card`, não a `redCardUntil`). Se todos têm submissão `APPROVED` ou `VOIDED_BY_CARD` com `isLate=false`, o clã recebe `season.clanFullBonusXp` só em `Clan.totalXp`. Avaliado a cada aprovação/anulação dentro da mesma transação; idempotente por unique `(questId, clanId)` em `ClanQuestBonus`. Clã sem membros elegíveis não recebe. |
| R13 | Missão de clã: só o líder semanal vigente (`isWeeklyLeader=true`, sem vermelho ativo) submete (`NOT_WEEKLY_LEADER`). 1 submissão ativa por clã por missão. |
| R14 | Submissão: 1 submissão ativa (`PENDING`/`APPROVED`/`VOIDED_BY_CARD`) por (missão, membro) ou (missão, clã); após `REJECTED` pode reenviar respeitando prazo/R8. Garantido no banco por `Submission.activeKey` único (nulo quando `REJECTED`; ADR 0004) — violação ⇒ `ALREADY_SUBMITTED`. `quest.requiresEvidence` ⇒ ≥1 evidência. Avaliação só sobre `PENDING` (lock `FOR UPDATE` evita dupla avaliação). |
| R15 | Patentes por `historicalXp`: NOVICE 0, EXPLORER 1000, STRATEGIST 3000, CHAMPION 6500, LEGEND 12000. `User.rank` persistido e recalculado em toda alteração de `historicalXp`; subida emite `rank:promoted`. Nunca rebaixa. |
| R16 | Ledger imutável: toda alteração de contador gera `XpLedgerEntry` (sem update/delete — trigger no banco; sem endpoint de edição). Campos obrigatórios: `type`, `amount` (nominal solicitado), `buckets`, `appliedSeason/appliedWeekly/appliedClan/appliedHistorical` (efeito real por contador após clamp R7), `actorId`, `reason`, `referenceType` (`SUBMISSION`\|`QUEST`\|`WEEKLY_LEADER_LOG`\|`MANUAL_ADJUSTMENT`), `referenceId` (em ajuste manual = id da própria entrada). Eventos sem efeito numérico (anulação por cartão) também registram com `amount=0`. Única exceção: o zeramento semanal de `weeklyXp` (auditado por `WeeklyLeaderLog`). |
| R17 | Virada semanal (job cron, segunda 00:00 no `season.timezone`, default `America/Sao_Paulo`), por temporada `ACTIVE` e por clã: novo líder = maior `weeklyXp` entre membros elegíveis (sem vermelho ativo); desempate `seasonXp` desc, depois `joinedAt` asc. Se o maior `weeklyXp` for 0, mantém o líder atual (se elegível; senão o clã fica sem líder, `userId=null`). Grava `WeeklyLeaderLog` AUTO para todo clã (inclusive sem líder) com `rolloverKey` único `{seasonId}:{clanId}:{weekStartISO}` ⇒ idempotente (tudo numa transação por temporada; conflito = no-op), zera `weeklyXp` de todos os membros, emite `leader:changed` só para clãs com líder alterado. |
| R18 | Líder manual: organizer pode designar líder (obrigatório na 1ª semana — ativação não elege; também substituição). Desmarca o líder anterior, grava `WeeklyLeaderLog` com `source=MANUAL`, `rolloverKey=null`, `weekStart` da semana corrente; o novo log concede novo token. Emite `leader:changed`. |
| R19 | Token de reconhecimento: líder vigente, 1 por semana de liderança (= por `WeeklyLeaderLog` vigente do clã: o mais recente; `tokenUsedAt`/`tokenLedgerEntryId` marcam o uso), para outro membro do mesmo clã sem vermelho ativo; credita `season.recognitionTokenXp` (default 25) em `seasonXp` + `historicalXp` (buckets `[SEASON, HISTORICAL]`) (não em `weeklyXp` nem `Clan.totalXp`, para não influenciar eleição/pódio de clã). Motivo obrigatório. |
| R20 | Ajuste manual (organizer): delta inteiro ≠ 0, motivo obrigatório, alvo membro (buckets SEASON/WEEKLY/CLAN do clã do membro) ou clã (CLAN). Aplica R7; ledger registra valor efetivamente aplicado. Positivo em membro também credita `historicalXp`. |
| R21 | Encerramento: snapshot `SeasonResult` com pódio (top 3 clãs por `totalXp`, desempate nome asc) e destaques: **MVP** = maior `seasonXp`; **Velocista** = maior nº de aprovações individuais não-tardias enviadas ≥24h antes do deadline (desempate `seasonXp`); **Inabalável** = maior nº de aprovações individuais sem ter recebido cartão na temporada (desempate `seasonXp`). Destaque omitido se ninguém qualificar. |

## 4. Value Objects

Compartilhados (`api/src/shared/domain/value-objects/`):

| VO | Regra |
|---|---|
| `UniqueEntityId` | UUID v4; `create()` gera, `restore(str)` valida formato. |
| `XpAmount` | inteiro ≥ 0. |
| `XpDelta` | inteiro ≠ 0, \|v\| ≤ 100000. |
| `Percentage` | inteiro 0–100. |
| `Reason` | texto trim 10–500 chars (motivo de cartão, ajuste, token). |
| `Justification` | texto trim 10–1000 chars (bônus de superação). |
| `DateRange` | `start < end`. |

Por módulo:

| Módulo | VO | Regra |
|---|---|---|
| identity | `Email` | lowercase, trim, regex RFC simplificado, ≤ 254. |
| identity | `PlainPassword` | 8–72 chars (limite bcrypt), ≥1 letra e ≥1 dígito. Nunca persistido. |
| identity | `PasswordHash` | string bcrypt (`$2[aby]$`), cost 12. |
| identity | `PersonName` | trim 2–80. |
| identity / progression | `PlayerRank` | enum NOVICE..LEGEND; `fromHistoricalXp(xp)`; `nextThreshold()`. |
| seasons | `SeasonName` | trim 3–80. |
| seasons | `SeasonRules` | `latePenaltyPercent: Percentage` (default 20), `maxBonusPercent: Percentage` (default 50), `maxBonusXp: XpAmount?`, `clanFullBonusXp: XpAmount` (default 100), `recognitionTokenXp: XpAmount` (default 25), `timezone` (IANA válido via `Intl.DateTimeFormat`, default `America/Sao_Paulo`). |
| seasons | `ClanName` | trim 2–40; único por temporada (checado no use case). |
| seasons | `ColorHex` | `^#[0-9A-Fa-f]{6}$`, normalizado uppercase. |
| seasons | `CrestKey` | chave S3 opcional (mesma regra de `EvidenceKey`, prefixo `seasons/{id}/crests/`). |
| seasons / progression | `WeekStart` | encapsula o instante (UTC) da segunda 00:00 no fuso da temporada, **já calculado** pela porta `WeekCalendar` (domínio não depende de lib de fuso; ADR 0002). |
| quests | `QuestTitle` | trim 3–120. |
| quests | `QuestDescription` | ≤ 5000. |
| quests | `QuestScope` | `INDIVIDUAL_GLOBAL` \| `CLAN_COLLECTIVE`. |
| quests | `Deadline` | data futura no momento da criação/publicação. |
| quests | `EvidenceKey` | `^seasons/{uuid}/submissions/{uuid}/{uuid}\.(jpg\|png\|webp\|pdf)$`; segundo uuid = userId do autor (checado no use case). |
| quests | `EvidenceUpload` | `contentType ∈ {image/jpeg,image/png,image/webp,application/pdf}`, `size ≤ 10 MB`. |
| quests | `SubmissionText` | ≤ 5000 (opcional). |
| arbitration | `CardType` | `YELLOW` \| `RED`. |
| arbitration | `SuspensionPeriod` | `until > now` e `until ≤ now + 30d`. |
| progression | `XpBuckets` | subconjunto não vazio de `SEASON, WEEKLY, CLAN, HISTORICAL`. |
| avatars | `AvatarConfig` | `{ body, hair, hairColor: ColorHex, outfit, accessories[] (≤3, sem repetição), frame }`; ids existentes no catálogo. |

## 5. Entidades / Agregados e invariantes

| Agregado (módulo) | Campos-chave | Invariantes / comportamento |
|---|---|---|
| `User` (identity) | id, name, email, passwordHash, role(`ORGANIZER`\|`PARTICIPANT`), historicalXp, rank, avatarConfig | `addHistoricalXp(n≥0)` → recalcula rank, retorna `{promoted, from, to}`; historicalXp nunca decresce. |
| `Season` (seasons) | id, organizerId, name, period(DateRange), rules(SeasonRules), status | `activate(clanSummaries)` (R3/R4); `close(now)`; `updateRules` só não-CLOSED; `assertActive()`. |
| `Clan` (seasons) | id, seasonId, name, colorHex, crestKey?, totalXp | `applyXp(delta)` com piso zero (persistência via UPDATE atômico). |
| `SeasonMember` (seasons) | id, seasonId, userId, clanId, seasonXp, weeklyXp, isWeeklyLeader, yellowCardPending, redCardUntil?, joinedAt | `isSuspended(now)`; `canSubmit(now)`; `consumeYellowCard()`; `applyRedCard(until)` (mantém maior); `resetWeekly()`; piso zero. |
| `Quest` (quests) | id, seasonId, scope, title, description, baseXp(XpAmount>0), deadline, allowLate, requiresEvidence, maxBonusPercent?, maxBonusXp?, status, publishedAt? | `publish(now)`; edição só DRAFT; `isLate(at)`; `bonusCap(seasonRules)`. |
| `Submission` (quests) | id, questId, seasonId, scope, memberId? (só INDIVIDUAL), clanId (sempre: clã do autor ou da missão coletiva), activeKey?, submittedByUserId, text?, evidenceKeys[], isLate, status(`PENDING`\|`APPROVED`\|`REJECTED`\|`VOIDED_BY_CARD`), baseXpAwarded, bonusXpAwarded, bonusJustification?, feedback?, evaluatedBy?, evaluatedAt?, submittedAt | `approve({base, bonus, justification})`; `voidByCard()`; `reject(feedback)`; só a partir de PENDING. |
| `Card` (arbitration) | id, seasonId, memberId, type, reason, suspendedUntil?, status(`ACTIVE`\|`CONSUMED`\|`EXPIRED`), issuedBy, issuedAt, consumedAt?, consumedBySubmissionId? | YELLOW: sem `suspendedUntil`; RED: obrigatório. `consume(submissionId)` só YELLOW ACTIVE; `expire(now)` só RED com prazo vencido. |
| `XpLedgerEntry` (progression) | id, seasonId, type, amount(int nominal), buckets, appliedSeason, appliedWeekly, appliedClan, appliedHistorical, userId?, memberId?, clanId?, actorId, reason, referenceType(`LedgerReferenceType`), referenceId, createdAt | Imutável (só `create`). Tipos (`XpEntryType`): `SUBMISSION_APPROVED`, `SUBMISSION_EXCELLENCE_BONUS`, `CLAN_FULL_ENGAGEMENT_BONUS`, `CARD_VOID`, `RECOGNITION_TOKEN`, `MANUAL_ADJUSTMENT`. |
| `WeeklyLeaderLog` (progression) | id, seasonId, clanId, userId?, memberId?, weekStart, weeklyXpAtElection, source(`AUTO`\|`MANUAL`), rolloverKey?, assignedById?, tokenUsedAt?, tokenLedgerEntryId? | `rolloverKey` único só para AUTO (idempotência R17); token uma vez por log. |
| `ClanQuestBonus` (progression) | questId, clanId, ledgerEntryId | unique (questId, clanId). |
| `SeasonResult` (seasons) | seasonId, podium JSON, highlights JSON, createdAt | gerado 1x no close. |

Domain services (puros):
- `progression/domain/xp-calculator.ts` — `calculate({baseXp, isLate, latePenaltyPercent, requestedBonus, bonusCap, justification, yellowPending}) → {base, bonus, voided}`; lança `BONUS_EXCEEDS_CAP`, `BONUS_JUSTIFICATION_REQUIRED`.
- `progression/domain/xp-distribution.ts` — `bucketsFor(scope)`: INDIVIDUAL → 4 buckets; CLAN → [CLAN].
- `progression/domain/clan-engagement-policy.ts` — `isFullyEngaged(eligibleMemberIds, completedOnTimeMemberIds)`.
- `progression/domain/weekly-leader-election.ts` — R17.
- `seasons/domain/season-highlights.ts` — R21.
- `avatars/domain/avatar-catalog.ts` — catálogo estático `{id, slot, requiredRank}`.

Enums Prisma: `UserRole`, `SeasonStatus`, `LedgerReferenceType`, `SeasonRole` (`ORGANIZER`\|`PARTICIPANT`, usado como papel resolvido no contexto da temporada pelo guard e retornado em `/seasons/:id`; não persistido por linha), `QuestScope`, `QuestStatus`, `SubmissionStatus`, `CardType`, `CardStatus`, `XpEntryType`, `XpBucket`, `PlayerRank`, `LeaderSource`.

## 6. Impacto por camada e módulo

| Módulo | domain | application | infrastructure | presentation |
|---|---|---|---|---|
| shared | `UniqueEntityId`, `Entity`, `ValueObject`, VOs comuns, `DomainError` + subclasses (`ValidationError`, `NotFoundError`, `ForbiddenError`, `ConflictError`, `UnauthorizedError`) | portas `UnitOfWork`, `Clock`, `WeekCalendar`, `RealtimeNotifier` | `PrismaService`, `PrismaTransactionHost`, `PrismaUnitOfWork` (ALS), `SystemClock`, `DateFnsWeekCalendar`, config (env validado) | `DomainErrorFilter`, `HealthController`, `JwtAuthGuard` (Bearer), `RolesGuard`, `SeasonScopeGuard` (resolve `SeasonRole` por `:seasonId`), decorators `@CurrentUser`, `@Roles` |
| identity | `User`, `Email`, `PlainPassword`, `PasswordHash`, `PersonName`, `PlayerRank` | `UserRepository`, `PasswordHasher`, `TokenIssuer` + use cases | Prisma repo, `BcryptHasher`, `JwtTokenIssuer`, `seed` de organizer | `AuthController`, `MeController` |
| seasons | `Season`, `Clan`, `SeasonMember`, `SeasonRules`, `SeasonResult`, highlights | repos + use cases | Prisma repos, query de highlights (SQL raw agregado) | `SeasonsController`, `ClansController`, `MembersController` |
| quests | `Quest`, `Submission`, VOs de evidência | `QuestRepository`, `SubmissionRepository`, `ObjectStorage` (presign put/get) + use cases | Prisma repos, `S3ObjectStorage` (`@aws-sdk/client-s3` + presigner, MinIO `forcePathStyle`) | `QuestsController`, `SubmissionsController`, `UploadsController` |
| arbitration | `Card`, `SuspensionPeriod` | `CardRepository`, `RedCardExpiryScheduler` (porta) + use cases (aprovar/rejeitar orquestram quests+progression via portas exportadas) | Prisma repo, `BullRedCardExpiryScheduler`, worker `red-card-expiry.processor.ts` | `ArbitrationController` |
| progression | `XpLedgerEntry`, `WeeklyLeaderLog`, `ClanQuestBonus`, domain services | `XpLedgerRepository`, `XpCounterRepository` (incrementos atômicos com clamp), `XpAwarder` (serviço de aplicação reutilizado por arbitration) + use cases | Prisma repos (UPDATE `GREATEST(...)` raw, `FOR UPDATE` em member/clan), `weekly-rollover.processor.ts` + registro do repeatable job por temporada | `ProgressionController` |
| avatars | `AvatarConfig`, catálogo | use cases | (usa `UserRepository` de identity via porta) | `AvatarsController` |
| realtime | — | (porta `RealtimeNotifier` vive em shared) | `SocketIoRealtimeNotifier` (provê `REALTIME_NOTIFIER`) | `RealtimeGateway` (namespace `/`, auth via cookie `gq_token` no handshake, rooms) |

## 7. Use Cases

Arquivo: `api/src/modules/<modulo>/application/use-cases/<acao>-<entidade>.use-case.ts`. Inputs sempre incluem `actorId` quando há autorização. Erros listados são `code` de `DomainError`.

### identity
| Arquivo | Input | Output | execute() / erros |
|---|---|---|---|
| `register-participant.use-case.ts` | name, email, password | userId, name, email, role | cria PARTICIPANT, rank NOVICE, avatar default. `EMAIL_ALREADY_IN_USE`, `VALIDATION_ERROR` |
| `authenticate-user.use-case.ts` | email, password | accessToken, expiresIn, userId, role | bcrypt compare; JWT `{sub, role}` 8h. `INVALID_CREDENTIALS` (mensagem genérica) |
| `get-current-user.use-case.ts` | userId | userId, name, email, role, historicalXp, rank, nextRankXp (number\|null), avatarConfigJson (string) | `USER_NOT_FOUND` |
| `create-organizer.use-case.ts` | name, email, password | userId | usado só pelo seed/CLI. `EMAIL_ALREADY_IN_USE` |

### seasons
| Arquivo | Input | Output | execute() / erros |
|---|---|---|---|
| `create-season.use-case.ts` | actorId, name, startsAt, endsAt, latePenaltyPercent?, maxBonusPercent?, maxBonusXp?, clanFullBonusXp?, recognitionTokenXp?, timezone? | seasonId, status | actor ORGANIZER. `FORBIDDEN_ROLE`, `VALIDATION_ERROR` |
| `update-season.use-case.ts` | actorId, seasonId, campos opcionais acima | seasonId | `SEASON_NOT_FOUND`, `FORBIDDEN_SEASON_SCOPE`, `SEASON_CLOSED` |
| `activate-season.use-case.ts` | actorId, seasonId | seasonId, status | R3; agenda repeatable job semanal. `SEASON_REQUIRES_TWO_CLANS`, `CLAN_WITHOUT_MEMBERS`, `INVALID_SEASON_STATUS` |
| `close-season.use-case.ts` | actorId, seasonId | seasonId, status | gera `SeasonResult`, remove repeatable job. `INVALID_SEASON_STATUS` |
| `list-seasons.use-case.ts` | actorId | items[{seasonId, name, status, startsAt, endsAt, role}] | organizer: as suas; participant: onde é membro |
| `get-season.use-case.ts` | actorId, seasonId | seasonId, name, status, startsAt, endsAt, rules (primitivos achatados), role, myClanId (string\|null), clans[{clanId,name,colorHex,crestUrl,totalXp,memberCount,leaderUserId}] | `SEASON_NOT_FOUND`, `FORBIDDEN_SEASON_SCOPE` |
| `create-clan.use-case.ts` | actorId, seasonId, name, colorHex, crestKey? | clanId | `CLAN_NAME_TAKEN`, `SEASON_CLOSED` |
| `update-clan.use-case.ts` | actorId, clanId, name?, colorHex?, crestKey? | clanId | `CLAN_NOT_FOUND`, `CLAN_NAME_TAKEN` |
| `enroll-member.use-case.ts` | actorId, seasonId, clanId, participantEmail | memberId, userId | R1/R3. `USER_NOT_FOUND`, `USER_IS_ORGANIZER`, `ALREADY_ENROLLED`, `CLAN_NOT_FOUND` |
| `remove-member.use-case.ts` | actorId, memberId | memberId | só em DRAFT. `INVALID_SEASON_STATUS` |
| `list-members.use-case.ts` | actorId, seasonId, clanId? | items[{memberId,userId,name,clanId,seasonXp,weeklyXp,isWeeklyLeader,yellowCardPending,redCardUntil,rank}] | escopo R2 |
| `get-season-results.use-case.ts` | actorId, seasonId | podium[{position,clanId,name,colorHex,totalXp}], highlights[{badge,userId,name,rank,avatarConfigJson,value}] | `SEASON_NOT_CLOSED` |

### quests
| Arquivo | Input | Output | execute() / erros |
|---|---|---|---|
| `create-quest.use-case.ts` | actorId, seasonId, scope, title, description, baseXp, deadline, allowLate, requiresEvidence, maxBonusPercent?, maxBonusXp? | questId, status | `SEASON_CLOSED`, `VALIDATION_ERROR` |
| `update-quest.use-case.ts` | actorId, questId, campos opcionais | questId | `QUEST_NOT_DRAFT` |
| `publish-quest.use-case.ts` | actorId, questId | questId, publishedAt | R5. `DEADLINE_IN_PAST` |
| `list-quests.use-case.ts` | actorId, seasonId, scope? | items[{questId,scope,title,baseXp,deadline,allowLate,requiresEvidence,status,mySubmissionStatus (string\|null),mySubmissionId}] | participant vê só PUBLISHED; status "meu" = do membro (individual) ou do clã (coletiva) |
| `get-quest.use-case.ts` | actorId, questId | questId, …campos, description, canSubmit (bool), blockReason (string\|null) | blockReason ∈ `MEMBER_SUSPENDED`, `NOT_WEEKLY_LEADER`, `DEADLINE_PASSED`, `ALREADY_SUBMITTED` |
| `request-evidence-upload.use-case.ts` | actorId, questId, contentType, size | uploadUrl, objectKey, expiresAt | presigned PUT 5 min com `Content-Type`/`Content-Length` fixos. `INVALID_EVIDENCE_TYPE`, `EVIDENCE_TOO_LARGE`, `FORBIDDEN_SEASON_SCOPE` |
| `submit-individual-quest.use-case.ts` | actorId, questId, text?, evidenceKeys[] | submissionId, status, isLate | R8/R11/R14; scope INDIVIDUAL. `QUEST_NOT_PUBLISHED`, `WRONG_QUEST_SCOPE`, `SEASON_NOT_ACTIVE`, `MEMBER_SUSPENDED`, `SUBMISSION_DEADLINE_PASSED`, `ALREADY_SUBMITTED`, `EVIDENCE_REQUIRED`, `INVALID_EVIDENCE_KEY`, `EVIDENCE_NOT_UPLOADED` (HEAD no storage) |
| `submit-clan-quest.use-case.ts` | actorId, questId, text?, evidenceKeys[] | submissionId, status, isLate | R13 + mesmos erros; `NOT_WEEKLY_LEADER` |
| `get-submission.use-case.ts` | actorId, submissionId | submissionId, questId, questTitle, scope, status, isLate, text, evidenceUrls[] (presigned GET 10 min), baseXpAwarded, bonusXpAwarded, bonusJustification, feedback, submittedAt, evaluatedAt, authorName, clanName | organizer da temporada, autor, ou membro do clã (coletiva). `SUBMISSION_NOT_FOUND`, `FORBIDDEN_SEASON_SCOPE` |

### arbitration
| Arquivo | Input | Output | execute() / erros |
|---|---|---|---|
| `list-pending-submissions.use-case.ts` | actorId, seasonId, scope?, cursor? | items[{submissionId,questTitle,scope,authorName,clanName,isLate,submittedAt,evidenceCount,authorSuspended}], nextCursor | FIFO por submittedAt |
| `approve-submission.use-case.ts` | actorId, submissionId, bonusXp (default 0), bonusJustification?, feedback? | submissionId, status (`APPROVED`\|`VOIDED_BY_CARD`), baseXpAwarded, bonusXpAwarded, clanBonusAwarded (number), promotedTo (string\|null) | Em 1 transação: lock submission `FOR UPDATE`; valida PENDING, temporada ACTIVE, autor não suspenso (R11); `XpCalculator` (R8/R9/R10); se amarelo pendente (individual) → `voidByCard`, consome card, ledger `CARD_VOID`; senão `XpAwarder` grava ledger (`SUBMISSION_APPROVED` + `SUBMISSION_EXCELLENCE_BONUS` com `reason=justification`, `referenceId=submissionId`) e incrementa buckets (R6/R7); recalcula rank (R15); avalia R12. Após commit: `xp:awarded`, `leaderboard:updated`, `rank:promoted?`. Erros: `SUBMISSION_NOT_PENDING`, `MEMBER_SUSPENDED`, `BONUS_EXCEEDS_CAP`, `BONUS_JUSTIFICATION_REQUIRED`, `SEASON_NOT_ACTIVE` |
| `reject-submission.use-case.ts` | actorId, submissionId, feedback | submissionId, status | feedback obrigatório (≥10). Sem ledger (sem movimento de XP). `SUBMISSION_NOT_PENDING` |
| `issue-yellow-card.use-case.ts` | actorId, memberId, reason | cardId, type, issuedAt | R10. `YELLOW_CARD_ALREADY_PENDING`, `SEASON_NOT_ACTIVE`. Após commit `card:issued` |
| `issue-red-card.use-case.ts` | actorId, memberId, reason, suspendedUntil | cardId, type, suspendedUntil | R11; agenda job de expiração (jobId = cardId). Se membro era líder: `isWeeklyLeader=false`, emite `leader:changed` com `userId=null`. `INVALID_SUSPENSION_PERIOD` |
| `expire-red-card.use-case.ts` | cardId | cardId, status, expired (bool) | chamado pelo worker; idempotente (no-op se já EXPIRED ou prazo não vencido/substituído). Emite `card:expired` |
| `list-member-cards.use-case.ts` | actorId, seasonId, memberId? | items[{cardId,memberId,memberName,type,reason,status,suspendedUntil,issuedAt,consumedAt,consumedBySubmissionId}] | participant só os próprios |

### progression
| Arquivo | Input | Output | execute() / erros |
|---|---|---|---|
| `get-leaderboard.use-case.ts` | actorId, seasonId | clans[{clanId,name,colorHex,totalXp,position}], members[{memberId,userId,name,clanId,seasonXp,rank,isWeeklyLeader,position}] (top 50) | escopo R2 |
| `get-player-progress.use-case.ts` | actorId, seasonId | seasonXp, weeklyXp, historicalXp, rank, nextRank, nextRankXp, progressPercent, isWeeklyLeader, tokenAvailable, yellowCardPending, redCardUntil, clanId, clanColorHex | `NOT_A_MEMBER` |
| `get-xp-ledger.use-case.ts` | actorId, seasonId, memberId?, clanId?, cursor? | items[{entryId,type,amount,buckets[],reason,referenceType,referenceId,actorName,createdAt}], nextCursor | participant: só os próprios + do seu clã; organizer: todos |
| `adjust-xp.use-case.ts` | actorId, seasonId, target (`MEMBER`\|`CLAN`), targetId, delta, reason | entryId, appliedAmount | R20/R7. `SEASON_NOT_ACTIVE` |
| `grant-recognition-token.use-case.ts` | actorId, seasonId, targetMemberId, reason | entryId, amount | R19. `NOT_WEEKLY_LEADER`, `TOKEN_ALREADY_USED`, `CANNOT_TARGET_SELF`, `TARGET_NOT_IN_CLAN`, `MEMBER_SUSPENDED` |
| `assign-weekly-leader.use-case.ts` | actorId, seasonId, clanId, memberId | clanId, leaderUserId | R18. `MEMBER_SUSPENDED`, `TARGET_NOT_IN_CLAN` |
| `rollover-week.use-case.ts` | seasonId, now | weekStart, leaders[{clanId,userId (string\|null),changed}] | R17; chamado pelo worker; idempotente |

Serviço de aplicação compartilhado (não é use case, sem `execute` público exposto via HTTP): `progression/application/xp-awarder.ts` — `award({seasonId, type, amount, buckets, memberId?, clanId?, userId?, actorId, reason, referenceType, referenceId}) → {applied, promotion?}`; único ponto que escreve ledger + contadores.

### avatars
| Arquivo | Input | Output | execute() / erros |
|---|---|---|---|
| `get-avatar-catalog.use-case.ts` | actorId | items[{itemId,slot,label,requiredRank,unlocked}] | unlocked por `User.rank` |
| `update-avatar.use-case.ts` | actorId, body, hair, hairColor, outfit, accessories[], frame | avatarConfigJson | `ITEM_NOT_FOUND`, `ITEM_LOCKED` (requiredRank > rank) |

### realtime
Sem use cases; `RealtimeNotifier` (contrato tipado em `api/src/shared/application/ports/realtime-notifier.port.ts`) com `leaderboardUpdated`, `xpAwarded`, `rankPromoted`, `cardIssued`, `cardExpired`, `leaderChanged`, cada um recebendo o payload da tabela da §9.

## 8. Contratos REST (prefixo `/api`, JSON, `Authorization: Bearer`)

| Método / rota | Papel | Use case |
|---|---|---|
| POST `/auth/register` | público | register-participant |
| POST `/auth/login` | público (rate limit 10/min/IP) | authenticate-user |
| GET `/me` | autenticado | get-current-user |
| GET `/seasons` · POST `/seasons` | any · ORG | list-seasons · create-season |
| GET `/seasons/:seasonId` · PATCH | scope · ORG | get-season · update-season |
| POST `/seasons/:seasonId/activate` · `/close` | ORG | activate-season · close-season |
| GET `/seasons/:seasonId/results` | scope | get-season-results |
| POST `/seasons/:seasonId/clans` · PATCH `/clans/:clanId` | ORG | create-clan · update-clan |
| GET `/seasons/:seasonId/members` · POST | scope · ORG | list-members · enroll-member |
| DELETE `/members/:memberId` | ORG | remove-member |
| POST `/seasons/:seasonId/clans/:clanId/leader` | ORG | assign-weekly-leader |
| GET `/seasons/:seasonId/quests` · POST | scope · ORG | list-quests · create-quest |
| GET `/quests/:questId` · PATCH | scope · ORG | get-quest · update-quest |
| POST `/quests/:questId/publish` | ORG | publish-quest |
| POST `/quests/:questId/evidence-uploads` | PART | request-evidence-upload |
| POST `/quests/:questId/submissions` | PART | submit-individual-quest / submit-clan-quest (controller escolhe por `quest.scope`) |
| GET `/submissions/:submissionId` | scope | get-submission |
| GET `/seasons/:seasonId/submissions/pending` | ORG | list-pending-submissions |
| POST `/submissions/:submissionId/approve` · `/reject` | ORG | approve-submission · reject-submission |
| POST `/seasons/:seasonId/cards` (`{memberId,type,reason,suspendedUntil?}`) | ORG | issue-yellow-card / issue-red-card |
| GET `/seasons/:seasonId/cards` | scope | list-member-cards |
| GET `/seasons/:seasonId/leaderboard` | scope | get-leaderboard |
| GET `/seasons/:seasonId/me/progress` | PART | get-player-progress |
| GET `/seasons/:seasonId/ledger` | scope | get-xp-ledger |
| POST `/seasons/:seasonId/xp-adjustments` | ORG | adjust-xp |
| POST `/seasons/:seasonId/recognition-tokens` | PART (líder) | grant-recognition-token |
| GET `/avatars/catalog` · PUT `/me/avatar` | autenticado | get-avatar-catalog · update-avatar |

DTOs de presentation com `class-validator`; validação de negócio continua nos VOs. Respostas de erro: `{ code, message }`.

## 9. Socket.IO

- Handshake: cookie httpOnly `gq_token` (mesma origem via Nginx) → gateway valida JWT; inválido = `disconnect`.
- Cliente emite `season:join { seasonId }` → servidor valida escopo (R2) e faz join em `season:{id}`; sempre join em `user:{userId}`.

| Evento | Room | Payload |
|---|---|---|
| `leaderboard:updated` | `season:{id}` | `{ seasonId, clans:[{clanId,totalXp}], members:[{memberId,seasonXp}] }` (só afetados) |
| `xp:awarded` | `season:{id}` | `{ seasonId, type, amount, memberId|null, userId|null, clanId, referenceId }` |
| `rank:promoted` | `user:{id}` + `season:{id}` | `{ userId, from, to, historicalXp }` |
| `card:issued` | `user:{id}` (com reason) + `season:{id}` (sem reason) | `{ memberId, userId, type, suspendedUntil|null, reason? }` |
| `card:expired` | `user:{id}` + `season:{id}` | `{ memberId, userId, cardId }` |
| `leader:changed` | `season:{id}` | `{ seasonId, clanId, userId|null, weekStart }` |

## 10. Jobs (BullMQ, Redis AOF)

| Fila / job | Gatilho | Ação |
|---|---|---|
| `weekly-rollover` (repeatable, `jobId=season:{id}`) | cron `0 0 * * 1` tz da temporada; criado em activate, removido em close | `RolloverWeekUseCase` |
| `red-card-expiry` (delayed, `jobId=card:{id}`) | `delay = suspendedUntil - now` | `ExpireRedCardUseCase` |

Workers rodam no processo da API (V1). Regras nunca dependem só do job: suspensão sempre checada via `redCardUntil > now`.

## 11. Frontend (web/)

Autenticação: Server Action de login chama `/api/auth/login` e grava cookie httpOnly `gq_token` (SameSite=Lax, Secure em prod); `lib/api/client.ts` (`server-only`) lê o cookie e envia Bearer. Mutações via Server Actions (`lib/actions/*`). `proxy.ts` (Next 16; antigo `middleware.ts`) redireciona não autenticados para `/login` e por papel — apenas UX; autorização real na API (ADR 0003).

| Rota | Tipo | Conteúdo / client leaves (`web/features/`) |
|---|---|---|
| `/login`, `/register` | SC + form client | formulários com erros de campo |
| `/seasons` | SC | lista de temporadas do usuário |
| `/s/[seasonId]` (HUD) | SC | topo: countdown, banners de clãs, `XpRankBar`, coroa se líder, status de cartões; colunas Missões Globais / Missões do Clã; `LiveLeaderboard` (client, socket + Framer Motion); `RankUpToast` (confetti); `RecognitionTokenDialog` se líder |
| `/s/[seasonId]/quests/[questId]` | SC | detalhe, `SubmissionForm` (client: upload presigned direto ao MinIO + submit), motivo de bloqueio (`blockReason`) |
| `/s/[seasonId]/ledger` | SC | extrato paginado |
| `/s/[seasonId]/results` | SC | pódio top 3 + cards de destaques com `<RpgAvatar />` |
| `/avatar` | SC + `AvatarEditor` (client) | preview em camadas, seletores com cadeado por patente |
| `/organizer/seasons` · `/new` | SC | lista e criação (regras da temporada) |
| `/organizer/seasons/[id]` | SC | abas: Configuração, Clãs (cor/brasão), Membros (inscrição por email, líder manual), Ativar/Encerrar |
| `/organizer/seasons/[id]/quests` | SC | CRUD + publicar |
| `/organizer/seasons/[id]/arbitration` | SC | fila FIFO; `ReviewPanel` (client): evidências, aprovar com bônus (mostra teto calculado, justificativa obrigatória se bônus>0), rejeitar com feedback; `CardDialog` amarelo/vermelho (motivo + seletor de duração) |
| `/organizer/seasons/[id]/ledger` | SC | extrato geral + `AdjustXpDialog` |

Componente `<RpgAvatar config rank clanColor isLeader size />` (SC-compatível, SVG em camadas: aura → corpo → roupa (tinta cor do clã) → cabelo → acessórios → coroa → moldura por patente). Tema dark slate. Detalhes visuais/estados ficam com o UI Designer.

## 12. Tarefas por fase (cada uma com testes)

**Fase 1 — Infra & base**
1. ~~Monorepo (workspaces, scripts raiz, ESLint/Prettier/TS strict, Jest na api, Vitest+Testing Library na web).~~ **Feito pelo Architect.**
2. ~~`docker-compose.yml` + `deploy/nginx/nginx.conf` + `.env.example`~~ **feito**; falta: smoke `GET /api/health` via nginx com o compose no ar.
3. ~~`schema.prisma` completo + migration inicial~~ **feito** (validada em Postgres 17); falta: seed (organizer + 2 participantes dev).
4. Shared: ~~`UniqueEntityId`, `Entity`, `DomainError`, filter, portas, `PrismaUnitOfWork`, clocks~~ **feito**; falta: VOs comuns (`XpAmount`, `XpDelta`, `Percentage`, `Reason`, `Justification`, `DateRange`) + config de env validada.
5. identity: VOs, `User`, register/authenticate/get-current/create-organizer, guards (`JwtAuthGuard`, `RolesGuard`, `SeasonScopeGuard`). Testes: unit dos use cases com fakes; e2e login + 401/403.

**Fase 2 — Core**
6. seasons: agregados, use cases de temporada/clã/membro, ativação (R3/R4). Unit + e2e.
7. quests: `Quest`, CRUD + publish (R5). Unit.
8. Storage: `ObjectStorage` + `S3ObjectStorage`, request-evidence-upload. Unit (fake) + integração contra MinIO.
9. Submissões: submit-individual / submit-clan (R8, R11, R13, R14). Unit cobrindo cada erro; e2e "só líder submete coletiva".

**Fase 3 — Arbitragem, ledger, patentes**
10. progression domain services (`XpCalculator`, distribuição, engagement, election) — unit com tabela de casos (atraso, teto, piso zero, amarelo anulando bônus).
11. `XpAwarder` + repos com UPDATE atômico/clamp + ledger. Integração Prisma (piso zero, historical não decresce).
12. approve/reject-submission (transação, lock, R12, R15). Integração: aprovação concorrente dupla → 1 sucesso; bônus no ledger com justificativa.
13. Cartões: issue-yellow/red, consumo no approve, bloqueio por vermelho. Unit + integração.
14. adjust-xp, grant-recognition-token, assign-weekly-leader, get-leaderboard/progress/ledger. Unit + e2e.
15. close-season + highlights + results. Unit (highlights) + integração.
16. avatars: catálogo + update (ITEM_LOCKED). Unit.

**Fase 4 — Automação & tempo real**
17. BullMQ: módulo de filas, `weekly-rollover` (rollover-week idempotente), `red-card-expiry`. Unit do use case com `Clock` fake + integração com Redis.
18. `RealtimeGateway` + `SocketIoRealtimeNotifier`; emissões pós-commit nos use cases. e2e com `socket.io-client`: aprovar → recebe `leaderboard:updated` e `xp:awarded`.

**Fase 5 — UI**
19. Auth web (Server Actions, cookie, middleware, `lib/api` server-only).
20. `<RpgAvatar />` + editor de avatar. Testes de componente (cadeado por patente).
21. HUD do jogador + `LiveLeaderboard` socket + `SubmissionForm`. Testes de componente (atualização por evento mockado).
22. Painel do organizador: temporada/clãs/membros/missões.
23. Painel de arbitragem + cartões + ajuste.
24. Tela de encerramento.
25. e2e Playwright do fluxo de aceite (§13) sobre docker-compose.

## 13. Critérios de aceite (verificáveis)

| # | Critério | Teste |
|---|---|---|
| CA1 | Organizer cria temporada, 2+ clãs, inscreve participantes, ativa e publica 1 missão global e 1 de clã. Ativar com <2 clãs ou clã vazio falha. | e2e API + Playwright |
| CA2 | Submissão de missão de clã por não-líder → 403 `NOT_WEEKLY_LEADER`; pelo líder → 201. Segunda submissão ativa do clã → 409. | e2e API |
| CA3 | Aprovar missão individual (com e sem bônus) atualiza `seasonXp`, `weeklyXp`, `Clan.totalXp`, `historicalXp`; clientes conectados recebem `leaderboard:updated`/`xp:awarded` (e `rank:promoted` ao cruzar limiar) sem refresh. Missão de clã aprovada altera só `Clan.totalXp`. | integração + e2e socket + Playwright |
| CA4 | Bônus > teto → 422 `BONUS_EXCEEDS_CAP`; bônus sem justificativa → 422; bônus válido gera ledger `SUBMISSION_EXCELLENCE_BONUS` com `reason`=justificativa e `referenceId`=submissionId. | unit + integração |
| CA5 | Com amarelo pendente, a próxima aprovação individual vira `VOIDED_BY_CARD`, 0 XP (inclusive bônus), ledger `CARD_VOID` amount 0, card `CONSUMED`, flag `false`; a aprovação seguinte pontua normalmente. | integração |
| CA6 | Com vermelho ativo: submissão → 403 `MEMBER_SUSPENDED`, aprovação → 403 `MEMBER_SUSPENDED`; com `Clock` após `suspendedUntil` ambos funcionam sem ação manual; job marca card `EXPIRED` e emite `card:expired`. | unit + integração |
| CA7 | Toda alteração de contador possui `XpLedgerEntry` correspondente: soma de `applied*` do ledger por contador = valor do contador (`weeklyXp`: desde o último `weekStart`) (teste de invariante após cenário completo). Não existe rota de update/delete de ledger. | integração |
| CA8 | Atraso: missão `allowLate=false` rejeita após prazo; `allowLate=true` aplica `latePenaltyPercent` só ao base. | unit |
| CA9 | Piso zero: ajuste negativo maior que o saldo deixa contador em 0 e ledger registra o valor aplicado; `historicalXp` inalterado. | integração |
| CA10 | Engajamento 100%: última aprovação no prazo do clã concede `clanFullBonusXp` uma única vez, só em `Clan.totalXp`; membro tardio impede o bônus. | integração |
| CA11 | Virada semanal elege maior `weeklyXp` (desempates R17), grava `WeeklyLeaderLog`, zera `weeklyXp`, emite `leader:changed`; reexecução na mesma semana é no-op. | unit + integração |
| CA12 | Patente: cruzar 1000 XP histórico promove NOVICE→EXPLORER; item de avatar acima da patente → `ITEM_LOCKED`. | unit |
| CA13 | Encerrar temporada gera pódio top 3 e destaques; submissões/avaliações posteriores falham com `SEASON_NOT_ACTIVE`. | integração |
| CA14 | Cobertura: `domain/` e `application/` ≥ 90% linhas; `npm run test`, `typecheck`, `lint` verdes. | `npm run test:cov` |

## 14. Riscos e dependências

- **Concorrência de XP:** incrementos via `UPDATE ... SET x = GREATEST(x + $1, 0)` e `SELECT ... FOR UPDATE` na submissão/membro; testar aprovação dupla e aprovação simultânea no mesmo clã.
- **Emissão pós-commit:** notificar só após `UnitOfWork.run` resolver; falha no socket não reverte XP (log apenas).
- **Fuso/semana:** resolvido no ADR 0002 (porta `WeekCalendar` na infra, domínio recebe `weekStart` pronto).
- **Cookie + socket:** depende de mesma origem via Nginx; em dev sem Nginx, configurar `NEXT_PUBLIC_SOCKET_URL` e CORS com `credentials`.
- **Uploads:** presigned PUT com tamanho/tipo fixos; validar existência (HEAD) na submissão; bucket privado, leitura só por presigned GET.
- **Prisma + ALS:** resolvido no ADR 0001 (implementado e testado em `shared/infrastructure/prisma`).
- **Tooling:** TS fixado em ~6.0, Prisma 7.10 (8 é RC), Nest 12 ESM via `require(esm)`, imagem MinIO Chainguard — ver ADR 0005.
- **Sem breaking changes** (greenfield); migration inicial única.
