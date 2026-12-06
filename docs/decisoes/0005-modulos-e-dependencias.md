# 0005 — Chaves de módulo e dependências

Data: 06/12/2026

## Contexto
O PDF define `company_modules` com nove chaves e as dependências: Vendas e Estoque exigem Produtos; Histórico exige Clientes e Vendas; Resumo e Dashboard exigem Vendas. Não diz nada sobre Compras, Orçamentos e o Funil (ADR 0003).

## Decisão
Chaves: `customers`, `products`, `stock`, `sales`, `customer_history`, `purchases`, `reports`, `dashboard`, `quotes` e `funnel`. As dependências do PDF valem como escritas. Para as não definidas, assumi o mínimo que o modelo de dados já implica (confirmar com o dono do produto):
- `purchases` exige `products` (compra tem itens de produto);
- `quotes` exige `customers` e `products` (orçamento tem cliente e itens);
- `funnel` exige `customers` (ADR 0003).

As dependências valem nos dois sentidos, no banco (`set_company_module`, `create_company`): não liga sem a base e não desliga com módulo dependente ativo. Desativar remove só a linha de `company_modules`; os dados ficam.

## Alternativas descartadas
Deixar Compras, Orçamentos e Funil sem dependência (permitiria tela sem dados base).
