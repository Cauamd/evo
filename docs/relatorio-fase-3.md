# Relatório da Fase 3 — Vender mais

Data: 2026-12-09. Todas as migrations 0100 a 0800 estão aplicadas no projeto EVO de produção, com pgTAP verde no CI de cada PR.

## Entregue

| Tarefa | O que foi feito | PR |
| --- | --- | --- |
| T0 | Plano, ADRs 0018 a 0021 e referências | #24 |
| T1 | Planos Essencial/Pro/Completo/Deluxe, limites no banco (SQLSTATE 53400), LimitModal, tela de planos (web) | #25 |
| T6 a T9 | Orçamentos (validade 7 dias, página pública `/o/[codigo]`, conversão em venda), link wa.me, botão de WhatsApp no comprovante `/r/[codigo]` | #26 |
| T5 | Avisos dispensáveis no sino | #27 |
| T10 | Caixa: abertura, sangria, suprimento, fechamento, diferença no nível Avançado (banco e web) | #28 |
| T12 | Equipe e folha: cadastro (CPF e Pix só do dono), vales e descontos, pagamento mensal, recibo público `/recibo/[codigo]`, quem vendeu | #29 |
| T11 | Código de barras único por empresa, contagem de inventário em lote (Avançado), página `/estoque/contagem` | #30 |
| T13 | Lembretes de aniversário e de cliente parado, melhores clientes no relatório de vendas | #31 |
| T4 | Perfil do negócio (`/bem-vindo`), vocabulário (`useVocab`) | #32 |

## Pulado ou pendente

- **T14 Mercado Pago** e **T15 Resend/SMTP**: dependem de credenciais do dono (conta única do Evo, chave do Resend, variáveis na Vercel). Ver ADR 0019.
- **T10 restante**: contas a pagar e pedido de compra (status `ordered`), tela do caixa no app.
- **T11 no app**: leitura de código de barras pela câmera exige aparelho real.
- **T2/T3 e T1 no app (Expo)**: base visual, tela de planos, LimitModal, biometria. Nada foi feito no app nesta fase.
- **T4**: `ProfileWidgets` no dashboard e redirecionamento automático para `/bem-vindo` após o cadastro.
- **T9**: botão de WhatsApp no recibo de folha (a tela `/equipe` já envia pelo WhatsApp).
- Confirmação de e-mail segue desligada (autoconfirm temporário) até haver SMTP.

## Como seguir

Os PRs #24 a #32 estão empilhados, cada um com base no anterior. Mesclar na ordem, do #24 ao #32. As migrations já estão em produção, então o merge não aplica nada novo.
