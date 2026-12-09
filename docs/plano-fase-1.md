# Plano da Fase 1: MVP

Data: 07/12/2026. O dono do produto pediu para fazer as Fases 1 e 2 sem pausa entre elas, perguntando só em caso de dúvida. Decisões tomadas por ele em 07/12/2026:
- telas que faltam (web e app) são criadas seguindo o design do evo-frontend e listadas no relatório;
- cada tarefa vira um PR, mesclado na `main` com CI verde;
- as migrations só vão para o Supabase remoto no fim da Fase 2, com aviso antes.

## Princípios
- Regras que mexem em estoque e dinheiro ficam no banco (RPC): `create_sale`, `cancel_sale`, `adjust_stock`.
- O funcionário não vê custo nem margem: a coluna `cost_cents` não é liberada para leitura direta; quem pode ver custo lê por funções (`product_costs`, `sale_costs`).
- Permissões do funcionário configuráveis pelo dono em `companies.settings.permissions` (`cancel_sales`, `adjust_stock`, `edit_products`, `see_costs`), todas desligadas por padrão. Venda sem saldo em `companies.settings.stock_policy` (`warn` padrão, ou `block`).
- `can_write(company)` em todas as escritas, pronto para a Fase 2 travar empresa com teste vencido.

## Modelo (Fase 1 e o que a Fase 2 já encaixa)

```mermaid
erDiagram
  companies ||--o{ company_members : tem
  companies ||--o{ company_modules : liga
  companies ||--o{ categories : tem
  companies ||--o{ products : tem
  companies ||--o{ customers : tem
  companies ||--o{ sales : tem
  companies ||--o{ company_counters : numera
  categories ||--o{ products : agrupa
  products ||--o{ stock_movements : movimenta
  products ||--|| stock_levels : saldo
  products ||--o{ products : "variações (parent_id, F2)"
  products ||--o{ recipe_items : "ficha técnica (F2)"
  customers ||--o{ sales : compra
  sales ||--o{ sale_items : itens
  sales ||--o{ sale_payments : pagamentos
  sale_payments ||--o{ receivable_payments : "recebimentos do fiado (F2)"
  products ||--o{ sale_items : vendido

  products {
    uuid id PK
    uuid company_id FK
    text kind "product | supply | service"
    text name
    text sku
    uuid category_id FK
    text unit "un, kg, g, l, ml, m, cx, pct"
    bigint price_cents
    bigint cost_cents "só dono ou quem pode ver custo"
    numeric min_stock
    text photo_url
    bool track_stock
    bool active
  }
  stock_movements {
    uuid id PK
    uuid company_id FK
    uuid product_id FK
    numeric quantity "com sinal"
    text kind "initial | entry | sale | purchase | adjustment | reversal | count"
    text reason "loss | breakage | count | other"
    text ref_type "sale | purchase | adjustment | import"
    uuid ref_id
  }
  stock_levels {
    uuid product_id PK
    uuid company_id FK
    numeric quantity "soma dos movimentos, por trigger"
  }
  customers {
    uuid id PK
    uuid company_id FK
    text name
    text phone
    text email
    text document
    jsonb address
    date birthday
    text notes
    text_array tags
    text stage "funil: talking | in_progress | done"
    bool active
  }
  sales {
    uuid id PK "pode vir do cliente (idempotência)"
    uuid company_id FK
    int number "sequencial por empresa"
    uuid customer_id FK "opcional"
    text status "confirmed | canceled"
    bigint subtotal_cents
    bigint discount_cents
    bigint surcharge_cents
    bigint total_cents
    text cancel_reason
    timestamptz canceled_at
  }
  sale_items {
    uuid id PK
    uuid sale_id FK
    uuid product_id FK
    text description
    numeric quantity
    bigint unit_price_cents
    bigint discount_cents
    bigint surcharge_cents
    bigint total_cents
    bigint unit_cost_cents "custo do momento da venda"
  }
  sale_payments {
    uuid id PK
    uuid sale_id FK
    text method "cash | pix | card | store_credit"
    bigint amount_cents
    bigint received_cents "dinheiro entregue (troco)"
    date due_date "fiado"
    timestamptz paid_at
  }
```

Todas as tabelas têm `company_id` (com índice), `created_at`, `updated_at` e `created_by`, e RLS ligado.

## Tarefas
| # | Tarefa | Banco | Web | App |
|---|---|---|---|---|
| 1 | Produtos, insumos, serviços e categorias | `categories`, `products`, foto no Storage | Produtos (lista, cadastro, edição, inativar) | Produtos (lista, busca, cadastro) |
| 2 | Estoque | `stock_movements`, `stock_levels` (trigger), `adjust_stock` | Estoque: saldo, entrada, ajuste, mínimo, "está acabando", histórico por item | Estoque com entrada e ajuste |
| 3 | Clientes | `customers` | Clientes (lista, cadastro, WhatsApp) | Clientes (lista, cadastro, WhatsApp) |
| 4 | Vendas | `sales`, `sale_items`, `sale_payments`, `company_counters`, `create_sale`, `cancel_sale` | Venda rápida com pagamentos, troco, desconto e acréscimo; lista com filtros; cancelar | Venda em 3 toques, fila offline com id do cliente; lista e cancelar |
| 5 | Histórico por cliente | `customer_stats` | Ficha com compras e indicadores | Ficha do cliente |
| 6 | Onboarding e importação | `import_rows`, `finish_onboarding` | Onboarding (segmento, módulos, primeiros produtos) e importação CSV/XLSX | Onboarding |
| 7 | Painel `/admin` | `is_evo_admin`, `admin_*`, `admin_access_logs` | `/admin` com TOTP | — |
| 8 | Seed e e2e | `seed.sql` com camiseta, boné, caneca e ecobag | Playwright do fluxo principal | — |

## Testes
- pgTAP: isolamento A × B em todas as tabelas novas, perfil (funcionário não lê custo, não cancela, não ajusta), módulo desligado, `create_sale` (atômica, idempotente, baixa estoque, pagamentos fecham o total, numeração sem buraco, bloqueio sem saldo), `cancel_sale` (estorno), `adjust_stock` (motivo obrigatório).
- Vitest: totais, desconto, acréscimo, troco, margem, importação de planilha.
- Playwright: login, cadastrar produto, vender, ver o estoque baixar, ver a venda na ficha do cliente, cancelar e ver o estoque voltar.

## Pronta quando
Um dono novo cria a conta, importa ou cadastra produtos, faz uma venda pelo celular em até 3 toques, vê o estoque baixar e a compra aparecer na ficha do cliente; cancelar a venda devolve o estoque; todos os testes passam.
