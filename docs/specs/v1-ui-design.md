# V1 — UI Design (Gincana RPG)

> Complementa `docs/specs/v1-gincana-rpg.md` §11 e `plan.md` §6. Escopo: `web/` (Next.js App Router, Tailwind, shadcn/ui, Framer Motion, canvas-confetti). Sem assets externos: todo visual é CSS/SVG inline original. Textos da UI em pt-BR.

## 1. Tokens de design

### 1.1 Tailwind (`web/tailwind.config.ts` -> `theme.extend`) e CSS vars (`app/globals.css`, shadcn)

| Token | Valor | Uso |
|---|---|---|
| `bg-base` (`slate-950`) | `#020617` | fundo da página |
| `bg-panel` (`slate-900`) | `#0f172a` | cartões/painéis |
| `bg-raised` (`slate-800`) | `#1e293b` | inputs, itens hover |
| `border-strong` (`slate-600`) | `#475569` | borda marcada padrão (2px) |
| `text-main` (`slate-100`) / `text-muted` (`slate-400`) | `#f1f5f9` / `#94a3b8` | texto (contraste >= 4.5:1 sobre panel) |
| `primary` (`amber-400`) | `#fbbf24` | CTA, foco, XP, destaque RPG |
| `accent` (`indigo-400`) | `#818cf8` | links, seleção, info |
| `success` `emerald-400` / `danger` `rose-500` / `warn` `amber-300` | | estados |
| `xp` | `amber-400` com glow `shadow-[0_0_12px_rgba(251,191,36,.4)]` | barras e deltas de XP |

Cor do clã (`colorHex`, dinâmica) é aplicada via CSS var `--clan` inline (`style={{'--clan': hex}}`) e usada como `border-[var(--clan)]`, `bg-[var(--clan)]/15`. Nunca depender só da cor: sempre acompanhar nome/brasão.

Cores de patente (`rank.*`, usadas em moldura, insígnia e texto; todas passam 3:1 sobre `bg-panel`):

| Patente | Rótulo | Moldura/insígnia | Token |
|---|---|---|---|
| NOVICE | Novato | ferro `#94A3B8` (borda `#64748B`) | `rank-novice` |
| EXPLORER | Explorador | bronze `#CD7F32` (`#9A5B1E`) | `rank-explorer` |
| STRATEGIST | Estrategista | prata `#E2E8F0` (`#94A3B8`) | `rank-strategist` |
| CHAMPION | Campeão | ouro `#FACC15` (`#CA8A04`) | `rank-champion` |
| LEGEND | Lenda | gradiente épico `#C084FC -> #F472B6 -> #FBBF24` + aura | `rank-legend` |

Cartões: amarelo `#FACC15` (fundo `yellow-400/15`, borda `yellow-400`), vermelho `#EF4444` (fundo `red-500/15`, borda `red-500`). Sempre com ícone + texto ("Cartão amarelo", "Suspenso até dd/MM HH:mm"); o cartão é um retângulo vertical 12x16 com rotação -6deg como motivo visual.

### 1.2 Tipografia e forma
- Títulos/rótulos RPG: `Cinzel` (next/font/google, `font-display`), pesos 600/700, `tracking-wide`; corpo e formulários: `Inter` (`font-sans`); números de XP/contadores: `font-mono tabular-nums`.
- Escala: `text-xs/sm/base/lg/2xl/4xl` (4xl só em pódio e título de encerramento). Corpo >= 14px, alvos de toque >= 40px.
- Bordas marcadas: `border-2 border-slate-600 rounded-md`; painéis principais com "canto chanfrado" via `clip-path` opcional apenas em `RankBadge` e cabeçalhos; sombra interna `shadow-inner` sutil. Espaçamento base 4/8; grid 12 colunas `max-w-7xl`.
- shadcn/ui usado: Button, Card, Dialog, Tabs, Input, Textarea, Select, Badge, Progress, Tooltip, Toast (sonner), Skeleton, Table. Customizar variantes: `Button variant="rpg"` (borda `primary`, texto `primary`, hover `bg-primary/10`).

## 2. Componentes de design system compartilhados (`web/components/ui-rpg/`, todos SC salvo nota)
`RankBadge` (insígnia SVG por patente + rótulo), `XpBar` (SC; valor + `role="progressbar"`), `CardStatusChip`, `ClanBanner` (brasão `crestUrl` ou fallback SVG escudo na cor), `Countdown` (client folha, `setInterval` 1s, `aria-live="off"` + `<time>`), `StateBlock` (`loading|empty|error` padronizado: Skeleton / ilustração SVG + texto + CTA / alerta com "Tentar novamente"), `PageHeader`.

## 3. Rotas: layout, hierarquia e SC vs Client

Convenção: página (`app/**/page.tsx`) e `loading.tsx`/`error.tsx` são Server Components; busca de dados via `lib/api/*` (server-only). Client Components ficam em `web/features/<area>/` e são folhas. Mutações via Server Actions em `lib/actions/*` (retornam `{ok, fieldErrors?, code?}`; usar `useActionState`).

Mapeamento `code` -> mensagem pt-BR centralizado em `lib/errors/messages.ts` (ex.: `MEMBER_SUSPENDED` "Você está suspenso e não pode enviar", `NOT_WEEKLY_LEADER` "Apenas o líder da semana envia missões de clã", `BONUS_EXCEEDS_CAP` "Bônus acima do teto").

### 3.1 `/login`, `/register` (SC + form client)
- Layout: coluna central `max-w-sm`, painel com título Cinzel "Game Quest", logo SVG de espada/escudo, form. Link cruzado login/registro.
- Client folha: `features/auth/LoginForm`, `RegisterForm` (`useActionState`, `useFormStatus`).
- Estados: loading = botão `disabled` + spinner e texto "Entrando..."; erro = erros por campo abaixo do input (`aria-describedby`, `aria-invalid`) + alerta `role="alert"` para `INVALID_CREDENTIALS`/`EMAIL_ALREADY_IN_USE`; sucesso = redirect (`/seasons` ou `/organizer/seasons`). Sem estado vazio.

### 3.2 `/seasons` (SC)
- Grade de cards de temporada (nome, período, `Badge` status DRAFT/ACTIVE/CLOSED, papel). Card ACTIVE -> HUD; CLOSED -> `/results`.
- Estados: loading `loading.tsx` com 3 Skeleton cards; vazio "Você ainda não participa de nenhuma temporada. Peça ao organizador para inscrever seu e-mail."; erro `error.tsx` com retry.

### 3.3 `/s/[seasonId]` HUD do jogador (SC)
Hierarquia (desktop >= lg: grid `lg:grid-cols-[1fr_320px]`; mobile: coluna única, ranking abaixo e colapsável):
1. **Barra superior** (sticky, SC): nome da temporada, `Countdown` (client), `ClanBanner` de cada clã (o do jogador destacado com `--clan`), à direita `RpgAvatar` (size 56) + nome + `RankBadge` + `XpBar` "X / Y XP para <próxima patente>" (usa `progressPercent`; LEGEND: "Patente máxima"). Coroa de líder + chip "Líder da semana" quando `isWeeklyLeader`. `CardStatusChip` amarelo ("Próxima missão individual valerá 0 XP") e vermelho ("Suspenso até ...", countdown).
2. **Coluna principal**: duas seções com `<h2>`: "Missões Globais" e "Missões do Clã". `QuestCard` (SC): título, XP base (`font-mono`, ícone gema), prazo (relativo + absoluto), ícone câmera + "Exige evidência", chip de status do "meu" envio (Pendente / Aprovada / Rejeitada / Anulada por cartão / Atrasada). Link -> detalhe. Missões de clã exibem cadeado informativo quando não for líder ("Somente o líder envia").
3. **Painel lateral**: `LiveLeaderboard` (client): abas "Clãs" / "Jogadores (top 50)"; linha = posição, `ClanBanner`/mini `RpgAvatar` (32), nome, XP; linha do usuário/clã próprio destacada. Indicador de conexão ("Ao vivo" ponto verde / "Reconectando..." ponto âmbar).
4. Client folhas adicionais: `RankUpToast` (escuta `rank:promoted` do usuário; confetti + toast), `RecognitionTokenDialog` (só se `isWeeklyLeader` e `tokenAvailable`: Select de colega elegível + Textarea motivo 10-500 com contador), `CardAlertToast` (`card:issued`/`card:expired`).
- Estados: loading = Skeleton de barra, 4 QuestCards e 6 linhas de ranking; vazio missões = "Nenhuma missão publicada ainda. Volte em breve." por seção; ranking vazio = "Placar zerado: seja o primeiro a pontuar!"; erro = `StateBlock error` por seção (falha no ranking não derruba o resto, usar Suspense boundaries por seção); socket caiu = chip "Reconectando..." e dados do SSR permanecem; DRAFT = banner "Temporada ainda não começou"; CLOSED = banner com link para resultados e ações desabilitadas; sucesso do token = toast "Token concedido: +25 XP para <nome>".

### 3.4 `/s/[seasonId]/quests/[questId]` (SC)
- Cabeçalho (título, escopo, XP, prazo, evidência), descrição, regras ("Atraso: -20% no XP base" se `allowLate`), se já enviado: bloco de envio (status, feedback do juiz, XP base/bônus com justificativa).
- Client folha `SubmissionForm`: Textarea (<= 5000, contador), dropzone de evidências (`jpg/png/webp/pdf`, <= 10 MB, lista com nome/tamanho/progresso/remover), botão "Enviar entrega". Fluxo: pede `evidence-uploads` -> PUT direto ao MinIO com progresso -> submit. Se `canSubmit=false`: formulário substituído por `Alert` com mensagem do `blockReason` (`MEMBER_SUSPENDED`, `NOT_WEEKLY_LEADER`, `DEADLINE_PASSED`, `ALREADY_SUBMITTED`).
- Estados: loading skeleton; erro 404/403 `StateBlock`; upload: por arquivo `uploading|done|error` (retry individual, `aria-live="polite"`); enviando = botão disabled; erro de validação por campo (`EVIDENCE_REQUIRED`, `INVALID_EVIDENCE_TYPE`, `EVIDENCE_TOO_LARGE`); sucesso = toast + refresh da página mostrando "Pendente de avaliação" (e aviso "Entrega tardia: -X% no XP base" quando `isLate`).

### 3.5 `/s/[seasonId]/ledger` (SC)
- `Table` (data, tipo com `Badge`, descrição/`reason`, buckets como chips, valor com sinal e cor: verde +, rosa -, cinza 0 "anulado"), paginação por cursor "Carregar mais" (link `?cursor=`, SC). Participante vê próprios + do clã.
- Estados: loading skeleton de 8 linhas; vazio "Nenhum movimento de XP ainda."; erro retry. Tabela com `<caption class="sr-only">`.

### 3.6 `/s/[seasonId]/results` (SC, encerramento)
- Título "Fim da temporada" + nome. **Pódio**: 3 colunas alinhadas pela base, ordem visual 2º-1º-3º (DOM em ordem 1º, 2º, 3º com `order-*`); alturas 100%/75%/60% (`h-64/48/36`), cor do clã, `ClanBanner`, nome, XP total `font-mono`; medalhas ouro/prata/bronze (texto "1º lugar" etc.). **Destaques**: grid de 3 cards (MVP da Temporada, Velocista, Inabalável) com `RpgAvatar` (size 96, patente real, moldura), nome, `RankBadge`, valor (XP / nº de entregas). Destaque sem qualificado é omitido (sem card vazio).
- Client folha: `PodiumCelebration` (confetti único ao montar, ver §6).
- Estados: loading skeleton do pódio; `SEASON_NOT_CLOSED` -> `StateBlock` "Os resultados saem quando a temporada for encerrada" com link ao HUD; vazio de destaques: texto "Ninguém se qualificou para destaques individuais."; erro retry.

### 3.7 `/avatar` (SC + `AvatarEditor` client)
- Layout: lg `grid-cols-[360px_1fr]`: **preview central** sticky (`RpgAvatar` size 280, fundo painel com `--clan`, moldura da patente) + `RankBadge` + nome; à direita **Tabs** (shadcn): "Corpo", "Cabelo" (itens + `ColorHex` de cabelo com paleta de 12 swatches + input hex), "Roupa", "Acessórios" (máx. 3, multi), "Moldura". Cada item = botão-card 88px com mini preview SVG; seleção = borda `primary` + `aria-checked`; cadeado = overlay `opacity-60` + ícone cadeado + rótulo "Requer <Patente>" (`requiredRank`). A cor do clã é informativa (não editável): linha "Cor da roupa: cor do seu clã".
- Botões: "Salvar avatar" (primary, desabilitado se sem alterações) e "Desfazer". Client folha única `AvatarEditor` (estado local do draft; preview atualiza otimisticamente; salva via Server Action `updateAvatar`).
- Estados: loading skeleton do preview + grid; erro de catálogo `StateBlock`; salvando = botão spinner; erro `ITEM_LOCKED`/`ITEM_NOT_FOUND` = `role="alert"` e reverte item; sucesso = toast "Avatar salvo". Sem temporada: usa cor neutra `slate-500` e sem coroa. Organizer: editor disponível, sem cor de clã.

### 3.8 `/organizer/seasons`, `/new` (SC + form client)
- Lista (tabela/cards com status, período, nº clãs, ações "Gerenciar") e botão "Nova temporada". Form `/new` (client `SeasonForm`): Seções "Dados" (nome, início, fim) e "Regras" (penalidade de atraso %, bônus máx. %, bônus máx. XP opcional, bônus clã completo XP, token XP, fuso IANA em Select com default `America/Sao_Paulo`), cada campo com ajuda e default visível.
- Estados: vazio "Crie sua primeira temporada" + CTA; erros de campo (422) inline; sucesso redireciona para `/organizer/seasons/[id]`.

### 3.9 `/organizer/seasons/[id]` (SC com Tabs por query param `?tab=`)
- Cabeçalho: nome, `Badge` status, stepper simples Rascunho -> Ativa -> Encerrada.
- Abas (cada uma SC com folha client): **Configuração** (`SeasonForm` editável se não CLOSED); **Clãs** (cards com cor/brasão, `ClanFormDialog` com color picker nativo `<input type=color>` + hex e upload de brasão presigned; contagem de membros; aviso se < 2 clãs); **Membros** (`EnrollMemberForm`: e-mail + Select de clã; tabela por clã com remover (só DRAFT, confirmação) e botão "Definir líder" -> `AssignLeaderDialog`; chips de cartões); **Ciclo** (checklist de pré-requisitos de ativação: >=2 clãs, cada um com membros, com check/alerta; botão "Ativar temporada" e "Encerrar temporada", ambos com `AlertDialog` de confirmação irreversível digitando o nome para encerrar).
- Estados: erros de domínio (`SEASON_REQUIRES_TWO_CLANS`, `CLAN_WITHOUT_MEMBERS`, `ALREADY_ENROLLED`, `USER_NOT_FOUND`, `USER_IS_ORGANIZER`, `CLAN_NAME_TAKEN`) como mensagem inline no diálogo; vazios por aba ("Nenhum clã. Crie ao menos dois.", "Nenhum membro inscrito."); CLOSED = tudo somente leitura com banner.

### 3.10 `/organizer/seasons/[id]/quests` (SC)
- Lista com filtro por escopo/status (links `?scope=`), colunas: título, escopo (`Badge`), XP, prazo, status. Ações: Editar (só DRAFT), Publicar. `QuestFormDialog` (client): escopo (radio), título, descrição, XP base, prazo, switches "Permite atraso" e "Exige evidência", overrides opcionais de bônus (% e XP) com ajuda "vazio = regra da temporada". Publicar via `AlertDialog` ("Após publicada não pode ser editada").
- Estados: vazio "Nenhuma missão" + CTA; `DEADLINE_IN_PAST`/`QUEST_NOT_DRAFT` inline; sucesso toast.

### 3.11 `/organizer/seasons/[id]/arbitration` (SC + `ReviewPanel` client)
- Layout "mestre-detalhe" lg `grid-cols-[380px_1fr]`: **esquerda** fila FIFO (lista com missão, autor, clã, tempo desde envio, chips "Tardia", "Suspenso", contagem de evidências; filtro Individual/Clã; "Carregar mais"); **direita** `ReviewPanel` do item selecionado (`?submission=<id>`; seleção por link, SC busca `get-submission`).
- `ReviewPanel` (client, folha): 1) cabeçalho (missão, autor, clã, enviada em, XP base e XP efetivo se tardia, aviso de atraso e de amarelo pendente: "Esta aprovação será anulada pelo cartão amarelo"); 2) texto da entrega; 3) evidências: grade de miniaturas (imagem com `alt="Evidência N de <autor>"`, PDF como ícone + link) abrindo `Dialog` de visualização com setas e Esc; 4) bloco de aprovação: checkbox/switch "Adicionar bônus de superação" revela Input numérico (min 0, max = teto) com texto "Teto: X XP (Y% de Z)" e Textarea justificativa (obrigatória se bônus > 0, contador 10-1000), prévia "Total: base + bônus"; botão "Aprovar" (primary); 5) rejeição: Textarea feedback (>= 10) + botão "Rejeitar" (variant danger-outline); 6) barra "Arbitragem": botões "Cartão amarelo" e "Cartão vermelho" que abrem `CardDialog` (motivo 10-500; vermelho: Select de duração 1 dia / 3 dias / 7 dias / 14 dias / 30 dias / personalizado `datetime-local` <= 30 dias, mostrando data final resultante). Alvo do cartão = autor (membro); mostrar cartões já ativos dele.
- Autor suspenso: botão Aprovar desabilitado com tooltip/texto `MEMBER_SUSPENDED` (rejeitar continua permitido).
- Estados: loading (Skeleton da fila + painel); fila vazia "Fila limpa: nenhuma entrega pendente" (ilustração SVG de pergaminho); nada selecionado "Selecione uma entrega"; erro `SUBMISSION_NOT_PENDING` = alerta "Outra avaliação já foi registrada" + remove item da fila; `BONUS_EXCEEDS_CAP`/`BONUS_JUSTIFICATION_REQUIRED` inline no campo; submitting desabilita todas as ações (evitar duplo clique); sucesso = toast com resultado ("Aprovada: +80 XP", "Anulada por cartão amarelo", `clanBonusAwarded` > 0 -> "Clã ganhou bônus de engajamento +100 XP", `promotedTo` -> "Jogador promovido a <patente>") e avanço automático ao próximo da fila. Fila se atualiza via refresh após ação (sem socket obrigatório).
- Mobile: fila e painel viram telas empilhadas (voltar para a fila).

### 3.12 `/organizer/seasons/[id]/ledger` (SC + `AdjustXpDialog` client)
- Mesma tabela da §3.5 com filtros (membro/clã/tipo via query) e coluna "Ator". Botão "Ajustar XP": `AdjustXpDialog` com alvo (Membro|Clã), Select do alvo, delta inteiro (sinal obrigatório, |v| <= 100000), motivo 10-500; texto de aviso "Contadores nunca ficam abaixo de 0; o valor aplicado pode ser menor". Sucesso: toast com `appliedAmount` real.
- Estados: como §3.5 + `SEASON_NOT_ACTIVE` inline.

## 4. Client Components (resumo, todos folhas em `web/features/`)
`auth/{LoginForm,RegisterForm}`, `hud/{Countdown,LiveLeaderboard,RankUpToast,CardAlertToast,RecognitionTokenDialog}`, `quests/SubmissionForm`, `avatar/AvatarEditor`, `results/PodiumCelebration`, `organizer/{SeasonForm,ClanFormDialog,EnrollMemberForm,AssignLeaderDialog,QuestFormDialog,SeasonLifecycleButtons}`, `arbitration/{ReviewPanel,CardDialog,EvidenceViewer}`, `ledger/AdjustXpDialog`. Tudo o mais (layouts, listas, cards, `RpgAvatar`, `RankBadge`, `XpBar`, tabelas) é SC. Um único `SocketProvider` (client) no layout `/s/[seasonId]` mantém a conexão e faz `season:join`; folhas consomem via hook `useSeasonEvent`.

## 5. `<RpgAvatar />` (SVG inline original)

Arquivo: `web/features/avatar/RpgAvatar.tsx` (SC-compatível: sem hooks/efeitos; a animação da LEGEND é CSS puro `@keyframes`, com `motion-reduce:animate-none`). Itens em `web/features/avatar/parts/*.tsx` (um componente SVG por item) e `catalog.ts` espelhando `avatar-catalog.ts` da API (`{id, slot, label, requiredRank}`).

### 5.1 Props
```ts
type RpgAvatarProps = {
  config: AvatarConfig;        // { body, hair, hairColor, outfit, accessories[], frame }
  rank: PlayerRank;            // patente atual (define aura e moldura efetiva)
  clanColor?: string;          // #RRGGBB; ausente => slate-500 (#64748B)
  isLeader?: boolean;          // coroa de líder da semana
  size?: number;               // px, default 128 (quadrado)
  title?: string;              // rótulo acessível; default "Avatar de <patente>"
  showLocks?: boolean;         // modo editor: não usado no avatar em si (cadeados ficam nos seletores)
  className?: string;
};
```
Renderização: `<svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={title}>` com `<title>` e ids de `<defs>` prefixados por `useId`-safe prop (`idPrefix`, gerado do `config` hash no servidor, para evitar colisão quando há vários avatares na página). Item de config desconhecido ou bloqueado acima da patente: render fallback (`body-01`, `outfit-novice`, sem acessório, moldura da patente) sem lançar erro.

### 5.2 Ordem das camadas (de trás para frente)
1. **Fundo/aura** (`<g id="aura">`): círculo `r=92` com gradiente radial `clanColor` 35% -> 0%. Patente LEGEND: aura extra (anel tracejado rotativo + 8 faíscas) com gradiente épico; CHAMPION: brilho dourado estático; demais: só o gradiente do clã.
2. **Corpo** (`body`): silhueta (cabeça circular r=26 em (100,78), pescoço, torso de ombros) em 4 tons de pele (`body-01..04`: `#F2C9A5`, `#D9A074`, `#A8693F`, `#6B4226`), contorno `#0F172A` 2px; rosto simples (olhos 2 círculos, boca arco).
3. **Roupa** (`outfit`): por patente (`outfit-novice` túnica simples, `outfit-explorer` túnica + capa de viagem, `outfit-strategist` manto com insígnia/pergaminho no cinto, `outfit-champion` armadura com ombreiras e peitoral ornamentado, `outfit-legend` armadura épica com detalhes dourados). **Tinta do clã**: a peça principal usa `fill=clanColor`; sombras/dobras = `black/20` overlay; detalhes metálicos fixos (ferro/bronze/prata/ouro) conforme patente do item.
4. **Cabelo** (`hair`): `hair-01..06` (curto, longo, trançado, espetado, coque, careca = vazio) com `fill=hairColor` e sombra `black/15`. Cabelo atrás do corpo (longo) usa sub-grupo `hair-back` renderizado entre aura e corpo.
5. **Acessórios** (`accessories`, até 3, ordem do array): `acc-bracelet` (ferro), `acc-travel-pouch`/`acc-compass` (EXPLORER), `acc-scroll`/`acc-tactical-badge` (STRATEGIST), `acc-gold-pauldron`/`acc-cape-clasp` (CHAMPION), `acc-legend-wings-sigil` (LEGEND). Cada item define seu próprio ponto de ancoragem (`slot` no catálogo) para não sobrepor.
6. **Coroa** (`isLeader`): coroa dourada de 5 pontas sobre a cabeça em (100,40), gemas na cor do clã, leve brilho; com `aria-label` ampliado "Líder da semana". Desenhada acima de cabelo e acessórios.
7. **Moldura** (`frame`, topo): quadrado `rx=18` com traço duplo e cantos reforçados; estilo e cor pela patente da moldura: `frame-iron` (`#94A3B8`/`#64748B`), `frame-bronze`, `frame-silver`, `frame-gold`, `frame-legend` (gradiente épico animado com `stroke-dashoffset` CSS; estático em reduced motion). A moldura efetiva = a escolhida em `config.frame` desde que `<= rank`; padrão = a da patente atual.

### 5.3 Cadeados por patente
O avatar renderizado não mostra cadeados; eles existem no `AvatarEditor` sobre os itens com `requiredRank > rank` do usuário (campo `unlocked` do catálogo da API é a fonte da verdade; o front só espelha). Tabela de desbloqueio: NOVICE (corpo, cabelo, `outfit-novice`, `frame-iron`, `acc-bracelet`), EXPLORER (+`outfit-explorer`, `frame-bronze`, acessórios de viagem), STRATEGIST (+`outfit-strategist`, `frame-silver`, pergaminhos/insígnias), CHAMPION (+`outfit-champion`, `frame-gold`, ombreiras), LEGEND (+`outfit-legend`, `frame-legend`, aura especial). Item bloqueado: não selecionável (`aria-disabled`, sem `onClick`), tooltip/texto "Requer <Patente> (N XP)". O mini preview do item bloqueado é exibido em silhueta (`filter: grayscale(1) brightness(.6)`) para estimular o desbloqueio.

### 5.4 Tamanhos e usos
`size` 32 (ranking; sem acessórios/aura, só corpo+roupa+cabelo+moldura simplificada via prop interna `detail="low"` derivado de `size < 48`), 56 (HUD), 96 (destaques), 280 (editor). Sem raster, sem fontes externas; todos os caminhos SVG autorados no repositório.

## 6. Animações

Utilitário `useMotionPref()` (client) = `useReducedMotion()` do Framer Motion; tudo abaixo respeita `prefers-reduced-motion: reduce`.

| Elemento | Normal | Reduced motion |
|---|---|---|
| Ranking (`LiveLeaderboard`) | `motion.li layout` com spring (`stiffness 300, damping 30`) ao reordenar; contador de XP com `animate` count-up 600ms | sem reordenação animada (troca imediata); número troca direto |
| Delta de XP (`xp:awarded` do próprio usuário/clã) | chip "+80 XP" sobe 16px e some (800ms); linha afetada pisca `ring-primary` 1s | chip estático por 2s, sem movimento |
| `XpBar` | largura animada 500ms ease-out | largura direta |
| Troca de líder (`leader:changed`) | coroa cai com spring no novo líder | coroa aparece sem movimento |
| Promoção (`rank:promoted`) | `RankUpToast`: `Dialog` leve "Nova patente: <Patente>" com `RankBadge` escalando 0.8->1 e `canvas-confetti` (80 partículas, cores da patente, `disableForReducedMotion: true`) | diálogo/toast sem escala e sem confetti |
| Pódio (`PodiumCelebration`) | colunas crescem em sequência 3º->2º->1º (stagger 250ms); ao fim, 1 rajada de confetti dupla (cantos) com cores dos 3 clãs | pódio renderizado final; sem confetti |
| LEGEND aura/moldura | CSS keyframes lentos (8s) | `motion-reduce:animate-none` |

Regras: confetti carregado por `import()` dinâmico dentro do client folha (não pesa o bundle inicial), disparado uma vez por evento (guarda por `sessionStorage` chave `confetti:<tipo>:<id>`); `zIndex` abaixo de diálogos modais; nunca bloqueia interação (`pointer-events: none`, canvas do próprio lib). Nenhuma animação > 1s essencial para entender o resultado; informação sempre também em texto.

## 7. Acessibilidade (requisitos)

- Contraste: texto normal >= 4.5:1, elementos gráficos/bordas de componentes >= 3:1 (validar `text-muted` sobre `bg-panel`, cores de patente e cartões). Estado nunca só por cor (ícone + texto em cartões, status, ledger +/-).
- Teclado: tudo operável por Tab/Shift+Tab/Enter/Espaço; foco visível `focus-visible:ring-2 ring-primary ring-offset-2 ring-offset-slate-950`; Dialog (Radix/shadcn) com focus trap, Esc fecha, foco volta ao gatilho; "Pular para o conteúdo" no layout; seletores do editor de avatar como `role="radiogroup"` (corpo, cabelo, roupa, moldura) e grupo de checkboxes (acessórios, limite 3 anunciado), setas navegam, itens bloqueados `aria-disabled` com descrição "bloqueado: requer <Patente>".
- Formulários: `<label>` sempre visível, `aria-invalid`, `aria-describedby` para erro/ajuda, resumo de erros com foco no primeiro campo inválido após submit, `autocomplete` correto (`email`, `current-password`, `new-password`). Contadores de caracteres com `aria-live="polite"` só ao atingir limite.
- Tempo real: o placar atualiza visualmente, mas anúncios a leitores de tela só via região `aria-live="polite"` dedicada e throttled (máx. 1 anúncio/5s, apenas eventos do próprio usuário: XP recebido, promoção, cartão); `Countdown` não é live (expõe `<time datetime>` e valor textual estático "faltam 3 dias" atualizado a cada minuto para SR).
- Toasts: `role="status"` (sucesso/info) e `role="alert"` (erro/cartão vermelho); permanecem >= 6s e pausam no hover/foco.
- Imagens/SVG: `RpgAvatar` `role="img"` + rótulo descritivo ("Avatar de Estrategista, líder da semana, clã Fênix"); decorativos `aria-hidden`; evidências com `alt` descritivo; brasão sem imagem usa fallback com nome do clã em texto.
- Estrutura: um `<h1>` por página, landmarks (`header`, `nav`, `main`, `aside` para ranking), tabelas com `<caption>`/`scope`, pódio em lista ordenada `<ol>` (1º, 2º, 3º) independente da ordem visual.
- Alvos de toque >= 40x40; layout responsivo 360px sem scroll horizontal; zoom 200% sem perda; `prefers-reduced-motion` e `prefers-color-scheme` (V1 apenas dark; sem toggle).
- Testes: Testing Library com queries por role/label; `jest-axe`/`vitest-axe` nos componentes principais (`RpgAvatar`, `AvatarEditor`, `ReviewPanel`, `LoginForm`); teste de componente do cadeado por patente (CA12).

## 8. Decisões registradas
- Sem biblioteca de ícones externa além de `lucide-react` (já padrão do shadcn); ilustrações e avatar são SVG autorais.
- Cor do clã é derivada do clã da temporada (não persistida em `avatarConfig`); `RpgAvatar` recebe por prop, por isso o mesmo avatar muda de cor entre temporadas.
- Moldura: persistida em `avatarConfig.frame`, limitada pela patente; aura é derivada só da patente (não selecionável).
- Painel do juiz prioriza leitura: sem animações de entrada; confetti e Framer Motion somente no HUD, no toast de promoção e no pódio.
- Fila de arbitragem sem socket na V1 (revalidação por Server Action/`router.refresh`); extensão futura se necessário.
