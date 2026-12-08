# 0016 — Registro de auditoria e avisos

Data: 08/12/2026

## Decisão
- **Auditoria por gatilhos.** `audit_logs` só recebe linhas dos gatilhos (security definer); ninguém grava, edita ou apaga pela API. Só o dono lê (RLS e `audit_entries`). Registra: cancelar venda e compra (com motivo), ajuste e contagem de estoque, mudança de preço ou custo, mudança de permissões dos funcionários, ligar e desligar módulos e mudança ou saída de membros. Quem fez vem de `auth.uid()`.
- **Módulos nos primeiros 5 minutos da empresa não entram** no registro: é a configuração inicial, e o registro ficaria cheio de ruído.
- **Avisos por leitura, sem agendador.** `refresh_notifications(empresa)` calcula os avisos de estoque baixo (abaixo ou no mínimo) e de fiado vencido ou vencendo em até 3 dias, e as telas a chamam ao abrir e a cada 2 minutos. O que deixou de valer some; o que continua mantém "lido". Não há cron nem serviço novo. O custo é que o aviso só nasce quando alguém abre o sistema; e-mail ou WhatsApp automáticos ficam para depois.
- **"Lido" é da empresa**, não de cada pessoa. Simples e suficiente para equipes pequenas; se virar problema, vira tabela por usuário.
- **Avisos de assinatura** usam o mesmo tipo de tabela (`subscription`) e entram na T7.

## Consequências
- O sino da web e a tela Avisos do app deixam de usar dados de exemplo.
- O registro cresce sem limite; paginar de 50 em 50. Arquivamento fica para quando houver volume.
