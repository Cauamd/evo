# 0025 — LGPD: exclusão da empresa (30 dias) e da conta

Data: 12/12/2026

## Contexto
A LGPD dá ao titular o direito de pedir a exclusão dos dados. Faltava um caminho para o dono apagar a empresa e para qualquer pessoa apagar o próprio login. Apagar na hora é arriscado (clique errado, dado fiscal que o dono ainda precisa), então o dono da empresa decidiu em entrevista (12/12/2026) por um prazo de 30 dias para desfazer.

## Decisão
- **Empresa**: o dono digita `EXCLUIR` (`request_company_deletion`). A empresa fica 30 dias "agendada": `can_write` passa a ser falso (só lê e exporta, para todos), uma faixa avisa a data em todas as telas e o dono pode desfazer (`cancel_company_deletion`). O pedido e o cancelamento vão para o registro de alterações.
- **Rotina**: `purge_scheduled_companies()` apaga as empresas vencidas e roda todo dia às 03:00 de São Paulo por **pg_cron**. Ela não é chamável pelo cliente (só o dono do banco). Desvio do plano: não há Edge Function nem chave no Vault, porque a rotina é SQL puro e não precisa de HTTP.
- **Ordem do apagamento**: várias tabelas apontam para produtos, clientes, fornecedores e funcionários com `on delete restrict`, e o movimento de estoque é imutável. A rotina apaga primeiro os itens e movimentos (ligando `evo.purge_company` na transação para o gatilho de estoque deixar passar) e só depois a empresa, que leva o resto em cascata.
- **Conta**: `delete_my_account('EXCLUIR MINHA CONTA')` tira a pessoa das empresas e apaga o login. Quem é dono de empresa **ativa** precisa pedir a exclusão dela antes (a empresa agendada não impede). Para isso `guard_last_owner` deixa o último dono sair de empresa agendada.
- **Exportação**: já existe em Assinatura e dados (`export_company_data`); o cartão "Seus dados e privacidade" (Configurações) aponta para lá.
- **Painel /admin**: lista a data de exclusão das empresas agendadas (`admin_pending_deletions`).

## Consequências
- Se `pg_cron` não existir no ambiente, a migration avisa e a rotina precisa ser agendada à mão (`select cron.schedule(...)`).
- O app celular ganha o cartão junto da tela de Configurações (tarefa das telas do app).
- Os tipos (`database.types.ts`) foram ampliados à mão para as colunas novas; regerar com `supabase gen types` na próxima oportunidade.
