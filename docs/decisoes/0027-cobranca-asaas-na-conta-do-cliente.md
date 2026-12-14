# 0027 — Cobrança na conta do próprio cliente (Asaas)

Data: 13/12/2026. Substitui a ADR 0019.

## Contexto
A ADR 0019 previa Mercado Pago com o dinheiro na conta única do Evo e repasse manual. Nada disso foi construído (T14 da Fase 3 ficou pendente). O protótipo `evo-sistema` (commit 30ecbef) faz a cobrança na conta do gateway do próprio cliente, e o Evo não toca no dinheiro.

## Decisão
- Cada empresa liga a **própria conta Asaas** (teste ou produção) colando a chave da API em Configurações > Cobrança.
- A chave é validada e guardada cifrada por uma Edge Function; só o `service_role` a lê. Web e app veem só os 4 últimos caracteres.
- Cobrança por Pix, boleto ou cartão é criada pela Edge Function com a chave da empresa. Cartão é digitado na página do Asaas; o Evo nunca vê número de cartão.
- A baixa só acontece pelo webhook do Asaas (token próprio por empresa, idempotência pelo id do evento). O app e a web nunca marcam cobrança como paga.
- O link de pagamento do orçamento usa a mesma conta.

## Consequências
- O Evo não recebe nem repassa dinheiro: sem risco de custódia e sem conciliação de repasse.
- A empresa precisa ter conta no Asaas; sem ela, Cobranças mostra como conectar.
- Mercado Pago por empresa fica para depois (fora da Fase 4).
