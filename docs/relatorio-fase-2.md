# Relatório da Fase 2: Gestão

Data: 08/12/2026. Status: **T1 a T8 prontas, em PRs empilhados sobre a `fase-1-2`.** As migrations ainda não foram aplicadas no Supabase remoto e a produção (`main`) não mudou. Isso acontece agora, no fim da Fase 2, com aviso antes, como combinado.

## O que foi entregue
| Tarefa | PR | Resultado |
|---|---|---|
| T1 Fornecedores, compras e "o que repor" | #15 | compra com recebimento atômico, custo médio ponderado, cancelamento com estorno, sugestão `2 × mínimo − saldo` (ADR 0011) |
| T2 Fiado e comprovante | #16 | recebimento parcial e total, A receber, comprovante em PDF e link público com código difícil, só o primeiro nome do cliente (ADR 0012) |
| T3 Variações, ficha técnica, custo e margem | #17 | variações, ficha técnica baixando insumos na venda, custo calculado, margem para quem vê custo (ADR 0013) |
| T4 Resumo e Dashboard | #18 | números de vendas, compras e dashboard calculados em SQL e provados por teste (ADR 0014) |
| T5 Clientes | #19 | tags, anotações de atendimento, aviso de duplicado, mais comprados (ADR 0015) |
| T6 Auditoria e notificações | #20 | registro de alterações por triggers (só o dono), avisos de estoque baixo e fiado vencendo (ADR 0016) |
| T7 Assinatura, teste grátis e exportação | #21 | teste de 14 dias, 7 dias de tolerância, modo só leitura, assinatura no `/admin`, exportação em planilha (ADR 0017) |
| T8 Fechamento | este PR | este relatório |

Os PRs estão empilhados: cada um tem como base o anterior. Mescle em ordem de #15 a #22; depois eu troco as bases para `fase-1-2`.

## Telas novas
Criadas seguindo o design do evo-frontend, como você pediu.

**Web**
- Fornecedores e Compras (registrar, receber, pagar), aba "O que repor" no Estoque.
- A receber, comprovante (PDF por impressão) e página pública `/r/[codigo]`.
- Variações e Ficha técnica (janelas no cadastro de produto).
- Resumo de vendas e Resumo de compras (com exportar PDF e planilha) e Dashboard com dados reais.
- Anotações, tags e "mais comprados" na ficha do cliente; filtro por tag na lista.
- Registro de alterações (`/auditoria`, só o dono) e sino de avisos (agora vem do banco).
- Assinatura (`/assinatura`): situação, vencimento, valor combinado e exportação de clientes, produtos, vendas e compras.
- `/admin/empresas/[id]`: editor de assinatura.

**App**
- Compras e "O que repor", A receber (receber e compartilhar o link do comprovante), escolha de variação na venda, Resumo, Avisos e faixa de assinatura na home.

## Pronta quando
| Critério | Como foi verificado |
|---|---|
| Números do Dashboard e do Resumo batem com a soma de vendas e compras do período | pgTAP `resumo_dashboard_test.sql` (36 testes, dados conhecidos) e Playwright `resumo.spec.ts` |
| Compra recebida aumenta o estoque e muda o custo | pgTAP `compras_test.sql` e Playwright `compras.spec.ts` |
| Fiado recebido some de "A receber"; link do comprovante abre sem login | pgTAP `fiado_comprovante_test.sql` e Playwright `fiado.spec.ts` |
| Venda com ficha técnica baixa os insumos | pgTAP `variacoes_ficha_test.sql` e Playwright `variacoes.spec.ts` |
| Empresa com teste vencido não consegue vender | pgTAP `assinatura_test.sql` (`can_write` vencido e na tolerância) e Playwright `assinatura.spec.ts` |

## Testes
- **pgTAP:** 14 arquivos. Novos na Fase 2: compras (22), fiado e comprovante (25), variações e ficha (29), resumo e dashboard (36), clientes (21), auditoria e avisos (22), assinatura (27).
- **Vitest (`@evo/core`):** 93 testes (eram 56).
- **Playwright (web):** 14 specs. Na suíte completa local, 23 de 25 testes passam. As 2 falhas são de convite por e-mail (`empresa.spec.ts`): o edge runtime local não sobe a função `invite-staff` ("failed to determine entrypoint"). Não tem relação com a Fase 2 e fica para investigar.
- `pnpm typecheck` e `pnpm lint` sem erros (só avisos, ADR 0004).

## Como testar
1. `supabase db reset` e `supabase test db`.
2. Web: `pnpm --filter @evo/web dev`. App: `pnpm --filter @evo/mobile start`.
3. Testes: `pnpm lint && pnpm typecheck && pnpm test` e `pnpm --filter @evo/web test:e2e`.
4. Para ver o modo só leitura, no SQL local: `update subscriptions set trial_ends_at = '2000-01-01';`.

## O que ficou de fora ou mudou
- **Empresas que já existem** ganham 14 dias de teste a partir da data da migration de assinatura. Se quiser outro prazo, ajuste antes de aplicar no remoto.
- **Sem cobrança automática.** Valor e vencimento são combinados à mão e lançados no `/admin`.
- **Sem biblioteca nova de PDF.** O comprovante e os relatórios usam a impressão do navegador (PDF). No app, o comprovante é compartilhado como link.
- **O link do comprovante não pode ser revogado** nesta fase.
- Os relatórios perderam os filtros por cliente e por produto do protótipo; ficam por período e agrupamento.
- **Avisos são gerados ao abrir o app**, sem tarefa agendada. "Lido" vale por empresa, não por pessoa.
- No modo só leitura, os botões de cadastro continuam visíveis na web; o erro vem como "Você não tem permissão" e a faixa explica o motivo. No app, "Nova venda" some da home.
- Código antigo de alertas simulados (`useAlerts` em `lib/insights.ts`) ficou sem uso.

## Pendente
- **Agora, no fim da Fase 2:**
  1. você mescla os PRs #15 a #22 em ordem;
  2. eu aplico as migrations no Supabase remoto (com aviso antes);
  3. você me diz qual e-mail vira admin do Evo em produção;
  4. mesclo a `fase-1-2` na `main` (com sua confirmação).
- **Antes de abrir para clientes:** SMTP próprio no Supabase (a confirmação de e-mail está desligada), e `EXPO_PUBLIC_WEB_URL` definido no app em produção, senão o link do comprovante sai errado.
- Investigar o `invite-staff` no edge runtime local.

## Riscos
- As migrations da Fase 2 mudam `can_write`, que vale para todas as escritas. Aplicar no remoto sem ajustar o prazo faz toda empresa existente entrar em teste de 14 dias.
- O app segue testado no Expo web, não em aparelho.
