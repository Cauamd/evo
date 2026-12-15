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

## Implementação (F4 T7, 14/12/2026)
- Edge Functions: `asaas-connect` (liga e desliga; valida a chave em `/finance/balance` e registra o webhook com token próprio), `charge-create`, `charge-cancel` e `asaas-webhook` (sem JWT; deploy com `--no-verify-jwt`, já marcado em `supabase/config.jsonc`). Código comum em `supabase/functions/_shared/asaas.ts`.
- Chave no Vault (`vault.create_secret`), lida só por `gateway_secret` (service_role). O token do webhook fica só como hash SHA-256 em `gateway_accounts`; a URL do webhook leva o id da empresa (`?c=`).
- Banco: `gateway_accounts`, `gateway_customers`, `gateway_events` (idempotência pelo id do evento) e `charges`. Toda conferência roda duas vezes: com o JWT da pessoa (`charge_prepare`, `charge_cancel_check`) antes de chamar o Asaas e de novo no `charge_record` (service_role).
- Quem cobra: quem recebe fiado (Vendas, Caixa ou Clientes com edição), no Deluxe. O cliente precisa de CPF ou CNPJ (exigência do Asaas); valor mínimo R$ 5,00.
- Baixa (`PAYMENT_RECEIVED`/`PAYMENT_CONFIRMED`): cobrança paga, `receivable_payments` com `charge_id` (aceita `boleto`) e aviso no sino. O pagamento pelo Asaas não entra na gaveta do caixa. `PAYMENT_DELETED` cancela; `PAYMENT_REFUNDED` marca "estornada" e não desfaz a baixa sozinho (o dono confere).
- Cobrança avulsa (sem fiado) entra no fluxo de caixa; no DRE, não (não é venda).
- Pendente: teste ponta a ponta com a chave sandbox do dono (não feito: a chave é do dono). Desligar a conta tenta apagar o webhook no Asaas; se falhar, o token some do banco e os avisos passam a ser recusados.
