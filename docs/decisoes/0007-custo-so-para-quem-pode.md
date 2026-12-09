# 0007 — Custo só para quem pode ver, no banco

Data: 07/12/2026

## Contexto
O PDF diz que o funcionário não vê custo nem margem. Esconder só na tela deixa o custo exposto a quem chamar a API direto.

## Decisão
`products.cost_cents` e `sale_items.unit_cost_cents` ficam sem GRANT de leitura para `authenticated`. Quem pode ver custo (dono, ou funcionário com `settings.permissions.see_costs`) lê pelas funções `product_costs(company)` e `sale_costs(company, sales[])`. As telas consultam colunas explícitas (nunca `select *`). Permissões do funcionário (`cancel_sales`, `adjust_stock`, `edit_products`, `see_costs`) ficam em `companies.settings.permissions`, desligadas por padrão, e só mudam por `set_company_settings` (o dono não edita `settings` direto).

## Alternativas descartadas
Tabela separada de custos (foge do modelo do PDF); esconder só na interface (vaza pela API).
