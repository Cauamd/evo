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
