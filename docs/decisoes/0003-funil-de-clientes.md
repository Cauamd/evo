# 0003 — Funil de clientes como módulo extra

Data: 06/12/2026

## Contexto
O evo-frontend tem uma tela de funil (kanban) que não consta nos PDFs, e planos com módulos de nomes próprios.

## Decisão
Manter o funil como módulo opcional ligado a Clientes (campo de estágio). Planos passam a ser só combinações de módulos em `company_modules`. Chaves de módulo seguem o PDF (`customers`, `products`, `stock`, `sales`, `customer_history`, `purchases`, `reports`, `dashboard`, `quotes`) mais `funnel`.

## Alternativas descartadas
Remover a tela; adiar a decisão.
