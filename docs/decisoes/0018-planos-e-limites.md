# 0018 — Planos e limites (substitui em parte a 0017)

Data: 09/12/2026

## Decisão
- Quatro planos: Essencial (grátis, com limites), Pro, Completo e Deluxe; ciclo mensal ou anual. Recursos têm plano mínimo (`plan_features`) e limites do Essencial ficam em `plan_limits`.
- Conta nova tem 14 dias de Deluxe; depois cai no Essencial com limites. **Não há mais modo só leitura** por fim de teste.
- Limites são aplicados no banco (triggers e RPC), nunca só no cliente. Erro com código conhecido vira o modal de limite.
- Ativação continua manual pelo admin; o cliente pode pedir um plano (`requested_plan`) e fica aguardando confirmação.

## Consequências
`can_write` deixa de bloquear por fim de teste. A tela de assinatura vira `/planos`.
