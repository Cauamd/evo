# 0033 — Unidades (filiais) e "unidade em uso"

Data: 14/12/2026 · Fase 4, T4

## Contexto
O Deluxe traz unidades (até 2). Vendas, estoque, caixa e compras passam a ser de uma unidade, e o dono quer ver
o consolidado e cada unidade separada. O app já chama `create_sale`, `open_cash_session`, `cash_move`,
`close_cash_session`, `adjust_stock` e `create_purchase`, inclusive vendas que ficaram na fila sem internet.

## Decisão
- Tabela `units`; toda empresa tem uma "Unidade principal" (criada por gatilho), que não é trocada nem desligada.
  Limite por plano em `plan_limits.units` (Deluxe 2, demais 1), erro 53400 com `hint = 'units'`.
- `unit_id` não nulo em `sales`, `stock_movements`, `cash_sessions` e `purchases`; opcional em `employees`
  (sem unidade = trabalha em todas). Os dados de antes foram para a principal.
- **Unidade em uso** por pessoa (`company_members.unit_id`, trocada por `set_my_unit`). O gatilho `fill_unit`
  decide a unidade de cada gravação: valor enviado → documento de origem (movimento de venda ou compra) →
  unidade em uso → principal. Assim nenhuma função existente mudou de assinatura e o app antigo continua
  funcionando. `create_sale` aceita `unit_id` no pedido, para a venda offline guardar a unidade de quando foi feita.
- Saldo por unidade em `unit_stock_levels` (mantido pelo mesmo gatilho do saldo total); `stock_levels` segue
  sendo o total e continua sendo o que a venda confere.
- Caixa: um aberto por unidade. A venda entra no caixa da unidade dela; o fiado recebido, no caixa de quem recebeu.
- `transfer_stock` move entre unidades (dois movimentos `transfer` com o mesmo `ref_id`, auditoria `stock.transfer`).
- `units_overview` dá vendas, total e lucro bruto do mês por unidade (lucro só para quem vê custo).

## Consequências
- O seletor "Todas | Unidade X" grava a unidade em uso; em "Todas", o que a pessoa registra vai para a principal.
- A venda confere o saldo total da empresa, não o da unidade (a unidade pode ficar negativa e a tela mostra).
  Bloquear por unidade fica para quando houver pedido real.
- O dashboard segue consolidado; a visão por unidade fica em `/unidades`.
