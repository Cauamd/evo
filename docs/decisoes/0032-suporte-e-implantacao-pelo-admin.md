# 0032 — Suporte e implantação pelo `/admin`

Data: 13/12/2026

## Decisão
- O cliente abre chamados (assunto, descrição, anexo) e pede o treinamento de implantação dentro do sistema.
- O prazo de resposta é em horas úteis (seg a sex, 9h às 18h, `America/Sao_Paulo`): 2h no Deluxe, 8h no Completo e 24h no Pro.
- Chamados e pedidos chegam no `/admin`, ordenados pelo prazo. O admin responde e resolve por lá; o acesso fica em `admin_access_logs`.
- O cliente vê a resposta no sistema e recebe aviso no sino; o e-mail sai pelo Resend quando a chave estiver configurada.

## Consequências
- O suporte por WhatsApp continua como contato, mas o prazo vale para o chamado no sistema.

## Implementação (F4 T12, 15/12/2026)
- Prazo calculado no banco (`add_business_hours`, America/Sao_Paulo, seg a sex, 9h às 18h, sem feriados) a partir do plano no momento da abertura: Deluxe 2h, Completo 8h, Pro 24h; Essencial abre chamado sem prazo garantido. O core tem a mesma conta para a tela (`addBusinessHours`, `businessMinutesLeft`).
- O dono vê todos os chamados da empresa; o funcionário, só os que abriu. A resposta do cliente reabre o chamado. Limite de 10 chamados por dia por empresa. Anexo opcional (imagem, PDF ou texto até 5 MB) no bucket privado `support-files`.
- `/admin/suporte`: fila pela ordem do prazo, responder, responder e resolver, resolver; pedidos de treinamento (confirmar horário com recado, marcar como feito, cancelar). Cada abertura e mudança fica em `admin_access_logs`.
- Aviso no sino (`support_reply`, `training`). E-mail pelo Resend continua pendente da chave.
- Implantação: os 7 passos se marcam sozinhos por `implantation_status` (dados, produtos ou clientes, equipe, marca, Asaas, site publicado, treinamento confirmado). Um pedido de treinamento em aberto por vez, dia útil a partir de amanhã, das 9h às 17h.
- App: Suporte completo (abrir com anexo, conversa, resolver); Implantação mostra "Abra no computador".
