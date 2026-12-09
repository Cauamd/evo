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

## Depois do primeiro relatório (PR #34)

- **Contas a pagar** (plano Completo, só o dono): tabela, RPCs, pgTAP e tela `/pagar`.
- **Pedido de compra**: já existia. Compra sem recebimento aparece como "A caminho" e `receive_purchase` dá a entrada, então não precisou de migration.
- **App Expo**: telas de planos, caixa, contas a pagar e orçamentos (lista e envio por WhatsApp), aviso de limite do plano (53400) com atalho para os planos, contagem de inventário com leitura de código de barras pela câmera, bloqueio opcional por digital ou rosto.
- **Perfil do negócio**: o dashboard convida o dono a responder `/bem-vindo` até ele preencher.
- Os recibos de folha já têm botão de WhatsApp na tela `/equipe`.

## Pulado ou pendente

- **T14 Mercado Pago** e **T15 Resend/SMTP**: dependem de credenciais do dono (conta única do Evo, chave do Resend, variáveis na Vercel). Ver ADR 0019. A confirmação de e-mail segue desligada até haver SMTP.
- **App sem teste em aparelho**: as telas novas, a câmera e a biometria passaram só em typecheck e lint. Falta rodar em celular real (rotas tipadas do Expo são regeneradas ao abrir o app).
- **Visual do app (T2/T3)**: não houve redesenho da base visual do app, só as telas novas no estilo existente.
- **Criar orçamento no app**: a lista e o envio existem; a criação continua só no navegador.
- **E2E** das telas novas (`/equipe`, `/orcamentos`, `/caixa`, `/bem-vindo`, `/pagar`) ainda não foram escritos.
- **`ProfileWidgets` no dashboard** e uso amplo de `useVocab` nas telas: só o convite ao perfil foi feito.

## Como seguir

Os PRs #24 a #33 já foram mesclados na `main`. O PR #34 traz contas a pagar e as telas do app; a migration 0010 já está em produção.
