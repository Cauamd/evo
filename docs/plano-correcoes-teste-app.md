# Plano de correções do teste do app (relatório de 13/12/2026)

Status: **proposto em 13/12/2026, aguardando aprovação do dono.** Cada tarefa concluída marca o seu item aqui. Tarefas bloqueadas por decisão do dono são puladas e listadas no relatório final (`docs/relatorio-correcoes-teste-app.md`).

## Contexto
O teste do app num Android real (`docs/relatorio-teste-app.md`) não achou nada que impeça o uso, mas achou:
- 10 bugs que atrapalham (B1–B10);
- 22 detalhes (D1–D22);
- 4 faltas em relação à web (F1–F4);
- 6 dúvidas de produto (P1–P6).

Este plano cobre **todos** os itens. Cada um tem uma tarefa, e cada tarefa vira um branch e um PR (CLAUDE.md). A ordem vai do que mexe em estoque e sessão até texto e acabamento. As dúvidas de produto só viram tarefa depois da resposta do dono.

## Decisões
| Tema | Situação | Decisão ou recomendação |
|---|---|---|
| P6 Sair da conta | **decidido** | A: sair só deste aparelho (`scope: 'local'`) |
| F1–F4 Paridade com a web | **aprovado** | Seguir o design da web e do `referencia/evo-app`; uma tarefa por item |
| F3 Equipe e folha no app | **aprovado** | Esconder a entrada no app até existir tela; o módulo continua ligado na web |
| P1 Lucro em % | **decidido** | B: margem sobre o preço (lucro ÷ preço) |
| P2 Contas a pagar e compras | **decidido** | A: somar as compras em aberto |
| P3 Vencimento do fiado | **decidido** | B: perguntar, com 30 dias preenchido |
| P4 Região do Supabase | **decidido** | A: migrar para São Paulo (plano próprio antes de ter clientes) |
| P5 Nome do plano no teste | **decidido** | "Teste grátis (tudo liberado)" |
| P7 Tipo de negócio (D15) | **decidido** | Uma lista só em `packages/core`, usada no Começar, em criar empresa e no Perfil do negócio |
| P8 Nome de "Equipe e convites" (D9) | **decidido** | "Usuários e convites" |
| D3 Nome do módulo | **decidido na execução** | Fica "Dashboard", como no menu da web e na tela Módulos; o Início do app deixa de dizer "Painel" |

## Andamento (13/12/2026)
| Tarefa | PR | Observação |
|---|---|---|
| T1 Quantidade inteira | #60 | migration `20261213000000` (triggers em movimentos, compras, vendas e orçamentos) |
| T2 Sair só deste aparelho | #61 | |
| T3 Contagem com confirmação | #62 | empilhado no #60 |
| T4 Formulário mostra o erro | #63 | |
| T5 Stepper | #64 | |
| T6 Caixa e compra | #65 | sangria e suprimento pedem "Motivo" |
| T7 Textos e formatos | #66 | migration `20261213000100` (auditoria com nome e unidade) |
| T8 Datas dd/mm/aaaa | #67 | |
| T9 Acessibilidade | #68 | |
| T10 Fonte grande | #69 | |
| T11 Teclado e descartar | #70 | empilhado no #63 |
| T12 Início e estados | #71 | |
| T13 Orçamento vira venda | #72 | |
| T14 Mostrar inativos | #73 | |
| T15 Equipe e folha | #74 | D9 vem com a T15b ("Usuários e convites") |
| T16 Busca de cliente na venda | #75 | |
| T17 Lucro como margem (P1) | #76 | ADR 0026 |
| T18 Contas a pagar com compras (P2) | #77 | migration `20261213000200` (`dashboard_metrics` soma as contas lançadas) |
| T19 Vencimento do fiado (P3) | #78 | empilhado no #67; a web já perguntava |
| T20 Migração para São Paulo (P4) | #79 | só o plano; espera o "pode" e a escolha A/B dos dados |
| T21 Nome do teste grátis (P5) | #80 | |
| T22 Tipo de negócio com uma lista (P7) | #81 | sem migration |
| T15b Usuários e convites (D9, P8) | #82 | empilhado no #74 |
| T23 Dados QA | — | espera a confirmação do dono |
| T24 Reteste e relatório | #83 | `relatorio-correcoes-teste-app.md` e V19 em `teste-app.md`; reteste no aparelho pendente |

## Regras para todas as tarefas
- Branch a partir da `main` atualizada, um por tarefa; commits em Conventional Commits; PR com CI verde e merge antes da próxima.
- Web e app juntos: quando o defeito também existe na web, a correção vale para as duas.
- Regra pura em `packages/core` com Vitest; regra de banco em migration nova com pgTAP e `supabase gen types` depois.
- Antes do PR: `pnpm typecheck`, `pnpm test` e o lint do app com `eslint src` (o `pnpm lint` falha nesta máquina por causa do ambiente; o CI é a referência).
- Migration em produção só depois do merge e **com aviso antes**, conferida com `get_advisors`.
- As correções do app só chegam ao celular com build novo do EAS (`preview`). Um build no fim da Etapa 2 e outro no fim do plano.
- Em dúvida de produto, parar e perguntar.

## Onde cada item é resolvido
| Item | Resumo | Tarefa |
|---|---|---|
| B1 | Quantidade fracionada em produto por unidade | T1 |
| B2 | Erro do formulário fora da tela | T4 |
| B3 | Sangria: "Motivo (opcional)" é obrigatório | T6 |
| B4 | Dicas das chaves da compra não acompanham o valor | T6 |
| B5 | Auditoria com "payroll", "cash" e "1.5" | T7 |
| B6 | Quantidade invisível no Stepper do orçamento | T5 |
| B7 | Datas em AAAA-MM-DD | T8 |
| B8 | Contagem aplica sem confirmação (app **e web**) | T3 |
| B9 | "Sair" derruba todos os aparelhos | T2 |
| B10 | Sessão perdida deixa a tela carregando | T2 |
| D1 | Saudação diferente na web e no app | T12 |
| D2 | "Primeira venda" depende do Painel | T12 |
| D3 | "Dashboard" e "Painel" | T7 |
| D4 | Texto do passo 3 do Começar | T12 |
| D5 | Seta sem rótulo e "Pular" na borda | T9 |
| D6 | Ponto duplo depois de "un." | T7 |
| D7 | Telefone sem máscara no comprovante | T7 |
| D8 | Aviso de venda registrada fica após cancelar | T12 |
| D9 | "Equipe e folha" e "Equipe e convites" | T15 (depende de P8) |
| D10 | Teclado sem "Próximo"; voltar descarta sem perguntar | T11 |
| D11 | "Ocupado" no leitor de tela; "Tirar um" | T9 |
| D12 | Chip do funil cortado com fonte grande | T10 |
| D13 | Caixa: confirmação, resultado, campos e mensagem duplicada | T6 |
| D14 | Rodapé da nova venda com teclado aberto | T10 |
| D15 | Duas perguntas de tipo de negócio | T22 (depende de P7) |
| D16 | Campo de dinheiro preenchido soma dígitos | T6 |
| D17 | Fonte máxima: abas, campos cortados, altura fixa | T10 |
| D18 | Vazio errado com tudo inativo | T14 |
| D19 | `evo-sales.csv` e "1 prontas" | T7 |
| D20 | Seletor de arquivo mostra tudo | T12 |
| D21 | "Arrecadado" mostra o vendido | T12 |
| D22 | "Teste grátis" repetido; "Orçamento 1" e "#1" | T7 |
| F1 | Orçamento aprovado sem "Virar venda" | T13 |
| F2 | Sem "Mostrar inativos" e sem reativar | T14 |
| F3 | "Equipe e folha" é só "em breve" | T15 |
| F4 | Seletor de cliente da venda sem busca | T16 |
| P1–P5 | Dúvidas de produto | T17–T21 |
| P6 | Sair de um ou de todos | T2 (decidido) |
| — | Dados "QA" em produção | T23 |
| — | Itens não testados e reteste | T24 |

## Etapa 1: estoque e sessão (os mais sérios)

### T1 `fix/quantidade-inteira` (B1)
Causa confirmada: "un." tem `decimals: 0` em `UNITS` (`packages/core/src/catalog.ts`), então `formatQuantity` arredonda 8,5 para "9 un."; só o estoque inicial valida inteiro (`productSchema`); o ajuste, a contagem, a compra e o banco aceitam fração.
- [ ] `packages/core/src/catalog.ts`:
  - `quantityFitsUnit(q, unit)` e a mensagem "Este produto é vendido por unidade inteira. Use um número sem vírgula.";
  - `adjustStockSchema` recebe a unidade (ou uma variante `adjustStockSchemaFor(unit)`) e recusa fração em unidade inteira;
  - `formatQuantity` mostra as casas que existirem quando o número não for inteiro (8,5 vira "8,5 un."), para o saldo errado aparecer em vez de ficar escondido.
- [ ] Chamadas sem unidade passam a mandar a unidade: `estoque/contagem.tsx:81` ("No sistema"), `vendas/nova.tsx:135`, `vendas/[id].tsx:72`, `compras/[id].tsx` e, na web, `clientes/[id]/page.tsx:42,104` e `compras/page.tsx:333`.
- [ ] App: teclado `number-pad` em unidade inteira (como já faz `produtos/form.tsx`) e validação em `estoque/[id].tsx`, `estoque/contagem.tsx` e `compras/nova.tsx`.
- [ ] Web: mesma validação em `estoque/page.tsx`, `estoque/contagem/page.tsx`, formulário de compra e `SaleForm` (o `step="1"` sozinho não impede digitar 1,5).
- [ ] Migration `…_quantidade_inteira.sql`: função `assert_quantity_fits_unit(product_id, quantity)` (erro `22023` em português), chamada nas RPCs que recebem quantidade digitada: `adjust_stock`, `stock_count`, `create_purchase`, `create_sale` e `save_quote`. Estornos (cancelar venda ou compra) **não** chamam, para conseguir desfazer um saldo fracionado antigo.
- [ ] Consulta de conferência (só leitura, no relatório): produtos em unidade inteira com saldo fracionado. Em produção deve aparecer só a "Camiseta QA" (8,5); a correção desse saldo entra na T23.
- [ ] Vitest (`formatQuantity` e schema) e pgTAP (1,5 em "un" falha; 1,5 em "kg" passa; cancelar venda antiga com fração continua funcionando).

### T2 `fix/sair-so-deste-aparelho` (B9, B10, P6 = A)
- [ ] `signOut({ scope: 'local' })` em `packages/data/src/auth.tsx:101` e em `apps/web/lib/store/auth.ts:74` e `:140`.
- [ ] Sessão perdida (B10) em `packages/data/src/auth.tsx` (`onAuthStateChange`, linha 59):
  - evento `SIGNED_OUT` ou falha de renovação zera a sessão e limpa o cache do TanStack Query;
  - no `QueryClient` do app e da web, erro de autenticação (refresh token inexistente, JWT vencido, 401) chama o sair local em vez de tentar de novo;
  - a tela de login mostra "Sua sessão terminou. Entre de novo.".
- [ ] Descobrir por que Configurações ficou no esqueleto (provável query esperando empresa ou sessão que nunca chega, com `enabled` falso) e fazer a tela mostrar erro ou ir ao login. Conferir também Início, Vendas e Clientes.
- [ ] Teste: entrar no app e na web, sair na web e confirmar que o app continua; revogar a sessão (sair de todos pelo painel do Supabase) e confirmar que o app vai ao login em poucos segundos.

### T3 `fix/contagem-com-confirmacao` (B8)
A web (`apps/web/app/(app)/estoque/contagem/page.tsx`) também aplica sem confirmar.
- [ ] `packages/core`: `stockCountDiffs(produtos, contado)` devolve cada item com saldo, contado e diferença; Vitest.
- [ ] App (`estoque/contagem.tsx:42`) e web: "Aplicar contagem" abre a confirmação com a lista "Camiseta QA: 11 un. → 10 un. (−1 un.)", o total de itens que mudam e o aviso de que o ajuste não pode ser desfeito, só corrigido com outro. Itens sem diferença não aparecem.
- [ ] A mensagem depois de aplicar continua como hoje ("2 itens ajustados").

## Etapa 2: bugs que atrapalham

### T4 `fix/app-formulario-mostra-erro` (B2)
- [ ] Padrão reutilizável em `apps/mobile/src/ui/evo`: o formulário guarda a posição de cada `Campo` e, ao falhar a validação, rola até o primeiro erro e põe o foco nele; o erro fica embaixo do campo, não só no topo.
- [ ] Aplicar em Novo cliente (o caso do relatório) e nos outros formulários longos: produto, fornecedor, compra, conta a pagar, empresa.

### T5 `fix/app-stepper-largura` (B6)
- [ ] `apps/mobile/src/ui/evo/Stepper.tsx:48`: o campo ganha largura mínima (ex.: 56 px) e o Stepper uma largura própria, para não encolher dentro de `justify-between`.
- [ ] Conferir o Stepper no orçamento, na nova venda e na galeria de desenvolvimento.

### T6 `fix/caixa-e-compra` (B3, B4, D13, D16)
- [ ] **B3** `apps/mobile/src/app/caixa.tsx:72`: o rótulo segue a regra que já existe no banco: na sangria, "Motivo" (obrigatório); no suprimento também "Motivo" (o banco exige 3 letras ou mais nos dois); na contagem, "Observação (opcional)". Conferir a web.
- [ ] **B4** `compras/nova.tsx:289-290`: as dicas dependem do valor da chave. Ligado: "O estoque sobe agora."; desligado: "A compra fica 'A caminho' e o estoque sobe quando você marcar que chegou." O mesmo vale para "Já paguei".
- [ ] **D13** Caixa (app; conferir a web):
  - a confirmação do fechamento mostra contado, esperado e diferença;
  - o resultado diz "Faltaram R$ 5,00" ou "Sobraram R$ 5,00" ("Bateu certinho" quando zero), com a regra em `packages/core/src/cash.ts`;
  - cada ação tem o seu rótulo: "Valor da sangria", "Valor do suprimento", "Quanto tem na gaveta";
  - a mensagem "Caixa fechado" aparece uma vez só.
- [ ] **D16** Campo de dinheiro: ao tocar num campo já preenchido, o texto fica todo selecionado (`selectTextOnFocus`), e digitar troca o valor em vez de somar dígitos. O botão de confirmar da compra mostra o total ("Registrar compra de R$ 1.000.090,00"). Nenhum limite novo de valor (seria regra nova).

### T7 `fix/textos-e-formatos` (B5, D3, D6, D7, D19, D22)
- [ ] **B5** `packages/core/src/audit.ts`:
  - `MODULE_NAMES` ganha `cash: 'Caixa'` e `payroll: 'Equipe e folha'`, e `dashboard` fica "Dashboard" (D3, decidido na execução: é o nome da web);
  - `stock.adjust` mostra a quantidade em pt-BR e com unidade ("Tirou 1,5 kg do estoque"). Se o detalhe da auditoria não tiver a unidade, migration recriando `audit_stock_adjust` para gravá-la; registros antigos caem no número pt-BR sem unidade;
  - Vitest de cada texto.
- [ ] **D3** O nome do módulo fica "Dashboard" (web e tela Módulos); o Início do app troca "módulo Painel" por "módulo Dashboard".
- [ ] **D6** Frases que terminam numa unidade abreviada ("un.", "cx.", "pct.") não ganham outro ponto: helper `fimDeFrase()` em `packages/core`, usado em `estoque/[id].tsx:58` e `:135` e onde mais aparecer.
- [ ] **D7** Comprovante público (`/r` na web): telefone com `mascararTelefone`.
- [ ] **D19** Arquivo `evo-vendas.csv` (e os outros nomes em português); "1 pronta", "2 prontas" em `importar.tsx:128`, com helper de plural em `packages/core`.
- [ ] **D22** Configurações › Assinatura: "Teste grátis" uma vez só. Orçamento: título "Orçamento #1", igual à lista.

### T8 `fix/datas-dd-mm-aaaa` (B7)
- [ ] `packages/core`: máscara `mascararData` e conversão dd/mm/aaaa ↔ ISO (reaproveitar o que a compra já usa no vencimento), com Zod e Vitest (data inválida, 29/02).
- [ ] App: Aniversário (cliente) e Vencimento (Contas a pagar) com máscara, teclado numérico e exemplo "21/05/1990".
- [ ] Web: conferir os mesmos campos; se forem texto livre, a mesma máscara.

## Etapa 3: acessibilidade, fonte grande e formulários

### T9 `fix/app-acessibilidade` (D5, D11)
- [ ] `apps/mobile/src/ui/evo/Botao.tsx:55`: `busy` só entra no `accessibilityState` quando está carregando.
- [ ] Rótulos neutros: "Diminuir a quantidade de Camiseta QA" e "Aumentar a quantidade de…" no Stepper e nas linhas de venda.
- [ ] Começar: seta de voltar com `accessibilityLabel="Voltar"`; "Pular" com margem da borda e alvo de 44 px.
- [ ] Passar o TalkBack em Começar, Caixa, Compra, Contagem e Importar.

### T10 `fix/app-fonte-grande` (D12, D14, D17)
- [ ] `Campo` e `Busca`: `minHeight` no lugar de altura fixa e espaço interno que não corta o texto.
- [ ] Barra de abas: rótulos numa linha só, com `maxFontSizeMultiplier` limitado na barra ("Clientes" não quebra).
- [ ] Chips (funil e filtros): a fileira rola na horizontal ou quebra linha, sem cortar o último.
- [ ] **D14** Nova venda: com o teclado aberto, o rodapé mostra só o total e o botão; o resumo volta quando o teclado fecha.
- [ ] Conferir com fonte em 115% e no máximo, em celular pequeno (360 px).

### T11 `fix/app-formularios-teclado-e-voltar` (D10)
- [ ] Campos encadeados: `returnKeyType="next"` e foco no próximo; no último, "concluir" envia.
- [ ] Voltar (seta ou botão do Android) num formulário com algo digitado, ou com venda em andamento, pergunta "Descartar o que você digitou?" (Descartar / Continuar editando). Sem nada digitado, volta direto. Isso cabe na regra "confirmação só no que não volta": o digitado se perde.

### T12 `fix/app-inicio-e-estados` (D1, D2, D4, D8, D20, D21)
- [ ] **D1** `saudacao(data)` em `packages/core`, no fuso America/Sao_Paulo (5h–11h59 "Bom dia", 12h–17h59 "Boa tarde", resto "Boa noite"), usada no app (`(tabs)/index.tsx:20`) e na web (`apps/web/lib/format.ts`); Vitest.
- [ ] **D2** "Fazer a primeira venda" passa a olhar se existe alguma venda, sem depender do Painel (`m?.yearTotalCents`).
- [ ] **D4** Passo 3 do Começar: "Importe uma planilha aqui mesmo (Mais › Importar) ou pelo computador."
- [ ] **D8** O aviso "Venda #1 registrada" some ao cancelar a venda e ao sair da tela.
- [ ] **D20** Importação: o seletor pede só os tipos que o importador lê (CSV e, se suportado, planilha).
- [ ] **D21** Início: "Vendido em dezembro" (mês minúsculo), igual ao Resumo. Mostrar também "Entrou" se couber no cartão sem redesenhar.

## Etapa 4: paridade com a web (F1–F4, aprovados)

### T13 `feat/app-orcamento-virar-venda` (F1)
- [ ] Tocar num orçamento aprovado abre o detalhe (não o WhatsApp). O detalhe tem "Virar venda" (RPC `convert_quote_to_sale`, a mesma da web, com os preços do orçamento) e "Enviar pelo WhatsApp".
- [ ] Respeita perfil, módulo Vendas ligado e modo só leitura. Depois de virar venda, abre a venda criada.

### T14 `feat/app-mostrar-inativos` (F2, D18)
- [ ] Produtos, Clientes e Fornecedores: filtro "Mostrar inativos" como na web; o item inativo aparece com selo "Inativo" e a ação "Reativar".
- [ ] Reativar acima do limite do plano abre o aviso de upgrade (erro 53400, `limitKindOf`).
- [ ] **D18** Lista sem ativos e com inativos: "Nenhum produto ativo. Mostrar inativos". O texto "Cadastre o primeiro" só quando não houver nenhum.

### T15 `fix/app-equipe-folha` (F3, D9)
- [ ] O menu Mais do app não mostra "Equipe e folha" enquanto não houver tela; o módulo segue ligado e funcionando na web. A rota atual "em breve" volta para o Início.
- [ ] **D9** (depois de P8) renomear "Equipe e convites" na web e no app.

### T16 `feat/app-venda-busca-cliente` (F4)
- [ ] O seletor de cliente da nova venda ganha busca por nome, telefone e documento, reaproveitando o componente do orçamento e do funil.

## Etapa 5: dúvidas de produto (só depois da resposta)
- [ ] **T17 P1** `feat/lucro-margem`: hoje `profitOf` (`packages/core/src/sales.ts:203`) divide o lucro pelo custo. Se B, divide pelo preço: lucro de R$ 26,85 com custo de R$ 19,05 (preço R$ 45,90) passa de 141% para 58%. Vale na web e no app, com Vitest. Se C, mostrar os dois ("58% de margem · 141% sobre o custo").
- [ ] **T18 P2** `feat/contas-a-pagar-com-compras`: se A, Contas a pagar lista as compras "A pagar" (com link para a compra) e soma no total; marcar como paga numa tela reflete na outra. Função SQL ou view com RLS e pgTAP.
- [ ] **T19 P3** `feat/venda-fiado-vencimento`: se B, campo de vencimento no fiado com 30 dias preenchido, na web e no app (conferir se a web já pergunta).
- [ ] **T20 P4** região do Supabase: se A, plano próprio de migração (`docs/plano-migracao-regiao.md`) antes de ter clientes; se B, corrigir o CLAUDE.md para `ca-central-1`.
- [ ] **T21 P5** nome do plano no teste grátis: trocar o texto em `packages/core/src/plans.ts`/`subscription.ts` e nas telas de Planos.
- [ ] **T22 P7** (D15) uma lista de tipos de negócio em `packages/core`, usada no Começar, em criar empresa e no Perfil do negócio.

## Etapa 6: dados de teste e reteste

### T23 Dados "QA" em produção (com confirmação do dono antes de cada passo)
- [ ] Listar o que o teste deixou (relatório, seção "Dados de teste") e o dono escolhe o destino. Nada com movimento é apagado (regra do projeto): produtos, cliente e fornecedor "QA" ficam inativos.
- [ ] Zerar o saldo fracionado da "Camiseta QA" com um ajuste de contagem.
- [ ] Módulos ligados, onboarding concluído e tipo "Comércio": o dono diz se ficam assim.

### T24 Reteste e relatório
- [ ] `docs/teste-app.md` ganha a seção "V19 Reteste das correções": o passo de reprodução de cada item do relatório, agora com o resultado esperado.
- [ ] Rodar o reteste no build `preview` novo, no mesmo aparelho e com fonte em 115%.
- [ ] Itens que ficaram sem teste, cada um com o que precisa do dono:
  - perfil funcionário: um convite para um e-mail de teste do dono;
  - cadastro de conta nova e "Excluir minha conta": uma conta descartável;
  - excluir empresa (agendar e desfazer): numa **empresa de teste** criada para isso, nunca na "Evo";
  - sem internet (venda offline e reenvio sem duplicar): o dono põe o celular em modo avião, ou cabo USB estável;
  - câmera lendo código de barras de verdade: o dono libera a permissão;
  - biometria e "Esqueci a senha": feitos pelo dono;
  - WhatsApp de orçamento e comprovante: para o número do próprio dono.
- [ ] `docs/relatorio-correcoes-teste-app.md`: o que foi feito, como testar na web e no app, pendências e riscos.

## O que depende do dono
- Aprovar este plano e responder P1–P5, P7 e P8.
- Mesclar os PRs.
- Autorizar cada migration em produção (T1, T7 se precisar, T18).
- Decidir o destino dos dados "QA" (T23).
- Ajudar no reteste do que precisa do aparelho, da senha ou de outra conta (T24).

## Verificação
- Em cada tarefa: typecheck, testes (Vitest e pgTAP no CI, job "Banco") e lint; depois, o passo de reprodução do relatório na web (360 px) e no app.
- Playwright no CI ganha dois casos: a contagem pede confirmação com a diferença (T3); quantidade 1,5 em produto por unidade é recusada (T1).
- Sessão (T2): testada com dois aparelhos (ou app e web) ao mesmo tempo.
- Fim da Etapa 2 e fim do plano: build `preview` do EAS e reteste no Android real.
