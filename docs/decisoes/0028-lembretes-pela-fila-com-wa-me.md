# 0028 — Lembretes de cobrança pela fila com `wa.me`

Data: 13/12/2026

## Contexto
O protótipo envia os lembretes sozinho na hora marcada, o que exige a API oficial do WhatsApp (paga por mensagem, conta Meta Business verificada). O projeto usa `wa.me` desde a Fase 3.

## Decisão
- O Evo monta a fila de lembretes a partir das regras da empresa (X dias antes, no dia, Y dias depois, horário) e dos modelos com `{cliente}`, `{valor}`, `{vencimento}` e `{link}`.
- Na hora marcada, um `pg_cron` cria o aviso no sino. O dono toca no lembrete, o WhatsApp abre com a mensagem pronta (`wa.me`) e o lembrete fica marcado como enviado.
- Cobrança paga ou cancelada e cliente com lembretes pausados tiram os lembretes pendentes da fila.

## Consequências
- Sem custo e sem cadastro na Meta; o envio depende de o dono tocar.
- Envio automático pela API oficial fica fora da Fase 4.

## Implementação (F4 T8, 14/12/2026)
- Banco: `reminder_queue` (cobrança em aberto ou fiado sem cobrança; um lembrete por tipo e vencimento), `customers.reminders_paused`, regras em `settings.reminders` (`set_reminder_settings`, só o dono). `refresh_reminders` cria o que falta e cancela o que não vale mais; roda no `reminders_today` e no `pg_cron` `evo-reminders` (a cada 15 minutos), que também cria um aviso por dia no sino (`reminder_due`).
- Lembretes de mais de 7 dias atrás não entram na fila. "Pular" marca `skipped` e não volta; "Mandar" abre o `wa.me` e marca `sent`.
- Fiado sem cobrança não tem link: a frase do modelo que usa `{link}` sai da mensagem (`fillTemplate`).
- Web: aba Lembretes em Cobranças (fila de hoje e regras, só o dono edita); pausar no detalhe do cliente. App: Lembretes de hoje (mandar, pular, desfazer) e pausar no cliente; as regras são ajustadas na web (ADR 0029).
