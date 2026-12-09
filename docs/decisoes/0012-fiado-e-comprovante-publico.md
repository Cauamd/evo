# 0012 — Fiado com recebimento parcial e comprovante com link público

Data: 08/12/2026

## Contexto
A Fase 1 já grava o fiado como uma forma de pagamento (`store_credit`) com vencimento. A Fase 2 pede controle de recebimento (VEN-04) e comprovante em PDF ou link (VEN-07). O dono do produto decidiu em 07/12/2026: PDF e link público sem login, com código difícil de adivinhar, mostrando empresa, itens, total e pagamento, e só o primeiro nome do cliente.

## Decisão
- **Recebimentos:** tabela `receivable_payments` (valor, forma: dinheiro, Pix ou cartão, data). O fiado fica pago (`sale_payments.paid_at`) quando a soma dos recebimentos fecha o valor. Quanto falta = valor do fiado − soma dos recebimentos.
- **`receive_payment` (RPC):** recusa valor zero, valor maior que o que falta, fiado já quitado, venda cancelada, forma inválida e quem não é da empresa. Devolve o que ainda falta. Quem pode vender pode receber.
- **`receivables` (RPC):** fiados em aberto de vendas confirmadas, do vencimento mais antigo para o mais novo, com cliente e telefone para a cobrança.
- **Venda cancelada:** sai de "A receber". Os recebimentos já feitos ficam gravados, mas não viram estorno automático de dinheiro; devolver o valor ao cliente é um acerto fora do sistema.
- **Comprovante:** `sales.receipt_token` (dois UUIDs aleatórios sem hífen, 64 caracteres hexadecimais). `public_receipt(token)` é a única porta aberta ao `anon`: devolve empresa (nome, telefone, logo), número, data, itens, totais, pagamentos e o **primeiro nome** do cliente. Não devolve ids, custos, telefone nem sobrenome. Código errado devolve nada (a página mostra 404).
- **Web:** página pública `/r/[codigo]` fora do login, com `noindex`. O PDF sai da impressão do navegador ("Baixar PDF" → Salvar como PDF), sem biblioteca nova, como já é feito nos relatórios. Em Vendas, o detalhe tem Comprovante, Copiar link e WhatsApp (`wa.me`).
- **App:** "A receber" (lista, receber e cobrar pelo WhatsApp) e "Compartilhar comprovante" no detalhe da venda, pelo compartilhamento do sistema. O link usa `EXPO_PUBLIC_WEB_URL`. O PDF no app é o mesmo da página: quem recebe o link abre e baixa o PDF por lá, sem módulo de impressão nativo.

## Consequências
- Quem tem o link vê o comprovante, mesmo sem ser cliente. Por isso o código é longo e a página mostra só o necessário. Não há como revogar o link nesta fase.
- O caixa do dia (Resumo, Fase 2 T4) precisa somar `receivable_payments` ao dinheiro recebido; o fiado só entra no caixa quando recebido.

## Alternativas descartadas
Gerar PDF no servidor ou no app (biblioteca nova e mais peso). Revogar/renovar o código do comprovante (não pedido nesta fase). Estornar recebimentos ao cancelar a venda (regra de dinheiro que o dono ainda não definiu).
