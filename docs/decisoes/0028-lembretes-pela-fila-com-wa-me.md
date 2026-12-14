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
