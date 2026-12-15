-- F4 T2 (ADR 0030): acesso por funcionário (perfil, permissões por tela e especiais, bloquear).
-- Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(25);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000a1', 'dona-acesso@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000a2', 'func-acesso@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000a3', 'outra-acesso@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select public.create_company('Loja Acesso', null, null, array['customers', 'products', 'stock', 'sales', 'cash']) as empresa \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'product', 'Caneca', 'un', 3500);
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000a2', 'staff');

-- Funcionário novo nasce Vendedor: vende, não edita produto, não vê caixa, não fecha caixa
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a2", "role": "authenticated"}';
select is((public.my_access(:'empresa') ->> 'profile'), 'seller', 'funcionário novo nasce com o perfil Vendedor');
select ok(public.can_screen(:'empresa', 'sales', 'create'), 'vendedor cria venda');
select ok(not public.can_screen(:'empresa', 'cash'), 'vendedor não vê o caixa');
select ok(not public.can(:'empresa', 'edit_products'), 'vendedor não edita produto');
select ok(not public.can(:'empresa', 'see_costs'), 'vendedor não vê custo');
select throws_ok(format($$ select public.set_member_access(%L, 'aaaaaaaa-0000-0000-0000-0000000000a2', 'manager', '{}') $$, :'empresa'),
  '42501', null, 'funcionário não muda o próprio acesso');
select throws_ok($$ update public.company_members set permissions = '{"special": {"see_costs": true}}' where user_id = 'aaaaaaaa-0000-0000-0000-0000000000a2' $$,
  '42501', null, 'ninguém altera as permissões direto na tabela');

-- Caixa aberto pela dona; vendedor não fecha
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select public.open_cash_session(:'empresa', 0);
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a2", "role": "authenticated"}';
select throws_ok(format($$ select public.close_cash_session(%L, null) $$, :'empresa'), '42501', null, 'sem "Fechar caixa" o funcionário não fecha');

-- Dona passa para Caixa: fecha o caixa
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select lives_ok(format($$ select public.set_member_access(%L, 'aaaaaaaa-0000-0000-0000-0000000000a2', 'cashier',
  '{"screens": {"dashboard": ["view"], "sales": ["view", "create", "edit"], "cash": ["view", "create", "edit"], "customers": ["view", "create", "edit"], "products": ["view"]},
    "special": {"see_costs": false, "discount_prices": false, "close_cash": true, "see_reports": false}}') $$, :'empresa'), 'dona muda o perfil para Caixa');
select is((select count(*)::int from public.audit_logs where company_id = :'empresa' and action = 'member.access'), 1, 'mudança de acesso fica na auditoria');
select is((select profile from public.company_team(:'empresa') where role = 'staff'), 'cashier', 'a equipe mostra o perfil');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a2", "role": "authenticated"}';
select ok(public.can_screen(:'empresa', 'cash', 'edit'), 'caixa mexe no caixa');
select lives_ok(format($$ select public.close_cash_session(%L, null) $$, :'empresa'), 'com "Fechar caixa" o funcionário fecha');

-- Validação
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select throws_ok(format($$ select public.set_member_access(%L, 'aaaaaaaa-0000-0000-0000-0000000000a2', 'custom', '{"screens": {"payroll": ["view"]}}') $$, :'empresa'),
  '22023', null, 'tela desconhecida é recusada');
select throws_ok(format($$ select public.set_member_access(%L, 'aaaaaaaa-0000-0000-0000-0000000000a2', 'custom', '{"screens": {"sales": ["apagar"]}}') $$, :'empresa'),
  '22023', null, 'ação desconhecida é recusada');
select throws_ok(format($$ select public.set_member_access(%L, 'aaaaaaaa-0000-0000-0000-0000000000a2', 'custom', '{"special": {"see_costs": "sim"}}') $$, :'empresa'),
  '22023', null, 'especial precisa ser sim ou não');
select throws_ok(format($$ select public.set_member_access(%L, 'aaaaaaaa-0000-0000-0000-0000000000a2', 'chefe', '{}') $$, :'empresa'),
  '22023', null, 'perfil desconhecido é recusado');
select throws_ok(format($$ select public.set_member_access(%L, 'aaaaaaaa-0000-0000-0000-0000000000a1', 'seller', '{}') $$, :'empresa'),
  'P0002', null, 'o acesso do dono não muda');

-- Ponte do app antigo: permissão da empresa vale para todos os funcionários
select public.set_company_settings(:'empresa', '{"permissions": {"adjust_stock": true}}');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a2", "role": "authenticated"}';
select ok(public.can(:'empresa', 'adjust_stock'), 'liberar pelo app antigo vale para o funcionário');

-- Bloquear corta o acesso a tudo; liberar devolve
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select public.set_member_blocked(:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000a2', true);
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a2", "role": "authenticated"}';
select ok(not public.is_member(:'empresa'), 'bloqueado deixa de ser membro');
select is((select count(*)::int from public.products where company_id = :'empresa'), 0, 'bloqueado não lê os produtos');
select ok(public.my_access(:'empresa') is null, 'bloqueado não tem acesso');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select public.set_member_blocked(:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000a2', false);
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a2", "role": "authenticated"}';
select is((select count(*)::int from public.products where company_id = :'empresa'), 1, 'liberado volta a ler');

-- Plano sem perfis de acesso (Essencial): o dono não muda o perfil
reset role;
update public.subscriptions set trial_ends_at = (now() at time zone 'America/Sao_Paulo')::date - 1 where company_id = :'empresa';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select throws_ok(format($$ select public.set_member_access(%L, 'aaaaaaaa-0000-0000-0000-0000000000a2', 'manager', '{}') $$, :'empresa'),
  '53400', null, 'perfis de acesso exigem o plano Completo');

-- Outra empresa não mexe
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a3", "role": "authenticated"}';
select throws_ok(format($$ select public.set_member_blocked(%L, 'aaaaaaaa-0000-0000-0000-0000000000a2', true) $$, :'empresa'),
  '42501', null, 'quem não é dono não bloqueia');

select * from finish();
rollback;
