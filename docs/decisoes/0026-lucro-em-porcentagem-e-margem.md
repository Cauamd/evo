# 0026 — Lucro em % é a margem sobre o preço

Data: 13/12/2026

## Contexto
O teste do app (P1 de `docs/plano-correcoes-teste-app.md`) mostrou "141%" de lucro num produto vendido por R$ 45,90 com custo de R$ 19,05. O cálculo herdado do evo-frontend dividia o lucro pelo **custo** (markup), e o comerciante lê o número como margem.

## Decisão
- `profitOf` (`packages/core/src/sales.ts`) passa a dividir o lucro pelo **preço de venda**: o mesmo produto mostra 58%.
- Vale em todas as telas que usam `profitOf`, na web e no app: produtos, cadastro de produto, vendas, ficha do cliente.
- Sem custo informado ou sem preço, o % é 0 (não dá para saber).

## Consequências
- Os percentuais ficam menores do que antes, e nunca passam de 100% num produto com lucro.
- Prejuízo aparece como margem negativa (ex.: −20%).
