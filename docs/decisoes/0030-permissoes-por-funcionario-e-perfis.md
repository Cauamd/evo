# 0030 — Permissões por funcionário e perfis de acesso

Data: 13/12/2026. Amplia as ADRs 0007 e 0024.

## Contexto
Hoje as 5 permissões de funcionário (`settings.permissions`) valem para a empresa inteira. O protótipo dá a cada funcionário um perfil (Gerente, Vendedor, Caixa, Estoquista ou Personalizado), permissões por tela (ver, criar, editar, excluir) e permissões especiais, com bloquear e remover acesso.

## Decisão
- O funcionário continua entrando por **convite por e-mail** (Supabase Auth); não há usuário e senha criados pelo dono.
- As permissões passam para o membro: `company_members.profile` e `company_members.permissions` (por tela e especiais: ver custo e lucro, dar desconto e mudar preço, cancelar venda, mexer no estoque, editar produtos, fechar caixa, ver relatórios).
- Na migração, cada funcionário recebe as permissões que a empresa tinha.
- `can()` lê a permissão do membro; `can_module()` confere a ação por tela nas políticas e RPCs. O dono pode tudo, sempre.
- Bloquear (`blocked_at`) corta o acesso sem apagar o histórico; remover desliga o membro (`active = false`).

## Consequências
- Mudar de perfil é imediato no banco. A tela de Configurações deixa de ter as permissões gerais e passa para Equipe > Acessos.

## Implementação (T2a, 14/12/2026)
- `permissions` = `{"screens": {tela: ["view","create","edit","delete"]}, "special": {see_costs, discount_prices, close_cash, see_reports}}`. As permissões antigas viram ações de tela: editar produtos = Produtos/editar, mexer no estoque = Estoque/editar, cancelar venda = Vendas/excluir. Mesma régua no banco (`can`, `can_screen`) e em `packages/core/src/access.ts`.
- `can_module()` ficou com o nome `can_screen(company, screen, action)`, porque as telas não batem 1 a 1 com os módulos (Fornecedores e Compras são uma tela de permissão).
- Funcionário novo nasce Vendedor. Os atuais viraram Personalizado com tudo o que já viam, mais as 5 permissões que a empresa tinha, "Fechar caixa" e "Ver relatórios" (nada some de quem já usa).
- Bloqueado deixa de ser membro para `is_member` e `has_role` (a RLS corta tudo).
- Perfil, permissões e bloqueio só mudam pelas funções (`set_member_access`, `set_member_blocked`), com validação, plano Completo e auditoria; a coluna não aceita `update` direto.
- O app já instalado ainda manda `settings.permissions`: `set_company_settings` aplica a mudança a todos os funcionários.

