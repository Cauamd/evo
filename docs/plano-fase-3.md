# Plano da Fase 3: Vender mais (RASCUNHO, aguardando aprovação)

Data: 08/12/2026. Parte da Fase 2 fechada (PRs #15 a #22). Nada daqui é codado antes da sua aprovação.

## Decisões em aberto (preciso de você)
- **Gateway de pagamento** (Pix e cartão no link do orçamento): Mercado Pago, Asaas ou Stripe. Sugestão: **Mercado Pago**, por Pix e cartão no mesmo checkout e por ser o mais comum entre pequenos comércios no Brasil. Asaas é a alternativa se o dono quiser cobrança com conta própria por empresa.
- **Quem recebe o dinheiro:** conta única do Evo (repasse manual) ou conta de cada empresa (exige credenciais por empresa). Muda o desenho do webhook.
- **WhatsApp:** link `wa.me` (sem custo, o dono toca em enviar). API oficial fica para depois.
- **Validade padrão do orçamento** (sugestão: 7 dias).

## Princípios
- Orçamento vira venda pela mesma RPC de venda (estoque, fiado e ficha técnica iguais). Orçamento vencido não pode ser aprovado.
- Link público com código difícil de adivinhar, como o do comprovante. Mostra só o primeiro nome do cliente.
- Pagamento confirmado **só por webhook** em Edge Function, com assinatura validada e idempotência por id do evento. O app nunca marca como pago por conta própria.
- `can_write` continua valendo; modo só leitura bloqueia criar orçamento.
- Web e app juntos.

## Tarefas (uma por vez, com teste e commit)
1. **T1 Orçamentos:** tabelas `quotes` e `quote_items`, numeração por empresa, status (rascunho, enviado, aprovado, pago, vencido, recusado), telas de lista e edição, cópia de itens a partir de produtos.
2. **T2 Link público e aprovação:** página sem login por código, aprovar ou recusar, registro de data e IP em auditoria.
3. **T3 Conversão em venda:** RPC `convert_quote_to_sale` (baixa estoque, bloqueia vencido, idempotente).
4. **T4 Pagamento pelo link:** criação da cobrança no gateway, Edge Function de webhook, venda criada ao confirmar.
5. **T5 WhatsApp:** botão `wa.me` para orçamento e comprovante, mensagem com o link.
6. **T6 Caixa e contas a pagar:** abertura e fechamento de caixa, contas a pagar básicas, pedido de compra.
7. **T7 Inventário e código de barras:** contagem com ajuste de estoque auditado; leitura por câmera no app.
8. **T8 Relacionamento e lucro:** lembretes de aniversário e cliente parado, melhores clientes, lucro bruto.
9. **T9 Fechamento:** relatório da fase e ADRs.

## Pronta quando
Um cliente final recebe o link, aprova, paga, e a venda aparece no sistema com o estoque baixado, sem ação do dono. Provado por teste de ponta a ponta com webhook simulado.

## Riscos
- Webhook duplicado ou fora de ordem: tratado com idempotência e teste.
- Credenciais do gateway: ficam só em segredos da Edge Function, nunca no app.
- Sem Docker/Supabase CLI nesta máquina, as Edge Functions não rodam localmente; teste do webhook depende de ambiente remoto ou da instalação das ferramentas.
