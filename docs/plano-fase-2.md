# Plano da Fase 2: Gestão

Data: 07/12/2026. Segue direto da Fase 1, na mesma branch de integração `fase-1-2`.

## Decisões do dono do produto (07/12/2026)
- **"O que repor":** a sugestão é `2 × estoque mínimo − saldo`.
- **Compra com "atualizar custo":** o custo vira o **custo médio ponderado** entre o saldo que já existia e o que entrou.
- **Comprovante:** PDF e **link público** sem login, com um código difícil de adivinhar. O link mostra empresa, itens, total e pagamento, e só o primeiro nome do cliente.
- **Assinatura:**
  - teste grátis de 14 dias; depois, só leitura até o admin renovar;
  - assinatura paga vencida tem **7 dias de carência**; depois, só leitura.

## Princípios
- Dinheiro e estoque continuam em RPC no banco:
  - `create_purchase`;
  - `receive_purchase`;
  - `receive_payment`;
  - redefinição de `create_sale` para a ficha técnica.
- Os números do Resumo e do Dashboard saem de funções SQL. O teste prova que batem com a soma das vendas e compras de um período com dados conhecidos.
- `can_write(company)` passa a olhar a assinatura. Todas as escritas já passam por ela desde a Fase 1.
- Web e app juntos; `/admin` só na web.

## Modelo novo

```mermaid
erDiagram
  companies ||--o{ suppliers : tem
  suppliers ||--o{ purchases : vende
  purchases ||--o{ purchase_items : itens
  products ||--o{ purchase_items : comprado
  products ||--o{ products : "variações (parent_id)"
  products ||--o{ recipe_items : "ficha técnica"
  sale_payments ||--o{ receivable_payments : recebimentos
  customers ||--o{ customer_notes : anotações
  companies ||--o{ audit_logs : auditoria
  companies ||--o{ notifications : avisos
  companies ||--|| subscriptions : assinatura

  suppliers {
    uuid id PK
    uuid company_id FK
    text name
    text phone
    text link
    jsonb links "onde compra cada item (canal, url)"
    text notes
    bool active
  }
  purchases {
    uuid id PK
    uuid company_id FK
    int number "sequencial por empresa"
    uuid supplier_id FK
    date purchased_at
    bigint total_cents
    text payment_method
    int installments
    date due_date
    timestamptz paid_at
    timestamptz received_at "entrada no estoque"
    bool update_cost
    text status "open | canceled"
  }
  purchase_items {
    uuid id PK
    uuid purchase_id FK
    uuid product_id FK "opcional"
    text description
    numeric quantity
    bigint unit_cost_cents
  }
  recipe_items {
    uuid product_id FK "produto vendido"
    uuid supply_id FK "insumo"
    numeric quantity "por unidade vendida"
  }
  receivable_payments {
    uuid id PK
    uuid sale_payment_id FK "o fiado"
    bigint amount_cents
    text method "cash | pix | card"
    timestamptz paid_at
  }
  customer_notes {
    uuid id PK
    uuid customer_id FK
    text body
  }
  audit_logs {
    bigint id PK
    uuid company_id FK
    uuid user_id
    text action "sale.cancel | stock.adjust | product.price | settings.permissions | ..."
    jsonb detail
  }
  notifications {
    uuid id PK
    uuid company_id FK
    text kind "stock_low | receivable_due | subscription"
    text title
    uuid ref_id
    timestamptz read_at
  }
  subscriptions {
    uuid company_id PK
    text status "trial | active | canceled"
    date trial_ends_at
    date paid_until
    bigint price_cents "valor combinado"
    text notes
  }
```

Colunas novas:
- `products.parent_id` e `products.variant` (jsonb `{tamanho, cor}`).
- `sales.receipt_token`, para o link público do comprovante.

Todas as tabelas novas têm `company_id` com índice e RLS ligada.

## Tarefas
| # | Tarefa | Banco | Web | App |
|---|---|---|---|---|
| 1 | Fornecedores, compras e "o que repor" | `suppliers`, `purchases`, `purchase_items`, `create_purchase`, `receive_purchase` (entrada e custo médio), `cancel_purchase`, `restock_list` | Fornecedores, Compras (registrar, receber, pagar), aba "O que repor" no Estoque | Compras (registrar e receber), "O que repor" |
| 2 | Fiado e comprovante | `receivable_payments`, `receive_payment`, `receivables`, `receipt_token`, `public_receipt` (anon) | A receber, receber parcial, comprovante PDF e link, página pública `/r/[codigo]` | A receber, receber, compartilhar link e PDF |
| 3 | Variações, ficha técnica, custo e margem | `parent_id`, `variant`, `recipe_items`, `create_sale` baixa insumos, custo calculado da ficha | Variações e ficha técnica no cadastro; custo e margem por produto | Escolher variação na venda; margem para quem vê custo |
| 4 | Resumo e Dashboard | `sales_summary`, `purchases_summary`, `dashboard_metrics` | Resumo de vendas e de compras com exportar PDF e planilha; Dashboard com cards por módulo | Resumo do dia e do mês na home |
| 5 | Clientes: tags, anotações e duplicidade | `customer_notes`, `find_duplicate_customers`, `customer_top_products` | Tags, anotações, aviso de duplicado, mais comprados | Tags, anotações, aviso de duplicado |
| 6 | Auditoria e notificações | `audit_logs` por triggers, `notifications` (estoque baixo, fiado vencendo) | Registro de auditoria (dono), sino de avisos | Avisos |
| 7 | Assinatura, teste grátis e exportação | `subscriptions`, `can_write` com teste e carência, `admin_set_subscription`, `export_company_data` | Faixa de teste e de vencimento, tela Plano, exportação (planilha); assinatura no `/admin` | Faixa de teste e de vencimento; modo só leitura |
| 8 | Fechamento | — | Relatório da Fase 2 | — |

## Testes
- **pgTAP:**
  - isolamento em todas as tabelas novas;
  - compra com entrada e custo médio;
  - cancelar compra estorna;
  - recebimento parcial e total do fiado;
  - venda com ficha técnica baixa os insumos;
  - `can_write` com teste vencido e na carência;
  - comprovante público sem login mostra só o permitido;
  - **resumo e dashboard batem com dados conhecidos**.
- **Vitest:** custo médio, sugestão de reposição, custo da ficha, margem, períodos do resumo.
- **Playwright:**
  - compra recebida aumenta o estoque e muda o custo;
  - fiado recebido some de "A receber";
  - link do comprovante abre sem login;
  - dashboard mostra o total vendido;
  - empresa com teste vencido não consegue vender.

## Pronta quando
Os números do Dashboard e do Resumo batem com a soma das vendas e compras do período, provado por teste com dados conhecidos.

## No fim da Fase 2
1. Te aviso.
2. Aplico as migrations no Supabase remoto.
3. Promovo o e-mail de admin que você indicar.
4. Mesclo a `fase-1-2` na `main`.
