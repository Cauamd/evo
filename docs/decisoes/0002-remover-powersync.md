# 0002 — Remover PowerSync

Data: 06/12/2026

## Contexto
O Sobrou usa PowerSync (SQLite local sincronizado). O PDF define TanStack Query + supabase-js e regras de venda e estoque por RPC atômica no banco; offline completo é só avaliação futura (RNF-10).

## Decisão
Remover PowerSync. Venda em andamento fica numa fila local e é enviada na volta da conexão, com id gerado no cliente como chave de idempotência.

## Alternativas descartadas
Manter PowerSync (duplica regra de venda no cliente e exige regras de sync por empresa).
