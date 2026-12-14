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
