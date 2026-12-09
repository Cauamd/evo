# 0020 — Equipe e folha

Data: 09/12/2026

## Decisão
- Módulo `payroll`: funcionários, pagamentos (agendado, pago, cancelado) e vales. "Marcar como pago" é manual; sem Pix automático.
- Comissão por vendedor exige `sales` (`sales.seller_id`).
- CPF e chave Pix só para o dono (RLS e view mascarada).
