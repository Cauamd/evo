-- T3 (correções da vistoria): limites e módulos do plano valem no banco.
-- Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000e1', 'dona-lim@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000e2', 'func1-lim@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000e3', 'func2-lim@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e1", "role": "authenticated"}';
select public.create_company('Loja Limites', null, null, array['customers', 'products', 'stock', 'sales', 'purchases', 'funnel']) as empresa \gset
insert into public.products (company_id, kind, name, unit, price_cents, track_stock)
values (:'empresa', 'product', 'Caneca', 'un', 3500, true) returning id as caneca \gset
select public.set_initial_stock(:'caneca', 10);
insert into public.customers (company_id, name) values (:'empresa', 'Cliente do funil') returning id as funil \gset

-- Fim do teste: Essencial (sem estoque, compras e funil no plano)
reset role;
update public.subscriptions set trial_ends_at = (now() at time zone 'America/Sao_Paulo')::date - 1 where company_id = :'empresa';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e1", "role": "authenticated"}';
select is(public.current_plan(:'empresa'), 'essencial', 'teste vencido: Essencial');

-- Módulo fora do plano: lê, mas não grava
select throws_ok(format($$ select public.adjust_stock(%L, 5, 'entry') $$, :'caneca'), '53400', null, 'Essencial: ajustar estoque pede upgrade');
select cmp_ok((select count(*)::int from public.stock_movements where company_id = :'empresa'), '>', 0, 'Essencial: o histórico de estoque continua legível');
select throws_ok(format($$ select public.create_purchase(%L, '{"items": [{"description": "Caixa", "quantity": 1, "unit_cost_cents": 100}]}') $$, :'empresa'),
  '53400', null, 'Essencial: compra pede upgrade');
select throws_ok(format($$ insert into public.suppliers (company_id, name) values (%L, 'Fornecedor X') $$, :'empresa'),
  '53400', null, 'Essencial: cadastrar fornecedor pede upgrade');
select throws_ok(format($$ update public.customers set stage = 'in_progress' where id = %L $$, :'funil'),
  '53400', null, 'Essencial: mudar etapa do funil pede upgrade');
select lives_ok(format($$ update public.customers set notes = 'continua editável' where id = %L $$, :'funil'), 'Essencial: o resto do cliente continua editável');

-- Reativar acima do limite falha (Essencial: 10 clientes)
insert into public.customers (company_id, name) select :'empresa', 'Cliente ' || g from generate_series(1, 9) g;
update public.customers set active = false where company_id = :'empresa' and name = 'Cliente 1';
insert into public.customers (company_id, name) values (:'empresa', 'Cliente novo');
select throws_ok(format($$ update public.customers set active = true where company_id = %L and name = 'Cliente 1' $$, :'empresa'),
  '53400', null, 'reativar cliente acima do limite falha');
select lives_ok(format($$ update public.customers set name = 'Cliente 2 editado' where company_id = %L and name = 'Cliente 2' $$, :'empresa'),
  'editar um cliente ativo não é bloqueado pelo limite');

-- Produto reativado também conta
insert into public.products (company_id, kind, name, unit, price_cents) select :'empresa', 'product', 'Item ' || g, 'un', 100 from generate_series(1, 19) g;
update public.products set active = false where company_id = :'empresa' and name = 'Item 1';
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'product', 'Item novo', 'un', 100);
select throws_ok(format($$ update public.products set active = true where company_id = %L and name = 'Item 1' $$, :'empresa'),
  '53400', null, 'reativar produto acima do limite falha');

-- Limite de usuários: só membros ativos e convites pendentes contam (Completo: 3 usuários)
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e1", "role": "authenticated"}';
select public.create_company('Loja Usuarios') as empresa2 \gset
reset role;
update public.subscriptions set status = 'active', plan = 'completo', trial_ends_at = null,
  paid_until = (now() at time zone 'America/Sao_Paulo')::date + 30 where company_id = :'empresa2';
insert into public.company_members (company_id, user_id, role) values
  (:'empresa2', 'aaaaaaaa-0000-0000-0000-0000000000e2', 'staff'),
  (:'empresa2', 'aaaaaaaa-0000-0000-0000-0000000000e3', 'staff');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e1", "role": "authenticated"}';
select is(public.current_plan(:'empresa2'), 'completo', 'empresa 2 no Completo (3 usuários)');
select throws_ok(format($$ insert into public.company_invites (company_id, email) values (%L, 'novo@teste.dev') $$, :'empresa2'),
  '53400', null, 'com 3 membros ativos o convite passa do limite');
reset role;
update public.company_members set active = false where company_id = :'empresa2' and user_id = 'aaaaaaaa-0000-0000-0000-0000000000e3';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e1", "role": "authenticated"}';
select lives_ok(format($$ insert into public.company_invites (company_id, email) values (%L, 'novo@teste.dev') $$, :'empresa2'),
  'membro inativo não conta: o convite entra');

reset role;
select * from finish();
rollback;
