# 0031 — Backup e histórico de alterações

Data: 13/12/2026

## Contexto
O plano Deluxe promete "Backup diário e histórico de alterações". O Supabase no plano grátis não faz backup diário do banco.

## Decisão
- **Histórico:** gatilhos gravam antes e depois de produtos, preços, estoque, clientes e vendas em `change_history`, com retenção escolhida pelo dono (padrão 90 dias). Produto e cliente podem voltar um campo.
- **Arquivo:** o dono baixa os dados da empresa cifrados no navegador com uma senha dele (AES-GCM, chave por PBKDF2). O Evo não guarda essa senha.
- **Cópia diária:** `pg_cron` chama uma Edge Function que grava a exportação da empresa no Storage privado e mantém as 7 últimas. Só o dono baixa.
- **Restaurar um backup inteiro** não é feito pelo cliente: é pedido ao suporte e feito pelo `/admin`, com confirmação.

## Consequências
- Sem serviço pago novo. A cópia diária protege contra erro do usuário, não contra perda do projeto Supabase inteiro (isso exigiria o plano pago).

## Implementação (F4 T11, 15/12/2026)
- `change_history` sem política de leitura direta: só `history_entries` (dono, plano Deluxe). Gatilhos em `products`, `customers`, `sales` (situação e total) e nos movimentos manuais de `stock_movements` (venda, compra e estorno ficam na própria venda ou compra). Mexer só em `updated_at` não gera linha.
- Preço e custo sozinhos viram "Preço"; estoque mínimo sozinho vira "Estoque"; o resto é "Produto".
- `revert_change(id, campo?)` volta um campo ou a alteração inteira de produto e cliente, e a volta gera uma nova linha no histórico e no registro de alterações (`history.revert`).
- Retenção em `companies.settings.history_retention_days` (30, 90, 180 ou 365; padrão 90), limpa por `purge_change_history` no `pg_cron` (07:15 UTC).
- O arquivo usa `backup_company_data` (todas as tabelas com `company_id`, sem hashes, tokens públicos e segredos do gateway). Baixar fica no registro (`backup.download`). Cifra no navegador: AES-GCM 256, PBKDF2-SHA-256 com 210 mil iterações, senha de no mínimo 8 caracteres escolhida na hora. "Conferir um arquivo" abre com a senha e mostra o resumo, sem restaurar.
- Cópia diária: `request_daily_backup` (pg_cron, 06:30 UTC) chama a Edge Function `daily-backup` com o cabeçalho `x-cron-key`. Só roda com `project_url` e `backup_cron_key` no Vault e `BACKUP_CRON_KEY` igual nas secrets das funções (o dono do produto cadastra). Arquivos em `backups/<empresa>/<aaaa-mm-dd>.json.gz`, 7 últimos; o dono baixa por link assinado de 5 minutos.
- App: só a consulta do histórico, como no plano.
