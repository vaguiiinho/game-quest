# `plan.md` — Prompt & Blueprint Técnico da V1 (Plataforma de Gincana Educacional RPG)

> **Instrução de uso:** Copie e cole este documento como contexto inicial para uma IA de desenvolvimento (Claude Code, Cursor, etc.) ou utilize como guia mestre de implementação da V1.

---

## 1. Visão Geral do Produto (Prompt Base)

Construa a **V1 de uma plataforma web gamificada estilo RPG/Aventura para gincanas educacionais**, estruturada por **temporadas**, disputa entre **clãs**, **arbitragem dedicada** e **progressão contínua de personagens**.

O sistema deve equilibrar competição saudável, engajamento coletivo e transparência nas regras, evitando punições definitivas que excluam o aluno do processo de aprendizagem.

---

## 2. Perfis, Permissões (RBAC) e Estados Contextuais

### 2.1 Papéis Base
1. **`ORGANIZER` (Organizador / Juiz / Mestre do Jogo):**
   * Cria temporadas, configura regras, forma clãs, cria missões (individuais e de clã), avalia entregas, concede XP bônus quando a entrega superar expectativas, aplica cartões (amarelo/vermelho) e encerra temporadas.
   * **Restrição:** Não participa como jogador, não ganha XP, não entra no ranking e não assume cargo de líder rotativo.
2. **`PARTICIPANT` (Participante / Jogador / Aluno):**
   * Visualiza missões, placar ao vivo, histórico de XP e patentes; customiza seu avatar RPG; envia entregas de missões individuais e colabora nas missões do clã.
3. **`PLATFORM_ADMIN` (Opcional):**
   * Gerencia múltiplos organizadores, turmas/salas e catálogos globais.

### 2.2 Permissões e Estados Dinâmicos (por Temporada)
* **Líder Rotativo do Clã na Semana (`isWeeklyLeader`):**
  * Eleito automaticamente todo início de semana com base no maior `weeklyXp` do clã na semana anterior.
  * **Poderes:** Fazer o **envio oficial** das missões de clã (`CLAN_COLLECTIVE`) para o organizador e usar 1 **Token de Reconhecimento Semanal** para conceder bônus simbólico a um colega do clã.
* **Suspenso por Cartão Amarelo (`yellowCardPending`):**
  * Próxima entrega elegível do participante é registrada para feedback pedagógico (`VOIDED_BY_CARD`), mas recebe `0 XP`. Após o consumo, a flag volta para `false`.
* **Afastado por Cartão Vermelho (`redCardUntil > now()`):**
  * Fica temporariamente bloqueado de pontuar e submeter missões até a data/hora determinada pelo organizador (juiz). Retorna automaticamente ao expirar o prazo.

---

## 3. Regras de Negócio da Gincana

### 3.1 Economia de Pontos (Separação Obrigatória)
* **XP da Temporada (`seasonXp` e `Clan.totalXp`):** Define o pódio da temporada (1º, 2º e 3º lugares dos clãs) e os destaques individuais (MVP, Velocista, Inabalável). Zera ao iniciar uma nova temporada.
* **XP Semanal (`weeklyXp`):** Usado exclusivamente para eleger o **Líder Rotativo** de cada clã na virada da semana. Zera toda semana.
* **XP Histórico (`User.historicalXp`):** Acumulativo e **permanente** (não zera entre temporadas e não reduz por cartões). Define a **Patente RPG** do jogador e desbloqueia skins/molduras no editor de avatar.

### 3.2 Tipos de Missões (Quests)
1. **Missão Individual Global (`INDIVIDUAL_GLOBAL`):**
   * A mesma tarefa é lançada para todos os participantes da temporada (régua justa de comparação).
   * Ao ser aprovada, o XP conquistado soma simultaneamente em:
     1. `SeasonMember.seasonXp` (Ranking Individual / Destaque da Gincana)
     2. `SeasonMember.weeklyXp` (Disputa pelo Líder Rotativo do clã)
     3. `Clan.totalXp` (Placar Geral do Clã)
     4. `User.historicalXp` (Evolução de Patente)
   * **Bônus de Engajamento Total:** Se **100% dos membros elegíveis** do clã concluírem a missão global dentro do prazo, o clã ganha automaticamente `clanFullBonusXp` no cofre coletivo.
2. **Missão de Clã (`CLAN_COLLECTIVE`):**
   * Apenas 1 submissão por clã, enviada oficialmente pelo **Líder Rotativo** da semana.
   * Ao ser aprovada, o XP vai **apenas para `Clan.totalXp`**, sem inflar o XP individual de nenhum membro.

### 3.3 Bônus por Superação, Atrasos e Punições (Cartões)
* **Bônus por Superação de Expectativa (Juiz):**
  * Quando uma entrega aprovada ultrapassa claramente as expectativas (ex.: qualidade técnica, criatividade ou profundidade acima do pedido), o `ORGANIZER` pode conceder um **XP Bônus (`SUBMISSION_EXCELLENCE_BONUS`)** opcional no momento da aprovação.
  * **Regras de transparência:** Exige justificativa/feedback do juiz e pode ter limite configurável por missão/temporada (ex.: até `+50%` do `baseXp` ou teto fixo por entrega). Se a entrega for de missão individual, o bônus segue a mesma distribuição de XP da missão (jogador + clã + semanal + histórico); se for missão de clã, vai para o `Clan.totalXp`. *(Se houver Cartão Amarelo pendente na entrega individual, o bônus também é anulado junto com o XP da tarefa).*
* **Atraso (`isLate`):** Se permitido pela missão, aplica redutor configurável da temporada (ex: `-20%` no XP).
* **Piso Zero:** Pontuações de temporada nunca ficam negativas (`>= 0`).
* **Cartão Amarelo (`YELLOW`):** Exige motivo obrigatório do organizador; anula o XP da próxima tarefa elegível.
* **Cartão Vermelho (`RED`):** Exige motivo obrigatório e data/hora de término (`suspendedUntil`); afasta temporariamente sem expulsar definitivamente da gincana.
* **Extrato Auditável (`XpLedger`):** Toda entrada/saída de pontos, aprovação, bônus de superação, bônus de clã ou penalidade gera um registro imutável com `actorId`, `reason` e `referenceId`.

### 3.4 Patentes RPG e Skins do Avatar
Evolução baseada em `User.historicalXp`:
1. **`NOVICE` (Novato):** `0 XP` — Moldura de ferro + trajes básicos.
2. **`EXPLORER` (Explorador):** `1.000 XP` — Moldura de bronze + capas e acessórios de viagem.
3. **`STRATEGIST` (Estrategista):** `3.000 XP` — Moldura de prata + pergaminhos e insígnias táticas.
4. **`CHAMPION` (Campeão):** `6.500 XP` — Moldura dourada + armaduras ornamentadas.
5. **`LEGEND` (Lenda):** `12.000 XP` — Moldura épica animada + aura especial.

---

## 4. Stack Tecnológica e Arquitetura

* **Frontend:** Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui + Framer Motion (animações de XP/ranking) + Canvas Confetti.
* **Editor de Avatar RPG:** Renderização por camadas (SVG/PNG sobrepostos: fundo/aura, corpo base, skin/roupa desbloqueada pela patente + cor do clã, acessórios, coroa de Líder Rotativo e moldura). Persistência via JSON (`User.avatarConfig`).
* **Backend:** NestJS (TypeScript) modularizado (`Seasons`, `Clans`, `Quests`, `Arbitration`, `Progression`, `Avatars`, `Realtime`).
* **Tempo Real:** Socket.IO (`@nestjs/websockets`) para atualização ao vivo de placar, alertas de cartões, subida de patente e troca de líder semanal.
* **Banco de Dados:** PostgreSQL + Prisma ORM.
* **Filas e Agendamentos:** Redis + BullMQ para virada semanal do Líder Rotativo e expiração automática de Cartão Vermelho.
* **Storage de Evidências:** Compatível com S3 (MinIO local no Docker / Cloudflare R2 ou AWS S3 em produção).
* **Infraestrutura:** Docker Compose com Nginx como Proxy Reverso (roteando `/`, `/api` e `/socket.io` com suporte a WebSocket Upgrade) + Redis com persistência AOF (`--appendonly yes`).

---

## 5. Roadmap de Execução da V1 (Fases de Entrega)

### Fase 1: Infraestrutura & Base de Dados
- [ ] Configurar `docker-compose.yml` (Nginx, Next.js, NestJS, PostgreSQL, Redis com volume persistente AOF, MinIO).
- [ ] Implementar `schema.prisma` completo com modelos de `Clan`, `QuestScope` (`INDIVIDUAL_GLOBAL`, `CLAN_COLLECTIVE`), `PlayerRank` (`NOVICE` a `LEGEND`), `SeasonRole`, `CardType` e `XpEntryType`, rodando migrations iniciais.
- [ ] Configurar autenticação JWT + Guards de RBAC no NestJS (`ORGANIZER` vs `PARTICIPANT`) com validação de escopo por `seasonId`.

### Fase 2: Core da Gincana (Temporadas, Clãs e Missões)
- [ ] CRUD de Temporadas, Clãs (com `colorHex` e brasão) e vínculo de participantes.
- [ ] CRUD de Missões (`INDIVIDUAL_GLOBAL` e `CLAN_COLLECTIVE`) com prazo, peso de XP e flag `requiresEvidence`.
- [ ] Fluxo de submissão de tarefas com upload de evidência (S3/MinIO) e trava para envio coletivo exclusivo pelo `isWeeklyLeader`.

### Fase 3: Motor de Arbitragem, XP Ledger e Patentes
- [ ] Implementar serviço transacional (`$transaction`) de aprovação/rejeição de entregas com suporte a **XP Bônus por Superação** (com justificativa e limite) gravando no `XpLedger`.
- [ ] Implementar cálculo automático de bônus de 100% de engajamento do clã nas missões globais.
- [ ] Implementar motor de promoção de `PlayerRank` (`NOVICE` $\rightarrow$ `LEGEND`) baseado no `historicalXp`.
- [ ] Implementar emissão e consumo de **Cartão Amarelo** e bloqueio temporário por **Cartão Vermelho**.

### Fase 4: Automação (BullMQ) e Tempo Real (Socket.IO)
- [ ] Criar job recorrente semanal no BullMQ para eleger o novo **Líder Rotativo** de cada clã, registrar `WeeklyLeaderLog` e resetar `weeklyXp`.
- [ ] Criar job/verificação para encerramento automático de suspensão de Cartão Vermelho.
- [ ] Integrar Gateway Socket.IO emitindo eventos: `leaderboard:updated`, `xp:awarded`, `rank:promoted`, `card:issued`, `leader:changed`.

### Fase 5: Interface RPG & Avatar Customizável (Next.js)
- [ ] Construir componente `<RpgAvatar />` em camadas com bloqueio de skins por `PlayerRank`, cor dinâmica do clã e coroa de Líder da Semana.
- [ ] Construir HUD do Jogador (missões ativas, barra de XP da patente, status de cartões, placar ao vivo animado com Framer Motion).
- [ ] Construir Painel do Juiz/Organizador (fila de avaliações, visualização de evidências, campo de XP bônus por superação com justificativa, emissão rápida de cartões amarelo/vermelho e gestão da temporada).
- [ ] Tela de Encerramento de Temporada (Pódio 1º, 2º, 3º de Clãs + Badges de Destaques Individuais).

---

## 6. Diretrizes Visuais e Telas da V1 (UI/UX)

* **Tema Base:** Interface escura (*dark slate*) com estética **RPG/Aventura educacional**, bordas marcadas, insígnias de patente e feedbacks visuais imediatos (sem exagero de elementos que atrapalhem a leitura das tarefas ou a avaliação do organizador).
* **HUD do Jogador (Dashboard Principal):**
  * Barra superior com contagem regressiva da temporada ativa, brasões/banners dos clãs e status do participante (barra de XP para próxima patente e destaque visual de **Líder Rotativo** quando ativo).
  * Área principal dividida entre **Missões Globais** e **Missões do Clã** (com indicação clara de XP, prazo e exigência de evidência/foto).
  * Painel lateral de **Ranking ao Vivo** atualizado em tempo real via WebSockets.
* **Editor de Avatar RPG:**
  * Preview central do personagem em camadas (fundo/aura, corpo base, skin/roupa por patente com cor do clã, acessórios, moldura de patente e coroa de Líder da Semana).
  * Seletores laterais para **Patente Skins** (`NOVICE` $\rightarrow$ `EXPLORER` $\rightarrow$ `STRATEGIST` $\rightarrow$ `CHAMPION` $\rightarrow$ `LEGEND`), **Cores do Clã**, **Cabelo** e **Acessórios**, exibindo cadeado nos itens ainda bloqueados pelo nível histórico.
* **Painel de Arbitragem do Juiz/Organizador:**
  * Fila de entregas com pré-visualização de evidências, ações rápidas de **Aprovar XP** (com opção de adicionar **XP Bônus por Superação** e justificativa) ou **Rejeitar**, e bloco de arbitragem para **Cartão Amarelo** (próxima tarefa com `0 XP`) e **Cartão Vermelho** (afastamento temporário com seletor de duração) exigindo **motivo obrigatório**.
* **Tela de Encerramento da Temporada:**
  * Pódio de **1º, 2º e 3º lugar** dos clãs com XP total da temporada, acompanhado dos cartões de **Destaques Individuais** (ex.: *MVP da Temporada*, *Velocista*, *Inabalável*) com avatares e patentes.

---

## 7. Critérios de Aceite da V1 (Definition of Done)
1. Um organizador cria uma temporada, divide alunos em 2+ clãs e publica 1 missão global e 1 missão de clã.
2. Apenas o Líder Rotativo consegue enviar a entrega oficial da missão de clã.
3. Ao aprovar uma missão individual (com ou sem XP bônus por superação), o placar do clã, o ranking individual e o progresso da patente atualizam **ao vivo** via WebSocket sem refresh da página.
4. Quando o juiz concede XP bônus por superação, o valor extra fica registrado no `XpLedger` com justificativa vinculada à entrega.
5. Ao aplicar Cartão Amarelo, a próxima tarefa elegível do aluno é registrada com `0 XP` e o cartão é marcado como consumido.
6. Ao aplicar Cartão Vermelho com data/hora, o aluno fica bloqueado de pontuar até o fim do prazo e volta automaticamente após expirar.
7. Todas as movimentações de XP possuem rastro auditável no `XpLedger`.