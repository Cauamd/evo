-- T11 (COM-04): preço por fornecedor. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000ab', 'dona-pf@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000ac', 'func-pf@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000ad', 'outra-pf@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000ab", "role": "authenticated"}';
select public.create_company('Loja Preço Fornecedor') as emp \gset
select public.set_company_module(:'emp', 'purchases', true);
insert into public.suppliers (company_id, name) values (:'emp', 'Atacado Bom') returning id as forn_a \gset
insert into public.suppliers (company_id, name) values (:'emp', 'Distribuidora Z') returning id as forn_b \gset
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents) values (:'emp', 'product', 'Caneca', 'un', 3500, 1000) returning id as caneca \gset

-- Atacado Bom: 1500 (01/12) e depois 1300 (10/12). Distribuidora Z: 1200 (05/12). Uma compra cancelada a 900.
select public.create_purchase(:'emp', jsonb_build_object('supplier_id', :'forn_a', 'purchased_at', '2026-12-01',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 10, 'unit_cost_cents', 1500)))) as c1 \gset
select public.create_purchase(:'emp', jsonb_build_object('supplier_id', :'forn_a', 'purchased_at', '2026-12-10',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 10, 'unit_cost_cents', 1300)))) as c2 \gset
select public.create_purchase(:'emp', jsonb_build_object('supplier_id', :'forn_b', 'purchased_at', '2026-12-05',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 10, 'unit_cost_cents', 1200)))) as c3 \gset
select public.create_purchase(:'emp', jsonb_build_object('supplier_id', :'forn_b', 'purchased_at', '2026-12-11',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 10, 'unit_cost_cents', 900)))) as c4 \gset
select public.cancel_purchase(:'c4', 'Pedido errado');

select is((select count(*)::int from public.product_supplier_prices(:'caneca')), 2, 'um resultado por fornecedor');
select is((select last_cost_cents from public.product_supplier_prices(:'caneca') where supplier_id = :'forn_a'), 1300::bigint, 'último custo do Atacado Bom');
select is((select last_at from public.product_supplier_prices(:'caneca') where supplier_id = :'forn_a'), '2026-12-10'::date, 'data da última compra');
select is((select purchases from public.product_supplier_prices(:'caneca') where supplier_id = :'forn_a'), 2, 'duas compras do Atacado Bom');
select is((select lowest_cost_cents from public.product_supplier_prices(:'caneca') where supplier_id = :'forn_a'), 1300::bigint, 'menor custo já pago');
select is((select last_cost_cents from public.product_supplier_prices(:'caneca') where supplier_id = :'forn_b'), 1200::bigint, 'compra cancelada não conta');

-- Funcionário sem ver custo não vê
reset role;
insert into public.company_members (company_id, user_id, role) values (:'emp', 'aaaaaaaa-0000-0000-0000-0000000000ac', 'staff');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000ac", "role": "authenticated"}';
select throws_ok(format($$ select * from public.product_supplier_prices(%L) $$, :'caneca'), '42501', null, 'funcionário sem permissão de custo não vê');

-- Com a permissão, vê
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000ab", "role": "authenticated"}';
select public.set_company_settings(:'emp', '{"permissions": {"see_costs": true}}');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000ac", "role": "authenticated"}';
select is((select count(*)::int from public.product_supplier_prices(:'caneca')), 2, 'com a permissão de custo, vê');

-- Outra empresa não vê
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000ad", "role": "authenticated"}';
select public.create_company('Loja Outra PF');
select throws_ok(format($$ select * from public.product_supplier_prices(%L) $$, :'caneca'), '42501', null, 'outra empresa não vê');
select throws_ok(format($$ select * from public.product_supplier_prices(%L) $$, '00000000-0000-0000-0000-000000000000'), '42501', null, 'produto inexistente');

reset role;
select * from finish();
rollback;
