# 0010 — Painel interno do Evo (/admin)

Data: 07/12/2026

## Contexto
A Fase 1 pede um painel interno para a equipe do Evo ver contas, ativar módulos e dar suporte, com todo acesso registrado em log. O PDF permite que o painel use `service_role` no servidor, mas o app web é estático no cliente (sem rotas de servidor) e a chave de serviço no Vercel ampliaria o estrago de qualquer vazamento.

## Decisão
- **Quem é admin**: usuário com `app_metadata.role = 'evo_admin'`. Só o `service_role` grava `app_metadata`, então ninguém se promove pela API. A promoção é manual (ver `docs/admin.md`).
- **Segundo fator obrigatório**: `is_evo_admin()` exige também `aal = 'aal2'` no JWT. O `/admin` pede o cadastro de um app autenticador (TOTP do Supabase Auth) no primeiro acesso e o código a cada login. TOTP ligado em `supabase/config.jsonc`; no projeto remoto já vem ligado.
- **Sem `service_role` no painel**: tudo passa por funções `SECURITY DEFINER` (`admin_list_companies`, `admin_company_detail`, `admin_set_module`, `admin_access_log`) que chamam `require_evo_admin()` antes de qualquer leitura.
- **Registro**: `admin_access_logs` (RLS ligada, sem políticas, sem GRANT) recebe cada busca, ficha aberta e mudança de módulo, com quem, quando e qual conta. Ler o registro não gera registro.
- **O que o admin vê**: dados da empresa, membros (e-mail, papel, último acesso), módulos e números de uso (contagens e faturamento de 30 dias). Não vê custo, clientes nem itens de venda: suporte não precisa disso e a LGPD agradece.
- **Módulos**: dono e admin usam a mesma regra (`apply_company_module`), com as mesmas dependências.
- **Só web**, como pede o PDF.

## Alternativas descartadas
Rota de servidor com `service_role` (chave sensível no Vercel e checagem só no código da rota); papel de admin numa tabela pública (exigiria proteger mais uma tabela contra escrita, e `app_metadata` já é imutável pelo cliente); 2FA opcional (painel vê todas as contas).
