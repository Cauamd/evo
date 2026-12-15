-- F4 T2b (ADR 0030): o banco confere tela e ação do funcionário. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000c1', 'dona-tela@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000c2', 'func-tela@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c1", "role": "authenticated"}';
select public.create_company('Loja Tela', null, null, array['customers', 'products', 'stock', 'sales', 'cash', 'dashboard', 'reports', 'purchases']) as empresa \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'product', 'Caneca', 'un', 3500) returning id as caneca \gset
select public.set_initial_stock(:'caneca', 10);
insert into public.customers (company_id, name) values (:'empresa', 'Rafael') returning id as cliente \gset
select public.create_sale(:'empresa', jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 3500))));
select public.open_cash_session(:'empresa', 0);
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000c2', 'staff');

-- Estoquista: produtos e estoque, sem vendas nem clientes nem caixa
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c1", "role": "authenticated"}';
select public.set_member_access(:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000c2', 'stock',
  '{"screens": {"products": ["view", "create", "edit"], "stock": ["view", "create", "edit"], "purchases": ["view", "create", "edit"]},
    "special": {"see_costs": true, "discount_prices": false, "close_cash": false, "see_reports": false}}');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c2", "role": "authenticated"}';
select is((select count(*)::int from public.products where company_id = :'empresa'), 1, 'estoquista lê produtos');
select ok((select count(*)::int from public.stock_movements where company_id = :'empresa') > 0, 'estoquista lê o estoque');
select is((select count(*)::int from public.sales where company_id = :'empresa'), 0, 'estoquista não lê vendas');
select is((select count(*)::int from public.customers where company_id = :'empresa'), 0, 'estoquista não lê clientes');
select is((select count(*)::int from public.cash_sessions where company_id = :'empresa'), 0, 'estoquista não lê o caixa');
select throws_ok(format($$ select public.create_sale(%L, jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', %L, 'quantity', 1, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 3500)))) $$, :'empresa', :'caneca'), '42501', null, 'estoquista não vende');
select throws_ok(format($$ select public.dashboard_metrics(%L, 2026, 12) $$, :'empresa'), '42501', null, 'estoquista não vê o dashboard');
select throws_ok(format($$ select public.cash_move(%L, 'deposit', 100, 'troco') $$, :'empresa'), '42501', null, 'estoquista não mexe no caixa');
select lives_ok(format($$ select * from public.restock_list(%L) $$, :'empresa'), 'estoquista vê o que repor');

-- Vendedor (padrão): vende, vê clientes e o dashboard; não vê relatório de compras nem o caixa
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c1", "role": "authenticated"}';
select public.set_member_access(:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000c2', 'seller',
  '{"screens": {"dashboard": ["view"], "sales": ["view", "create", "edit"], "customers": ["view", "create", "edit"], "products": ["view"], "stock": ["view"]},
    "special": {"see_costs": false, "discount_prices": false, "close_cash": false, "see_reports": false}}');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c2", "role": "authenticated"}';
select is((select count(*)::int from public.sales where company_id = :'empresa'), 1, 'vendedor lê vendas');
select is((select count(*)::int from public.customers where company_id = :'empresa'), 1, 'vendedor lê clientes');
select lives_ok(format($$ select public.create_sale(%L, jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', %L, 'quantity', 1, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 3500)))) $$, :'empresa', :'caneca'), 'vendedor vende');
select lives_ok(format($$ select public.dashboard_metrics(%L, 2026, 12) $$, :'empresa'), 'vendedor vê o dashboard');
select throws_ok(format($$ select public.purchases_summary(%L, '2026-12-01', '2026-12-31') $$, :'empresa'), '42501', null, 'vendedor não vê relatório de compras');
select throws_ok(format($$ select public.open_cash_session(%L, 0) $$, :'empresa'), '42501', null, 'vendedor não abre caixa');
select throws_ok(format($$ insert into public.products (company_id, kind, name, unit, price_cents) values (%L, 'product', 'X', 'un', 1) $$, :'empresa'),
  '42501', null, 'vendedor não cadastra produto');

select * from finish();
rollback;
