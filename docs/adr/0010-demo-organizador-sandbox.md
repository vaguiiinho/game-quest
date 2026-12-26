# ADR 0010 — Demo como organizador em sandbox e exceção no ledger

- Status: aceito (2026-12-26). Altera a ADR 0009 (allowlist, hierarquia e reset) e abre exceção na ADR 0004 (R16).
- Spec: `docs/specs/v1.5-demo-organizador.md`.

## Contexto
A conta demo precisa demonstrar o painel do organizador. A senha dela é pública, e organizar gera lançamentos no ledger, que é append-only e bloqueava o reset.

## Decisão
- `DEMO` passa a satisfazer `ORGANIZER`, mas o deny-by-default de `@AllowDemo()` continua valendo: a rota precisa dos dois. Uploads, admin, área do jogador e socket seguem bloqueados.
- O demo só inscreve participantes fictícios (usuários `DEMO` em domínio reservado, sem login). Dados reais nunca entram em temporada demo.
- O trigger do ledger aceita `DELETE` apenas quando organizador, ator e usuário do lançamento são `DEMO`. `UPDATE` continua proibido. Como nenhuma API atribui ou remove o papel `DEMO`, um lançamento real não alcança a exceção.
- O reset apaga e recria o sandbox inteiro em uma transação e aborta (`DEMO_RESET_UNSAFE`) se houver mistura com dados reais.
- Escritas da conta demo têm teto global de 30 por minuto. Sem isso, um script com a senha pública acumularia linhas até o reset estourar o timeout de 60s. No pior dia possível (43.200 lançamentos), o reset levou 8,5s em Postgres local.

## Alternativas rejeitadas
- Dar o papel `ORGANIZER` à conta: qualquer visitante inscreveria usuários reais e enviaria arquivos.
- Arquivar em vez de apagar: acumula conteúdo público no banco e contradiz o aviso do login.
- Desligar o trigger durante o reset: exige privilégio de dono da tabela e abre a janela para todos os lançamentos.

## Consequências
- O append-only passa a ser "imutável para todo dado real", garantido no banco e coberto por teste com Postgres.
- Rota nova de organizador continua bloqueada para o demo até receber `@AllowDemo()`.
