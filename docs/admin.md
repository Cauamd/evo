# Painel admin do Evo (/admin)

Só a equipe do Evo entra. Ver a decisão em `docs/decisoes/0010-painel-admin.md`.

## Tornar alguém admin
1. A pessoa cria a conta normalmente no Evo.
2. No SQL Editor do Supabase (projeto do Evo), rode:

```sql
update auth.users
set raw_app_meta_data = raw_app_meta_data || '{"role": "evo_admin"}'
where email = 'pessoa@exemplo.com';
```

3. A pessoa sai e entra de novo (o papel vem no token novo) e abre `/admin`.
4. No primeiro acesso, cadastra um app autenticador (Google Authenticator, 1Password, Authy…). A partir daí, cada login no painel pede o código.

## Tirar o acesso

```sql
update auth.users
set raw_app_meta_data = raw_app_meta_data - 'role'
where email = 'pessoa@exemplo.com';
```

O acesso cai quando o token atual expira (até 1 hora). Para cortar na hora, encerre as sessões da pessoa em Authentication › Users.

## Perdeu o celular do autenticador
Em Authentication › Users › (pessoa) › Factors, apague o fator. No próximo acesso o painel pede um cadastro novo.

## O que fica registrado
Cada busca de contas, cada ficha aberta e cada módulo ligado ou desligado, com quem fez, quando e em qual conta. O registro aparece em `/admin/registro` e na ficha de cada conta.
