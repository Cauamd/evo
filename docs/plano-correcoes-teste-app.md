# Plano: correções do teste do app (relatório de 13/12/2026)

## Contexto
O arquivo pedido (`docs/plano-correcoes-teste-app.md`) não existe; o dono escolheu executar a lista "Correções propostas" de `docs/relatorio-teste-app.md` (itens 1–12). Decisões: P6 = A (sair só deste aparelho); F1–F4 aprovados seguindo o design da web. P1–P5 seguem pendentes e não entram (perguntar se algum item depender deles).

Primeiro passo: gravar este plano em `docs/plano-correcoes-teste-app.md` (branch `docs/plano-correcoes-teste-app`, PR).

## Forma de trabalho (CLAUDE.md)
Um branch por item a partir de `main` (`fix/<item>`), commits Conventional Commits, `pnpm typecheck`, `pnpm test`, `eslint src` no app; PR com CI verde e merge antes do próximo. Migration nova quando mexer no banco + `supabase gen types`. Em dúvida, parar e perguntar.

## Itens (na ordem)
1. **B1 quantidade inteira** — Zod em `packages/core` (unidade contável ⇒ inteiro); validação em `apps/mobile/src/app/estoque/[id].tsx`, contagem, compra e telas web equivalentes; migration com checagem nas RPCs de estoque/compra (erro em pt-BR); `formatQuantity` (`packages/core/src/catalog.ts`) mostra decimais quando existirem. Vitest + pgTAP.
2. **B9 + B10** — `signOut({ scope: 'local' })` em `packages/data/src/auth.tsx:101`, `apps/web/lib/store/auth.ts:74,140`; no app, falha de refresh (`TOKEN_REFRESHED` ausente/erro, `SIGNED_OUT`) leva ao login; queries com erro de auth não ficam no esqueleto.
3. **B8** — `apps/mobile/src/app/estoque/contagem.tsx:42`: diálogo de confirmação listando diferenças antes de `aplicar` (web: conferir se já confirma).
4. **B2** — formulário de cliente rola até o primeiro erro e foca o campo (padrão reutilizável no `Form`/RHF `setFocus` + ScrollView ref).
5. **B6** — `apps/mobile/src/ui/evo/Stepper.tsx:48`: largura mínima do campo.
6. **B3, B4, D13** — rótulo da sangria sem "(opcional)"; dicas das chaves em `compras/nova.tsx:289-290` dependentes do valor; Caixa: confirmação com esperado/diferença, "Faltaram/Sobraram R$ x", rótulos por ação, mensagem não duplicada.
7. **B5, D6, D19, D22** — `MODULE_NAMES` com `cash`/`payroll` e quantidade formatada em `packages/core/src/audit.ts`; remover ponto duplo; CSV `evo-vendas.csv` etc.; plural "1 pronta"; assinatura sem repetição; "Orçamento #1".
8. **B7** — datas dd/mm/aaaa com máscara (aniversário, vencimento), conversão em `packages/core`.
9. **D11** — `Botao.tsx`: `busy` só quando verdadeiro; rótulos de acessibilidade faltantes (seta do Começar, "Tirar um" neutro).
10. **D17, D12** — `minHeight` em vez de altura fixa nos campos, abas sem quebra, chip do funil com quebra/scroll.
11. **F1–F4** (uma tarefa cada): F1 "Virar venda" no orçamento aprovado (reusa RPC da web); F2 "Mostrar inativos" em Produtos/Clientes/Fornecedores com reativar; F3 esconder "Equipe e folha" no app até ter tela; F4 busca no seletor de cliente da venda (reusar componente do orçamento).
12. **D1–D4, D8, D14, D18, D21** — saudação unificada em `packages/core`; primeiros passos sem depender do Painel; nome "Painel"; texto do passo 3; aviso some após cancelar; rodapé com teclado; vazio "nenhum ativo"; "Vendido" vs "Entrou" no Início.

## Verificação
Por item: typecheck, testes (Vitest/pgTAP), lint; testar na web (360 px) e no app (Expo, celular) o cenário de reprodução do relatório. Ao fim, relatório com o que foi entregue, passo a passo de teste e pendências (P1–P5, itens não testados).
