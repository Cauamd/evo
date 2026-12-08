# 0017 — Assinatura, teste grátis e exportação

Data: 08/12/2026

## Decisão
- **Uma linha de assinatura por empresa** (`subscriptions`): situação (`trial`, `active`, `canceled`), fim do teste, pago até, valor combinado e anotações. Não há cobrança automática nem gateway: o valor e o vencimento são combinados à mão e a equipe do Evo lança em `/admin` (`admin_set_subscription`, registrada no registro de acesso do admin).
- **Teste grátis de 14 dias** a partir da criação da empresa (gatilho). Empresas que já existiam ganharam 14 dias a partir da data desta migration.
- **Regras (dadas pelo dono do produto):** teste vencido = só leitura até o admin renovar. Assinatura paga vencida tem 7 dias de tolerância e depois fica só leitura. Cancelada = só leitura.
- **`can_write` olha a assinatura.** Como todas as políticas de escrita e as funções de negócio já passam por `can_write`, uma mudança só vale para o sistema inteiro: vender, cadastrar, receber, comprar e ajustar estoque deixam de funcionar; ler, filtrar e exportar continuam.
- **Situação calculada na hora** (`subscription_state`), sem tarefa agendada: trial, trial_expired, active, grace, overdue, canceled.
- **Faixa de aviso** em todas as telas (web e app) e tela Assinatura com situação, vencimento e valor combinado (só o dono vê o valor).
- **Exportação** (`export_company_data`): o dono baixa clientes, produtos e estoque, vendas e compras em CSV, mesmo com a conta só para consulta. É também a resposta ao direito de levar os dados.

## Consequências
- Mensagem de bloqueio: onde a escrita é por tabela (ex.: cadastrar produto) a pessoa vê "Você não tem permissão para fazer isso" e a faixa explica o motivo; os botões de criação não somem sozinhos na web. No app, "Nova venda" some da home.
- Prorrogar o teste ou renovar é manual. Quando houver volume, vale ligar um meio de pagamento (fora do escopo da Fase 2).
