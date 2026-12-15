# 0019 — Pagamento pelo link com Mercado Pago

Data: 09/12/2026. **Substituída pela ADR 0027** (13/12/2026): cobrança na conta Asaas do próprio cliente.

## Decisão
- Gateway: Mercado Pago (Pix e cartão). Dinheiro entra na **conta única do Evo**, com repasse manual (decisão da entrevista de 09/12; a ideia de OAuth por empresa fica para depois).
- Pagamento só é confirmado por webhook em Edge Function, com `x-signature` validada e idempotência por id do evento. O app nunca marca como pago.
- Credenciais só em segredos da Edge Function.
