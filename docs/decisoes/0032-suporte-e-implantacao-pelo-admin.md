# 0032 — Suporte e implantação pelo `/admin`

Data: 13/12/2026

## Decisão
- O cliente abre chamados (assunto, descrição, anexo) e pede o treinamento de implantação dentro do sistema.
- O prazo de resposta é em horas úteis (seg a sex, 9h às 18h, `America/Sao_Paulo`): 2h no Deluxe, 8h no Completo e 24h no Pro.
- Chamados e pedidos chegam no `/admin`, ordenados pelo prazo. O admin responde e resolve por lá; o acesso fica em `admin_access_logs`.
- O cliente vê a resposta no sistema e recebe aviso no sino; o e-mail sai pelo Resend quando a chave estiver configurada.

## Consequências
- O suporte por WhatsApp continua como contato, mas o prazo vale para o chamado no sistema.
